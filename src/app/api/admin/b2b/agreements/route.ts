import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { isAdminRole } from '@/lib/auth';
import { verifyLiveAdminUser } from '@/lib/auth-user';
import { prisma as b2bPrisma } from '@/lib/b2b-portal/prisma';
import { generateUniqueAgreementNo } from '@/lib/b2b-alignment';
import {
  DEFAULT_ALL_DESTINATIONS_LABEL,
  parseAgencyCommercialSchedule,
} from '@/lib/b2b-portal/commercial-schedule';

const CommercialTermsOverrideSchema = z
  .object({
    profile: z.enum(['BANGLADESH_BDT', 'INTERNATIONAL_USD']).optional(),
    chinaJw202Bdt: z.number().int().min(0).max(5_000_000).optional(),
    chinaFullPackageBdt: z.number().int().min(0).max(5_000_000).optional(),
    chinaIncludesAppFeesCount: z.number().int().min(0).max(20).optional(),
    commissionShareMinPct: z.number().int().min(0).max(100).optional(),
    commissionShareMaxPct: z.number().int().min(0).max(100).optional(),
    commissionNegotiableNote: z.string().trim().max(400).optional(),
    otherCountriesB2cBdt: z.number().int().min(0).max(5_000_000).optional(),
    otherCountriesPartnerBdt: z.number().int().min(0).max(5_000_000).optional(),
    otherCountriesNote: z.string().trim().max(400).optional(),
    chinaStandardUsd: z.number().int().min(0).max(10_000).optional(),
    chinaSilverUsd: z.number().int().min(0).max(10_000).optional(),
    chinaGoldUsd: z.number().int().min(0).max(10_000).optional(),
    cancellationPreAdmissionBdt: z.number().int().min(0).max(1_000_000).optional(),
    cancellationJw202Bdt: z.number().int().min(0).max(1_000_000).optional(),
    cancellationVisaBdt: z.number().int().min(0).max(1_000_000).optional(),
    portalGovernanceEnabled: z.boolean().optional(),
    effectiveLabel: z.string().trim().max(80).optional(),
    customNote: z.string().trim().max(600).optional(),
  })
  .optional();

const SendAgreementSchema = z.object({
  agencyId: z.string().min(1),
  serviceTrack: z.string().trim().min(2).max(140).optional(),
  recruitmentCountries: z.string().trim().min(2).max(500).optional(),
  reviewNote: z.string().trim().max(1000).optional(),
  partnerDescription: z.string().trim().max(200).optional(),
  selectedPackage: z
    .enum(['FLEXIBLE_PER_STUDENT', 'JW202_PACKAGE', 'FULL_PACKAGE', 'LIVE_PORTAL_ANNEX'])
    .optional(),
  includeCommercialSchedule: z.boolean().optional(),
  commercialTerms: CommercialTermsOverrideSchema,
  saveCommercialTermsToAgency: z.boolean().optional(),
});

export async function POST(request: NextRequest) {
  const admin = await verifyLiveAdminUser(request);
  if (!admin || !isAdminRole(admin.role)) {
    return NextResponse.json({ error: 'Unauthorized — Admin access required' }, { status: 403 });
  }

  const parsed = SendAgreementSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid agreement payload' },
      { status: 400 },
    );
  }

  const agency = await b2bPrisma.agency.findUnique({ where: { id: parsed.data.agencyId } });
  if (!agency) {
    return NextResponse.json({ error: 'Agency not found' }, { status: 404 });
  }

  const baseSchedule = parseAgencyCommercialSchedule(agency.commercialTermsJson, agency.country);
  const mergedSchedule = parsed.data.commercialTerms
    ? parseAgencyCommercialSchedule(
        JSON.stringify({ ...baseSchedule, ...parsed.data.commercialTerms }),
        agency.country,
      )
    : baseSchedule;
  const serializedSchedule = JSON.stringify(mergedSchedule);

  if (parsed.data.saveCommercialTermsToAgency && parsed.data.commercialTerms) {
    await b2bPrisma.agency.update({
      where: { id: agency.id },
      data: { commercialTermsJson: serializedSchedule },
    });
  }

  const includeCommercialSchedule = parsed.data.includeCommercialSchedule ?? false;
  const selectedPackage =
    parsed.data.selectedPackage ||
    (includeCommercialSchedule ? 'FLEXIBLE_PER_STUDENT' : 'LIVE_PORTAL_ANNEX');

  const agreementNo = await generateUniqueAgreementNo();

  const agreement = await b2bPrisma.partnerAgreement.create({
    data: {
      agreementNo,
      agencyId: agency.id,
      version: '2027.2',
      legalName: agency.name,
      partnerDescription: parsed.data.partnerDescription || null,
      ownerName: agency.ownerName || agency.name,
      contactName: agency.ownerName || agency.name,
      address: agency.address || `${agency.city}, ${agency.country}`,
      recruitmentCountries: parsed.data.recruitmentCountries || DEFAULT_ALL_DESTINATIONS_LABEL,
      territorialScope: 'Non-Exclusive Academic Recruitment',
      tradeLicenseNumber: agency.registrationNumber || null,
      bankSnapshot: agency.bankAccountNumber
        ? `${agency.payoutMethod || 'SWIFT'} · ${agency.bankAccountName || agency.name} · ${agency.bankName || ''} (${agency.bankAccountNumber})`
        : 'To be completed by partner during online e-signing',
      serviceTrack:
        parsed.data.serviceTrack ||
        (mergedSchedule.profile === 'BANGLADESH_BDT'
          ? 'Bangladesh Partner Desk (China BDT + Commission & Global)'
          : 'International Multi-Destination B2B Desk'),
      selectedPackage,
      includeCommercialSchedule,
      commercialTermsJson: serializedSchedule,
      reviewNote:
        parsed.data.reviewNote ||
        'Sent by EduExpress HQ through the B2B Portal. Please review the 17-section MOU and Schedule A, confirm legal/bank details, and e-sign online.',
      status: 'SENT',
    },
    include: { agency: { select: { code: true, name: true, country: true } } },
  });

  await b2bPrisma.activityLog.create({
    data: {
      agencyId: agency.id,
      actorName: admin.email,
      actorRole: 'SUPER_ADMIN',
      action: 'SEND_AGREEMENT',
      entityType: 'PartnerAgreement',
      entityId: agreement.id,
      summary: `Sent B2B MOU ${agreementNo} (${includeCommercialSchedule ? 'Schedule A embedded' : 'Live Portal Schedule A'}) to ${agency.name} (${agency.code})`,
    },
  });

  return NextResponse.json({ ok: true, agreement }, { status: 201 });
}
