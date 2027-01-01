import 'server-only';
import type { IssuedClearCostSheet } from '@prisma/client';
import prisma from '@/lib/prisma';
import {
  CLEARCOST_PACKAGES,
  calculateSheetTotals,
  type ClearCostCurrency,
  type ClearCostLineItem,
  type ClearCostPackageTier,
  type ClearCostProtectionOption,
  type ClearCostSheetDocument,
  type ClearCostSheetStatus,
  type ClearCostTotals,
  type SerializedIssuedClearCost,
} from './clear-cost-policy';
import { signClearCostToken } from './clear-cost-token';
import { SITE_URL } from './site-urls';

export type { SerializedIssuedClearCost };

export function computeEffectiveSheetStatus(record: {
  status: string;
  validUntil: Date;
}): ClearCostSheetStatus {
  const upper = (record.status || 'ISSUED').toUpperCase();
  if (upper === 'ACKNOWLEDGED') return 'ACKNOWLEDGED';
  if (upper === 'SUPERSEDED') return 'SUPERSEDED';
  if (upper === 'VOID') return 'VOID';
  if (upper === 'EXPIRED') return 'EXPIRED';
  if (record.validUntil.getTime() < Date.now()) return 'EXPIRED';
  return 'ISSUED';
}

function safeParseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function serializeIssuedClearCost(record: IssuedClearCostSheet): SerializedIssuedClearCost {
  const lineItems = safeParseJson<ClearCostLineItem[]>(record.lineItemsJson, []);
  const studyCurrency = (record.studyCurrency || 'CNY') as ClearCostCurrency;
  const totals = safeParseJson<ClearCostTotals>(
    record.totalsJson,
    calculateSheetTotals(lineItems, studyCurrency, record.fxRateToBdt),
  );
  const notes = safeParseJson<string[]>(record.notesJson, []);
  const status = computeEffectiveSheetStatus(record);
  const token = signClearCostToken(record.sheetCode);
  const packageTier = (
    record.packageTier in CLEARCOST_PACKAGES ? record.packageTier : 'CHINA_2L'
  ) as ClearCostPackageTier;

  return {
    id: record.id,
    sheetCode: record.sheetCode,
    version: record.version,
    status,
    rawStatus: record.status,
    leadId: record.leadId,
    studentName: record.studentName,
    leadRef: record.leadRef,
    universityId: record.universityId,
    universityName: record.universityName,
    universitySlug: record.universitySlug,
    city: record.city,
    country: record.country,
    programName: record.programName,
    degreeLevel: record.degreeLevel,
    intake: record.intake,
    recognitionAuthority: record.recognitionAuthority,
    recognitionSourceUrl: record.recognitionSourceUrl,
    packageTier,
    packageTitle: record.packageTitle,
    serviceFeeBdt: record.serviceFeeBdt,
    paymentProtectionOption: (record.paymentProtectionOption || 'NONE') as ClearCostProtectionOption,
    studyCurrency,
    fxRateToBdt: record.fxRateToBdt,
    fxRateDate: record.fxRateDate,
    scholarshipTitle: record.scholarshipTitle,
    scholarshipConfirmed: record.scholarshipConfirmed,
    scholarshipNote: record.scholarshipNote,
    lineItems,
    dormitoryOptions: totals.dormitoryOptions || [],
    scholarshipTiers: totals.scholarshipTiers || [],
    requiredDocuments: totals.requiredDocuments || [],
    programRequirements: totals.programRequirements || [],
    cscaRequirement: totals.cscaRequirement ?? null,
    totals,
    notes,
    counselorName: record.counselorName,
    counselorRole: record.counselorRole,
    counselorPhone: record.counselorPhone,
    issuedAt: record.issuedAt.toISOString(),
    validUntil: record.validUntil.toISOString(),
    acknowledgedAt: record.acknowledgedAt ? record.acknowledgedAt.toISOString() : null,
    acknowledgedByName: record.acknowledgedByName,
    acknowledgedRelation: record.acknowledgedRelation,
    hasSignature: Boolean(record.acknowledgedSignatureDataUrl),
    verifyUrl: `${SITE_URL}/verify-cost/${encodeURIComponent(record.sheetCode)}`,
    pdfUrl: `/api/clear-cost/${encodeURIComponent(record.sheetCode)}/pdf?token=${token}`,
  };
}

export function toClearCostPdfDocument(record: IssuedClearCostSheet): ClearCostSheetDocument {
  const serialized = serializeIssuedClearCost(record);
  return {
    mode: 'official_issued',
    status: serialized.status,
    sheetCode: serialized.sheetCode,
    version: serialized.version,
    issuedAt: serialized.issuedAt,
    validUntil: serialized.validUntil,
    verifyUrl: serialized.verifyUrl,
    studentName: serialized.studentName,
    leadRef: serialized.leadRef,
    universityName: serialized.universityName,
    universitySlug: serialized.universitySlug,
    city: serialized.city,
    country: serialized.country,
    programName: serialized.programName,
    degreeLevel: serialized.degreeLevel,
    intake: serialized.intake,
    recognitionAuthority: serialized.recognitionAuthority,
    recognitionSourceUrl: serialized.recognitionSourceUrl,
    scholarshipTitle: serialized.scholarshipTitle,
    scholarshipConfirmed: serialized.scholarshipConfirmed,
    scholarshipNote: serialized.scholarshipNote,
    packageTier: serialized.packageTier,
    packageTitle: serialized.packageTitle,
    serviceFeeBdt: serialized.serviceFeeBdt,
    paymentProtectionOption: serialized.paymentProtectionOption,
    studyCurrency: serialized.studyCurrency,
    fxRateToBdt: serialized.fxRateToBdt,
    fxRateDate: serialized.fxRateDate,
    lineItems: serialized.lineItems,
    dormitoryOptions: serialized.dormitoryOptions || [],
    scholarshipTiers: serialized.scholarshipTiers || [],
    requiredDocuments: serialized.requiredDocuments || [],
    programRequirements: serialized.programRequirements || [],
    cscaRequirement: serialized.cscaRequirement ?? null,
    notes: serialized.notes,
    counselorName: serialized.counselorName,
    counselorRole: serialized.counselorRole,
    counselorPhone: serialized.counselorPhone,
    acknowledgment: record.acknowledgedAt
      ? {
          acknowledgedAt: record.acknowledgedAt.toISOString(),
          acknowledgedByName: record.acknowledgedByName || record.studentName,
          acknowledgedRelation: record.acknowledgedRelation || 'Student',
          signatureDataUrl: record.acknowledgedSignatureDataUrl,
          acknowledgedIp: record.acknowledgedIp,
        }
      : null,
  };
}

/**
 * Generates sequential versioned ClearCost sheet codes:
 * - First sheet for a lead: CCS-2027-0001-V1
 * - Revised sheet for same lead: CCS-2027-0001-V2 (preserves the lead's series number)
 */
export async function generateNextClearCostCode(leadId: string): Promise<{ sheetCode: string; version: number }> {
  const existingForLead = await prisma.issuedClearCostSheet.findFirst({
    where: { leadId },
    orderBy: { version: 'desc' },
    select: { sheetCode: true, version: true },
  });

  if (existingForLead) {
    const nextVersion = existingForLead.version + 1;
    const base = existingForLead.sheetCode.replace(/-V\d+$/i, '');
    return { sheetCode: `${base}-V${nextVersion}`, version: nextVersion };
  }

  const year = new Date().getUTCFullYear();
  const totalCount = await prisma.issuedClearCostSheet.count();
  let seq = totalCount + 1;
  while (seq < totalCount + 50) {
    const candidate = `CCS-${year}-${String(seq).padStart(4, '0')}-V1`;
    const taken = await prisma.issuedClearCostSheet.findUnique({
      where: { sheetCode: candidate },
      select: { id: true },
    });
    if (!taken) return { sheetCode: candidate, version: 1 };
    seq += 1;
  }
  const fallback = `CCS-${year}-${Date.now().toString().slice(-6)}-V1`;
  return { sheetCode: fallback, version: 1 };
}
