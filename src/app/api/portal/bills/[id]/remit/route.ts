import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/b2b-portal/prisma';
import { getSessionUser, isAdminRole } from '@/lib/b2b-portal/auth';
import { logActivity } from '@/lib/b2b-portal/activity';

const RemitSchema = z.object({
  paymentMethod: z.enum(['SWIFT', 'WISE', 'SEPA', 'BANK_TRANSFER']),
  referenceNote: z.string().trim().min(3, 'Enter your transfer reference or UTR').max(200),
  receiptUrl: z.string().trim().max(400).optional(),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await context.params;
  const parsed = RemitSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid remittance details' },
      { status: 400 }
    );
  }

  const admin = isAdminRole(user.role);
  const entry = await prisma.ledgerEntry.findUnique({ where: { id } });
  if (!entry) return NextResponse.json({ error: 'Bill not found' }, { status: 404 });
  if (!admin && entry.agencyId !== user.agencyId) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }
  if (entry.direction !== 'RECEIVABLE_FROM_AGENCY' || entry.status === 'PAID') {
    return NextResponse.json({ error: 'This bill is already settled or not payable.' }, { status: 400 });
  }

  const updated = await prisma.ledgerEntry.update({
    where: { id },
    data: {
      status: 'INVOICED',
      paymentMethod: parsed.data.paymentMethod,
      referenceNote: `Remittance submitted via ${parsed.data.paymentMethod}: ${parsed.data.referenceNote}`,
      receiptUrl: parsed.data.receiptUrl || null,
    },
  });

  await logActivity({
    agencyId: entry.agencyId,
    userId: user.id,
    actorName: user.fullName,
    actorRole: user.role,
    action: 'BILL_REMITTANCE_SUBMITTED',
    entityType: 'LedgerEntry',
    entityId: entry.id,
    summary: `Submitted ${parsed.data.paymentMethod} transfer proof for ${entry.entryNo} (${parsed.data.referenceNote})`,
  });

  return NextResponse.json({ ok: true, entry: updated });
}
