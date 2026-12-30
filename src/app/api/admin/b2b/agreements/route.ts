import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { isAdminRole } from '@/lib/auth';
import { verifyLiveAdminUser } from '@/lib/auth-user';
import { prisma as b2bPrisma } from '@/lib/b2b-portal/prisma';

const SendAgreementSchema = z.object({
  agencyId: z.string().min(1),
  serviceTrack: z.string().trim().min(2).max(140).optional(),
  recruitmentCountries: z.string().trim().min(2).max(300).optional(),
  reviewNote: z.string().trim().max(1000).optional(),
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

  const count = await b2bPrisma.partnerAgreement.count();
  const agreementNo = `AGR-2027-${String(count + 101).padStart(4, '0')}`;

  const agreement = await b2bPrisma.partnerAgreement.create({
    data: {
      agreementNo,
      agencyId: agency.id,
      version: '2027.1',
      legalName: agency.name,
      ownerName: agency.ownerName || agency.name,
      contactName: agency.ownerName || agency.name,
      address: agency.address || `${agency.city}, ${agency.country}`,
      recruitmentCountries: parsed.data.recruitmentCountries || 'China, Malaysia',
      territorialScope: 'Non-Exclusive Academic Recruitment',
      tradeLicenseNumber: agency.registrationNumber || null,
      bankSnapshot: agency.bankAccountNumber
        ? `${agency.payoutMethod || 'SWIFT'} · ${agency.bankAccountName || agency.name} · ${agency.bankName || ''} (${agency.bankAccountNumber})`
        : 'To be completed by partner during online e-signing',
      serviceTrack: parsed.data.serviceTrack || 'China & Malaysia Multi-Destination Desk',
      reviewNote:
        parsed.data.reviewNote ||
        'Sent by EduExpress HQ through the B2B Portal. Please review terms, fill legal/bank details, and e-sign online.',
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
      summary: `Sent B2B Agreement ${agreementNo} to ${agency.name} (${agency.code}) from /admin/b2b`,
    },
  });

  return NextResponse.json({ ok: true, agreement }, { status: 201 });
}
