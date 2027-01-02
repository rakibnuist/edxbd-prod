import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { checkRateLimit, rateLimitExceeded } from '@/lib/rate-limit';
import {
  defaultCurrencyForCountry,
  resolveDestinationPackage,
  type ClearCostCurrency,
  type ClearCostLineItem,
  type ClearCostProtectionOption,
  type ClearCostSheetDocument,
} from '@/lib/clear-cost-policy';
import { buildClearCostComparisonPdf, buildClearCostPdf } from '@/lib/clear-cost-pdf';
import { SITE_URL } from '@/lib/site-urls';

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
  notes: z.string().max(240).optional(),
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

const universityPreviewSchema = z.object({
  kind: z.literal('university').default('university'),
  studentName: z.string().max(120).optional(),
  universityName: z.string().min(2).max(180),
  universitySlug: z.string().min(1).max(140).optional(),
  city: z.string().max(100).optional(),
  country: z.string().min(2).max(80),
  programName: z.string().min(1).max(180),
  degreeLevel: z.string().max(60).optional(),
  intake: z.string().max(80).default('Next Available Intake'),
  recognitionAuthority: z.string().max(160).optional(),
  dataVerifiedDate: z.string().max(40).optional(),
  scholarshipTitle: z.string().max(180).optional(),
  scholarshipNote: z.string().max(260).optional(),
  studyCurrency: currencyEnum.optional(),
  fxRateToBdt: z.number().positive().max(10_000).nullable().optional(),
  paymentProtectionOption: z.enum(['OPTION_A_DOCS', 'OPTION_B_15K_DEPOSIT', 'NONE']).optional(),
  lineItems: z.array(lineItemSchema).max(30),
  dormitoryOptions: z.array(dormitoryOptionSchema).max(6).optional(),
  scholarshipTiers: z.array(scholarshipTierSchema).max(8).optional(),
  requiredDocuments: z.array(z.string().max(260)).max(20).optional(),
  programRequirements: z.array(z.string().max(260)).max(15).optional(),
  cscaRequirement: z.string().max(400).nullable().optional(),
  notes: z.array(z.string().max(260)).max(6).optional(),
});

const comparisonPreviewSchema = z.object({
  kind: z.literal('comparison'),
  bdtRate: z.number().positive().max(10_000).nullable().optional(),
  compareUrl: z.string().max(500).optional(),
  programs: z
    .array(
      z.object({
        universityName: z.string().min(1).max(180),
        universitySlug: z.string().min(1).max(140),
        city: z.string().max(100),
        country: z.string().max(80).default('China'),
        programName: z.string().min(1).max(180),
        level: z.string().max(60),
        tuitionLabel: z.string().max(120),
        fees: z.array(z.object({ label: z.string().max(100), value: z.string().max(160) })).max(15),
        firstYearTotalCny: z.number().min(0).max(1_000_000_000).nullable(),
        partialCny: z.number().min(0).max(1_000_000_000).default(0),
        unclearItems: z.array(z.string().max(80)).max(10).default([]),
        missingItems: z.array(z.string().max(80)).max(10).default([]),
      }),
    )
    .min(1)
    .max(3),
});

const requestSchema = z.union([comparisonPreviewSchema, universityPreviewSchema]);

function slugifyFilename(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 54);
}

export async function POST(request: NextRequest) {
  const rateLimit = await checkRateLimit(request, {
    name: 'clearcost-preview-pdf',
    maxRequests: 45,
    windowMs: 15 * 60 * 1000,
    persistent: false,
  });
  if (!rateLimit.allowed) return rateLimitExceeded(rateLimit);

  try {
    const raw = await request.json();
    const parsed = requestSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid ClearCost sheet payload.', details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    if (parsed.data.kind === 'comparison') {
      const compareUrl =
        parsed.data.compareUrl && parsed.data.compareUrl.startsWith(SITE_URL)
          ? parsed.data.compareUrl
          : `${SITE_URL}/compare-costs`;
      const pdfBytes = await buildClearCostComparisonPdf({
        programs: parsed.data.programs,
        bdtRate: parsed.data.bdtRate ?? null,
        compareUrl,
      });
      return new NextResponse(Buffer.from(pdfBytes), {
        status: 200,
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': 'attachment; filename="EduExpress-ClearCost-Comparison.pdf"',
          'Cache-Control': 'no-store',
        },
      });
    }

    const input = parsed.data;
    // Always enforce EduExpress service fee server-side from canonical destination policy
    const pkg = resolveDestinationPackage(input.country);
    const protectionOption: ClearCostProtectionOption = pkg.supportsProtectionOptions
      ? input.paymentProtectionOption === 'OPTION_B_15K_DEPOSIT'
        ? 'OPTION_B_15K_DEPOSIT'
        : 'OPTION_A_DOCS'
      : 'NONE';

    // Strip any EduExpress service-fee rows and scholarship waiver deductions on public web previews:
    // the Instant 1-Page Web Guide presents pure university & program costs with full EduExpress branding
    // & services, while EduExpress package fee schedules & GPA-matched net payable belong to the 2-Page
    // Official Counselor-Issued ClearCost Dossier.
    const universityOnlyItems: ClearCostLineItem[] = input.lineItems.filter(
      (item) =>
        item.bucket !== 'eduexpress_service' &&
        !(item.isDeduction && (item.id === 'schol-waiver-deduction' || /scholarship/i.test(item.item))),
    );
    const studyCurrency: ClearCostCurrency = input.studyCurrency || defaultCurrencyForCountry(input.country);

    const nowIso = new Date().toISOString();
    const dateStamp = nowIso.slice(0, 10).replace(/-/g, '');
    const doc: ClearCostSheetDocument = {
      mode: 'public_preview',
      status: 'PREVIEW',
      sheetCode: `CCS-UNI-${dateStamp}`,
      version: 1,
      issuedAt: nowIso,
      validUntil: null,
      verifyUrl: input.universitySlug
        ? `${SITE_URL}/universities/${encodeURIComponent(input.universitySlug)}#clear-cost`
        : `${SITE_URL}/universities`,
      studentName: input.studentName?.trim() || null,
      leadRef: null,
      universityName: input.universityName,
      universitySlug: input.universitySlug || null,
      city: input.city || null,
      country: input.country,
      programName: input.programName,
      degreeLevel: input.degreeLevel || null,
      intake: input.intake || 'Next Available Intake',
      recognitionAuthority: input.recognitionAuthority || null,
      dataVerifiedDate: input.dataVerifiedDate || null,
      scholarshipTitle: input.scholarshipTitle || null,
      scholarshipConfirmed: false,
      scholarshipNote: input.scholarshipNote || null,
      packageTier: pkg.tier,
      packageTitle: pkg.label,
      serviceFeeBdt: 0,
      paymentProtectionOption: protectionOption,
      studyCurrency,
      fxRateToBdt: input.fxRateToBdt ?? null,
      fxRateDate: input.fxRateToBdt ? nowIso.slice(0, 10) : null,
      lineItems: universityOnlyItems,
      dormitoryOptions: input.dormitoryOptions || [],
      scholarshipTiers: input.scholarshipTiers || [],
      requiredDocuments: input.requiredDocuments || [],
      programRequirements: input.programRequirements || [],
      cscaRequirement: input.cscaRequirement ?? null,
      notes: input.notes || [],
      counselorName: 'Dhanmondi Admissions Desk',
      counselorRole: 'EduExpress International',
      counselorPhone: '+880 1983-333566',
      acknowledgment: null,
    };

    const pdfBytes = await buildClearCostPdf(doc);
    const filename = `ClearCost-${slugifyFilename(input.universitySlug || input.universityName)}-${slugifyFilename(input.programName)}.pdf`;

    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    console.error('ClearCost preview PDF error:', err);
    return NextResponse.json({ error: 'Could not generate ClearCost PDF.' }, { status: 500 });
  }
}
