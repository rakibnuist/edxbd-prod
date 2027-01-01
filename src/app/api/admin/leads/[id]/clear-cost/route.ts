import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { isAdminRole } from '@/lib/auth';
import {
  canAccessApplicationScope,
  canAccessLeadScope,
  isB2BRecord,
  verifyLiveStaffUser,
} from '@/lib/auth-user';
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
} from '@/lib/clear-cost-policy';
import {
  generateNextClearCostCode,
  serializeIssuedClearCost,
} from '@/lib/clear-cost-server';
import { ensureLeadPublicToken, logActivityEvent } from '@/lib/crm-operations';
import { formatFileReference } from '@/lib/application-tracker';
import prisma from '@/lib/prisma';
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

const issueSheetSchema = z.object({
  universityName: z.string().min(2).max(180),
  universitySlug: z.string().max(140).nullable().optional(),
  city: z.string().max(100).nullable().optional(),
  country: z.string().min(2).max(80),
  programName: z.string().min(1).max(180),
  degreeLevel: z.string().max(60).nullable().optional(),
  intake: z.string().min(2).max(80),
  recognitionAuthority: z.string().max(180).nullable().optional(),
  recognitionSourceUrl: z.string().max(300).nullable().optional(),
  packageTier: z.enum(['CHINA_2L', 'EUROPE_1L', 'FREE_UK_MY']).optional(),
  customServiceFeeBdt: z.number().min(0).max(10_000_000).optional(),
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

const voidSheetSchema = z.object({
  sheetCode: z.string().min(4).max(60),
  action: z.enum(['void']),
  reason: z.string().max(200).optional(),
});

async function authorizeLeadAccess(request: NextRequest, leadId: string) {
  const actor = await verifyLiveStaffUser(request);
  if (!actor) {
    return { error: NextResponse.json({ message: 'Unauthorized - Staff access required' }, { status: 403, headers: NO_STORE_HEADERS }) };
  }

  const lead = await prisma.lead.findUnique({
    where: { id: leadId },
    include: {
      assignedEmployee: { select: { id: true, name: true, role: true, phone: true } },
      universityApps: { orderBy: { createdAt: 'desc' }, take: 3 },
    },
  });

  if (!lead) {
    return { error: NextResponse.json({ error: 'Student record not found.' }, { status: 404, headers: NO_STORE_HEADERS }) };
  }

  const isAdmin = isAdminRole(actor.role);
  if (!isAdmin && isB2BRecord(lead)) {
    return { error: NextResponse.json({ error: 'Access denied to B2B record.' }, { status: 403, headers: NO_STORE_HEADERS }) };
  }

  const scopeSubject = { role: actor.role, employee: actor.employee };
  const allowed = lead.isApplication
    ? canAccessApplicationScope(scopeSubject, lead)
    : canAccessLeadScope(scopeSubject, lead);

  if (!allowed) {
    return { error: NextResponse.json({ message: 'Unauthorized - Not assigned to your scope.' }, { status: 403, headers: NO_STORE_HEADERS }) };
  }

  return { actor, lead };
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const auth = await authorizeLeadAccess(request, id);
  if ('error' in auth) return auth.error;
  const { lead } = auth;

  const sheets = await prisma.issuedClearCostSheet.findMany({
    where: { leadId: lead.id },
    orderBy: [{ version: 'desc' }, { createdAt: 'desc' }],
  });

  // Also check if lead's current university exists in catalog to offer quick prefill
  const candidateUniName = (lead.university || lead.universityApps[0]?.university || '').trim();
  let matchedUniversity: {
    id: string;
    name: string;
    slug: string;
    city: string;
    country: string;
    recognitionAuthority: string | null;
    recognitionSourceUrl: string | null;
    tuition: string;
    fees: Array<{ item: string; cost: string; recipient: string | null; refundable: string; notes: string | null }>;
  } | null = null;

  if (candidateUniName) {
    matchedUniversity = await prisma.university.findFirst({
      where: {
        OR: [
          { name: candidateUniName },
          { name: { contains: candidateUniName } },
        ],
      },
      select: {
        id: true,
        name: true,
        slug: true,
        city: true,
        country: true,
        recognitionAuthority: true,
        recognitionSourceUrl: true,
        tuition: true,
        fees: {
          take: 12,
          select: { item: true, cost: true, recipient: true, refundable: true, notes: true },
        },
      },
    });
  }

  return NextResponse.json(
    {
      sheets: sheets.map(serializeIssuedClearCost),
      student: {
        id: lead.id,
        name: lead.name,
        phone: lead.phone,
        country: lead.country || 'China',
        university: candidateUniName || null,
        program: lead.program || lead.universityApps[0]?.program || null,
        degree: lead.degree || lead.assessAcademicLevel || null,
        intake: lead.assessIntake || 'September 2027',
        leadRef: formatFileReference({ leadRef: lead.leadRef, legacyCrmId: lead.legacyCrmId }),
        publicToken: lead.publicToken,
        portalUrl: lead.publicToken ? `${SITE_URL}/track/${lead.publicToken}` : null,
      },
      matchedUniversity,
    },
    { headers: NO_STORE_HEADERS },
  );
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const auth = await authorizeLeadAccess(request, id);
  if ('error' in auth) return auth.error;
  const { actor, lead } = auth;

  try {
    const raw = await request.json();
    const parsed = issueSheetSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid ClearCost sheet data.', details: parsed.error.flatten() },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }

    const data = parsed.data;
    const defaultPkg = resolveDestinationPackage(data.country);
    const tier: ClearCostPackageTier = data.packageTier || defaultPkg.tier;
    const pkg = CLEARCOST_PACKAGES[tier];

    const protectionOption: ClearCostProtectionOption = pkg.supportsProtectionOptions
      ? data.paymentProtectionOption === 'OPTION_B_15K_DEPOSIT'
        ? 'OPTION_B_15K_DEPOSIT'
        : 'OPTION_A_DOCS'
      : 'NONE';

    const effectiveServiceFee =
      typeof data.customServiceFeeBdt === 'number' && isAdminRole(actor.role)
        ? data.customServiceFeeBdt
        : pkg.serviceFeeBdt;

    // Separate non-service lines and append canonical Bucket C service lines
    const nonServiceItems: ClearCostLineItem[] = data.lineItems.filter(
      (item) => item.bucket !== 'eduexpress_service',
    );
    const serviceItems = buildEduExpressServiceLineItems(pkg, protectionOption, effectiveServiceFee);
    const finalLineItems = [...nonServiceItems, ...serviceItems];

    const studyCurrency: ClearCostCurrency = data.studyCurrency || defaultCurrencyForCountry(data.country);
    const fxRateToBdt = data.fxRateToBdt ?? null;
    const now = new Date();
    const validUntil = new Date(now.getTime() + data.validityDays * 24 * 60 * 60 * 1000);
    const baseTotals = calculateSheetTotals(finalLineItems, studyCurrency, fxRateToBdt);
    const totals = {
      ...baseTotals,
      dormitoryOptions: data.dormitoryOptions || [],
      scholarshipTiers: data.scholarshipTiers || [],
      requiredDocuments: data.requiredDocuments || [],
      programRequirements: data.programRequirements || [],
      cscaRequirement: data.cscaRequirement ?? null,
    };

    // Resolve optional university catalog link
    let universityId: string | null = null;
    let resolvedSlug = data.universitySlug || null;
    if (resolvedSlug) {
      const uni = await prisma.university.findUnique({ where: { slug: resolvedSlug }, select: { id: true, slug: true } });
      if (uni) {
        universityId = uni.id;
        resolvedSlug = uni.slug;
      }
    } else {
      const uni = await prisma.university.findFirst({
        where: { name: data.universityName.trim() },
        select: { id: true, slug: true },
      });
      if (uni) {
        universityId = uni.id;
        resolvedSlug = uni.slug;
      }
    }

    const { sheetCode, version } = await generateNextClearCostCode(lead.id);
    const counselorName = lead.assignedEmployee?.name || actor.name || 'EduExpress Admissions Desk';
    const counselorRole = lead.assignedEmployee?.role || 'Admissions Counselor';
    const counselorPhone = lead.assignedEmployee?.phone || '+880 1983-333566';
    const formattedRef = formatFileReference({ leadRef: lead.leadRef, legacyCrmId: lead.legacyCrmId });
    const leadRef = formattedRef === '—' ? null : formattedRef;

    // Ensure student has a live tracking portal token so they can review & acknowledge immediately
    const publicToken = await ensureLeadPublicToken(lead.id);

    // Supersede any previously active ISSUED sheets for this student and create the new version
    const created = await prisma.$transaction(async (tx) => {
      await tx.issuedClearCostSheet.updateMany({
        where: { leadId: lead.id, status: 'ISSUED' },
        data: { status: 'SUPERSEDED' },
      });

      return tx.issuedClearCostSheet.create({
        data: {
          sheetCode,
          version,
          status: 'ISSUED',
          leadId: lead.id,
          studentName: lead.name,
          leadRef,
          universityId,
          universityName: data.universityName.trim(),
          universitySlug: resolvedSlug,
          city: data.city?.trim() || null,
          country: data.country.trim(),
          programName: data.programName.trim(),
          degreeLevel: data.degreeLevel?.trim() || null,
          intake: data.intake.trim(),
          recognitionAuthority: data.recognitionAuthority?.trim() || null,
          recognitionSourceUrl: data.recognitionSourceUrl?.trim() || null,
          packageTier: pkg.tier,
          packageTitle: pkg.label,
          serviceFeeBdt: effectiveServiceFee,
          paymentProtectionOption: protectionOption,
          studyCurrency,
          fxRateToBdt,
          fxRateDate: fxRateToBdt ? now.toISOString().slice(0, 10) : null,
          scholarshipTitle: data.scholarshipTitle?.trim() || null,
          scholarshipConfirmed: Boolean(data.scholarshipConfirmed),
          scholarshipNote: data.scholarshipNote?.trim() || null,
          lineItemsJson: JSON.stringify(finalLineItems),
          totalsJson: JSON.stringify(totals),
          notesJson: JSON.stringify(data.notes || []),
          counselorName,
          counselorRole,
          counselorPhone,
          issuedByUserId: actor.userId,
          issuedAt: now,
          validUntil,
        },
      });
    });

    await logActivityEvent({
      type: 'clearcost_issued',
      actorName: actor.name,
      actorUserId: actor.userId,
      employeeId: actor.employee?.id || lead.assignedEmployeeId || null,
      leadId: lead.id,
      leadName: lead.name,
      toValue: sheetCode,
      details: `Issued Official ClearCost Sheet ${sheetCode} for ${data.universityName} (${data.programName}) · ${pkg.label}.`,
    });

    const serialized = serializeIssuedClearCost(created);
    return NextResponse.json(
      {
        sheet: serialized,
        portalUrl: publicToken ? `${SITE_URL}/track/${publicToken}` : null,
      },
      { status: 201, headers: NO_STORE_HEADERS },
    );
  } catch (err) {
    console.error('Issue ClearCost Sheet error:', err);
    return NextResponse.json(
      { error: 'Failed to issue ClearCost Sheet.' },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const auth = await authorizeLeadAccess(request, id);
  if ('error' in auth) return auth.error;
  const { actor, lead } = auth;

  try {
    const raw = await request.json();
    const parsed = voidSheetSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid request.' }, { status: 400, headers: NO_STORE_HEADERS });
    }

    const existing = await prisma.issuedClearCostSheet.findFirst({
      where: { leadId: lead.id, sheetCode: parsed.data.sheetCode },
    });
    if (!existing) {
      return NextResponse.json({ error: 'ClearCost Sheet not found.' }, { status: 404, headers: NO_STORE_HEADERS });
    }
    if (existing.status === 'ACKNOWLEDGED' && !isAdminRole(actor.role)) {
      return NextResponse.json(
        { error: 'Only an administrator can void an already-acknowledged ClearCost Sheet.' },
        { status: 403, headers: NO_STORE_HEADERS },
      );
    }

    const updated = await prisma.issuedClearCostSheet.update({
      where: { id: existing.id },
      data: { status: 'VOID' },
    });

    await logActivityEvent({
      type: 'clearcost_voided',
      actorName: actor.name,
      actorUserId: actor.userId,
      employeeId: actor.employee?.id || lead.assignedEmployeeId || null,
      leadId: lead.id,
      leadName: lead.name,
      fromValue: existing.status,
      toValue: 'VOID',
      details: `Voided ClearCost Sheet ${existing.sheetCode}${parsed.data.reason ? `: ${parsed.data.reason}` : '.'}`,
    });

    return NextResponse.json({ sheet: serializeIssuedClearCost(updated) }, { headers: NO_STORE_HEADERS });
  } catch {
    return NextResponse.json({ error: 'Could not update ClearCost Sheet.' }, { status: 500, headers: NO_STORE_HEADERS });
  }
}
