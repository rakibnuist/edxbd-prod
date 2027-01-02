import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { isAdminRole } from '@/lib/auth';
import { verifyLiveAdminUser } from '@/lib/auth-user';
import { prisma as b2bPrisma } from '@/lib/b2b-portal/prisma';

const UpdateCertificateSchema = z.object({
  status: z.enum(['ACTIVE', 'REVOKED', 'EXPIRED']).optional(),
  extendMonths: z.number().int().min(1).max(36).optional(),
  authorizedDestinations: z.string().trim().min(2).max(500).optional(),
  certificateTitle: z.string().trim().min(3).max(120).optional(),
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
  const parsed = UpdateCertificateSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid certificate update' }, { status: 400 });
  }

  const existing = await b2bPrisma.partnerCertificate.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: 'Certificate not found' }, { status: 404 });
  }

  const data: Record<string, unknown> = {};
  if (parsed.data.status) data.status = parsed.data.status;
  if (parsed.data.authorizedDestinations) {
    data.authorizedDestinations = parsed.data.authorizedDestinations;
  }
  if (parsed.data.certificateTitle) data.certificateTitle = parsed.data.certificateTitle;
  if (parsed.data.extendMonths) {
    const baseDate =
      existing.validUntil.getTime() > Date.now() ? new Date(existing.validUntil) : new Date();
    baseDate.setMonth(baseDate.getMonth() + parsed.data.extendMonths);
    data.validUntil = baseDate;
    if (!parsed.data.status) data.status = 'ACTIVE';
  }

  const updated = await b2bPrisma.partnerCertificate.update({
    where: { id },
    data,
  });

  await b2bPrisma.activityLog.create({
    data: {
      agencyId: existing.agencyId,
      actorName: admin.email,
      actorRole: 'SUPER_ADMIN',
      action: 'UPDATE_CERTIFICATE',
      entityType: 'PartnerCertificate',
      entityId: updated.id,
      summary: `Updated Certificate ${updated.certificateCode} (status: ${updated.status}, valid until ${updated.validUntil.toISOString().slice(0, 10)})`,
    },
  });

  return NextResponse.json({ ok: true, certificate: updated });
}
