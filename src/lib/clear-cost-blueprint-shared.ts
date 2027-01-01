import {
  defaultCurrencyForCountry,
  formatMoney,
  type ClearCostCurrency,
  type ClearCostDormitoryOption,
  type ClearCostDueStage,
  type ClearCostLineItem,
  type ClearCostRefundStatus,
  type ClearCostScholarshipTier,
} from './clear-cost-policy';

export const CANONICAL_DEGREE_LEVELS = [
  'Bachelor',
  'Master',
  'PhD',
  'MBBS',
  'Diploma',
  'Chinese Language',
] as const;

export const CSCA_MASTER_OFFER = {
  brandName: 'CSCA Master Pro',
  domain: 'cscamaster.com',
  homeUrl: 'https://www.cscamaster.com/?utm_source=eduexpressint&utm_medium=clearcost_sheet&utm_campaign=csca_pro_access',
  freeExamUrl: 'https://www.cscamaster.com/free-exam?utm_source=eduexpressint&utm_medium=clearcost_sheet&utm_campaign=csca_pro_access',
  officialPortalUrl: 'https://csca.cn/',
  valueLabel: 'CNY 99 / intake (FREE with BDT 0 China file)',
  mockPapersCount: 155,
  pastPapersCount: 21,
  syllabusDrillsCount: 2867,
  officialFeeOneSubjectCny: 450,
  officialFeeMultiSubjectCny: 700,
} as const;

export const DEFAULT_CHINA_CSCA_REQUIREMENT =
  'MANDATORY FOR CHINA UNDERGRADUATE ADMISSION: Valid CSCA score report required (academic entrance exam; official csca.cn fee CNY 450 for 1 subject / CNY 700 for 2+ subjects). Open your BDT 0 China file with EduExpress for FREE CSCA Master Pro on cscamaster.com (CNY 99 value: 155 mock papers, 21 official 2025-2026 past papers & 2,867 drills).';

export type CanonicalDegreeLevel = (typeof CANONICAL_DEGREE_LEVELS)[number];

export interface ClearCostBlueprintScholarshipRule {
  id: string;
  category: string; // e.g. 'Type A', 'Type B', 'Type C', 'CSC Type B', 'Jasmine'
  title?: string;
  tuitionWaiverType: 'percent' | 'fixed' | 'none';
  tuitionWaiverValue: number; // 0-100 for percent, currency units for fixed
  waivesDorm: boolean;
  waivesInsurance: boolean;
  stipend: string | null; // e.g. 'CNY 1,500 / Month'
  notes?: string;
  renewalCondition?: string; // Specific university condition to continue scholarship from Year 2+
  autoApplyFirstYear?: boolean; // Automatically deduct from Year-1 Payable by default (e.g. 1st-year tuition-free intake)
}

export interface ClearCostBlueprintExtraFee {
  id: string;
  item: string;
  amount: number | null;
  currency?: ClearCostCurrency;
  bucket: 'pre_departure_third_party' | 'host_country_university';
  dueStage: ClearCostDueStage;
  recipient: string;
  refundStatus: ClearCostRefundStatus;
  notes?: string;
}

export interface ClearCostBlueprintProgramOverride {
  programName: string;
  tuitionPerYear: number | null;
  notes?: string;
}

export interface ClearCostBlueprintData {
  id?: string;
  universityId?: string | null;
  universitySlug: string;
  universityName: string;
  city?: string | null;
  country: string;
  degreeLevel: string;
  studyCurrency: ClearCostCurrency;

  tuitionPerYear: number | null;
  tuitionNotes?: string | null;
  applicationFeeAmount: number | null;
  applicationFeeNotes?: string | null;
  enrollmentDepositAmount: number | null;
  enrollmentDepositCreditedToTuition: boolean;
  enrollmentDepositRefundable: boolean;
  enrollmentDepositNotes?: string | null;
  dormitoryDepositAmount: number | null;
  dormitoryDepositRefundable: boolean;
  insurancePerYear: number | null;
  inChinaMedicalOnce: number | null;
  residencePermitPerYear: number | null;
  requiresGuangdongNotarization: boolean;
  notarizationEstimateAmount: number | null;
  otherMandatoryFees: ClearCostBlueprintExtraFee[];

  dormitoryOptions: ClearCostDormitoryOption[];
  scholarshipRules: ClearCostBlueprintScholarshipRule[];
  noScholarshipConfirmed: boolean;
  requiredDocuments: string[];
  programRequirements: string[];
  cscaRequirement?: string | null;
  applicablePrograms: ClearCostBlueprintProgramOverride[];
  counselorNotes: string[];

  verificationStatus: 'VERIFIED' | 'NEEDS_REVIEW';
  verifiedBy?: string | null;
  verifiedAt?: string | null;
  validUntil?: string | null;
  sourceSummary?: string | null;
  updatedAt?: string;
}

export interface CompiledBlueprintClearCost {
  studyCurrency: ClearCostCurrency;
  lineItems: ClearCostLineItem[];
  dormitoryOptions: ClearCostDormitoryOption[];
  scholarshipTiers: ClearCostScholarshipTier[];
  requiredDocuments: string[];
  programRequirements: string[];
  cscaRequirement: string | null;
  counselorNotes: string[];
  grossAnnualUniversityTotal: number;
  lowestDormAmount: number | null;
  effectiveTuitionPerYear: number | null;
}

export function normalizeClearCostDegreeLevel(raw: string | null | undefined): string {
  const clean = (raw || '').trim();
  if (!clean) return 'Bachelor';
  const lower = clean.toLowerCase();
  if (/mbbs|clinical\s+medicine|bds|medical\s+degree/.test(lower)) return 'MBBS';
  if (/ph\.?\s*d|doctor|doctoral/.test(lower)) return 'PhD';
  if (/master|m\.?\s*sc|m\.?\s*eng|mba|postgraduate|graduate/.test(lower)) return 'Master';
  if (/diploma|associate|junior\s+college|higher\s+vocational/.test(lower)) return 'Diploma';
  if (/language|non-degree|chinese\s+program|foundation|preparatory/.test(lower)) return 'Chinese Language';
  if (/bachelor|undergraduate|b\.?\s*sc|b\.?\s*eng|b\.?\s*a\b|bba/.test(lower)) return 'Bachelor';
  return clean;
}

export const DOCUMENT_CHECKLIST_PRESETS: Record<string, string[]> = {
  'China - Bachelor': [
    'Valid Passport (bio-data page, minimum 12+ months validity)',
    'Passport-size digital photo (white background, JPEG)',
    'SSC / O-Level & HSC / A-Level Certificates and Academic Transcripts',
    'English Proficiency Certificate (IELTS / Duolingo / Medium of Instruction, if English-taught) or HSK Certificate',
    'Foreigner Physical Examination Form (completed within 6 months)',
    'Non-Criminal Record Certificate / Police Clearance Certificate',
    'Bank Statement / Financial Sponsor Proof (minimum 6-month balance as required)',
    'Study Plan / Personal Statement (500+ words)',
  ],
  'China - Master': [
    'Valid Passport (bio-data page, minimum 12+ months validity)',
    'Passport-size digital photo (white background, JPEG)',
    'Bachelor Degree Certificate & Complete Undergraduate Academic Transcripts',
    'Two (2) Recommendation Letters from Professors or Associate Professors',
    'Study Plan / Research Proposal (800-1,000 words) & Updated CV / Resume',
    'English Proficiency Proof (IELTS / TOEFL / Medium of Instruction) or HSK Certificate',
    'Foreigner Physical Examination Form (completed within 6 months)',
    'Non-Criminal Record Certificate / Police Clearance Certificate',
    'Supervisor Acceptance Letter (recommended for Master / CSC / Provincial Scholarship)',
    'Bank Statement / Financial Sponsor Proof (for self-funded or partial scholarship tracks)',
  ],
  'China - PhD': [
    'Valid Passport (bio-data page, minimum 12+ months validity)',
    'Passport-size digital photo (white background, JPEG)',
    'Bachelor & Master Degree Certificates and Complete Official Transcripts',
    'Two (2) Recommendation Letters from Full or Associate Professors',
    'Detailed Doctoral Research Proposal (1,500+ words) & Academic CV',
    'Supervisor Pre-Acceptance Letter from Host University Faculty',
    'Published Research Papers / Master Thesis Abstract (where applicable)',
    'English Proficiency Proof (IELTS / TOEFL / MOI) or HSK Certificate',
    'Foreigner Physical Examination Form & Police Clearance Certificate',
  ],
  'China - MBBS': [
    'Valid Passport (bio-data page, minimum 12+ months validity)',
    'Passport-size digital photo (white background, JPEG)',
    'SSC & HSC Certificates and Transcripts (Biology, Chemistry, Physics mandatory)',
    'BMDC Eligibility Check & Strong Science GPA Record',
    'English Proficiency Proof (IELTS / Medium of Instruction / Interview Readiness)',
    'Foreigner Physical Examination Form (completed within 6 months)',
    'Non-Criminal Record Certificate / Police Clearance Certificate',
    'Bank Statement / Sponsor Financial Affidavit',
    'Personal Statement & Medical Study Motivation Letter',
  ],
  'UK / Malaysia / Europe': [
    'Valid Passport (all pages / bio page)',
    'SSC, HSC & Latest Degree Certificates and Official Transcripts',
    'English Proficiency Score (IELTS / PTE / Duolingo / MOI per university)',
    'Statement of Purpose (SOP) & Academic CV',
    'Two (2) Academic or Professional Reference Letters',
    'Sponsor Bank Statement & Solvency Certificate (28-day / embassy requirement)',
    'Passport-size Photo & Birth Certificate / NID Copy',
  ],
};

function findProgramOverride(
  blueprint: ClearCostBlueprintData,
  programName?: string | null,
): ClearCostBlueprintProgramOverride | undefined {
  if (!programName?.trim() || !blueprint.applicablePrograms?.length) return undefined;
  const target = programName.trim().toLowerCase();
  return blueprint.applicablePrograms.find(
    (p) => p.programName.trim().toLowerCase() === target,
  );
}

/**
 * Deterministically compiles a verified ClearCostBlueprint into exact 3-bucket line items
 * (Bucket A + Bucket B), normalized Dormitory Options (Lowest calculated + 2-Bed / 1-Bed),
 * and FORMULA-CALCULATED Scholarship Tiers (zero manual arithmetic!).
 */
export function compileBlueprintToClearCost(
  blueprint: ClearCostBlueprintData,
  options?: { programName?: string | null },
): CompiledBlueprintClearCost {
  const isChina = blueprint.country.toLowerCase().includes('china');
  const currency: ClearCostCurrency =
    blueprint.studyCurrency || defaultCurrencyForCountry(blueprint.country);
  const override = findProgramOverride(blueprint, options?.programName);
  const effectiveTuition =
    override && typeof override.tuitionPerYear === 'number' && Number.isFinite(override.tuitionPerYear)
      ? override.tuitionPerYear
      : blueprint.tuitionPerYear;

  // 1. Normalize Dormitory Options and ALWAYS select lowest numeric option for base calculation
  const rawDormOptions = (blueprint.dormitoryOptions || []).filter((d) => d.label?.trim());
  const numericDorms = rawDormOptions
    .filter((d) => typeof d.amount === 'number' && Number.isFinite(d.amount) && d.amount >= 0)
    .sort((a, b) => (a.amount ?? Infinity) - (b.amount ?? Infinity));

  const lowestDormOpt = numericDorms[0] || rawDormOptions[0] || null;
  const lowestDormAmount =
    lowestDormOpt && typeof lowestDormOpt.amount === 'number' && Number.isFinite(lowestDormOpt.amount)
      ? lowestDormOpt.amount
      : null;

  const normalizedDorms: ClearCostDormitoryOption[] = rawDormOptions.map((opt) => {
    const isLowest = lowestDormOpt ? opt === lowestDormOpt : false;
    const cleanLabel = opt.label.replace(/\s*\(lowest\)\s*/i, '').trim();
    return {
      ...opt,
      label: isLowest ? `${cleanLabel} (Lowest)` : cleanLabel,
      currency: opt.currency || currency,
      periodLabel: opt.periodLabel || '/ Year',
      isCalculatedLowest: isLowest,
    };
  });

  if (normalizedDorms.length === 1) {
    const lowerLabel = normalizedDorms[0].label.toLowerCase();
    if (!/2[- ]?bed|twin|double/i.test(lowerLabel)) {
      normalizedDorms.push({
        label: '2-Bed Twin Room',
        amount: null,
        currency,
        periodLabel: '/ Year',
        displayAmount: 'Available (confirm tier)',
        isCalculatedLowest: false,
      });
    }
    if (!/1[- ]?bed|single/i.test(lowerLabel)) {
      normalizedDorms.push({
        label: '1-Bed Single Room',
        amount: null,
        currency,
        periodLabel: '/ Year',
        displayAmount: 'Available (higher tier)',
        isCalculatedLowest: false,
      });
    }
  }

  const lineItems: ClearCostLineItem[] = [];

  // 2. Bucket A: Pre-Departure University & Official Third-Party Fees
  if (isChina) {
    const extraAppNote =
      typeof blueprint.applicationFeeAmount === 'number' && blueprint.applicationFeeAmount > 0
        ? `1 safe app included. Extra apps paid separately (${formatMoney(blueprint.applicationFeeAmount, currency)} each).`
        : blueprint.applicationFeeNotes ||
          '1 safe university application included. Extra apps paid separately.';

    lineItems.push({
      id: 'bp-china-first-app',
      bucket: 'pre_departure_third_party',
      item: 'University Application Fee (1st Safe Option)',
      amount: 0,
      currency: 'BDT',
      displayAmount: 'Included (BDT 0)',
      recipient: 'Included in China Package',
      dueStage: 'at_application',
      refundStatus: 'bdt_zero_pre_visa',
      notes: extraAppNote,
    });
  } else if (typeof blueprint.applicationFeeAmount === 'number' && blueprint.applicationFeeAmount > 0) {
    lineItems.push({
      id: 'bp-app-fee',
      bucket: 'pre_departure_third_party',
      item: 'University Application Fee (One-Time)',
      amount: blueprint.applicationFeeAmount,
      currency,
      recipient: blueprint.universityName,
      dueStage: 'at_application',
      refundStatus: 'non_refundable',
      notes: blueprint.applicationFeeNotes || undefined,
    });
  }

  const hasEnrollmentDeposit =
    typeof blueprint.enrollmentDepositAmount === 'number' &&
    Number.isFinite(blueprint.enrollmentDepositAmount) &&
    blueprint.enrollmentDepositAmount > 0;

  if (hasEnrollmentDeposit) {
    const depositAmt = blueprint.enrollmentDepositAmount!;
    lineItems.push({
      id: 'bp-enrollment-deposit',
      bucket: 'pre_departure_third_party',
      item: blueprint.enrollmentDepositCreditedToTuition
        ? 'Enrollment / Seat Deposit (Credited to 1st-Year Tuition)'
        : 'Enrollment / Seat Deposit (One-Time)',
      amount: depositAmt,
      currency,
      recipient: blueprint.universityName,
      dueStage: 'after_offer',
      dueLabel: 'After Offer / Pre-JW202',
      refundStatus: blueprint.enrollmentDepositRefundable
        ? 'refundable_deductible'
        : 'conditional_university',
      notes:
        blueprint.enrollmentDepositNotes ||
        (blueprint.enrollmentDepositCreditedToTuition
          ? 'Deducted automatically from your 1st-year tuition balance on arrival (not double-counted).'
          : 'Paid directly to university upon receiving Pre-Admission Notice.'),
    });
  }

  if (blueprint.requiresGuangdongNotarization) {
    lineItems.push({
      id: 'bp-guangdong-notarization',
      bucket: 'pre_departure_third_party',
      item: 'Document Notarization, Attestation & Courier (University Required)',
      amount:
        typeof blueprint.notarizationEstimateAmount === 'number' && blueprint.notarizationEstimateAmount >= 0
          ? blueprint.notarizationEstimateAmount
          : null,
      currency: 'BDT',
      displayAmount:
        typeof blueprint.notarizationEstimateAmount === 'number' && blueprint.notarizationEstimateAmount > 0
          ? undefined
          : 'Actual third-party cost',
      recipient: 'Notary / MoFA / Courier Service',
      dueStage: 'at_application',
      refundStatus: 'non_refundable',
      notes: 'Required specifically by this university (select Guangdong/provincial universities).',
    });
  }

  // 3. Bucket B: Host Country / Campus Arrival Costs
  lineItems.push({
    id: 'bp-tuition',
    bucket: 'host_country_university',
    item: 'Annual Tuition Fee / Year',
    amount: effectiveTuition,
    currency,
    displayAmount: effectiveTuition === null ? 'To be confirmed' : undefined,
    recipient: blueprint.universityName,
    dueStage: 'on_arrival',
    refundStatus: 'conditional_university',
    notes: override?.notes || blueprint.tuitionNotes || 'Standard annual tuition before any scholarship waiver.',
  });

  // Prevent double-counting when Enrollment Deposit is credited toward 1st-year tuition!
  if (hasEnrollmentDeposit && blueprint.enrollmentDepositCreditedToTuition) {
    lineItems.push({
      id: 'bp-deposit-credit',
      bucket: 'host_country_university',
      item: 'Less: Enrollment Deposit Already Paid (Credited to Tuition)',
      amount: blueprint.enrollmentDepositAmount!,
      currency,
      recipient: 'Deducted from Arrival Tuition',
      dueStage: 'on_arrival',
      dueLabel: 'Credited on Registration',
      refundStatus: 'refundable_deductible',
      isDeduction: true,
      notes: 'Prevents double-counting; Stage 4 arrival total reflects your true remaining balance.',
    });
  }

  if (lowestDormOpt) {
    const cleanDormName = lowestDormOpt.label.replace(/\s*\(lowest\)\s*/i, '').trim();
    const dormPeriod = lowestDormOpt.periodLabel || '/ Year';
    lineItems.push({
      id: 'bp-dormitory',
      bucket: 'host_country_university',
      item: `Campus Dormitory - Lowest Option (${cleanDormName}) ${dormPeriod}`,
      amount: lowestDormAmount,
      currency: lowestDormOpt.currency || currency,
      displayAmount: lowestDormAmount === null ? lowestDormOpt.displayAmount || 'To be confirmed' : undefined,
      recipient: blueprint.universityName,
      dueStage: 'on_arrival',
      refundStatus: 'conditional_university',
      notes: 'Calculated on lowest tier (2-Bed & 1-Bed options listed below).',
    });
  }

  if (
    typeof blueprint.dormitoryDepositAmount === 'number' &&
    Number.isFinite(blueprint.dormitoryDepositAmount) &&
    blueprint.dormitoryDepositAmount > 0
  ) {
    lineItems.push({
      id: 'bp-dorm-deposit',
      bucket: 'host_country_university',
      item: 'Campus Dormitory Deposit (One-Time, Refundable)',
      amount: blueprint.dormitoryDepositAmount,
      currency,
      recipient: blueprint.universityName,
      dueStage: 'on_arrival',
      refundStatus: blueprint.dormitoryDepositRefundable ? 'refundable_deductible' : 'conditional_university',
      notes: 'Refunded upon room checkout inspection if no property damage.',
    });
  }

  if (
    typeof blueprint.insurancePerYear === 'number' &&
    Number.isFinite(blueprint.insurancePerYear) &&
    blueprint.insurancePerYear > 0
  ) {
    lineItems.push({
      id: 'bp-insurance',
      bucket: 'host_country_university',
      item: 'Comprehensive Medical Insurance / Year',
      amount: blueprint.insurancePerYear,
      currency,
      recipient: 'Approved Insurance Provider',
      dueStage: 'on_arrival',
      refundStatus: 'non_refundable',
      notes: 'Mandatory annual international student insurance.',
    });
  }

  if (
    typeof blueprint.inChinaMedicalOnce === 'number' &&
    Number.isFinite(blueprint.inChinaMedicalOnce) &&
    blueprint.inChinaMedicalOnce > 0
  ) {
    lineItems.push({
      id: 'bp-medical-once',
      bucket: 'host_country_university',
      item: isChina
        ? 'In-China Physical Check (Once Only - 1st Year)'
        : 'Arrival Medical / Health Check (Once Only)',
      amount: blueprint.inChinaMedicalOnce,
      currency,
      recipient: isChina ? 'Designated China Medical Center' : 'Approved Medical Center',
      dueStage: 'on_arrival',
      dueLabel: '1st Year Arrival (Once Only)',
      refundStatus: 'non_refundable',
      notes: 'Paid once only in 1st year (kept separate from Residence Permit).',
    });
  }

  if (
    typeof blueprint.residencePermitPerYear === 'number' &&
    Number.isFinite(blueprint.residencePermitPerYear) &&
    blueprint.residencePermitPerYear > 0
  ) {
    lineItems.push({
      id: 'bp-residence-permit',
      bucket: 'host_country_university',
      item: 'Residence Permit / Year',
      amount: blueprint.residencePermitPerYear,
      currency,
      recipient: isChina ? 'PSB / Entry-Exit Administration' : 'Immigration Authority',
      dueStage: 'on_arrival',
      refundStatus: 'non_refundable',
      notes: 'Annual student residence permit registration / renewal fee.',
    });
  }

  for (const extra of blueprint.otherMandatoryFees || []) {
    if (!extra.item?.trim()) continue;
    lineItems.push({
      id: extra.id || `bp-extra-${lineItems.length}`,
      bucket: extra.bucket,
      item: extra.item.trim(),
      amount: typeof extra.amount === 'number' && Number.isFinite(extra.amount) ? extra.amount : null,
      currency: extra.currency || currency,
      recipient: extra.recipient || blueprint.universityName,
      dueStage: extra.dueStage || 'on_arrival',
      refundStatus: extra.refundStatus || 'non_refundable',
      notes: extra.notes || undefined,
    });
  }

  // 4. Formula-Driven Scholarship Tiers (ZERO hand-typed net math!)
  // Base annual university cost = gross tuition + lowest dorm + insurance + 1st-year medical + residence permit
  // (excludes refundable dorm deposit and excludes the deposit credit offset so waivers apply to true full tuition!)
  const grossAnnualUniversityTotal =
    (effectiveTuition ?? 0) +
    (lowestDormAmount ?? 0) +
    (blueprint.insurancePerYear ?? 0) +
    (blueprint.inChinaMedicalOnce ?? 0) +
    (blueprint.residencePermitPerYear ?? 0);

  const scholarshipTiers: ClearCostScholarshipTier[] = (blueprint.scholarshipRules || [])
    .filter((r) => r.category?.trim())
    .map((rule) => {
      let tuitionDed = 0;
      let tuitionCoverageLabel = 'Self-paid tuition';

      if (rule.tuitionWaiverType === 'percent' && rule.tuitionWaiverValue > 0) {
        const pct = Math.min(100, Math.max(0, rule.tuitionWaiverValue));
        tuitionCoverageLabel = `${pct}% Tuition Waiver`;
        if (effectiveTuition !== null) {
          tuitionDed = Math.min(effectiveTuition, Math.round((effectiveTuition * pct) / 100));
        }
      } else if (rule.tuitionWaiverType === 'fixed' && rule.tuitionWaiverValue > 0) {
        tuitionCoverageLabel = `${formatMoney(rule.tuitionWaiverValue, currency)} / Year Waiver`;
        if (effectiveTuition !== null) {
          tuitionDed = Math.min(effectiveTuition, rule.tuitionWaiverValue);
        }
      }

      const dormDed = rule.waivesDorm && lowestDormAmount ? lowestDormAmount : 0;
      const insDed = rule.waivesInsurance && blueprint.insurancePerYear ? blueprint.insurancePerYear : 0;
      const netFirstYearUniversityCost =
        effectiveTuition !== null && grossAnnualUniversityTotal > 0
          ? Math.max(0, Math.round(grossAnnualUniversityTotal - tuitionDed - dormDed - insDed))
          : null;

      return {
        category: rule.category.trim(),
        title: rule.title?.trim() || undefined,
        tuitionCoverage: tuitionCoverageLabel,
        dormCoverage: rule.waivesDorm ? 'Free Dormitory' : 'Self-paid (lowest)',
        insuranceCoverage: rule.waivesInsurance ? 'Covered' : 'Self-paid',
        stipend: rule.stipend?.trim() || null,
        netFirstYearUniversityCost,
        currency,
        notes: rule.notes?.trim() || undefined,
        renewalCondition: rule.renewalCondition?.trim() || undefined,
        defaultApplied: Boolean(rule.autoApplyFirstYear),
      };
    })
    .sort((a, b) => {
      // Keep auto-applied 1st-year scholarship at the very top, then stipend awards, then lowest net cost
      const aDef = a.defaultApplied ? 1 : 0;
      const bDef = b.defaultApplied ? 1 : 0;
      if (aDef !== bDef) return bDef - aDef;
      const aStip = a.stipend ? 1 : 0;
      const bStip = b.stipend ? 1 : 0;
      if (aStip !== bStip) return bStip - aStip;
      return (a.netFirstYearUniversityCost ?? Number.MAX_SAFE_INTEGER) -
        (b.netFirstYearUniversityCost ?? Number.MAX_SAFE_INTEGER);
    });

  const defaultChinaCsca =
    isChina && /^(bachelor|mbbs)$/i.test(normalizeClearCostDegreeLevel(blueprint.degreeLevel))
      ? DEFAULT_CHINA_CSCA_REQUIREMENT
      : null;

  return {
    studyCurrency: currency,
    lineItems,
    dormitoryOptions: normalizedDorms,
    scholarshipTiers,
    requiredDocuments: (blueprint.requiredDocuments || []).map((d) => d.trim()).filter(Boolean).slice(0, 14),
    programRequirements: (blueprint.programRequirements || []).map((r) => r.trim()).filter(Boolean).slice(0, 10),
    cscaRequirement: blueprint.cscaRequirement !== undefined ? blueprint.cscaRequirement : defaultChinaCsca,
    counselorNotes: (blueprint.counselorNotes || []).map((n) => n.trim()).filter(Boolean).slice(0, 6),
    grossAnnualUniversityTotal,
    lowestDormAmount,
    effectiveTuitionPerYear: effectiveTuition,
  };
}

/**
 * Helper to create a clean starter Blueprint draft when setting up a university degree level for the first time.
 */
export function createEmptyBlueprintDraft(input: {
  universityId?: string | null;
  universitySlug: string;
  universityName: string;
  city?: string | null;
  country: string;
  degreeLevel: string;
}): ClearCostBlueprintData {
  const isChina = input.country.toLowerCase().includes('china');
  const currency = defaultCurrencyForCountry(input.country);
  const normalizedDegree = normalizeClearCostDegreeLevel(input.degreeLevel);
  const presetKey = isChina
    ? normalizedDegree === 'Master'
      ? 'China - Master'
      : normalizedDegree === 'PhD'
      ? 'China - PhD'
      : normalizedDegree === 'MBBS'
      ? 'China - MBBS'
      : 'China - Bachelor'
    : 'UK / Malaysia / Europe';

  return {
    universityId: input.universityId ?? null,
    universitySlug: input.universitySlug,
    universityName: input.universityName,
    city: input.city ?? null,
    country: input.country,
    degreeLevel: normalizedDegree,
    studyCurrency: currency,
    tuitionPerYear: null,
    tuitionNotes: null,
    applicationFeeAmount: isChina ? 400 : null,
    applicationFeeNotes: null,
    enrollmentDepositAmount: null,
    enrollmentDepositCreditedToTuition: true,
    enrollmentDepositRefundable: true,
    enrollmentDepositNotes: null,
    dormitoryDepositAmount: null,
    dormitoryDepositRefundable: true,
    insurancePerYear: isChina ? 800 : null,
    inChinaMedicalOnce: isChina ? 400 : null,
    residencePermitPerYear: isChina ? 400 : null,
    requiresGuangdongNotarization: false,
    notarizationEstimateAmount: null,
    otherMandatoryFees: [],
    dormitoryOptions: isChina
      ? [
          { label: '4-Bed Shared Room', amount: null, currency, periodLabel: '/ Year', isCalculatedLowest: true },
          { label: '2-Bed Twin Room', amount: null, currency, periodLabel: '/ Year', isCalculatedLowest: false },
          { label: '1-Bed Single Room', amount: null, currency, periodLabel: '/ Year', isCalculatedLowest: false },
        ]
      : [],
    scholarshipRules: [],
    noScholarshipConfirmed: false,
    requiredDocuments: [...(DOCUMENT_CHECKLIST_PRESETS[presetKey] || DOCUMENT_CHECKLIST_PRESETS['China - Bachelor'])],
    programRequirements: isChina && (normalizedDegree === 'Bachelor' || normalizedDegree === 'MBBS')
      ? [
          'Age Limit: 18-25 years (Non-Chinese citizen in good health)',
          'Academic Minimum: HSC / A-Level with strong GPA (confirm exact major threshold)',
          'Language Proof: IELTS / Duolingo / EFSET / Medium of Instruction (MOI) or HSK',
          'CSCA Exam: Valid China Scholastic Competency Assessment score report required',
        ]
      : [],
    cscaRequirement:
      isChina && (normalizedDegree === 'Bachelor' || normalizedDegree === 'MBBS')
        ? DEFAULT_CHINA_CSCA_REQUIREMENT
        : null,
    applicablePrograms: [],
    counselorNotes: [],
    verificationStatus: 'NEEDS_REVIEW',
    verifiedBy: null,
    verifiedAt: null,
    validUntil: null,
    sourceSummary: null,
  };
}
