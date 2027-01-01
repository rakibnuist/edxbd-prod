import 'server-only';

import { GoogleGenAI } from '@google/genai';
import {
  defaultCurrencyForCountry,
  type ClearCostCurrency,
  type ClearCostDormitoryOption,
} from './clear-cost-policy';
import {
  normalizeClearCostDegreeLevel,
  type ClearCostBlueprintScholarshipRule,
} from './clear-cost-blueprint-shared';

const BROCHURE_PARSER_MODEL = 'gemini-4-hydrogen';

export interface ParsedBrochureBlueprintResult {
  mode: 'gemini' | 'rule_engine';
  studyCurrency: ClearCostCurrency;
  tuitionPerYear: number | null;
  tuitionNotes: string | null;
  applicationFeeAmount: number | null;
  enrollmentDepositAmount: number | null;
  enrollmentDepositCreditedToTuition: boolean;
  dormitoryDepositAmount: number | null;
  insurancePerYear: number | null;
  inChinaMedicalOnce: number | null;
  residencePermitPerYear: number | null;
  requiresGuangdongNotarization: boolean;
  dormitoryOptions: ClearCostDormitoryOption[];
  scholarshipRules: ClearCostBlueprintScholarshipRule[];
  requiredDocuments: string[];
  counselorNotes: string[];
  warnings: string[];
}

const BROCHURE_SCHEMA = {
  type: 'object',
  properties: {
    studyCurrency: { type: 'string', enum: ['CNY', 'MYR', 'GBP', 'EUR', 'USD', 'BDT', 'KRW', 'THB'] },
    tuitionPerYear: { type: ['number', 'null'] },
    tuitionNotes: { type: ['string', 'null'] },
    applicationFeeAmount: { type: ['number', 'null'] },
    enrollmentDepositAmount: { type: ['number', 'null'] },
    enrollmentDepositCreditedToTuition: { type: 'boolean' },
    dormitoryDepositAmount: { type: ['number', 'null'] },
    insurancePerYear: { type: ['number', 'null'] },
    inChinaMedicalOnce: { type: ['number', 'null'] },
    residencePermitPerYear: { type: ['number', 'null'] },
    requiresGuangdongNotarization: { type: 'boolean' },
    dormitoryOptions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          label: { type: 'string' },
          amount: { type: ['number', 'null'] },
          periodLabel: { type: 'string' },
        },
        required: ['label', 'amount'],
      },
    },
    scholarshipRules: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          category: { type: 'string' },
          title: { type: 'string' },
          tuitionWaiverType: { type: 'string', enum: ['percent', 'fixed', 'none'] },
          tuitionWaiverValue: { type: 'number' },
          waivesDorm: { type: 'boolean' },
          waivesInsurance: { type: 'boolean' },
          stipend: { type: ['string', 'null'] },
          renewalCondition: { type: ['string', 'null'] },
          notes: { type: 'string' },
        },
        required: ['category', 'tuitionWaiverType', 'tuitionWaiverValue', 'waivesDorm', 'waivesInsurance'],
      },
    },
    requiredDocuments: { type: 'array', items: { type: 'string' } },
    counselorNotes: { type: 'array', items: { type: 'string' } },
    warnings: { type: 'array', items: { type: 'string' } },
  },
  required: ['studyCurrency', 'dormitoryOptions', 'scholarshipRules', 'requiredDocuments'],
};

const PARSER_SYSTEM_INSTRUCTION = [
  'You are an exact financial data extractor for EduExpress International ClearCost™ Blueprints.',
  'Extract ONLY factual numbers and rules present in the pasted university admission brochure/notice text.',
  'CRITICAL ANTI-MISTAKE RULES:',
  '1. NEVER invent numbers. If a fee is not stated in the text, return null.',
  '2. Convert RMB to CNY. Always extract annual (/ Year) amounts where possible.',
  '3. DORMITORIES: Extract EVERY room tier separately (e.g., 4-Bed Shared, 2-Bed Twin, 1-Bed Single) with exact numeric annual amount.',
  '4. SEPARATE In-China Physical Check (paid once only in 1st year) from Residence Permit (/ Year). Never combine them.',
  '5. DEPOSITS: Separate Enrollment/Tuition Deposit (and set enrollmentDepositCreditedToTuition=true if it counts toward tuition) from Dormitory Deposit.',
  '6. SCHOLARSHIPS: Extract EVERY scholarship category (Type A, Type B, Type C, Class 1/2/3, CSC, Provincial, Jasmine, Presidential) separately! Set tuitionWaiverType="percent" (e.g. 100 or 50) or "fixed" (exact CNY/year), waivesDorm (true/false), waivesInsurance (true/false), stipend (e.g. "CNY 1,500 / Month" or null), AND renewalCondition (exact university condition to continue/renew the scholarship from Year 2+, such as GPA threshold, ranking %, attendance %, or passing all courses).',
  '7. REQUIRED DOCUMENTS: Extract the exact application documents listed for the target degree level.',
  '8. Set requiresGuangdongNotarization=true ONLY if the brochure explicitly mandates notarization/apostille/courier of hard-copy documents.',
].join('\n');

function extractFirstNumberNear(text: string, regex: RegExp): number | null {
  const m = text.match(regex);
  if (!m) return null;
  const raw = m[1] || m[2] || '';
  const val = Number(raw.replaceAll(',', ''));
  return Number.isFinite(val) && val > 0 ? val : null;
}

/**
 * Deterministic regex fallback parser when GEMINI_API_KEY is not configured or unavailable.
 */
function parseBrochureLocally(rawText: string, country: string): ParsedBrochureBlueprintResult {
  const currency = defaultCurrencyForCountry(country);
  const text = rawText.replace(/RMB|¥/gi, 'CNY ');

  const tuitionPerYear = extractFirstNumberNear(
    text,
    /tuition(?:\s+fee)?[^0-9\n]{0,35}(?:CNY|USD|EUR|GBP|MYR)?\s*([\d,]{3,7})/i,
  );
  const applicationFeeAmount = extractFirstNumberNear(
    text,
    /application\s+fee[^0-9\n]{0,30}(?:CNY|USD|EUR|GBP|MYR)?\s*([\d,]{2,6})/i,
  );
  const enrollmentDepositAmount = extractFirstNumberNear(
    text,
    /(?:enrollment|registration|seat|tuition)\s+deposit[^0-9\n]{0,30}(?:CNY|USD|EUR|GBP|MYR)?\s*([\d,]{3,6})/i,
  );
  const dormitoryDepositAmount = extractFirstNumberNear(
    text,
    /(?:dormitory|dorm|accommodation|room)\s+deposit[^0-9\n]{0,30}(?:CNY|USD|EUR|GBP|MYR)?\s*([\d,]{2,6})/i,
  );
  const insurancePerYear = extractFirstNumberNear(
    text,
    /insurance[^0-9\n]{0,35}(?:CNY|USD|EUR|GBP|MYR)?\s*([\d,]{2,5})/i,
  );
  const inChinaMedicalOnce = extractFirstNumberNear(
    text,
    /(?:physical\s+(?:check|exam\w*)|medical\s+(?:check|exam\w*))[^0-9\n]{0,35}(?:CNY|USD|EUR|GBP|MYR)?\s*([\d,]{2,5})/i,
  );
  const residencePermitPerYear = extractFirstNumberNear(
    text,
    /residence\s+permit[^0-9\n]{0,35}(?:CNY|USD|EUR|GBP|MYR)?\s*([\d,]{2,5})/i,
  );

  // Extract room tiers
  const dormitoryOptions: ClearCostDormitoryOption[] = [];
  const roomPatterns: Array<{ label: string; re: RegExp }> = [
    { label: '4-Bed Shared Room', re: /(?:4[- ]?bed|quad|four[- ]?bed)[^0-9\n]{0,35}(?:CNY|USD|EUR|GBP|MYR)?\s*([\d,]{3,6})/i },
    { label: '2-Bed Twin Room', re: /(?:2[- ]?bed|double|twin|two[- ]?bed)[^0-9\n]{0,35}(?:CNY|USD|EUR|GBP|MYR)?\s*([\d,]{3,6})/i },
    { label: '1-Bed Single Room', re: /(?:1[- ]?bed|single|one[- ]?bed)[^0-9\n]{0,35}(?:CNY|USD|EUR|GBP|MYR)?\s*([\d,]{3,6})/i },
  ];
  for (const rp of roomPatterns) {
    const amt = extractFirstNumberNear(text, rp.re);
    if (amt !== null) {
      dormitoryOptions.push({
        label: rp.label,
        amount: amt,
        currency,
        periodLabel: '/ Year',
        isCalculatedLowest: false,
      });
    }
  }
  if (dormitoryOptions.length === 0) {
    const genericDorm = extractFirstNumberNear(
      text,
      /(?:dormitory|accommodation|hostel)(?:\s+fee)?[^0-9\n]{0,35}(?:CNY|USD|EUR|GBP|MYR)?\s*([\d,]{3,6})/i,
    );
    if (genericDorm !== null) {
      dormitoryOptions.push({
        label: 'Standard Shared Room',
        amount: genericDorm,
        currency,
        periodLabel: '/ Year',
        isCalculatedLowest: true,
      });
    }
  }

  // Extract Type A / B / C or Class 1 / 2 / 3 scholarship lines
  const scholarshipRules: ClearCostBlueprintScholarshipRule[] = [];
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  for (const line of lines) {
    const catMatch = line.match(
      /\b(Type\s*[A-D1-4]|Class\s*[1-4A-D]|First\s*Class|Second\s*Class|Third\s*Class|CSC|Jasmine|Provincial|Presidential)\b/i,
    );
    if (!catMatch) continue;
    if (!/tuition|waiv|free|dorm|stipend|cny|scholarship|grant|award|cover/i.test(line)) continue;

    const category = catMatch[1].replace(/\s+/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
    if (scholarshipRules.some((r) => r.category.toLowerCase() === category.toLowerCase())) continue;

    const pctMatch = line.match(/(\d{1,3})%\s*(?:off\s+|of\s+)?tuition/i);
    const fullTuition = /\b(100%|full|free)\s+tuition|\btuition\s+(?:waiver|free|exempt)/i.test(line);
    const fixedMatch = line.match(/(?:CNY|USD|EUR|GBP|MYR)\s*([\d,]{3,6})(?!\s*\/\s*m)/i);
    const stipendMatch = line.match(/(?:stipend|living\s+allowance|monthly)[^0-9\n]{0,20}(?:CNY|USD|EUR|GBP|MYR)?\s*([\d,]{3,5})(?:\s*\/\s*month|\/mo| per month)?/i);

    let tuitionWaiverType: 'percent' | 'fixed' | 'none' = 'none';
    let tuitionWaiverValue = 0;
    if (pctMatch) {
      tuitionWaiverType = 'percent';
      tuitionWaiverValue = Math.min(100, Number(pctMatch[1]));
    } else if (fullTuition) {
      tuitionWaiverType = 'percent';
      tuitionWaiverValue = 100;
    } else if (fixedMatch) {
      tuitionWaiverType = 'fixed';
      tuitionWaiverValue = Number(fixedMatch[1].replaceAll(',', ''));
    }

    scholarshipRules.push({
      id: `rule-${scholarshipRules.length + 1}`,
      category,
      title: undefined,
      tuitionWaiverType,
      tuitionWaiverValue,
      waivesDorm: /\b(free|waiv\w*|cover\w*)\s+(?:campus\s+)?(?:dorm|accommodation|housing|hostel)|\bdorm(?:itory)?\s+(?:free|waiver)/i.test(line),
      waivesInsurance: /\binsurance\b/i.test(line),
      stipend: stipendMatch ? `${currency} ${Number(stipendMatch[1].replaceAll(',', '')).toLocaleString('en-US')} / Month` : null,
    });
  }

  // Extract document checklist bullets
  const docLines = lines.filter(
    (l) =>
      /^(?:[-*•\d.)]+\s*)?(?:passport|transcript|certificate|diploma|recommendation|study plan|research proposal|physical exam|medical|non-criminal|police|bank statement|ielts|toefl|hsk|cv|resume|photo)/i.test(
        l,
      ) && l.length <= 160,
  );
  const requiredDocuments = Array.from(
    new Set(docLines.map((l) => l.replace(/^[-*•\d.)\s]+/, '').trim())),
  ).slice(0, 14);

  return {
    mode: 'rule_engine',
    studyCurrency: currency,
    tuitionPerYear,
    tuitionNotes: null,
    applicationFeeAmount,
    enrollmentDepositAmount,
    enrollmentDepositCreditedToTuition: /credit|deduct|offset|toward\s+tuition/i.test(text),
    dormitoryDepositAmount,
    insurancePerYear,
    inChinaMedicalOnce,
    residencePermitPerYear,
    requiresGuangdongNotarization: /notari[sz]ed\s+hard\s*copy|courier\s+original|guangdong\s+notari/i.test(text),
    dormitoryOptions,
    scholarshipRules,
    requiredDocuments,
    counselorNotes: [],
    warnings: [
      'Extracted via local pattern parser — please double-check all extracted numbers and scholarship rules before marking Verified.',
    ],
  };
}

export async function parseUniversityBrochureToBlueprint(input: {
  brochureText: string;
  universityName: string;
  country: string;
  degreeLevel: string;
}): Promise<ParsedBrochureBlueprintResult> {
  const local = parseBrochureLocally(input.brochureText, input.country);
  const apiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
  if (!apiKey) return local;

  try {
    const ai = new GoogleGenAI({ apiKey });
    const promptPayload = {
      universityName: input.universityName,
      country: input.country,
      targetDegreeLevel: normalizeClearCostDegreeLevel(input.degreeLevel),
      brochureText: input.brochureText.slice(0, 14_000),
    };

    const interaction = await ai.interactions.create(
      {
        model: BROCHURE_PARSER_MODEL,
        system_instruction: PARSER_SYSTEM_INSTRUCTION,
        input: JSON.stringify(promptPayload),
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: BROCHURE_SCHEMA,
        },
        generation_config: {
          max_output_tokens: 2000,
          thinking_level: 'low',
        },
      },
      { timeout_ms: 18_000 },
    );

    const outputText = interaction.output_text?.trim();
    if (!outputText) return local;
    const obj = JSON.parse(outputText) as Record<string, unknown>;
    const validCur = (['CNY', 'MYR', 'GBP', 'EUR', 'USD', 'BDT', 'KRW', 'THB'].includes(String(obj.studyCurrency))
      ? String(obj.studyCurrency)
      : local.studyCurrency) as ClearCostCurrency;

    const toNum = (v: unknown): number | null =>
      typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null;

    const dorms: ClearCostDormitoryOption[] = Array.isArray(obj.dormitoryOptions)
      ? obj.dormitoryOptions
          .filter((d): d is Record<string, unknown> => Boolean(d && typeof d === 'object'))
          .map((d) => ({
            label: String(d.label || 'Campus Dormitory').trim(),
            amount: toNum(d.amount),
            currency: validCur,
            periodLabel: String(d.periodLabel || '/ Year'),
            isCalculatedLowest: false,
          }))
      : local.dormitoryOptions;

    const rules: ClearCostBlueprintScholarshipRule[] = Array.isArray(obj.scholarshipRules)
      ? obj.scholarshipRules
          .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === 'object' && r.category))
          .map((r, idx) => ({
            id: `ai-rule-${idx + 1}`,
            category: String(r.category).trim().slice(0, 50),
            title: typeof r.title === 'string' && r.title.trim() ? r.title.trim().slice(0, 100) : undefined,
            tuitionWaiverType:
              r.tuitionWaiverType === 'percent' || r.tuitionWaiverType === 'fixed' ? r.tuitionWaiverType : 'none',
            tuitionWaiverValue: typeof r.tuitionWaiverValue === 'number' && Number.isFinite(r.tuitionWaiverValue)
              ? Math.max(0, r.tuitionWaiverValue)
              : 0,
            waivesDorm: Boolean(r.waivesDorm),
            waivesInsurance: Boolean(r.waivesInsurance),
            stipend: typeof r.stipend === 'string' && r.stipend.trim() ? r.stipend.trim().slice(0, 60) : null,
            renewalCondition:
              typeof r.renewalCondition === 'string' && r.renewalCondition.trim()
                ? r.renewalCondition.trim().slice(0, 280)
                : undefined,
            notes: typeof r.notes === 'string' && r.notes.trim() ? r.notes.trim().slice(0, 180) : undefined,
          }))
      : local.scholarshipRules;

    const docs = Array.isArray(obj.requiredDocuments)
      ? obj.requiredDocuments.map((d) => String(d).trim()).filter(Boolean).slice(0, 14)
      : local.requiredDocuments;

    return {
      mode: 'gemini',
      studyCurrency: validCur,
      tuitionPerYear: toNum(obj.tuitionPerYear) ?? local.tuitionPerYear,
      tuitionNotes: typeof obj.tuitionNotes === 'string' ? obj.tuitionNotes : null,
      applicationFeeAmount: toNum(obj.applicationFeeAmount) ?? local.applicationFeeAmount,
      enrollmentDepositAmount: toNum(obj.enrollmentDepositAmount) ?? local.enrollmentDepositAmount,
      enrollmentDepositCreditedToTuition:
        typeof obj.enrollmentDepositCreditedToTuition === 'boolean'
          ? obj.enrollmentDepositCreditedToTuition
          : local.enrollmentDepositCreditedToTuition,
      dormitoryDepositAmount: toNum(obj.dormitoryDepositAmount) ?? local.dormitoryDepositAmount,
      insurancePerYear: toNum(obj.insurancePerYear) ?? local.insurancePerYear,
      inChinaMedicalOnce: toNum(obj.inChinaMedicalOnce) ?? local.inChinaMedicalOnce,
      residencePermitPerYear: toNum(obj.residencePermitPerYear) ?? local.residencePermitPerYear,
      requiresGuangdongNotarization: Boolean(obj.requiresGuangdongNotarization),
      dormitoryOptions: dorms,
      scholarshipRules: rules,
      requiredDocuments: docs,
      counselorNotes: Array.isArray(obj.counselorNotes)
        ? obj.counselorNotes.map((n) => String(n).trim()).filter(Boolean).slice(0, 5)
        : [],
      warnings: Array.isArray(obj.warnings)
        ? obj.warnings.map((w) => String(w).trim()).filter(Boolean).slice(0, 5)
        : [],
    };
  } catch (err) {
    console.warn(
      '[gemini-clear-cost-parser] Falling back to local rule parser:',
      err instanceof Error ? err.message : 'Unknown error',
    );
    return local;
  }
}
