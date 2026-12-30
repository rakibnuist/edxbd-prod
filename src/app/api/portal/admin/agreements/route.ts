import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/b2b-portal/prisma';
import { getSessionUser, isAdminRole } from '@/lib/b2b-portal/auth';
import { logActivity } from '@/lib/b2b-portal/activity';

const SendAgreementSchema = z.object({
  agencyId: z.string().min(1),
  serviceTrack: z.string().trim().min(2).max(140).optional(),
  recruitmentCountries: z.string().trim().min(2).max(300).optional(),
  territorialScope: z.string().trim().max(200).optional(),
  reviewNote: z.string().trim().max(1000).optional(),
});

export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user || !isAdminRole(user.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const parsed = SendAgreementSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid agreement payload' },
      { status: 400 },
    );
  }

  const agency = await prisma.agency.findUnique({ where: { id: parsed.data.agencyId } });
  if (!agency) {
    return NextResponse.json({ error: 'Agency not found' }, { status: 404 });
  }

  const count = await prisma.partnerAgreement.count();
  const agreementNo = `AGR-2027-${String(count + 101).padStart(4, '0')}`;

  const agreement = await prisma.partnerAgreement.create({
    data: {
      agreementNo,
      agencyId: agency.id,
      version: '2027.1',
      legalName: agency.name,
      ownerName: agency.ownerName || agency.name,
      contactName: agency.ownerName || agency.name,
      address: agency.address || `${agency.city}, ${agency.country}`,
      recruitmentCountries: parsed.data.recruitmentCountries || 'China, Malaysia',
      territorialScope: parsed.data.territorialScope || 'Non-Exclusive Academic Recruitment',
      tradeLicenseNumber: agency.registrationNumber || null,
      bankSnapshot: agency.bankAccountNumber
        ? `${agency.payoutMethod || 'SWIFT'} · ${agency.bankAccountName || agency.name} · ${agency.bankName || ''} (${agency.bankAccountNumber})`
        : 'To be completed by partner during e-signing',
      serviceTrack: parsed.data.serviceTrack || 'Multi-Destination B2B Desk',
      reviewNote:
        parsed.data.reviewNote ||
        'Sent by EduExpress HQ through the B2B Partner Portal. Please review terms, fill banking/legal fields, and e-sign online.',
      status: 'SENT',
    },
    include: { agency: { select: { code: true, name: true, country: true } } },
  });

  await logActivity({
    agencyId: agency.id,
    userId: user.id,
    actorName: user.fullName,
    actorRole: user.role,
    action: 'SEND_AGREEMENT',
    entityType: 'PartnerAgreement',
    entityId: agreement.id,
    summary: `Sent B2B Partner Agreement ${agreementNo} to ${agency.name} (${agency.code}) via Portal`,
  });

  return NextResponse.json({ ok: true, agreement }, { status: 201 });
}
