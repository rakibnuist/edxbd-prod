import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/b2b-portal/prisma';
import { getSessionUser, isAdminRole } from '@/lib/b2b-portal/auth';
import { logActivity } from '@/lib/b2b-portal/activity';
import { getClientIp } from '@/lib/b2b-portal/rate-limit';

const SubmitAgreementSchema = z.object({
  legalName: z.string().trim().min(2).max(160),
  ownerName: z.string().trim().min(2).max(120),
  contactName: z.string().trim().min(2).max(120),
  address: z.string().trim().min(5).max(260),
  website: z.string().trim().max(200).optional(),
  socialMediaUrl: z.string().trim().max(200).optional(),
  recruitmentCountries: z.string().trim().min(2).max(300),
  territorialScope: z.string().trim().max(200).optional(),
  annualGoal: z.number().int().min(1).max(10000).optional(),
  tradeLicenseNumber: z.string().trim().min(2).max(120),
  payoutMethod: z.enum(['SEPA', 'SWIFT', 'WISE', 'LOCAL_BANK']).default('SWIFT'),
  bankAccountName: z.string().trim().min(2).max(160),
  bankAccountNumber: z.string().trim().min(4).max(80),
  bankName: z.string().trim().min(2).max(120),
  swiftCode: z.string().trim().min(2).max(40),
  signedByName: z.string().trim().min(2, 'Please type your full legal name to e-sign').max(120),
  signatoryTitle: z.string().trim().max(120).optional(),
  serviceTrack: z.string().trim().max(120).optional(),
  signatureDataUrl: z
    .string()
    .max(320_000)
    .refine(
      (val) => !val || val.startsWith('data:image/png;base64,'),
      'Invalid signature image format',
    )
    .optional()
    .nullable(),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = isAdminRole(user.role);
  const scope = admin ? {} : { agencyId: user.agencyId ?? '__none__' };

  const [agency, agreements, certificates] = await Promise.all([
    user.agencyId ? prisma.agency.findUnique({ where: { id: user.agencyId } }) : Promise.resolve(null),
    prisma.partnerAgreement.findMany({
      where: scope,
      orderBy: { createdAt: 'desc' },
      include: { agency: { select: { code: true, name: true, country: true } } },
    }),
    prisma.partnerCertificate.findMany({
      where: scope,
      orderBy: { createdAt: 'desc' },
      include: { agency: { select: { code: true, name: true } } },
    }),
  ]);

  return NextResponse.json({ agency, agreements, certificates });
}

export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user || !user.agencyId) {
    return NextResponse.json({ error: 'Agency account required' }, { status: 403 });
  }

  const parsed = SubmitAgreementSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Please complete all required agreement fields' },
      { status: 400 },
    );
  }

  const d = parsed.data;
  const count = await prisma.partnerAgreement.count();
  const agreementNo = `AGR-2027-${String(count + 101).padStart(4, '0')}`;
  const bankSnapshot = `${d.payoutMethod} · ${d.bankAccountName} · ${d.bankName} (${d.bankAccountNumber}, SWIFT/Routing: ${d.swiftCode})`;
  const clientIp = getClientIp(request);
  const userAgent = (request.headers.get('user-agent') || '').slice(0, 220);

  await prisma.agency.update({
    where: { id: user.agencyId },
    data: {
      ownerName: d.ownerName,
      address: d.address,
      website: d.website || undefined,
      socialMediaUrl: d.socialMediaUrl || undefined,
      registrationNumber: d.tradeLicenseNumber,
      annualStudentGoal: d.annualGoal ?? undefined,
      payoutMethod: d.payoutMethod,
      bankAccountName: d.bankAccountName,
      bankAccountNumber: d.bankAccountNumber,
      bankName: d.bankName,
      swiftCode: d.swiftCode,
    },
  });

  const agreement = await prisma.partnerAgreement.create({
    data: {
      agreementNo,
      agencyId: user.agencyId,
      legalName: d.legalName,
      ownerName: d.ownerName,
      contactName: d.contactName,
      address: d.address,
      recruitmentCountries: d.recruitmentCountries,
      territorialScope: d.territorialScope || 'Non-Exclusive Global',
      annualGoal: d.annualGoal ?? null,
      tradeLicenseNumber: d.tradeLicenseNumber,
      bankSnapshot,
      signedByName: d.signedByName,
      signatoryTitle: d.signatoryTitle || 'Authorized Director / Signatory',
      serviceTrack: d.serviceTrack || 'Multi-Destination B2B Desk',
      signatureDataUrl: d.signatureDataUrl || null,
      signedIp: clientIp,
      signedUserAgent: userAgent,
      signedAt: new Date(),
      status: 'SUBMITTED',
    },
  });

  await logActivity({
    agencyId: user.agencyId,
    userId: user.id,
    actorName: user.fullName,
    actorRole: user.role,
    action: 'SUBMIT_AGREEMENT',
    entityType: 'PartnerAgreement',
    entityId: agreement.id,
    summary: `E-signed & submitted B2B Partner Agreement ${agreementNo}`,
  });

  return NextResponse.json(
    {
      ok: true,
      agreement,
      pdfUrl: `/api/portal/agreement/${agreement.id}/pdf`,
    },
    { status: 201 },
  );
}
