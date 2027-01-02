import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { isAdminRole } from '@/lib/auth';
import { verifyLiveAdminUser } from '@/lib/auth-user';
import { prisma as b2bPrisma } from '@/lib/b2b-portal/prisma';

const DecideSchema = z.object({
  status: z.enum(['APPROVED', 'REVISION_REQUIRED']),
  reviewNote: z.string().max(1000).optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const admin = await verifyLiveAdminUser(request);
  if (!admin || !isAdminRole(admin.role)) {
    return NextResponse.json({ error: 'Unauthorized — Admin access required' }, { status: 403 });
  }

  const { id } = await context.params;
  const existing = await b2bPrisma.partnerAgreement.findUnique({
    where: { id },
    include: { agency: true },
  });
  if (!existing) {
    return NextResponse.json({ error: 'Agreement not found' }, { status: 404 });
  }

  const parsed = DecideSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
  }

  const updated = await b2bPrisma.partnerAgreement.update({
    where: { id },
    data: {
      status: parsed.data.status,
      reviewNote: parsed.data.reviewNote || existing.reviewNote || null,
      approvedByName: parsed.data.status === 'APPROVED' ? 'Abdullah Al Rakib (HQ)' : null,
      approvedAt: parsed.data.status === 'APPROVED' ? new Date() : null,
    },
  });

  let certificate = null;
  if (parsed.data.status === 'APPROVED') {
    const certCode = `EE-CERT-2027-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const now = new Date();
    const validUntil = new Date(now.getTime() + 365 * 86_400_000);
    certificate = await b2bPrisma.partnerCertificate.create({
      data: {
        certificateCode: certCode,
        agencyId: existing.agencyId,
        agencyLegalName: existing.legalName,
        city: existing.agency.city,
        country: existing.agency.country,
        authorizedDestinations: existing.recruitmentCountries || 'China, Malaysia & Global Destinations',
        partnerTier: existing.agency.tier || 'STANDARD',
        certificateTitle: 'Certificate of Agentship',
        validFrom: now,
        validUntil,
        status: 'ACTIVE',
      },
    });
  }

  await b2bPrisma.activityLog.create({
    data: {
      agencyId: existing.agencyId,
      actorName: admin.email,
      actorRole: 'SUPER_ADMIN',
      action: parsed.data.status === 'APPROVED' ? 'APPROVE_AGREEMENT' : 'REQUEST_AGREEMENT_REVISION',
      entityType: 'PartnerAgreement',
      entityId: existing.id,
      summary:
        parsed.data.status === 'APPROVED'
          ? `Countersigned Agreement ${existing.agreementNo} & issued Certificate ${certificate?.certificateCode}`
          : `Requested revision on Agreement ${existing.agreementNo}`,
    },
  });

  return NextResponse.json({ ok: true, agreement: updated, certificate });
}
