import 'server-only';
import type { ClearCostBlueprint } from '@prisma/client';
import prisma from '@/lib/prisma';
import type { UniversityProfileFee, UniversityProgramDetail } from '@/types/university-profile';
import type { ClearCostCurrency, ClearCostDormitoryOption } from './clear-cost-policy';
import { defaultCurrencyForCountry } from './clear-cost-policy';
import {
  normalizeClearCostDegreeLevel,
  type ClearCostBlueprintData,
  type ClearCostBlueprintExtraFee,
  type ClearCostBlueprintProgramOverride,
  type ClearCostBlueprintScholarshipRule,
} from './clear-cost-blueprint-shared';

function safeJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function serializeClearCostBlueprint(record: ClearCostBlueprint): ClearCostBlueprintData {
  return {
    id: record.id,
    universityId: record.universityId,
    universitySlug: record.universitySlug,
    universityName: record.universityName,
    city: record.city,
    country: record.country,
    degreeLevel: record.degreeLevel,
    studyCurrency: (record.studyCurrency || defaultCurrencyForCountry(record.country)) as ClearCostCurrency,
    tuitionPerYear: record.tuitionPerYear,
    tuitionNotes: record.tuitionNotes,
    applicationFeeAmount: record.applicationFeeAmount,
    applicationFeeNotes: record.applicationFeeNotes,
    enrollmentDepositAmount: record.enrollmentDepositAmount,
    enrollmentDepositCreditedToTuition: record.enrollmentDepositCreditedToTuition,
    enrollmentDepositRefundable: record.enrollmentDepositRefundable,
    enrollmentDepositNotes: record.enrollmentDepositNotes,
    dormitoryDepositAmount: record.dormitoryDepositAmount,
    dormitoryDepositRefundable: record.dormitoryDepositRefundable,
    insurancePerYear: record.insurancePerYear,
    inChinaMedicalOnce: record.inChinaMedicalOnce,
    residencePermitPerYear: record.residencePermitPerYear,
    requiresGuangdongNotarization: record.requiresGuangdongNotarization,
    notarizationEstimateAmount: record.notarizationEstimateAmount,
    otherMandatoryFees: safeJson<ClearCostBlueprintExtraFee[]>(record.otherMandatoryFeesJson, []),
    dormitoryOptions: safeJson<ClearCostDormitoryOption[]>(record.dormitoryOptionsJson, []),
    scholarshipRules: safeJson<ClearCostBlueprintScholarshipRule[]>(record.scholarshipRulesJson, []),
    noScholarshipConfirmed: record.noScholarshipConfirmed,
    requiredDocuments: safeJson<string[]>(record.requiredDocumentsJson, []),
    programRequirements: safeJson<string[]>(record.programRequirementsJson, []),
    cscaRequirement: record.cscaRequirement,
    applicablePrograms: safeJson<ClearCostBlueprintProgramOverride[]>(record.applicableProgramsJson, []),
    counselorNotes: safeJson<string[]>(record.counselorNotesJson, []),
    verificationStatus: record.verificationStatus === 'VERIFIED' ? 'VERIFIED' : 'NEEDS_REVIEW',
    verifiedBy: record.verifiedBy,
    verifiedAt: record.verifiedAt ? record.verifiedAt.toISOString() : null,
    validUntil: record.validUntil ? record.validUntil.toISOString() : null,
    sourceSummary: record.sourceSummary,
    updatedAt: record.updatedAt.toISOString(),
  };
}

export async function getClearCostBlueprintsForUniversity(
  universitySlug: string,
): Promise<ClearCostBlueprintData[]> {
  if (!universitySlug?.trim()) return [];
  const rows = await prisma.clearCostBlueprint.findMany({
    where: { universitySlug: universitySlug.trim() },
    orderBy: [{ degreeLevel: 'asc' }],
  });
  return rows.map(serializeClearCostBlueprint);
}

export function matchBlueprintForDegree(
  blueprints: ClearCostBlueprintData[],
  degreeLevel: string | null | undefined,
): ClearCostBlueprintData | null {
  if (!blueprints.length) return null;
  const target = normalizeClearCostDegreeLevel(degreeLevel).toLowerCase();
  return (
    blueprints.find((b) => normalizeClearCostDegreeLevel(b.degreeLevel).toLowerCase() === target) ||
    null
  );
}

function parseFeeNumericAmount(rawCost: string): { amount: number | null; currency?: string } {
  const clean = (rawCost || '').trim();
  if (!clean) return { amount: null };
  const currencyMatch = clean.match(/\b(CNY|RMB|USD|EUR|GBP|MYR|BDT|KRW|THB)\b/i);
  const currency = currencyMatch ? currencyMatch[1].toUpperCase().replace('RMB', 'CNY') : undefined;
  const numMatches = clean.match(/\d[\d,]*(?:\.\d+)?/g);
  if (!numMatches?.length) return { amount: null, currency };
  const nums = numMatches
    .map((m) => Number(m.replaceAll(',', '')))
    .filter((n) => Number.isFinite(n) && n > 0 && n < 10_000_000);
  return { amount: nums.length ? Math.min(...nums) : null, currency };
}

/**
 * Fixes the split-brain gap where deposits stored in Prisma `Fee` (e.g. NJIT's
 * Enrollment Deposit CNY 5,000 & Dormitory Deposit CNY 800) were missing from
 * `IntakeCampaign['university-profile-details']` program fee arrays!
 */
export function mergePrismaDepositsIntoPrograms(
  programs: UniversityProgramDetail[],
  prismaFees: Array<{ item: string; cost: string; notes?: string | null; refundable?: string }>,
  country: string,
): UniversityProgramDetail[] {
  if (!programs.length || !prismaFees.length) return programs;
  const defaultCur = defaultCurrencyForCountry(country);

  const depositFees = prismaFees.filter((f) => /deposit/i.test(f.item));
  if (!depositFees.length) return programs;

  return programs.map((prog) => {
    const existingText = prog.fees.map((f) => `${f.key} ${f.item}`.toLowerCase()).join(' | ');
    const extraFees: UniversityProfileFee[] = [];

    for (const dep of depositFees) {
      const lowerItem = dep.item.toLowerCase();
      const isDormDep = /dorm|hostel|room|accommodation/i.test(lowerItem);
      const isEnrollDep = /enroll|tuition|seat|registration|admission/i.test(lowerItem);

      if (isDormDep && /dorm.*deposit|room.*deposit|hostel.*deposit/i.test(existingText)) continue;
      if (isEnrollDep && /enroll.*deposit|seat.*deposit|tuition.*deposit/i.test(existingText)) continue;
      if (!isDormDep && !isEnrollDep && prog.fees.some((f) => f.key === 'deposit')) continue;

      const parsed = parseFeeNumericAmount(dep.cost);
      if (parsed.amount === null) continue;

      const isRefundable = /refundable/i.test(`${dep.item} ${dep.refundable || ''} ${dep.notes || ''}`);
      extraFees.push({
        key: isDormDep ? 'other' : 'deposit',
        item: isRefundable && !/refundable/i.test(dep.item) ? `${dep.item} (Refundable)` : dep.item,
        amount: parsed.amount,
        currency: parsed.currency || defaultCur,
        period: 'oneoff',
        stage: isDormDep ? 'in_china' : 'before_china',
        notes: dep.notes || (isDormDep ? 'Refundable upon checkout.' : 'Recorded university deposit — confirm if credited toward 1st-year tuition.'),
        ...(isEnrollDep ? { creditToward: 'tuition' as const } : {}),
      });
    }

    if (!extraFees.length) return prog;
    return { ...prog, fees: [...prog.fees, ...extraFees] };
  });
}
