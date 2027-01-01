export type ClearCostPackageTier = 'CHINA_2L' | 'EUROPE_1L' | 'FREE_UK_MY';

export type ClearCostProtectionOption = 'OPTION_A_DOCS' | 'OPTION_B_15K_DEPOSIT' | 'NONE';

export type ClearCostBucket = 'pre_departure_third_party' | 'host_country_university' | 'eduexpress_service';

export type ClearCostDueStage = 'at_application' | 'after_offer' | 'post_visa' | 'on_arrival';

export type ClearCostRefundStatus =
  | 'non_refundable'
  | 'conditional_university'
  | 'refundable_deductible'
  | 'bdt_zero_pre_visa'
  | 'free_service';

export type ClearCostCurrency = 'CNY' | 'MYR' | 'GBP' | 'EUR' | 'USD' | 'BDT' | 'KRW' | 'THB';

export type ClearCostSheetMode = 'public_preview' | 'official_issued';

export type ClearCostSheetStatus = 'PREVIEW' | 'ISSUED' | 'ACKNOWLEDGED' | 'SUPERSEDED' | 'EXPIRED' | 'VOID';

export interface ClearCostPackageSpec {
  tier: ClearCostPackageTier;
  label: string;
  shortLabel: string;
  destinations: readonly string[];
  fileOpeningFeeBdt: 0;
  preVisaServiceFeeBdt: 0;
  serviceFeeBdt: number;
  priceLabel: string;
  paymentTiming: string;
  refundStatus: ClearCostRefundStatus;
  summary: string;
  includedItems: readonly string[];
  excludedItems: readonly string[];
  supportsProtectionOptions: boolean;
  defaultProtectionOption: ClearCostProtectionOption;
  complianceNote: string;
}

export interface ClearCostLineItem {
  id: string;
  bucket: ClearCostBucket;
  item: string;
  amount: number | null;
  currency: ClearCostCurrency;
  displayAmount?: string;
  recipient: string;
  dueStage: ClearCostDueStage;
  dueLabel?: string;
  refundStatus: ClearCostRefundStatus;
  notes?: string;
  isDeduction?: boolean;
  optional?: boolean;
}

export interface ClearCostStageSummary {
  stage: ClearCostDueStage;
  label: string;
  totalsByCurrency: Partial<Record<ClearCostCurrency, number>>;
  bdtEquivalent: number | null;
  hasUnpricedItems: boolean;
}

export interface ClearCostDormitoryOption {
  label: string; // e.g. '4-Bed Shared (Lowest - Calculated)', '2-Bed Twin Room', '1-Bed Single Room'
  amount: number | null;
  currency: ClearCostCurrency;
  periodLabel?: string; // e.g. '/ Year'
  displayAmount?: string;
  isCalculatedLowest?: boolean;
}

export interface ClearCostScholarshipTier {
  category: string; // e.g. 'Type A', 'Type B', 'Type C'
  title?: string;
  tuitionCoverage: string; // e.g. '100% Tuition Waiver'
  dormCoverage?: string; // e.g. 'Free Dormitory' | 'Self-paid'
  insuranceCoverage?: string; // e.g. 'Covered' | 'Self-paid'
  stipend?: string | null; // e.g. 'CNY 1,500 / Month' — highlighted when present
  netFirstYearUniversityCost: number | null;
  currency: ClearCostCurrency;
  notes?: string;
  renewalCondition?: string; // Specific university condition to continue/renew scholarship from Year 2+
  defaultApplied?: boolean; // Automatically applied to Year-1 payable fees (e.g. NJUPT 1st-Year 100% Tuition Free)
}

export interface ClearCostTotals {
  byBucket: Record<ClearCostBucket, Partial<Record<ClearCostCurrency, number>>>;
  byStage: ClearCostStageSummary[];
  grandTotalsByCurrency: Partial<Record<ClearCostCurrency, number>>;
  grandTotalBdtEquivalent: number | null;
  unpricedItems: string[];
  dormitoryOptions?: ClearCostDormitoryOption[];
  scholarshipTiers?: ClearCostScholarshipTier[];
  requiredDocuments?: string[];
  programRequirements?: string[];
  cscaRequirement?: string | null;
}

export interface ClearCostAcknowledgment {
  acknowledgedAt: string;
  acknowledgedByName: string;
  acknowledgedRelation: string;
  signatureDataUrl?: string | null;
  acknowledgedIp?: string | null;
}

export interface ClearCostSheetDocument {
  mode: ClearCostSheetMode;
  status: ClearCostSheetStatus;
  sheetCode: string;
  version: number;
  issuedAt: string;
  validUntil?: string | null;
  verifyUrl: string;

  // Student / Applicant dossier
  studentName?: string | null;
  leadRef?: string | null;

  // Institution & Program
  universityName: string;
  universitySlug?: string | null;
  city?: string | null;
  country: string;
  programName: string;
  degreeLevel?: string | null;
  intake: string;
  recognitionAuthority?: string | null;
  recognitionSourceUrl?: string | null;
  dataVerifiedDate?: string | null;

  // Scholarship context
  scholarshipTitle?: string | null;
  scholarshipConfirmed?: boolean;
  scholarshipNote?: string | null;

  // Package & FX
  packageTier: ClearCostPackageTier;
  packageTitle: string;
  serviceFeeBdt: number;
  paymentProtectionOption: ClearCostProtectionOption;
  studyCurrency: ClearCostCurrency;
  fxRateToBdt?: number | null;
  fxRateDate?: string | null;

  // Line items, room tiers, scholarship categories, program documents & notes
  lineItems: ClearCostLineItem[];
  dormitoryOptions?: ClearCostDormitoryOption[];
  scholarshipTiers?: ClearCostScholarshipTier[];
  requiredDocuments?: string[];
  programRequirements?: string[];
  cscaRequirement?: string | null;
  notes?: string[];

  // Counselor / Issuer
  counselorName: string;
  counselorRole?: string | null;
  counselorPhone?: string | null;

  // Acknowledgment (official sheets)
  acknowledgment?: ClearCostAcknowledgment | null;
}

export interface ClearCostComparisonProgramInput {
  universityName: string;
  universitySlug: string;
  city: string;
  country: string;
  programName: string;
  level: string;
  tuitionLabel: string;
  fees: Array<{ label: string; value: string }>;
  firstYearTotalCny: number | null;
  partialCny: number;
  unclearItems: string[];
  missingItems: string[];
}

export interface SerializedIssuedClearCost {
  id: string;
  sheetCode: string;
  version: number;
  status: ClearCostSheetStatus;
  rawStatus: string;
  leadId: string;
  studentName: string;
  leadRef: string | null;
  universityId: string | null;
  universityName: string;
  universitySlug: string | null;
  city: string | null;
  country: string;
  programName: string;
  degreeLevel: string | null;
  intake: string;
  recognitionAuthority: string | null;
  recognitionSourceUrl: string | null;
  packageTier: ClearCostPackageTier;
  packageTitle: string;
  serviceFeeBdt: number;
  paymentProtectionOption: ClearCostProtectionOption;
  studyCurrency: ClearCostCurrency;
  fxRateToBdt: number | null;
  fxRateDate: string | null;
  scholarshipTitle: string | null;
  scholarshipConfirmed: boolean;
  scholarshipNote: string | null;
  lineItems: ClearCostLineItem[];
  dormitoryOptions?: ClearCostDormitoryOption[];
  scholarshipTiers?: ClearCostScholarshipTier[];
  requiredDocuments?: string[];
  programRequirements?: string[];
  cscaRequirement?: string | null;
  totals: ClearCostTotals;
  notes: string[];
  counselorName: string;
  counselorRole: string | null;
  counselorPhone: string | null;
  issuedAt: string;
  validUntil: string;
  acknowledgedAt: string | null;
  acknowledgedByName: string | null;
  acknowledgedRelation: string | null;
  hasSignature: boolean;
  verifyUrl: string;
  pdfUrl: string;
}

export const CLEARCOST_OFFICE = {
  legalName: 'EduExpress International',
  tagline: 'Study Abroad, With the Costs in Writing',
  brandPromise: 'Better Education. Clear Costs. Written Proof.',
  address: 'Evergreen Latif, House 12/1, Road 4/A (Ground Floor), Dhanmondi, Dhaka 1209, Bangladesh',
  phonePrimary: '+880 1983-333566',
  phoneSecondary: '+880 1329-663505',
  email: 'info@eduexpressint.com',
  website: 'https://eduexpressint.com',
  hours: 'Saturday - Thursday, 11:00 AM - 6:00 PM (Friday Closed)',
} as const;

export const CLEARCOST_COMPLAINT_SLA =
  'Written acknowledgment within 2 working days; formal written resolution within 10 working days via info@eduexpressint.com or +880 1983-333566.';

export const CLEARCOST_MANDATORY_DISCLAIMER =
  'EduExpress International provides admission and visa-application guidance under written service terms. Final admission, scholarship award, and visa issuance decisions rest solely with the respective universities and official embassy authorities.';

export const CLEARCOST_PACKAGES: Record<ClearCostPackageTier, ClearCostPackageSpec> = {
  CHINA_2L: {
    tier: 'CHINA_2L',
    label: 'Payment After Visa Package (China)',
    shortLabel: 'BDT 200,000 (After Visa)',
    destinations: ['China'],
    fileOpeningFeeBdt: 0,
    preVisaServiceFeeBdt: 0,
    serviceFeeBdt: 200_000,
    priceLabel: 'BDT 200,000 (2 Lakh)',
    paymentTiming: '100% After China Visa Approval',
    refundStatus: 'bdt_zero_pre_visa',
    summary:
      'BDT 0 file-opening charge and BDT 0 EduExpress service fee before China visa approval. The BDT 200,000 complete support package is payable strictly after your China student visa is approved.',
    includedItems: [
      'One University Application Fee (students can select additional universities and pay extra application fees separately — from our side we already choose a safe option)',
      'Profile fit audit & MOE-verified university shortlisting',
      'Admission application filing & scholarship guidance',
      'Admission Notice & JW201/JW202 processing coordination',
      'China student visa processing',
      'Embassy visa fee',
      'Medical checkup in Bangladesh (pre-departure)',
      'Pre-departure briefing & one-way Dhaka-China air ticket',
      'Airport pickup in China for admitted students',
    ],
    excludedItems: [
      'Direct university application (additional universities beyond the 1 included safe option), registration, tuition deposit, or seat deposits (where charged by the university)',
      'University tuition, campus dormitory, insurance, in-China medical check & residence permit in China',
      'Document translation, notarization, attestation & courier (only where required by select universities, e.g., Guangdong Province)',
    ],
    supportsProtectionOptions: true,
    defaultProtectionOption: 'OPTION_A_DOCS',
    complianceNote:
      'No EduExpress service fee before China visa approval. University and third-party official fees required earlier are paid to the stated recipient and itemized in writing before the student proceeds.',
  },
  EUROPE_1L: {
    tier: 'EUROPE_1L',
    label: 'Europe & North Cyprus Post-Visa Package',
    shortLabel: 'BDT 100,000 (After Visa)',
    destinations: [
      'Hungary',
      'Finland',
      'Malta',
      'Cyprus',
      'North Cyprus',
      'Northern Cyprus',
      'Georgia',
      'Greece',
      'Croatia',
      'South Korea',
      'Thailand',
    ],
    fileOpeningFeeBdt: 0,
    preVisaServiceFeeBdt: 0,
    serviceFeeBdt: 100_000,
    priceLabel: 'BDT 100,000 (1 Lakh)',
    paymentTiming: '100% After Visa / Entry Permit Approval',
    refundStatus: 'bdt_zero_pre_visa',
    summary:
      'BDT 0 file-opening charge and BDT 0 EduExpress service fee before visa approval. The BDT 100,000 consultancy service fee for Europe and North Cyprus is payable strictly after your student visa or entry permit is issued.',
    includedItems: [
      'Profile fit audit & accredited university shortlisting',
      'Direct university admission application & scholarship guidance',
      'Bangladesh Bank Student File & financial documentation guidance',
      'Embassy / VFS / residence permit file preparation & interview prep',
      'Pre-departure orientation & arrival checklist',
    ],
    excludedItems: [
      'Direct university application fees, tuition deposits & tuition wire transfers',
      'Embassy, consular, VFS Global, biometric & residence permit fees',
      'Document translation, MoFA/Ministry attestation, health insurance, medical & air ticket',
    ],
    supportsProtectionOptions: false,
    defaultProtectionOption: 'NONE',
    complianceNote:
      'Zero file-opening fee and zero EduExpress service charge if the visa is refused. All statutory university, consular, and attestation costs are paid directly to the respective official authorities.',
  },
  FREE_UK_MY: {
    tier: 'FREE_UK_MY',
    label: 'Free Consultancy (UK & Malaysia)',
    shortLabel: 'BDT 0 (Free Consultancy)',
    destinations: ['United Kingdom', 'UK', 'Malaysia'],
    fileOpeningFeeBdt: 0,
    preVisaServiceFeeBdt: 0,
    serviceFeeBdt: 0,
    priceLabel: 'BDT 0 (Free Consultancy)',
    paymentTiming: 'No EduExpress Service Charge',
    refundStatus: 'free_service',
    summary:
      'BDT 0 file-opening charge and BDT 0 EduExpress consultancy service fee for the United Kingdom and Malaysia—before and after visa approval.',
    includedItems: [
      'Profile fit audit & accredited university shortlisting',
      'Full university admission application & offer/CAS processing',
      'Scholarship & bursary guidance',
      'UKVI Student Visa / EMGS eVAL & SEV filing guidance',
      'Bangladesh Bank Student File & pre-departure briefing',
    ],
    excludedItems: [
      'Direct university tuition, CAS deposit, or registration fees paid to the university',
      'UKVI visa fee, Immigration Health Surcharge (IHS), & IOM TB test (UK)',
      'EMGS Student Pass, eVAL, medical screening, & SEV fees (Malaysia)',
      'Document attestation, accommodation, & air ticket',
    ],
    supportsProtectionOptions: false,
    defaultProtectionOption: 'NONE',
    complianceNote:
      'EduExpress charges BDT 0 agency service fee for UK and Malaysia student placements. Students pay all tuition and statutory government charges directly to the university and official immigration portals.',
  },
};

export const PROTECTION_OPTION_LABELS: Record<ClearCostProtectionOption, { title: string; detail: string }> = {
  OPTION_A_DOCS: {
    title: 'Option A — Zero Upfront Deposit (Document Security)',
    detail:
      'BDT 0 upfront deposit. Student submits original academic documents and original passport with a signed EduExpress custody receipt until visa issuance.',
  },
  OPTION_B_15K_DEPOSIT: {
    title: 'Option B — BDT 15,000 Refundable / Deductible Security Deposit',
    detail:
      'Student retains all original documents. BDT 15,000 refundable deposit is credited toward the BDT 200,000 package after visa approval (refunded unconditionally if visa is not secured).',
  },
  NONE: {
    title: 'Standard Post-Visa / Zero Upfront Terms',
    detail: 'No upfront file-opening deposit required by EduExpress International.',
  },
};

export const BUCKET_LABELS: Record<ClearCostBucket, { code: string; title: string; subtitle: string }> = {
  pre_departure_third_party: {
    code: 'BUCKET A',
    title: 'Before Departure — University Pre-Visa & Official Third-Party Fees',
    subtitle: 'Paid directly to universities, embassies, clinics, or authorized third parties.',
  },
  host_country_university: {
    code: 'BUCKET B',
    title: 'Host Country / Campus Arrival — Tuition, Housing & Statutory Costs',
    subtitle: 'Paid directly to the university or host-country authorities upon registration.',
  },
  eduexpress_service: {
    code: 'BUCKET C',
    title: 'EduExpress International — Consultancy Service Fee & Payment Protection',
    subtitle: 'Strictly separated from university and third-party official charges.',
  },
};

export const DUE_STAGE_LABELS: Record<ClearCostDueStage, { order: number; short: string; label: string }> = {
  at_application: { order: 1, short: 'Stage 1: Application', label: 'At Application' },
  after_offer: { order: 2, short: 'Stage 2: After Offer', label: 'After Offer / Pre-Visa' },
  post_visa: { order: 3, short: 'Stage 3: Post-Visa', label: 'After Visa Approval' },
  on_arrival: { order: 4, short: 'Stage 4: Arrival', label: 'On Campus Arrival' },
};

export const REFUND_STATUS_LABELS: Record<ClearCostRefundStatus, string> = {
  non_refundable: 'Non-refundable',
  conditional_university: 'Per university refund policy',
  refundable_deductible: 'Refundable / Deductible',
  bdt_zero_pre_visa: 'BDT 0 if visa refused',
  free_service: 'BDT 0 (Free)',
};

export const DEFAULT_REFERENCE_FX_BDT: Record<ClearCostCurrency, number> = {
  CNY: 17.5,
  MYR: 28.5,
  GBP: 158,
  EUR: 135,
  USD: 122,
  KRW: 0.09,
  THB: 3.7,
  BDT: 1,
};

export function normalizeCountryKey(country: string | null | undefined): string {
  return (country || '').trim().toLowerCase();
}

export function resolveDestinationPackage(country: string | null | undefined): ClearCostPackageSpec {
  const key = normalizeCountryKey(country);
  if (key === 'china' || key.includes('china')) {
    return CLEARCOST_PACKAGES.CHINA_2L;
  }
  if (
    key === 'uk' ||
    key === 'u.k.' ||
    key === 'united kingdom' ||
    key === 'britain' ||
    key === 'great britain' ||
    key === 'england' ||
    key === 'scotland' ||
    key === 'malaysia'
  ) {
    return CLEARCOST_PACKAGES.FREE_UK_MY;
  }
  return CLEARCOST_PACKAGES.EUROPE_1L;
}

export function defaultCurrencyForCountry(country: string | null | undefined): ClearCostCurrency {
  const key = normalizeCountryKey(country);
  if (key.includes('china')) return 'CNY';
  if (key.includes('malaysia')) return 'MYR';
  if (key === 'uk' || key.includes('united kingdom') || key.includes('britain')) return 'GBP';
  if (
    key.includes('hungary') ||
    key.includes('finland') ||
    key.includes('malta') ||
    key.includes('cyprus') ||
    key.includes('greece') ||
    key.includes('croatia') ||
    key.includes('germany') ||
    key.includes('italy') ||
    key.includes('france') ||
    key.includes('europe')
  ) {
    return 'EUR';
  }
  if (key.includes('korea')) return 'KRW';
  if (key.includes('thailand')) return 'THB';
  return 'USD';
}

export function formatMoney(amount: number, currency: ClearCostCurrency): string {
  const formatted = new Intl.NumberFormat('en-US', {
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(Math.abs(amount));
  const prefix = amount < 0 ? '-' : '';
  return `${prefix}${currency} ${formatted}`;
}

export function formatCurrencyMap(totals: Partial<Record<ClearCostCurrency, number>>): string {
  const entries = (Object.entries(totals) as Array<[ClearCostCurrency, number]>)
    .filter(([, value]) => typeof value === 'number' && Number.isFinite(value) && value !== 0);
  if (entries.length === 0) return 'BDT 0';
  return entries.map(([currency, value]) => formatMoney(value, currency)).join(' + ');
}

export function calculateSheetTotals(
  lineItems: ClearCostLineItem[],
  studyCurrency: ClearCostCurrency,
  fxRateToBdt?: number | null,
): ClearCostTotals {
  const byBucket: Record<ClearCostBucket, Partial<Record<ClearCostCurrency, number>>> = {
    pre_departure_third_party: {},
    host_country_university: {},
    eduexpress_service: {},
  };
  const stageMaps: Record<
    ClearCostDueStage,
    { totals: Partial<Record<ClearCostCurrency, number>>; hasUnpriced: boolean }
  > = {
    at_application: { totals: {}, hasUnpriced: false },
    after_offer: { totals: {}, hasUnpriced: false },
    post_visa: { totals: {}, hasUnpriced: false },
    on_arrival: { totals: {}, hasUnpriced: false },
  };
  const grandTotalsByCurrency: Partial<Record<ClearCostCurrency, number>> = {};
  const unpricedItems: string[] = [];

  for (const item of lineItems) {
    if (item.optional && (item.amount === null || item.amount === 0)) continue;
    if (item.amount === null || !Number.isFinite(item.amount)) {
      if (!item.optional) {
        unpricedItems.push(item.item);
        stageMaps[item.dueStage].hasUnpriced = true;
      }
      continue;
    }

    const signedAmount = item.isDeduction ? -Math.abs(item.amount) : item.amount;
    byBucket[item.bucket][item.currency] = (byBucket[item.bucket][item.currency] || 0) + signedAmount;
    stageMaps[item.dueStage].totals[item.currency] =
      (stageMaps[item.dueStage].totals[item.currency] || 0) + signedAmount;
    grandTotalsByCurrency[item.currency] = (grandTotalsByCurrency[item.currency] || 0) + signedAmount;
  }

  const convertMapToBdt = (totals: Partial<Record<ClearCostCurrency, number>>): number | null => {
    const entries = Object.entries(totals) as Array<[ClearCostCurrency, number]>;
    if (entries.length === 0) return 0;
    let sumBdt = 0;
    for (const [currency, amount] of entries) {
      if (currency === 'BDT') {
        sumBdt += amount;
      } else if (currency === studyCurrency && fxRateToBdt && fxRateToBdt > 0) {
        sumBdt += amount * fxRateToBdt;
      } else {
        return null;
      }
    }
    return Math.round(sumBdt);
  };

  const stagesOrder: ClearCostDueStage[] = ['at_application', 'after_offer', 'post_visa', 'on_arrival'];
  const byStage: ClearCostStageSummary[] = stagesOrder.map((stage) => ({
    stage,
    label: DUE_STAGE_LABELS[stage].short,
    totalsByCurrency: stageMaps[stage].totals,
    bdtEquivalent: convertMapToBdt(stageMaps[stage].totals),
    hasUnpricedItems: stageMaps[stage].hasUnpriced,
  }));

  return {
    byBucket,
    byStage,
    grandTotalsByCurrency,
    grandTotalBdtEquivalent: convertMapToBdt(grandTotalsByCurrency),
    unpricedItems,
  };
}

export function buildEduExpressServiceLineItems(
  pkg: ClearCostPackageSpec,
  protectionOption: ClearCostProtectionOption = pkg.defaultProtectionOption,
  customServiceFeeBdt?: number,
): ClearCostLineItem[] {
  const effectiveFee =
    typeof customServiceFeeBdt === 'number' && Number.isFinite(customServiceFeeBdt) && customServiceFeeBdt >= 0
      ? customServiceFeeBdt
      : pkg.serviceFeeBdt;

  const items: ClearCostLineItem[] = [
    {
      id: 'ee-file-opening',
      bucket: 'eduexpress_service',
      item: 'EduExpress File-Opening & Fit Assessment',
      amount: 0,
      currency: 'BDT',
      recipient: 'EduExpress International',
      dueStage: 'at_application',
      dueLabel: 'At File Opening',
      refundStatus: 'free_service',
      notes: 'Zero upfront file-opening charge across all destinations.',
    },
  ];

  if (pkg.tier === 'CHINA_2L' && protectionOption === 'OPTION_B_15K_DEPOSIT') {
    items.push({
      id: 'ee-security-deposit',
      bucket: 'eduexpress_service',
      item: 'Option B Refundable Security Deposit (Retain Originals)',
      amount: 15_000,
      currency: 'BDT',
      recipient: 'EduExpress International',
      dueStage: 'at_application',
      dueLabel: 'At File Opening (Deducted Later)',
      refundStatus: 'refundable_deductible',
      notes: '100% credited toward the BDT 200,000 package after visa approval, or refunded if visa is not secured.',
    });
    items.push({
      id: 'ee-package-balance',
      bucket: 'eduexpress_service',
      item: `${pkg.label} (Net Balance After Deposit Credit)`,
      amount: Math.max(0, effectiveFee - 15_000),
      currency: 'BDT',
      recipient: 'EduExpress International',
      dueStage: 'post_visa',
      dueLabel: '100% After Visa Approval',
      refundStatus: 'bdt_zero_pre_visa',
      notes: 'Total package BDT 200,000 less BDT 15,000 Option B deposit.',
    });
  } else if (pkg.tier === 'FREE_UK_MY' && effectiveFee === 0) {
    items.push({
      id: 'ee-free-service',
      bucket: 'eduexpress_service',
      item: `${pkg.label}`,
      amount: 0,
      currency: 'BDT',
      recipient: 'EduExpress International',
      dueStage: 'post_visa',
      dueLabel: 'No Service Charge',
      refundStatus: 'free_service',
      notes: '100% free consultancy for UK and Malaysia admission & visa guidance.',
    });
  } else {
    items.push({
      id: 'ee-service-package',
      bucket: 'eduexpress_service',
      item: pkg.label,
      amount: effectiveFee,
      currency: 'BDT',
      recipient: 'EduExpress International',
      dueStage: 'post_visa',
      dueLabel: pkg.paymentTiming,
      refundStatus: 'bdt_zero_pre_visa',
      notes:
        pkg.tier === 'CHINA_2L'
          ? 'Option A: BDT 0 deposit; original academic documents & passport held under written custody receipt until visa approval.'
          : 'Payable strictly after visa / entry permit issuance.',
    });
  }

  return items;
}

export function maskStudentNameForPublicRegistry(fullName: string | null | undefined): string {
  const clean = (fullName || '').trim();
  if (!clean) return 'Verified Applicant';
  return clean
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => {
      if (part.length <= 2) return `${part[0]}*`;
      return `${part[0]}${'*'.repeat(Math.min(4, part.length - 1))}`;
    })
    .join(' ');
}

export interface AppliedScholarshipBreakdown {
  lineItems: ClearCostLineItem[];
  waiverAmount: number;
  waiverSummary: string;
  stipend: string | null;
  scholarshipTitle: string | null;
  scholarshipNote: string | null;
}

/**
 * Applies a selected Scholarship Tier (either Target/Marketing Estimate OR Confirmed Award)
 * directly to Bucket B line items as a transparent Jade-Green deduction row so Bucket B Subtotal,
 * Stage 4 Arrival Payable, and the Grand Total Banner all show the TRUE net payable fees!
 */
export function applyScholarshipTierToLineItems(input: {
  baseLineItems: ClearCostLineItem[];
  tier: ClearCostScholarshipTier | null;
  confirmed: boolean;
  studyCurrency: ClearCostCurrency;
}): AppliedScholarshipBreakdown {
  const { baseLineItems, tier, confirmed, studyCurrency } = input;
  // Strip any previously injected scholarship deduction row first (idempotent!)
  const cleanBase = baseLineItems.filter((it) => it.id !== 'schol-waiver-deduction');

  if (!tier) {
    return {
      lineItems: cleanBase,
      waiverAmount: 0,
      waiverSummary: '',
      stipend: null,
      scholarshipTitle: null,
      scholarshipNote: null,
    };
  }

  const tuitionItem = cleanBase.find(
    (it) =>
      !it.isDeduction &&
      it.bucket === 'host_country_university' &&
      /tuition/i.test(it.item) &&
      it.currency === studyCurrency &&
      it.amount !== null,
  );
  const dormItem = cleanBase.find(
    (it) =>
      !it.isDeduction &&
      it.bucket === 'host_country_university' &&
      /dorm|housing|accommodation|hostel/i.test(it.item) &&
      !/deposit/i.test(it.item) &&
      it.currency === studyCurrency &&
      it.amount !== null,
  );
  const insuranceItem = cleanBase.find(
    (it) =>
      !it.isDeduction &&
      it.bucket === 'host_country_university' &&
      /insurance/i.test(it.item) &&
      it.currency === studyCurrency &&
      it.amount !== null,
  );

  // Calculate exact tuition waiver from tier.tuitionCoverage
  let tuitionWaiver = 0;
  const cov = (tier.tuitionCoverage || '').trim();
  const pctMatch = cov.match(/\b(\d{1,3})%/);
  if (pctMatch && tuitionItem?.amount) {
    const pct = Math.min(100, Math.max(0, Number(pctMatch[1])));
    tuitionWaiver = Math.round((tuitionItem.amount * pct) / 100);
  } else if (/full\s+tuition|100%/i.test(cov) && tuitionItem?.amount) {
    tuitionWaiver = tuitionItem.amount;
  } else {
    const fixMatch = cov.match(/(?:CNY|RMB|USD|EUR|GBP|MYR|KRW|THB|BDT)?\s*([\d,]{3,8})/i);
    if (fixMatch && tuitionItem?.amount) {
      tuitionWaiver = Math.min(tuitionItem.amount, Number(fixMatch[1].replaceAll(',', '')));
    }
  }

  const waivesDorm = /\bfree\b|\bwaiv|\bcovered\b/i.test(tier.dormCoverage || '');
  const waivesInsurance = /\bcovered\b|\bfree\b|\bwaiv/i.test(tier.insuranceCoverage || '');
  const dormWaiver = waivesDorm && dormItem?.amount ? dormItem.amount : 0;
  const insWaiver = waivesInsurance && insuranceItem?.amount ? insuranceItem.amount : 0;

  let totalWaiver = tuitionWaiver + dormWaiver + insWaiver;

  // Fallback: if tier had an explicit netFirstYearUniversityCost (e.g. custom tier) and parser got 0, infer diff
  if (totalWaiver === 0 && tier.netFirstYearUniversityCost !== null && tier.currency === studyCurrency) {
    const grossHost = cleanBase
      .filter(
        (it) =>
          it.bucket === 'host_country_university' &&
          !it.isDeduction &&
          !/deposit/i.test(it.item) &&
          it.currency === studyCurrency &&
          it.amount !== null,
      )
      .reduce((sum, it) => sum + (it.amount || 0), 0);
    if (grossHost > tier.netFirstYearUniversityCost) {
      totalWaiver = Math.round(grossHost - tier.netFirstYearUniversityCost);
    }
  }

  // Never let scholarship waiver push total university CNY payable below 0 (e.g. if an enrollment deposit credit exists)
  const netPreScholarshipHost = cleanBase
    .filter(
      (it) =>
        (it.bucket === 'host_country_university' ||
          (it.bucket === 'pre_departure_third_party' && /deposit/i.test(it.item) && /credit|tuition/i.test(`${it.item} ${it.notes || ''}`))) &&
        it.currency === studyCurrency &&
        it.amount !== null,
    )
    .reduce((sum, it) => sum + (it.isDeduction ? -Math.abs(it.amount || 0) : it.amount || 0), 0);

  if (netPreScholarshipHost > 0) {
    totalWaiver = Math.min(totalWaiver, netPreScholarshipHost);
  }

  const waiverParts: string[] = [];
  if (tuitionWaiver > 0) waiverParts.push(tier.tuitionCoverage);
  if (dormWaiver > 0) waiverParts.push('Free Dormitory');
  if (insWaiver > 0) waiverParts.push('Insurance Covered');
  const waiverSummary = waiverParts.join(' + ') || tier.tuitionCoverage;

  const hasStipend = Boolean(tier.stipend && !/^none$|^no$|^n\/a$|^0$/i.test(tier.stipend.trim()));
  const stipend = hasStipend ? tier.stipend!.trim() : null;
  const fullTitle = tier.title && !tier.category.toLowerCase().includes(tier.title.toLowerCase())
    ? `${tier.category} (${tier.title})`
    : tier.category;

  if (totalWaiver <= 0) {
    return {
      lineItems: cleanBase,
      waiverAmount: 0,
      waiverSummary,
      stipend,
      scholarshipTitle: fullTitle,
      scholarshipNote: stipend ? `Includes living stipend: ${stipend}` : waiverSummary,
    };
  }

  const isAutoFirstYear = Boolean(tier.defaultApplied);
  const deductionItem: ClearCostLineItem = {
    id: 'schol-waiver-deduction',
    bucket: 'host_country_university',
    item: confirmed
      ? `Less: Confirmed Scholarship Waiver - ${tier.category} (${waiverSummary})`
      : isAutoFirstYear
      ? `Less: 1st-Year Scholarship Waiver - ${tier.category} (${waiverSummary})`
      : `Less: Target Scholarship Waiver - ${tier.category} (${waiverSummary})`,
    amount: totalWaiver,
    currency: studyCurrency,
    recipient: 'University Scholarship Deduction',
    dueStage: 'on_arrival',
    dueLabel: confirmed ? 'Confirmed on Award' : isAutoFirstYear ? '1st Year Waived' : 'If Awarded',
    refundStatus: 'refundable_deductible',
    isDeduction: true,
    notes: confirmed
      ? `Confirmed per award letter.${stipend ? ` + ${stipend} stipend.` : ''}`
      : isAutoFirstYear
      ? `1st-year tuition waived (Year 2+ annual review).${stipend ? ` + ${stipend} stipend.` : ''}`
      : `Target estimate (confirmed on award letter).${stipend ? ` + ${stipend} stipend.` : ''}`,
  };

  // Insert right after the Annual Tuition row in Bucket B so families see Tuition -> Less Scholarship immediately!
  const result = [...cleanBase];
  const tuitionIdx = result.findIndex(
    (it) => it.bucket === 'host_country_university' && !it.isDeduction && /tuition/i.test(it.item),
  );
  if (tuitionIdx >= 0) {
    result.splice(tuitionIdx + 1, 0, deductionItem);
  } else {
    result.push(deductionItem);
  }

  return {
    lineItems: result,
    waiverAmount: totalWaiver,
    waiverSummary,
    stipend,
    scholarshipTitle: fullTitle,
    scholarshipNote: `${waiverSummary}${stipend ? ` | Stipend: ${stipend}` : ''}`,
  };
}
