import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { isAdminRole } from '@/lib/auth';
import {
  NON_B2B_LEAD_WHERE,
  buildCounselorVisibleLeadWhere,
  verifyLiveStaffUser,
} from '@/lib/auth-user';
import prisma from '@/lib/prisma';
import {
  CLEARCOST_PACKAGES,
  buildEduExpressServiceLineItems,
  calculateSheetTotals,
  defaultCurrencyForCountry,
  resolveDestinationPackage,
  type ClearCostCurrency,
  type ClearCostLineItem,
  type ClearCostPackageTier,
  type ClearCostProtectionOption,
  type ClearCostSheetDocument,
} from '@/lib/clear-cost-policy';
import { buildClearCostPdf } from '@/lib/clear-cost-pdf';
import { generateNextClearCostCode, serializeIssuedClearCost } from '@/lib/clear-cost-server';
import { ensureLeadPublicToken, logActivityEvent } from '@/lib/crm-operations';
import { formatFileReference } from '@/lib/application-tracker';
import { SITE_URL } from '@/lib/site-urls';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, private' };

const currencyEnum = z.enum(['CNY', 'MYR', 'GBP', 'EUR', 'USD', 'BDT', 'KRW', 'THB']);
const bucketEnum = z.enum(['pre_departure_third_party', 'host_country_university', 'eduexpress_service']);
const dueStageEnum = z.enum(['at_application', 'after_offer', 'post_visa', 'on_arrival']);
const refundEnum = z.enum([
  'non_refundable',
  'conditional_university',
  'refundable_deductible',
  'bdt_zero_pre_visa',
  'free_service',
]);

const lineItemSchema = z.object({
  id: z.string().min(1).max(80),
  bucket: bucketEnum,
  item: z.string().min(1).max(160),
  amount: z.number().min(0).max(1_000_000_000).nullable(),
  currency: currencyEnum,
  displayAmount: z.string().max(80).optional(),
  recipient: z.string().min(1).max(120),
  dueStage: dueStageEnum,
  dueLabel: z.string().max(60).optional(),
  refundStatus: refundEnum,
  notes: z.string().max(260).optional(),
  isDeduction: z.boolean().optional(),
  optional: z.boolean().optional(),
});

const dormitoryOptionSchema = z.object({
  label: z.string().min(1).max(100),
  amount: z.number().min(0).max(1_000_000_000).nullable(),
  currency: currencyEnum,
  periodLabel: z.string().max(40).optional(),
  displayAmount: z.string().max(60).optional(),
  isCalculatedLowest: z.boolean().optional(),
});

const scholarshipTierSchema = z.object({
  category: z.string().min(1).max(60),
  title: z.string().max(120).optional(),
  tuitionCoverage: z.string().min(1).max(120),
  dormCoverage: z.string().max(80).optional(),
  insuranceCoverage: z.string().max(80).optional(),
  stipend: z.string().max(80).nullable().optional(),
  netFirstYearUniversityCost: z.number().min(0).max(1_000_000_000).nullable(),
  currency: currencyEnum,
  notes: z.string().max(200).optional(),
  renewalCondition: z.string().max(300).optional(),
  defaultApplied: z.boolean().optional(),
});

const deskActionSchema = z.object({
  action: z.enum(['instant_pdf', 'create_lead_and_issue']),
  studentName: z.string().max(140).optional(),
  studentPhone: z.string().max(40).optional(),
  studentEmail: z.string().max(140).optional(),
  universityName: z.string().min(2).max(180),
  universitySlug: z.string().max(140).nullable().optional(),
  city: z.string().max(100).nullable().optional(),
  country: z.string().min(2).max(80),
  programName: z.string().min(1).max(180),
  degreeLevel: z.string().max(60).nullable().optional(),
  intake: z.string().min(2).max(80),
  packageTier: z.enum(['CHINA_2L', 'EUROPE_1L', 'FREE_UK_MY']).optional(),
  paymentProtectionOption: z.enum(['OPTION_A_DOCS', 'OPTION_B_15K_DEPOSIT', 'NONE']).optional(),
  studyCurrency: currencyEnum.optional(),
  fxRateToBdt: z.number().positive().max(10_000).nullable().optional(),
  scholarshipTitle: z.string().max(180).nullable().optional(),
  scholarshipConfirmed: z.boolean().optional().default(false),
  scholarshipNote: z.string().max(280).nullable().optional(),
  validityDays: z.number().int().min(3).max(180).optional().default(21),
  lineItems: z.array(lineItemSchema).min(1).max(30),
  dormitoryOptions: z.array(dormitoryOptionSchema).max(6).optional().default([]),
  scholarshipTiers: z.array(scholarshipTierSchema).max(8).optional().default([]),
  requiredDocuments: z.array(z.string().max(260)).max(20).optional().default([]),
  programRequirements: z.array(z.string().max(260)).max(15).optional().default([]),
  cscaRequirement: z.string().max(400).nullable().optional(),
  notes: z.array(z.string().max(280)).max(8).optional().default([]),
});

/**
 * GET /api/admin/clear-cost/sheets
 * - ?mode=leads&q=... -> fast B2C lead search for Quick Generator dropdown
 * - default -> Issued B2C ClearCost Registry log + KPI summary
 */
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
    const mode = (searchParams.get('mode') || '').trim();
    const q = (searchParams.get('q') || '').trim();
    const isAdmin = isAdminRole(actor.role);

    if (mode === 'leads') {
      const leadWhere = isAdmin
        ? NON_B2B_LEAD_WHERE
        : buildCounselorVisibleLeadWhere(actor.employee || null);

      const leads = await prisma.lead.findMany({
        where: leadWhere,
        orderBy: [{ updatedAt: 'desc' }],
        select: {
          id: true,
          name: true,
          phone: true,
          email: true,
          country: true,
          university: true,
          program: true,
          degree: true,
          status: true,
          isApplication: true,
          assessIntake: true,
          leadRef: true,
          legacyCrmId: true,
          publicToken: true,
        },
      });

      let mappedLeads = leads.map((l) => ({
        id: l.id,
        name: l.name,
        phone: l.phone,
        email: l.email || '',
        country: l.country || 'China',
        university: l.university,
        program: l.program,
        degree: l.degree,
        status: l.status || 'new',
        isApplication: Boolean(l.isApplication),
        intake: l.assessIntake || 'September 2027',
        leadRef: formatFileReference({ leadRef: l.leadRef, legacyCrmId: l.legacyCrmId }),
        publicToken: l.publicToken,
      }));

      const totalCount = mappedLeads.length;

      if (q) {
        const needle = q.toLowerCase();
        const digitsNeedle = q.replace(/\D/g, '');
        mappedLeads = mappedLeads.filter((l) => {
          const hay = `${l.name} ${l.phone} ${l.email} ${l.leadRef} ${l.university || ''} ${l.country} ${l.program || ''} ${l.status}`.toLowerCase();
          if (hay.includes(needle)) return true;
          if (digitsNeedle.length >= 4) {
            const phoneDigits = (l.phone || '').replace(/\D/g, '');
            if (phoneDigits.includes(digitsNeedle)) return true;
          }
          return false;
        });
      }

      return NextResponse.json(
        {
          leads: mappedLeads,
          totalCount,
        },
        { headers: NO_STORE_HEADERS },
      );
    }

    const whereClause: Record<string, unknown> = {
      lead: isAdmin ? NON_B2B_LEAD_WHERE : buildCounselorVisibleLeadWhere(actor.employee || null),
    };

    if (q) {
      whereClause.OR = [
        { sheetCode: { contains: q } },
        { studentName: { contains: q } },
        { universityName: { contains: q } },
        { programName: { contains: q } },
      ];
    }

    const [sheets, blueprintCounts] = await Promise.all([
      prisma.issuedClearCostSheet.findMany({
        where: whereClause,
        orderBy: [{ issuedAt: 'desc' }],
      }),
      prisma.clearCostBlueprint.groupBy({
        by: ['verificationStatus'],
        _count: { _all: true },
      }),
    ]);

    const verifiedBlueprints =
      blueprintCounts.find((b) => b.verificationStatus === 'VERIFIED')?._count._all ?? 0;
    const draftBlueprints =
      blueprintCounts.find((b) => b.verificationStatus !== 'VERIFIED')?._count._all ?? 0;

    const serialized = sheets.map(serializeIssuedClearCost);
    const activeCount = serialized.filter((s) => s.status === 'ISSUED' || s.status === 'ACKNOWLEDGED').length;

    return NextResponse.json(
      {
        sheets: serialized,
        stats: {
          totalSheets: serialized.length,
          activeSheets: activeCount,
          verifiedBlueprints,
          draftBlueprints,
        },
      },
      { headers: NO_STORE_HEADERS },
    );
  } catch (err) {
    console.error('ClearCost Studio sheets GET error:', err);
    return NextResponse.json(
      { error: 'Failed to load issued ClearCost registry.' },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}

/**
 * POST /api/admin/clear-cost/sheets
 * - action="instant_pdf": streams a counselor-branded 2-page A4 Desk ClearCost PDF immediately (zero CRM clutter for walk-ins)
 * - action="create_lead_and_issue": registers a B2C walk-in student lead AND issues an official QR-verifiable ClearCost Sheet
 */
export async function POST(request: NextRequest) {
  const actor = await verifyLiveStaffUser(request);
  if (!actor) {
    return NextResponse.json(
      { message: 'Unauthorized - Staff access required' },
      { status: 403, headers: NO_STORE_HEADERS },
    );
  }

  try {
    const raw = await request.json();
    const parsed = deskActionSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid ClearCost Studio payload.', details: parsed.error.flatten() },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }

    const d = parsed.data;
    const defaultPkg = resolveDestinationPackage(d.country);
    const tier: ClearCostPackageTier = d.packageTier || defaultPkg.tier;
    const pkg = CLEARCOST_PACKAGES[tier];
    const protectionOption: ClearCostProtectionOption = pkg.supportsProtectionOptions
      ? d.paymentProtectionOption === 'OPTION_B_15K_DEPOSIT'
        ? 'OPTION_B_15K_DEPOSIT'
        : 'OPTION_A_DOCS'
      : 'NONE';

    const nonServiceItems: ClearCostLineItem[] = d.lineItems.filter(
      (item) => item.bucket !== 'eduexpress_service',
    );
    const serviceItems = buildEduExpressServiceLineItems(pkg, protectionOption, pkg.serviceFeeBdt);
    const finalLineItems = [...nonServiceItems, ...serviceItems];
    const studyCurrency: ClearCostCurrency = d.studyCurrency || defaultCurrencyForCountry(d.country);
    const fxRateToBdt = d.fxRateToBdt ?? null;
    const now = new Date();
    const validUntil = new Date(now.getTime() + d.validityDays * 24 * 60 * 60 * 1000);

    const empDetails = actor.employee?.id
      ? await prisma.employee.findUnique({
          where: { id: actor.employee.id },
          select: { name: true, role: true, phone: true },
        })
      : null;
    const counselorName = empDetails?.name || actor.employee?.name || actor.name || 'EduExpress Admissions Desk';
    const counselorRole = empDetails?.role || 'Admissions Counselor';
    const counselorPhone = empDetails?.phone || '+880 1983-333566';

    if (d.action === 'instant_pdf') {
      const dateStamp = now.toISOString().slice(0, 10).replaceAll('-', '');
      const deskCode = `DESK-${dateStamp}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
      const pdfDoc: ClearCostSheetDocument = {
        mode: 'official_issued',
        status: 'ISSUED',
        sheetCode: deskCode,
        version: 1,
        issuedAt: now.toISOString(),
        validUntil: validUntil.toISOString(),
        verifyUrl: d.universitySlug
          ? `${SITE_URL}/universities/${d.universitySlug}#clear-cost`
          : `${SITE_URL}/fees-and-transparency`,
        studentName: d.studentName?.trim() || 'Prospective Student / Guardian',
        leadRef: null,
        universityName: d.universityName.trim(),
        universitySlug: d.universitySlug || null,
        city: d.city?.trim() || null,
        country: d.country.trim(),
        programName: d.programName.trim(),
        degreeLevel: d.degreeLevel?.trim() || null,
        intake: d.intake.trim(),
        scholarshipTitle: d.scholarshipTitle?.trim() || null,
        scholarshipConfirmed: Boolean(d.scholarshipConfirmed),
        scholarshipNote: d.scholarshipNote?.trim() || null,
        packageTier: pkg.tier,
        packageTitle: pkg.label,
        serviceFeeBdt: pkg.serviceFeeBdt,
        paymentProtectionOption: protectionOption,
        studyCurrency,
        fxRateToBdt,
        fxRateDate: fxRateToBdt ? now.toISOString().slice(0, 10) : null,
        lineItems: finalLineItems,
        dormitoryOptions: d.dormitoryOptions,
        scholarshipTiers: d.scholarshipTiers,
        requiredDocuments: d.requiredDocuments,
        programRequirements: d.programRequirements,
        cscaRequirement: d.cscaRequirement ?? null,
        notes: d.notes,
        counselorName,
        counselorRole,
        counselorPhone,
      };

      const pdfBytes = await buildClearCostPdf(pdfDoc);
      const safeName = `${d.universitySlug || d.universityName}-${d.degreeLevel || 'program'}`
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .slice(0, 52);

      return new NextResponse(Buffer.from(pdfBytes), {
        status: 200,
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="EduExpress-ClearCost-${safeName}.pdf"`,
          ...NO_STORE_HEADERS,
        },
      });
    }

    // action === 'create_lead_and_issue': requires studentName and studentPhone
    const cleanName = (d.studentName || '').trim();
    const cleanPhone = (d.studentPhone || '').trim();
    if (cleanName.length < 2 || cleanPhone.length < 6) {
      return NextResponse.json(
        { error: 'Enter both Student Name and Phone/WhatsApp to register a walk-in lead and issue an official QR sheet.' },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }

    let universityId: string | null = null;
    let resolvedSlug = d.universitySlug || null;
    if (resolvedSlug) {
      const uni = await prisma.university.findUnique({ where: { slug: resolvedSlug }, select: { id: true, slug: true } });
      if (uni) {
        universityId = uni.id;
        resolvedSlug = uni.slug;
      }
    }

    const baseTotals = calculateSheetTotals(finalLineItems, studyCurrency, fxRateToBdt);
    const totals = {
      ...baseTotals,
      dormitoryOptions: d.dormitoryOptions,
      scholarshipTiers: d.scholarshipTiers,
      requiredDocuments: d.requiredDocuments,
      programRequirements: d.programRequirements,
      cscaRequirement: d.cscaRequirement ?? null,
    };

    const createdLead = await prisma.lead.create({
      data: {
        name: cleanName,
        phone: cleanPhone,
        email: d.studentEmail?.trim() || `walkin-${Date.now().toString().slice(-6)}@eduexpressint.com`,
        country: d.country.trim(),
        university: d.universityName.trim(),
        program: d.programName.trim(),
        degree: d.degreeLevel?.trim() || null,
        assessIntake: d.intake.trim(),
        source: 'clearcost_studio_desk',
        leadType: 'clearcost_desk',
        channelType: 'B2C',
        status: 'contacted',
        assignedEmployeeId: actor.employee?.id || null,
        assignedTo: actor.employee?.name || actor.name || null,
        consentTimestamp: now,
        consentPolicyVersion: 'clearcost-desk-2026',
      },
    });

    const publicToken = await ensureLeadPublicToken(createdLead.id);
    const { sheetCode, version } = await generateNextClearCostCode(createdLead.id);

    const createdSheet = await prisma.issuedClearCostSheet.create({
      data: {
        sheetCode,
        version,
        status: 'ISSUED',
        leadId: createdLead.id,
        studentName: createdLead.name,
        leadRef: null,
        universityId,
        universityName: d.universityName.trim(),
        universitySlug: resolvedSlug,
        city: d.city?.trim() || null,
        country: d.country.trim(),
        programName: d.programName.trim(),
        degreeLevel: d.degreeLevel?.trim() || null,
        intake: d.intake.trim(),
        packageTier: pkg.tier,
        packageTitle: pkg.label,
        serviceFeeBdt: pkg.serviceFeeBdt,
        paymentProtectionOption: protectionOption,
        studyCurrency,
        fxRateToBdt,
        fxRateDate: fxRateToBdt ? now.toISOString().slice(0, 10) : null,
        scholarshipTitle: d.scholarshipTitle?.trim() || null,
        scholarshipConfirmed: Boolean(d.scholarshipConfirmed),
        scholarshipNote: d.scholarshipNote?.trim() || null,
        lineItemsJson: JSON.stringify(finalLineItems),
        totalsJson: JSON.stringify(totals),
        notesJson: JSON.stringify(d.notes),
        counselorName,
        counselorRole,
        counselorPhone,
        issuedByUserId: actor.userId,
        issuedAt: now,
        validUntil,
      },
    });

    await logActivityEvent({
      type: 'clearcost_issued',
      actorName: actor.name,
      actorUserId: actor.userId,
      employeeId: actor.employee?.id || null,
      leadId: createdLead.id,
      leadName: createdLead.name,
      toValue: sheetCode,
      details: `Issued Official ClearCost Sheet ${sheetCode} via ClearCost Studio for ${d.universityName} (${d.programName}).`,
    });

    return NextResponse.json(
      {
        leadId: createdLead.id,
        sheet: serializeIssuedClearCost(createdSheet),
        portalUrl: publicToken ? `${SITE_URL}/track/${publicToken}` : null,
      },
      { status: 201, headers: NO_STORE_HEADERS },
    );
  } catch (err) {
    console.error('ClearCost Studio POST error:', err);
    return NextResponse.json(
      { error: 'Failed to generate ClearCost Sheet.' },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
