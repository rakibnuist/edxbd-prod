import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/b2b-portal/prisma';
import { getSessionUser, isAdminRole } from '@/lib/b2b-portal/auth';

const PatchClaimSchema = z.object({
  status: z.enum([
    'SUBMITTED',
    'PROCESSING',
    'NEED_MORE_INFO',
    'APPROVED',
    'TRANSFERRED',
    'REJECTED',
    'WITHDRAWN',
  ]),
  opsReviewNote: z.string().max(1000).optional(),
  transferRef: z.string().max(150).optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await context.params;
  const existing = await prisma.commissionClaim.findUnique({
    where: { id },
    include: { items: true },
  });
  if (!existing) return NextResponse.json({ error: 'Claim not found' }, { status: 404 });

  const admin = isAdminRole(user.role);
  const parsed = PatchClaimSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: 'Invalid claim update' }, { status: 400 });

  // Agencies can only withdraw their own claim
  if (!admin) {
    if (existing.agencyId !== user.agencyId || parsed.data.status !== 'WITHDRAWN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
  }

  const updated = await prisma.commissionClaim.update({
    where: { id },
    data: {
      status: parsed.data.status,
      ...(admin && parsed.data.opsReviewNote !== undefined
        ? { opsReviewNote: parsed.data.opsReviewNote }
        : {}),
      ...(admin && parsed.data.transferRef !== undefined
        ? { transferRef: parsed.data.transferRef }
        : {}),
      ...(admin ? { reviewedAt: new Date() } : {}),
      ...(admin && parsed.data.status === 'TRANSFERRED' ? { transferredAt: new Date() } : {}),
    },
  });

  // Sync linked ledger entries when Ops marks claim TRANSFERRED
  if (admin && parsed.data.status === 'TRANSFERRED') {
    const appIds = existing.items.map((i) => i.applicationId);
    await prisma.ledgerEntry.updateMany({
      where: {
        applicationId: { in: appIds },
        entryType: 'PARTNER_COMMISSION',
      },
      data: {
        status: 'PAID',
        paidAt: new Date(),
        referenceNote: `Paid under Claim ${existing.claimCode}${parsed.data.transferRef ? ` (Ref: ${parsed.data.transferRef})` : ''}`,
      },
    });
  }

  return NextResponse.json({ ok: true, claim: updated });
}
