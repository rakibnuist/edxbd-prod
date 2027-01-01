import type { UniversityProgramDetail, UniversityProfileFee } from '@/types/university-profile';
import type { UniversityScholarshipOption } from '@/types/university-scholarship';
import { scholarshipMatchesProgram, scholarshipReductionLabel } from './university-scholarship-view';
import {
  defaultCurrencyForCountry,
  formatMoney,
  type ClearCostBucket,
  type ClearCostCurrency,
  type ClearCostDormitoryOption,
  type ClearCostDueStage,
  type ClearCostLineItem,
  type ClearCostRefundStatus,
  type ClearCostScholarshipTier,
} from './clear-cost-policy';
import {
  DEFAULT_CHINA_CSCA_REQUIREMENT,
  compileBlueprintToClearCost,
  normalizeClearCostDegreeLevel,
  type ClearCostBlueprintData,
} from './clear-cost-blueprint-shared';

const VALID_CURRENCIES = new Set<ClearCostCurrency>(['CNY', 'MYR', 'GBP', 'EUR', 'USD', 'BDT', 'KRW', 'THB']);

export function toClearCostCurrency(raw: string | undefined, fallback: ClearCostCurrency): ClearCostCurrency {
  const up = (raw || '').toUpperCase().replace('RMB', 'CNY') as ClearCostCurrency;
  return VALID_CURRENCIES.has(up) ? up : fallback;
}

/**
 * Extracts the lowest explicit positive number from a fee record (including range strings
 * like "CNY 2,500-3,000 / year" -> 2500) so dormitory calculation always uses the lowest option.
 */
export function extractLowestNumericFee(fee: Pick<UniversityProfileFee, 'amount' | 'displayAmount'>): number | null {
  if (typeof fee.amount === 'number' && Number.isFinite(fee.amount) && fee.amount >= 0) {
    return fee.amount;
  }
  const text = (fee.displayAmount || '').trim();
  if (!text) return null;
  const matches = text.match(/\d[\d,]*(?:\.\d+)?/g);
  if (!matches || matches.length === 0) return null;
  const nums = matches
    .map((m) => Number(m.replaceAll(',', '')))
    .filter((n) => Number.isFinite(n) && n > 0 && n < 10_000_000);
  if (nums.length === 0) return null;
  return Math.min(...nums);
}

function inferRecipient(feeItem: string, key: string, universityName: string, country: string): string {
  const lower = feeItem.toLowerCase();
  if (/emgs|eval|immigration/i.test(lower)) return 'EMGS / Malaysia Immigration';
  if (/ukvi|ihs|home office/i.test(lower)) return 'UKVI / UK Home Office';
  if (/iom|tb test|medical|physical/i.test(lower)) {
    return /china/i.test(country) ? 'Designated China Medical Center' : 'Approved Medical Center';
  }
  if (/embassy|vfs|visa|consular|residence permit/i.test(lower) || key === 'residence') {
    return /china/i.test(country) ? 'PSB / Entry-Exit Administration' : 'Embassy / Immigration Authority';
  }
  if (/insurance/i.test(lower) || key === 'insurance') return 'Approved Insurance Provider';
  return universityName;
}

function inferDueStage(key: string, stage?: string): ClearCostDueStage {
  if (key === 'application') return 'at_application';
  if (key === 'deposit') return 'after_offer';
  if (stage === 'before_china') return 'after_offer';
  return 'on_arrival';
}

function inferRefundStatus(key: string, feeItem: string): ClearCostRefundStatus {
  if (/non[- ]?refundable/i.test(feeItem)) return 'non_refundable';
  if (/refundable/i.test(feeItem)) return 'refundable_deductible';
  if (key === 'application') return 'non_refundable';
  if (key === 'deposit' || key === 'tuition' || key === 'housing') return 'conditional_university';
  return 'non_refundable';
}

function formatPeriodSuffix(period: string, key: string): string {
  if (key === 'medical') return '(Once Only - 1st Year)';
  if (period === 'year') return '/ Year';
  if (period === 'semester') return '/ Semester';
  if (period === 'month') return '/ Month';
  if (period === 'programme') return '(Full Program)';
  return '(One-Time)';
}

function cleanEvergreenNote(raw: string | undefined): string | undefined {
  if (!raw?.trim()) return undefined;
  const cleaned = raw
    .replace(/\b202\d\s+brochure\b/gi, 'published university schedule')
    .replace(/\bPublished\s+202\d\b/gi, 'Published')
    .replace(/\s+/g, ' ')
    .trim();
  // Keep first concise sentence if note is a long multi-sentence paragraph
  if (cleaned.length > 108) {
    const firstSentence = cleaned.split(/(?<=[.;])\s+/)[0];
    if (firstSentence && firstSentence.length >= 24 && firstSentence.length <= 125) {
      return firstSentence;
    }
  }
  return cleaned;
}

export function extractProgramDormitoryOptions(
  program: UniversityProgramDetail | undefined,
  studyCurrency: ClearCostCurrency,
): { options: ClearCostDormitoryOption[]; lowestHousingFee: UniversityProfileFee | null; lowestAmount: number | null } {
  if (!program) return { options: [], lowestHousingFee: null, lowestAmount: null };
  // Include ALL housing fees (even optional: true alternatives like Single Room) so 2-bed & 1-bed are never hidden!
  const housingFees = program.fees.filter((f) => f.key === 'housing');
  if (housingFees.length === 0) return { options: [], lowestHousingFee: null, lowestAmount: null };

  const scored = housingFees.map((fee) => {
    const rawLowest = extractLowestNumericFee(fee);
    // Guard against legacy catalog imports that stored monthly hostel rates (e.g. "240 - 1,000 CNY/Month") with period="year"
    const isMonthlyText = /\/\s*month|per\s+month|monthly/i.test(fee.displayAmount || '') || fee.period === 'month';
    const annualized =
      rawLowest !== null && isMonthlyText && rawLowest < 1800
        ? Math.round(rawLowest * 12)
        : rawLowest;
    return {
      fee,
      lowest: annualized,
      wasAnnualizedFromMonthly: annualized !== rawLowest,
    };
  });
  const withNumbers = scored
    .filter((s) => s.lowest !== null)
    .sort((a, b) => (a.lowest ?? Infinity) - (b.lowest ?? Infinity));

  const winner = withNumbers[0] || scored[0];
  const lowestFee = winner.fee;
  const lowestAmount = winner.lowest;

  const options: ClearCostDormitoryOption[] = scored.slice(0, 3).map(({ fee, lowest, wasAnnualizedFromMonthly }) => {
    const periodLabel = wasAnnualizedFromMonthly
      ? '/ Year'
      : fee.period === 'year'
      ? '/ Year'
      : fee.period === 'semester'
      ? '/ Semester'
      : fee.period === 'month'
      ? '/ Month'
      : '/ Year';
    const isLowest = fee === lowestFee;
    return {
      label: isLowest ? `${fee.item} (Lowest)` : fee.item,
      amount: lowest,
      currency: toClearCostCurrency(fee.currency, studyCurrency),
      periodLabel,
      displayAmount:
        !wasAnnualizedFromMonthly && fee.displayAmount && fee.amount === undefined
          ? fee.displayAmount
          : undefined,
      isCalculatedLowest: isLowest,
    };
  });

  // Always remind about 2-Bed / 1-Bed availability if only 1 generic room row was published
  if (options.length === 1) {
    const existingLabel = options[0].label.toLowerCase();
    if (!/twin|double|2-bed|2 bed/i.test(existingLabel)) {
      options.push({
        label: '2-Bed Twin Room',
        amount: null,
        currency: studyCurrency,
        periodLabel: '/ Year',
        displayAmount: 'Available (confirm tier)',
        isCalculatedLowest: false,
      });
    }
    if (!/single|1-bed|1 bed/i.test(existingLabel)) {
      options.push({
        label: '1-Bed Single Room',
        amount: null,
        currency: studyCurrency,
        periodLabel: '/ Year',
        displayAmount: 'Available (higher tier)',
        isCalculatedLowest: false,
      });
    }
  }

  return { options, lowestHousingFee: lowestFee, lowestAmount };
}

function isNonAdmissionOrIneligibleScholarship(opt: UniversityScholarshipOption): boolean {
  const haystack = [opt.title, opt.type, ...opt.conditions, ...opt.notes, ...opt.coverage].join(' ');
  if (/bangladesh is not on|not open to bangladesh|excludes bangladesh/i.test(haystack)) return true;
  // Year 2+ internal awards for already-registered students are not admission-stage ClearCost discounts
  if (/registered-student merit award|already registered degree students/i.test(haystack)) return true;
  return false;
}

function trimToWordBoundary(text: string, maxLen: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const cut = clean.slice(0, maxLen);
  const lastSpace = cut.lastIndexOf(' ');
  return lastSpace >= 8 ? cut.slice(0, lastSpace).trim() : cut.trim();
}

function inferScholarshipCategoryLabel(opt: UniversityScholarshipOption): { category: string; subtitle?: string } {
  const title = opt.title.trim();

  // Extract crisp tier badges like "Class 1", "Class 2", "Type A", "Type B", "CSC Bilateral", "Jasmine", etc.
  const classMatch = title.match(/\b(Class\s*[1-4A-D]|Type\s*[A-D1-4]|Tier\s*[1-4A-D]|First\s*Class|Second\s*Class|Third\s*Class|Level\s*[1-4A-D])\b/i);
  if (classMatch) {
    const shortParent = trimToWordBoundary(
      title
        .replace(classMatch[0], '')
        .replace(/[—–\-:|,]+/g, ' ')
        .replace(/\b(Scholarship|Bachelor|Master|PhD|Undergraduate|Postgraduate)\b/gi, ''),
      26,
    );
    return {
      category: classMatch[0].replace(/\s+/g, ' ').replace(/^\w/, (c) => c.toUpperCase()),
      subtitle: shortParent || opt.type,
    };
  }

  if (/\bCSC\b|Chinese Government Scholarship/i.test(title)) {
    const sub = trimToWordBoundary(
      title.replace(/Chinese Government Scholarship\s*(\(CSC\))?\s*[—–\-:]?\s*/i, ''),
      26,
    );
    return { category: 'CSC Scholarship', subtitle: sub || 'Government Full' };
  }
  if (/Jasmine|Provincial|Municipal|Belt\s*&?\s*Road/i.test(title)) {
    const m = title.match(/(Jasmine|Provincial|Municipal|Belt\s*&?\s*Road)/i);
    return { category: m ? m[0] : trimToWordBoundary(title, 22), subtitle: opt.type };
  }
  if (/Presidential|President|Freshmen|Freshman|Merit/i.test(title)) {
    const m = title.match(/(Presidential|President|Freshmen|Freshman|Merit)/i);
    return { category: `${m ? m[0] : 'University'} Award`, subtitle: opt.type };
  }

  const stripped = title.replace(/\s+(?:Students?\s+)?Scholarship$/i, '').trim() || title;
  return {
    category: trimToWordBoundary(stripped, 22),
    subtitle: opt.type || undefined,
  };
}

function extractStipendText(opt: UniversityScholarshipOption, programLevel?: string): string | null {
  const raw = opt.stipend?.trim() || opt.coverage.join(' ');
  if (!raw || /^none$|^no$|^n\/a$|^0$/i.test(raw)) return null;

  // If the stipend lists multiple degree tiers (e.g. "Bachelor CNY 2,500/month; Master CNY 3,000/month; PhD CNY 3,500/month"),
  // extract strictly the amount for the student's selected degree level!
  const level = (programLevel || '').toLowerCase();
  const levelRegex = /ph\.?d|doctor/i.test(level)
    ? /ph\.?d[^;,.]{0,20}((?:CNY|RMB|USD|EUR|GBP|MYR)\s*[\d,]+(?:\s*\/\s*month|\/mo| per month)?)/i
    : /master|postgraduate/i.test(level)
    ? /master[^;,.]{0,20}((?:CNY|RMB|USD|EUR|GBP|MYR)\s*[\d,]+(?:\s*\/\s*month|\/mo| per month)?)/i
    : /bachelor|undergraduate|mbbs/i.test(level)
    ? /bachelor[^;,.]{0,20}((?:CNY|RMB|USD|EUR|GBP|MYR)\s*[\d,]+(?:\s*\/\s*month|\/mo| per month)?)/i
    : null;

  if (levelRegex) {
    const levelMatch = raw.match(levelRegex);
    if (levelMatch?.[1]) {
      const val = levelMatch[1].replace(/RMB/i, 'CNY').replace(/\/\s*month/i, ' / Month').trim();
      return /month|mo/i.test(val) ? val : `${val} / Month`;
    }
  }

  const general = raw.match(/(?:CNY|RMB|USD|EUR|GBP|MYR)\s*[\d,]+(?:\s*[-–]\s*[\d,]+)?\s*(?:\/\s*month|per\s+month|monthly)/i);
  if (general) {
    return general[0]
      .replace(/RMB/i, 'CNY')
      .replace(/\/\s*month|per\s+month|monthly/i, ' / Month')
      .replace(/\s+/g, ' ')
      .trim();
  }
  if (opt.stipend?.trim()) return opt.stipend.trim().slice(0, 24);
  return null;
}

function inferWaiversFromOption(opt: UniversityScholarshipOption): {
  waivesDorm: boolean;
  waivesInsurance: boolean;
  tuitionPercent: number | null;
  tuitionFixed: { value: number; currency: string } | null;
} {
  const joined = opt.coverage.join(' ').toLowerCase();
  const waivesDorm =
    Boolean(opt.feeWaivers?.includes('housing')) ||
    /\b(free|waiv\w*|cover\w*|includ\w*|full)\b[^.;]{0,35}\b(accommodation|dormitory|dorm|hostel|housing)\b|\b(accommodation|dormitory|dorm|hostel)\s+(fee\s+)?waiver\b|\btuition,\s*accommodation/i.test(
      joined,
    );
  const waivesInsurance =
    Boolean(opt.feeWaivers?.includes('insurance')) ||
    /\b(comprehensive\s+)?medical\s+insurance\b|\binsurance\s+(fee\s+)?waiver\b/i.test(joined);

  let tuitionPercent: number | null = null;
  let tuitionFixed: { value: number; currency: string } | null = null;

  if (opt.tuitionReduction) {
    if (opt.tuitionReduction.type === 'percent') {
      tuitionPercent = opt.tuitionReduction.value;
    } else {
      tuitionFixed = {
        value: opt.tuitionReduction.value,
        currency: opt.tuitionReduction.currency || 'CNY',
      };
    }
  } else if (
    /\b100%\s*tuition|\bfull\s+tuition|\bfull[- ]award[^.;]{0,45}tuition|\btuition,\s*accommodation/i.test(
      joined,
    )
  ) {
    tuitionPercent = 100;
  } else {
    const pct = joined.match(/\b(\d{1,3})%\s*(?:of\s+)?tuition/i);
    if (pct) tuitionPercent = Math.min(100, Number(pct[1]));
    else {
      const fix = joined.match(/(CNY|RMB|USD|EUR|GBP|MYR)\s*([\d,]+)/i);
      if (fix && !/living|allowance|stipend|month/i.test(joined.slice(Math.max(0, (fix.index || 0) - 25), (fix.index || 0) + 40))) {
        tuitionFixed = {
          value: Number(fix[2].replaceAll(',', '')),
          currency: fix[1].toUpperCase().replace('RMB', 'CNY'),
        };
      }
    }
  }

  return { waivesDorm, waivesInsurance, tuitionPercent, tuitionFixed };
}

export interface AlignedProgramClearCostData {
  studyCurrency: ClearCostCurrency;
  lineItems: ClearCostLineItem[];
  dormitoryOptions: ClearCostDormitoryOption[];
  scholarshipTiers: ClearCostScholarshipTier[];
  requiredDocuments: string[];
  programRequirements: string[];
  cscaRequirement: string | null;
  matchingScholarships: UniversityScholarshipOption[];
  sourceMode: 'verified_blueprint' | 'draft_blueprint' | 'catalog_fallback';
  activeBlueprint: ClearCostBlueprintData | null;
  noScholarshipConfirmed: boolean;
  counselorNotes: string[];
}

/**
 * Single source of truth aligning a University + Program + Verified Blueprint + Scholarship catalogue + Required Documents
 * for BOTH the Public ClearCost Sheet tab and the Official Admin CRM / ClearCost Studio.
 */
export function buildAlignedProgramClearCostData(input: {
  universityName: string;
  country: string;
  program: UniversityProgramDetail | undefined;
  scholarshipOptions: UniversityScholarshipOption[];
  fallbackDocuments?: string[];
  blueprints?: ClearCostBlueprintData[];
}): AlignedProgramClearCostData {
  const {
    universityName,
    country,
    program,
    scholarshipOptions,
    fallbackDocuments = [],
    blueprints = [],
  } = input;

  // Strictly match admission-stage scholarships to THIS university program & exclude Bangladesh-ineligible tracks
  const matchingScholarships = program
    ? scholarshipOptions.filter(
        (opt) => scholarshipMatchesProgram(opt, program) && !isNonAdmissionOrIneligibleScholarship(opt),
      )
    : scholarshipOptions.filter((opt) => !isNonAdmissionOrIneligibleScholarship(opt));

  // Extract program-specific admission requirements & CSCA Exam highlight from catalog program
  const catalogReqs: string[] = [];
  if (program?.duration) catalogReqs.push(`Duration: ${program.duration}${program.languages?.length ? ` (${program.languages.join(' / ')}-Taught)` : ''}`);
  if (program?.qualifications?.length) {
    catalogReqs.push(...program.qualifications.map((q) => cleanEvergreenNote(q)).filter((q): q is string => Boolean(q)));
  }
  if (program?.languageRequirements?.length) {
    catalogReqs.push(`Language: ${program.languageRequirements.map((l) => cleanEvergreenNote(l)).filter(Boolean).join(' · ')}`);
  }
  const dedupedCatalogReqs = Array.from(new Set(catalogReqs)).slice(0, 8);
  const isChinaUndergrad =
    country.toLowerCase().includes('china') &&
    /^(bachelor|mbbs)$/i.test(normalizeClearCostDegreeLevel(program?.level));
  const mentionsCsca = [...dedupedCatalogReqs, ...(program?.documents || [])].some((t) => /\bCSCA\b/i.test(t));
  const catalogCscaRequirement =
    isChinaUndergrad || mentionsCsca ? DEFAULT_CHINA_CSCA_REQUIREMENT : null;

  // Priority #1: Authoritative ClearCostBlueprint matched by normalized degree level
  const targetDegree = normalizeClearCostDegreeLevel(program?.level).toLowerCase();
  const matchedBlueprint = blueprints.find(
    (bp) => normalizeClearCostDegreeLevel(bp.degreeLevel).toLowerCase() === targetDegree,
  );

  if (matchedBlueprint) {
    const compiled = compileBlueprintToClearCost(matchedBlueprint, {
      programName: program?.name,
    });
    const fallbackDocs = program?.documents?.length ? program.documents : fallbackDocuments;
    const requiredDocuments = compiled.requiredDocuments.length
      ? compiled.requiredDocuments
      : Array.from(
          new Set(
            fallbackDocs
              .map((d) => cleanEvergreenNote(d))
              .filter((d): d is string => Boolean(d && d.length >= 3)),
          ),
        ).slice(0, 14);
    const programRequirements = compiled.programRequirements.length
      ? compiled.programRequirements
      : dedupedCatalogReqs;
    const cscaRequirement =
      compiled.cscaRequirement !== null && compiled.cscaRequirement !== undefined
        ? compiled.cscaRequirement
        : catalogCscaRequirement;

    return {
      studyCurrency: compiled.studyCurrency,
      lineItems: compiled.lineItems,
      dormitoryOptions: compiled.dormitoryOptions,
      scholarshipTiers: compiled.scholarshipTiers,
      requiredDocuments,
      programRequirements,
      cscaRequirement,
      matchingScholarships,
      sourceMode: matchedBlueprint.verificationStatus === 'VERIFIED' ? 'verified_blueprint' : 'draft_blueprint',
      activeBlueprint: matchedBlueprint,
      noScholarshipConfirmed: matchedBlueprint.noScholarshipConfirmed,
      counselorNotes: compiled.counselorNotes,
    };
  }

  const isChina = country.toLowerCase().includes('china');
  const firstCurrency =
    program?.fees.find((f) => f.key === 'tuition')?.currency || program?.fees[0]?.currency;
  const studyCurrency = toClearCostCurrency(firstCurrency, defaultCurrencyForCountry(country));

  const { options: dormitoryOptions, lowestHousingFee, lowestAmount: lowestDormAmount } =
    extractProgramDormitoryOptions(program, studyCurrency);

  const lineItems: ClearCostLineItem[] = [];
  let creditedTuitionDeposit: { amount: number; currency: ClearCostCurrency } | null = null;

  if (program) {
    let addedChinaApp = false;
    program.fees.forEach((fee, idx) => {
      if (fee.key === 'housing') {
        if (lowestHousingFee && fee !== lowestHousingFee) return;
      } else if (fee.optional) {
        return;
      }

      const currency = toClearCostCurrency(fee.currency, studyCurrency);
      const bucket: ClearCostBucket =
        fee.stage === 'before_china' || fee.key === 'application' || fee.key === 'deposit'
          ? 'pre_departure_third_party'
          : 'host_country_university';

      const numericAmount =
        fee.key === 'housing' && lowestDormAmount !== null
          ? lowestDormAmount
          : extractLowestNumericFee(fee);

      if (isChina && fee.key === 'application') {
        addedChinaApp = true;
        lineItems.push({
          id: `${fee.key}-${idx}`,
          bucket: 'pre_departure_third_party',
          item: 'University Application Fee (1st Safe Option)',
          amount: 0,
          currency: 'BDT',
          displayAmount: 'Included (BDT 0)',
          recipient: 'Included in China Package',
          dueStage: 'at_application',
          refundStatus: 'bdt_zero_pre_visa',
          notes: `1 safe university application is covered in the package. Extra university applications (${numericAmount ? formatMoney(numericAmount, currency) : fee.displayAmount || 'official fee'} each) are paid separately.`,
        });
        return;
      }

      const suffix = formatPeriodSuffix(fee.period, fee.key);
      const cleanLabel =
        fee.key === 'housing'
          ? `Campus Dormitory - Lowest Option (${fee.item}) ${suffix}`
          : fee.key === 'medical'
          ? 'In-China Physical Check (Once Only - 1st Year)'
          : fee.key === 'residence'
          ? 'Residence Permit / Year'
          : `${fee.item} ${suffix}`;

      const noteParts: string[] = [];
      if (fee.key === 'housing' && fee.displayAmount && fee.amount === undefined) {
        noteParts.push(`Published range ${fee.displayAmount}; calculated on lowest tier.`);
      } else if (fee.key === 'medical') {
        noteParts.push('Paid once only in 1st year upon arrival in China (separate from annual Residence Permit).');
      } else if (fee.notes) {
        const cleaned = cleanEvergreenNote(fee.notes);
        if (cleaned) noteParts.push(cleaned);
      }

      if (fee.key === 'deposit' && fee.creditToward === 'tuition' && numericAmount && numericAmount > 0) {
        creditedTuitionDeposit = { amount: numericAmount, currency };
      }

      lineItems.push({
        id: `${fee.key}-${idx}`,
        bucket,
        item: cleanLabel,
        amount: numericAmount,
        currency,
        displayAmount: numericAmount === null ? fee.displayAmount || 'To be confirmed' : undefined,
        recipient: inferRecipient(fee.item, fee.key, universityName, country),
        dueStage: inferDueStage(fee.key, fee.stage),
        refundStatus: inferRefundStatus(fee.key, fee.item),
        notes: noteParts[0],
      });
    });

    // If a pre-visa Enrollment Deposit is credited toward 1st-year tuition, insert matching deduction in Bucket B
    // so Stage 4 arrival payable and Grand Total NEVER double-count tuition!
    if (creditedTuitionDeposit) {
      const dep: { amount: number; currency: ClearCostCurrency } = creditedTuitionDeposit;
      const tuitionIdx = lineItems.findIndex(
        (it) => it.bucket === 'host_country_university' && /tuition/i.test(it.item),
      );
      const deductionRow: ClearCostLineItem = {
        id: 'deposit-credit-offset',
        bucket: 'host_country_university',
        item: 'Less: Enrollment Deposit Already Paid (Credited to Tuition)',
        amount: dep.amount,
        currency: dep.currency,
        recipient: 'Deducted from Arrival Tuition',
        dueStage: 'on_arrival',
        dueLabel: 'Credited on Registration',
        refundStatus: 'refundable_deductible',
        isDeduction: true,
        notes: 'Deducted automatically from arrival tuition balance so you are never double-counted.',
      };
      if (tuitionIdx >= 0) {
        lineItems.splice(tuitionIdx + 1, 0, deductionRow);
      } else {
        lineItems.push(deductionRow);
      }
    }

    // If China university had no explicit application fee row, still make the 1st-app inclusion explicit
    if (isChina && !addedChinaApp) {
      lineItems.unshift({
        id: 'china-first-app-included',
        bucket: 'pre_departure_third_party',
        item: 'University Application Fee (1st Safe Option)',
        amount: 0,
        currency: 'BDT',
        displayAmount: 'Included (BDT 0)',
        recipient: 'Included in China Package',
        dueStage: 'at_application',
        refundStatus: 'bdt_zero_pre_visa',
        notes: '1 safe university application included. Extra universities selected by student paid separately.',
      });
    }
  }

  // Calculate program-aligned net Year-1 university cost per scholarship category
  // Always use GROSS annual university charges (excluding refundable dorm deposits & deposit-credit offsets!)
  const tuitionItem = lineItems.find(
    (it) => !it.isDeduction && /tuition/i.test(it.item) && it.currency === studyCurrency && it.amount !== null,
  );
  const housingItem = lineItems.find(
    (it) => !it.isDeduction && /dorm|housing|accommodation/i.test(it.item) && !/deposit/i.test(it.item) && it.currency === studyCurrency && it.amount !== null,
  );
  const insuranceItem = lineItems.find(
    (it) => !it.isDeduction && /insurance/i.test(it.item) && it.currency === studyCurrency && it.amount !== null,
  );
  const baseHostUniversityTotal = lineItems
    .filter(
      (it) =>
        it.bucket === 'host_country_university' &&
        !it.isDeduction &&
        !/deposit/i.test(it.item) &&
        it.currency === studyCurrency &&
        it.amount !== null,
    )
    .reduce((sum, it) => sum + (it.amount || 0), 0);

  const scholarshipTiers: ClearCostScholarshipTier[] = matchingScholarships
    .map((opt) => {
      const { category, subtitle } = inferScholarshipCategoryLabel(opt);
      const stipend = extractStipendText(opt, program?.level);
      const { waivesDorm, waivesInsurance, tuitionPercent, tuitionFixed } = inferWaiversFromOption(opt);

      let tuitionDed = 0;
      if (tuitionItem?.amount !== null && tuitionItem?.amount !== undefined) {
        if (tuitionPercent !== null) {
          tuitionDed = Math.min(tuitionItem.amount, Math.round((tuitionItem.amount * tuitionPercent) / 100));
        } else if (tuitionFixed && toClearCostCurrency(tuitionFixed.currency, studyCurrency) === studyCurrency) {
          tuitionDed = Math.min(tuitionItem.amount, tuitionFixed.value);
        }
      }

      const dormDed = waivesDorm && housingItem?.amount ? housingItem.amount : 0;
      const insDed = waivesInsurance && insuranceItem?.amount ? insuranceItem.amount : 0;
      const hasCalculatedReduction = tuitionDed > 0 || dormDed > 0 || insDed > 0;
      const netCost =
        baseHostUniversityTotal > 0 && hasCalculatedReduction
          ? Math.max(0, baseHostUniversityTotal - tuitionDed - dormDed - insDed)
          : null;

      const tuitionCoverageLabel =
        tuitionPercent !== null
          ? `${tuitionPercent}% Tuition Waiver`
          : tuitionFixed
          ? `${tuitionFixed.currency} ${tuitionFixed.value.toLocaleString('en-US')} / Year`
          : scholarshipReductionLabel(opt) || cleanEvergreenNote(opt.coverage[0]) || 'See university award terms';

      const isFirstYearFreeDefault = /\b1st\s+year\s*:\s*100%\s+tuition\s+free|\bfirst\s+year\s+100%\s+tuition\s+free/i.test(
        opt.coverage.join(' '),
      );

      // Extract specific university continuation / annual renewal conditions from catalog fields
      const year2Lines = [...opt.coverage, ...opt.conditions]
        .filter((line) => /\b(2nd\s+year|year\s*2|second\s+year|annual\s+review|renew|gpa|attendance|backlog|fail)/i.test(line))
        .map((line) => cleanEvergreenNote(line))
        .filter((line): line is string => Boolean(line));
      const renewalLines = (opt.renewal || [])
        .map((line) => cleanEvergreenNote(line))
        .filter((line): line is string => Boolean(line));
      const mergedRenewal = Array.from(new Set([...year2Lines, ...renewalLines])).join(' ');

      return {
        category,
        title: subtitle,
        tuitionCoverage: tuitionCoverageLabel,
        dormCoverage: waivesDorm ? 'Free Dormitory' : 'Self-paid (lowest)',
        insuranceCoverage: waivesInsurance ? 'Covered' : 'Self-paid',
        stipend,
        netFirstYearUniversityCost: netCost,
        currency: studyCurrency,
        renewalCondition: mergedRenewal ? mergedRenewal.slice(0, 260) : undefined,
        defaultApplied: isFirstYearFreeDefault,
      };
    })
    // Prioritize auto-applied 1st-year waiver, then highest-value scholarships (Stipend awards -> lowest net cost)
    .sort((a, b) => {
      const aDef = a.defaultApplied ? 1 : 0;
      const bDef = b.defaultApplied ? 1 : 0;
      if (aDef !== bDef) return bDef - aDef;
      const aStip = a.stipend ? 1 : 0;
      const bStip = b.stipend ? 1 : 0;
      if (aStip !== bStip) return bStip - aStip;
      const aNet = a.netFirstYearUniversityCost ?? Number.MAX_SAFE_INTEGER;
      const bNet = b.netFirstYearUniversityCost ?? Number.MAX_SAFE_INTEGER;
      return aNet - bNet;
    })
    .slice(0, 4);

  // Extract program-specific Required Documents (deduplicated & clean)
  const rawDocs = program?.documents?.length ? program.documents : fallbackDocuments;
  const requiredDocuments = Array.from(
    new Set(
      rawDocs
        .map((d) => cleanEvergreenNote(d))
        .filter((d): d is string => Boolean(d && d.length >= 3)),
    ),
  ).slice(0, 14);

  return {
    studyCurrency,
    lineItems,
    dormitoryOptions,
    scholarshipTiers,
    requiredDocuments,
    programRequirements: dedupedCatalogReqs,
    cscaRequirement: catalogCscaRequirement,
    matchingScholarships,
    sourceMode: 'catalog_fallback',
    activeBlueprint: null,
    noScholarshipConfirmed: false,
    counselorNotes: [],
  };
}
