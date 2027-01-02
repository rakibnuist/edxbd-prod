import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { z } from 'zod';
import { prisma } from '@/lib/b2b-portal/prisma';
import { getSessionUser, isAdminRole } from '@/lib/b2b-portal/auth';

const Schema = z.object({
  status: z.enum(['APPROVED', 'REVISION_REQUIRED']),
  reviewNote: z.string().max(1000).optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user || !isAdminRole(user.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { id } = await context.params;
  const existing = await prisma.partnerAgreement.findUnique({
    where: { id },
    include: { agency: true },
  });
  if (!existing) return NextResponse.json({ error: 'Agreement not found' }, { status: 404 });

  const parsed = Schema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: 'Invalid status' }, { status: 400 });

  const updated = await prisma.partnerAgreement.update({
    where: { id },
    data: {
      status: parsed.data.status,
      reviewNote: parsed.data.reviewNote || null,
      approvedByName: parsed.data.status === 'APPROVED' ? user.fullName : null,
      approvedAt: parsed.data.status === 'APPROVED' ? new Date() : null,
    },
  });

  let certificate = null;
  if (parsed.data.status === 'APPROVED') {
    const certCode = `EE-CERT-2027-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const now = new Date();
    const validUntil = new Date(now.getTime() + 365 * 86_400_000);
    certificate = await prisma.partnerCertificate.create({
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

  return NextResponse.json({ ok: true, agreement: updated, certificate });
}
