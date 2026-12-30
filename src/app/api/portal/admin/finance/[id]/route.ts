import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/b2b-portal/prisma';
import { getSessionUser, isAdminRole } from '@/lib/b2b-portal/auth';

const Schema = z.object({
  status: z.enum(['PENDING', 'INVOICED', 'APPROVED', 'PAID', 'CANCELLED']),
  referenceNote: z.string().max(500).optional(),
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
  const parsed = Schema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: 'Invalid ledger update' }, { status: 400 });

  const entry = await prisma.ledgerEntry.update({
    where: { id },
    data: {
      status: parsed.data.status,
      ...(parsed.data.referenceNote !== undefined ? { referenceNote: parsed.data.referenceNote } : {}),
      ...(parsed.data.status === 'PAID' ? { paidAt: new Date() } : {}),
    },
  });
  return NextResponse.json({ ok: true, entry });
}
