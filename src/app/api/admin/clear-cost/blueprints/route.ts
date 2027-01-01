import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { isAdminRole } from '@/lib/auth';
import { verifyLiveStaffUser } from '@/lib/auth-user';
import prisma from '@/lib/prisma';
import { serializeClearCostBlueprint } from '@/lib/clear-cost-blueprint';
import {
  compileBlueprintToClearCost,
  normalizeClearCostDegreeLevel,
  type ClearCostBlueprintData,
} from '@/lib/clear-cost-blueprint-shared';
import { validateClearCostBlueprint } from '@/lib/clear-cost-validator';
import { defaultCurrencyForCountry, type ClearCostCurrency } from '@/lib/clear-cost-policy';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, private' };

const currencyEnum = z.enum(['CNY', 'MYR', 'GBP', 'EUR', 'USD', 'BDT', 'KRW', 'THB']);
const dueStageEnum = z.enum(['at_application', 'after_offer', 'post_visa', 'on_arrival']);
const refundEnum = z.enum([
  'non_refundable',
  'conditional_university',
  'refundable_deductible',
  'bdt_zero_pre_visa',
  'free_service',
]);

const dormOptionSchema = z.object({
  label: z.string().min(1).max(100),
  amount: z.number().min(0).max(1_000_000_000).nullable(),
  currency: currencyEnum.optional(),
  periodLabel: z.string().max(40).optional(),
  displayAmount: z.string().max(60).optional(),
  isCalculatedLowest: z.boolean().optional(),
});

const scholarshipRuleSchema = z.object({
  id: z.string().min(1).max(80),
  category: z.string().min(1).max(60),
  title: z.string().max(120).optional(),
  tuitionWaiverType: z.enum(['percent', 'fixed', 'none']),
  tuitionWaiverValue: z.number().min(0).max(1_000_000_000),
  waivesDorm: z.boolean(),
  waivesInsurance: z.boolean(),
  stipend: z.string().max(80).nullable().optional(),
  renewalCondition: z.string().max(300).optional(),
  notes: z.string().max(220).optional(),
  autoApplyFirstYear: z.boolean().optional(),
});

const extraFeeSchema = z.object({
  id: z.string().min(1).max(80),
  item: z.string().min(1).max(160),
  amount: z.number().min(0).max(1_000_000_000).nullable(),
  currency: currencyEnum.optional(),
  bucket: z.enum(['pre_departure_third_party', 'host_country_university']),
  dueStage: dueStageEnum,
  recipient: z.string().min(1).max(120),
  refundStatus: refundEnum,
  notes: z.string().max(240).optional(),
});

const programOverrideSchema = z.object({
  programName: z.string().min(1).max(180),
  tuitionPerYear: z.number().min(0).max(1_000_000_000).nullable(),
  notes: z.string().max(220).optional(),
});

const upsertBlueprintSchema = z.object({
  universitySlug: z.string().min(1).max(140),
  universityName: z.string().min(2).max(180),
  city: z.string().max(100).nullable().optional(),
  country: z.string().min(2).max(80),
  degreeLevel: z.string().min(1).max(60),
  studyCurrency: currencyEnum.optional(),

  tuitionPerYear: z.number().min(0).max(1_000_000_000).nullable(),
  tuitionNotes: z.string().max(240).nullable().optional(),
  applicationFeeAmount: z.number().min(0).max(1_000_000_000).nullable().optional(),
  applicationFeeNotes: z.string().max(240).nullable().optional(),
  enrollmentDepositAmount: z.number().min(0).max(1_000_000_000).nullable().optional(),
  enrollmentDepositCreditedToTuition: z.boolean().optional().default(true),
  enrollmentDepositRefundable: z.boolean().optional().default(true),
  enrollmentDepositNotes: z.string().max(240).nullable().optional(),
  dormitoryDepositAmount: z.number().min(0).max(1_000_000_000).nullable().optional(),
  dormitoryDepositRefundable: z.boolean().optional().default(true),
  insurancePerYear: z.number().min(0).max(1_000_000_000).nullable().optional(),
  inChinaMedicalOnce: z.number().min(0).max(1_000_000_000).nullable().optional(),
  residencePermitPerYear: z.number().min(0).max(1_000_000_000).nullable().optional(),
  requiresGuangdongNotarization: z.boolean().optional().default(false),
  notarizationEstimateAmount: z.number().min(0).max(1_000_000_000).nullable().optional(),
  otherMandatoryFees: z.array(extraFeeSchema).max(12).optional().default([]),

  dormitoryOptions: z.array(dormOptionSchema).max(6).optional().default([]),
  scholarshipRules: z.array(scholarshipRuleSchema).max(10).optional().default([]),
  noScholarshipConfirmed: z.boolean().optional().default(false),
  requiredDocuments: z.array(z.string().max(260)).max(20).optional().default([]),
  programRequirements: z.array(z.string().max(260)).max(15).optional().default([]),
  cscaRequirement: z.string().max(400).nullable().optional(),
  applicablePrograms: z.array(programOverrideSchema).max(60).optional().default([]),
  counselorNotes: z.array(z.string().max(280)).max(8).optional().default([]),

  verificationStatus: z.enum(['VERIFIED', 'NEEDS_REVIEW']).optional().default('NEEDS_REVIEW'),
  validUntil: z.string().max(40).nullable().optional(),
  sourceSummary: z.string().max(400).nullable().optional(),
});

export async function GET(request: NextRequest) {
  const actor = await verifyLiveStaffUser(request);
  if (!actor) {
    return NextResponse.json(
      { message: 'Unauthorized - Staff access required' },
      { status: 403, headers: NO_STORE_HEADERS },
    );
  }

  try {
    const { searchParams } = new URL(request.url);
    const slug = (searchParams.get('slug') || '').trim();
    const status = (searchParams.get('status') || '').trim();

    const where: Record<string, unknown> = {};
    if (slug) where.universitySlug = slug;
    if (status === 'VERIFIED' || status === 'NEEDS_REVIEW') where.verificationStatus = status;

    const rows = await prisma.clearCostBlueprint.findMany({
      where,
      orderBy: [{ updatedAt: 'desc' }],
    });

    return NextResponse.json(
      { blueprints: rows.map(serializeClearCostBlueprint) },
      { headers: NO_STORE_HEADERS },
    );
  } catch (err) {
    console.error('List ClearCost blueprints error:', err);
    return NextResponse.json(
      { error: 'Failed to load ClearCost blueprints.' },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}

export async function POST(request: NextRequest) {
  const actor = await verifyLiveStaffUser(request);
  if (!actor || !isAdminRole(actor.role)) {
    return NextResponse.json(
      { message: 'Forbidden - Administrator role required to edit verified ClearCost Blueprints.' },
      { status: 403, headers: NO_STORE_HEADERS },
    );
  }

  try {
    const raw = await request.json();
    const parsed = upsertBlueprintSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid ClearCost Blueprint data.', details: parsed.error.flatten() },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }

    const d = parsed.data;
    const normalizedDegree = normalizeClearCostDegreeLevel(d.degreeLevel);
    const studyCurrency: ClearCostCurrency = d.studyCurrency || defaultCurrencyForCountry(d.country);

    const uni = await prisma.university.findUnique({
      where: { slug: d.universitySlug.trim() },
      select: { id: true, name: true, city: true, country: true, slug: true },
    });

    const draftForValidation: ClearCostBlueprintData = {
      universityId: uni?.id ?? null,
      universitySlug: uni?.slug || d.universitySlug.trim(),
      universityName: uni?.name || d.universityName.trim(),
      city: d.city ?? uni?.city ?? null,
      country: d.country.trim(),
      degreeLevel: normalizedDegree,
      studyCurrency,
      tuitionPerYear: d.tuitionPerYear,
      tuitionNotes: d.tuitionNotes ?? null,
      applicationFeeAmount: d.applicationFeeAmount ?? null,
      applicationFeeNotes: d.applicationFeeNotes ?? null,
      enrollmentDepositAmount: d.enrollmentDepositAmount ?? null,
      enrollmentDepositCreditedToTuition: d.enrollmentDepositCreditedToTuition,
      enrollmentDepositRefundable: d.enrollmentDepositRefundable,
      enrollmentDepositNotes: d.enrollmentDepositNotes ?? null,
      dormitoryDepositAmount: d.dormitoryDepositAmount ?? null,
      dormitoryDepositRefundable: d.dormitoryDepositRefundable,
      insurancePerYear: d.insurancePerYear ?? null,
      inChinaMedicalOnce: d.inChinaMedicalOnce ?? null,
      residencePermitPerYear: d.residencePermitPerYear ?? null,
      requiresGuangdongNotarization: d.requiresGuangdongNotarization,
      notarizationEstimateAmount: d.notarizationEstimateAmount ?? null,
      otherMandatoryFees: d.otherMandatoryFees,
      dormitoryOptions: d.dormitoryOptions.map((o) => ({
        ...o,
        currency: o.currency || studyCurrency,
        periodLabel: o.periodLabel || '/ Year',
      })),
      scholarshipRules: d.scholarshipRules.map((r) => ({
        ...r,
        stipend: r.stipend ?? null,
      })),
      noScholarshipConfirmed: d.noScholarshipConfirmed,
      requiredDocuments: d.requiredDocuments.map((x) => x.trim()).filter(Boolean),
      programRequirements: d.programRequirements.map((x) => x.trim()).filter(Boolean),
      cscaRequirement: d.cscaRequirement?.trim() || null,
      applicablePrograms: d.applicablePrograms,
      counselorNotes: d.counselorNotes.map((x) => x.trim()).filter(Boolean),
      verificationStatus: d.verificationStatus,
      sourceSummary: d.sourceSummary ?? null,
    };

    const compiled = compileBlueprintToClearCost(draftForValidation);
    const validation = validateClearCostBlueprint(draftForValidation, compiled);

    if (d.verificationStatus === 'VERIFIED' && validation.blockers.length > 0) {
      return NextResponse.json(
        {
          error: `Cannot mark Blueprint VERIFIED while blockers exist: ${validation.blockers
            .map((b) => b.title)
            .join('; ')}`,
          validation,
        },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }

    const now = new Date();
    const validUntilDate = d.validUntil ? new Date(d.validUntil) : null;
    const safeValidUntil =
      validUntilDate && !Number.isNaN(validUntilDate.getTime()) ? validUntilDate : null;

    const payload = {
      universityId: uni?.id ?? null,
      universityName: draftForValidation.universityName,
      city: draftForValidation.city,
      country: draftForValidation.country,
      studyCurrency,
      tuitionPerYear: d.tuitionPerYear,
      tuitionNotes: d.tuitionNotes?.trim() || null,
      applicationFeeAmount: d.applicationFeeAmount ?? null,
      applicationFeeNotes: d.applicationFeeNotes?.trim() || null,
      enrollmentDepositAmount: d.enrollmentDepositAmount ?? null,
      enrollmentDepositCreditedToTuition: d.enrollmentDepositCreditedToTuition,
      enrollmentDepositRefundable: d.enrollmentDepositRefundable,
      enrollmentDepositNotes: d.enrollmentDepositNotes?.trim() || null,
      dormitoryDepositAmount: d.dormitoryDepositAmount ?? null,
      dormitoryDepositRefundable: d.dormitoryDepositRefundable,
      insurancePerYear: d.insurancePerYear ?? null,
      inChinaMedicalOnce: d.inChinaMedicalOnce ?? null,
      residencePermitPerYear: d.residencePermitPerYear ?? null,
      requiresGuangdongNotarization: d.requiresGuangdongNotarization,
      notarizationEstimateAmount: d.notarizationEstimateAmount ?? null,
      otherMandatoryFeesJson: JSON.stringify(draftForValidation.otherMandatoryFees),
      dormitoryOptionsJson: JSON.stringify(draftForValidation.dormitoryOptions),
      scholarshipRulesJson: JSON.stringify(draftForValidation.scholarshipRules),
      noScholarshipConfirmed: d.noScholarshipConfirmed,
      requiredDocumentsJson: JSON.stringify(draftForValidation.requiredDocuments),
      programRequirementsJson: JSON.stringify(draftForValidation.programRequirements),
      cscaRequirement: draftForValidation.cscaRequirement ?? null,
      applicableProgramsJson: JSON.stringify(draftForValidation.applicablePrograms),
      counselorNotesJson: JSON.stringify(draftForValidation.counselorNotes),
      verificationStatus: d.verificationStatus,
      verifiedBy: d.verificationStatus === 'VERIFIED' ? actor.name || actor.email : null,
      verifiedAt: d.verificationStatus === 'VERIFIED' ? now : null,
      validUntil: safeValidUntil,
      sourceSummary: d.sourceSummary?.trim() || null,
    };

    const saved = await prisma.clearCostBlueprint.upsert({
      where: {
        universitySlug_degreeLevel: {
          universitySlug: draftForValidation.universitySlug,
          degreeLevel: normalizedDegree,
        },
      },
      create: {
        universitySlug: draftForValidation.universitySlug,
        degreeLevel: normalizedDegree,
        ...payload,
      },
      update: payload,
    });

    // Immediately sync public university profile page with the new Verified Blueprint!
    try {
      revalidatePath(`/universities/${draftForValidation.universitySlug}`);
    } catch {
      // Ignore revalidation errors outside active Next.js cache contexts
    }

    return NextResponse.json(
      {
        blueprint: serializeClearCostBlueprint(saved),
        compiled,
        validation,
      },
      { headers: NO_STORE_HEADERS },
    );
  } catch (err) {
    console.error('Upsert ClearCost blueprint error:', err);
    return NextResponse.json(
      { error: 'Failed to save ClearCost Blueprint.' },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}

export async function DELETE(request: NextRequest) {
  const actor = await verifyLiveStaffUser(request);
  if (!actor || !isAdminRole(actor.role)) {
    return NextResponse.json(
      { message: 'Forbidden - Administrator role required.' },
      { status: 403, headers: NO_STORE_HEADERS },
    );
  }

  try {
    const { searchParams } = new URL(request.url);
    const id = (searchParams.get('id') || '').trim();
    if (!id) {
      return NextResponse.json({ error: 'Blueprint ID is required.' }, { status: 400, headers: NO_STORE_HEADERS });
    }
    const existing = await prisma.clearCostBlueprint.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Blueprint not found.' }, { status: 404, headers: NO_STORE_HEADERS });
    }
    await prisma.clearCostBlueprint.delete({ where: { id } });
    try {
      revalidatePath(`/universities/${existing.universitySlug}`);
    } catch {
      // ignore
    }
    return NextResponse.json({ deleted: true, id }, { headers: NO_STORE_HEADERS });
  } catch (err) {
    console.error('Delete ClearCost blueprint error:', err);
    return NextResponse.json({ error: 'Failed to delete blueprint.' }, { status: 500, headers: NO_STORE_HEADERS });
  }
}
