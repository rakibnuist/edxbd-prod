import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/b2b-portal/prisma';
import { getSessionUser, isAdminRole } from '@/lib/b2b-portal/auth';
import { logActivity } from '@/lib/b2b-portal/activity';

const WalletActionSchema = z.object({
  action: z.enum(['TOP_UP_REQUEST', 'PAY_LEDGER', 'APPROVE_TOP_UP', 'REJECT_TOP_UP']),
  amountUsd: z.number().positive().max(100000).optional(),
  paymentMethod: z.string().max(40).optional(),
  referenceCode: z.string().max(120).optional(),
  ledgerEntryId: z.string().optional(),
  transactionId: z.string().optional(),
  description: z.string().max(300).optional(),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = isAdminRole(user.role);
  const agency = user.agencyId
    ? await prisma.agency.findUnique({
        where: { id: user.agencyId },
        select: { id: true, code: true, name: true, walletBalanceUsd: true },
      })
    : null;

  const transactions = await prisma.walletTransaction.findMany({
    where: admin ? {} : { agencyId: user.agencyId ?? '__none__' },
    orderBy: { createdAt: 'desc' },
    include: { agency: { select: { code: true, name: true } } },
    take: 100,
  });

  return NextResponse.json({
    walletBalanceUsd: agency?.walletBalanceUsd ?? 0,
    transactions,
  });
}

export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const parsed = WalletActionSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid wallet request' }, { status: 400 });
  }

  const admin = isAdminRole(user.role);
  const d = parsed.data;

  if (d.action === 'TOP_UP_REQUEST') {
    if (!user.agencyId) {
      return NextResponse.json({ error: 'Agency account required for top-up' }, { status: 400 });
    }
    if (!d.amountUsd) {
      return NextResponse.json({ error: 'Amount in USD is required' }, { status: 400 });
    }
    const agency = await prisma.agency.findUnique({ where: { id: user.agencyId } });
    if (!agency) return NextResponse.json({ error: 'Agency not found' }, { status: 404 });

    const count = await prisma.walletTransaction.count();
    const txNo = `WLT-2027-${String(count + 101).padStart(4, '0')}`;

    const tx = await prisma.walletTransaction.create({
      data: {
        txNo,
        agencyId: agency.id,
        txType: 'TOP_UP_REQUEST',
        amountUsd: d.amountUsd,
        balanceAfter: agency.walletBalanceUsd,
        status: 'PENDING',
        paymentMethod: d.paymentMethod || 'SEPA',
        referenceCode: d.referenceCode || null,
        description:
          d.description ||
          `Wallet top-up request via ${d.paymentMethod || 'SEPA'} (Ref: ${d.referenceCode || 'Pending'})`,
      },
    });

    await logActivity({
      agencyId: agency.id,
      userId: user.id,
      actorName: user.fullName,
      actorRole: user.role,
      action: 'WALLET_TOPUP_REQUEST',
      entityType: 'WalletTransaction',
      entityId: tx.id,
      summary: `Requested USD wallet top-up of $${d.amountUsd} (${txNo})`,
    });

    return NextResponse.json({ ok: true, transaction: tx }, { status: 201 });
  }

  if (d.action === 'PAY_LEDGER' && d.ledgerEntryId) {
    const entry = await prisma.ledgerEntry.findUnique({
      where: { id: d.ledgerEntryId },
      include: { agency: true },
    });
    if (!entry) return NextResponse.json({ error: 'Invoice not found' }, { status: 404 });
    if (!admin && entry.agencyId !== user.agencyId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    if (entry.direction !== 'RECEIVABLE_FROM_AGENCY' || entry.status === 'PAID') {
      return NextResponse.json({ error: 'This entry is not payable from wallet' }, { status: 400 });
    }
    if (entry.agency.walletBalanceUsd < entry.amountUsd) {
      return NextResponse.json(
        { error: `Insufficient wallet balance ($${entry.agency.walletBalanceUsd.toFixed(0)} available, $${entry.amountUsd} needed). Submit a top-up first.` },
        { status: 400 }
      );
    }

    const newBalance = Number((entry.agency.walletBalanceUsd - entry.amountUsd).toFixed(2));
    const count = await prisma.walletTransaction.count();
    const txNo = `WLT-2027-${String(count + 101).padStart(4, '0')}`;

    await prisma.$transaction([
      prisma.agency.update({
        where: { id: entry.agencyId },
        data: { walletBalanceUsd: newBalance },
      }),
      prisma.ledgerEntry.update({
        where: { id: entry.id },
        data: { status: 'PAID', paidAt: new Date(), referenceNote: `Settled via Partner Wallet (${txNo})` },
      }),
      prisma.walletTransaction.create({
        data: {
          txNo,
          agencyId: entry.agencyId,
          txType: entry.entryType === 'APPLICATION_FEE' ? 'APP_FEE_DEDUCTION' : 'SERVICE_FEE_DEDUCTION',
          amountUsd: -entry.amountUsd,
          balanceAfter: newBalance,
          status: 'COMPLETED',
          paymentMethod: 'INTERNAL_WALLET',
          referenceCode: entry.entryNo,
          description: `Paid ${entry.entryNo}: ${entry.description}`,
        },
      }),
    ]);

    if (entry.applicationId && entry.entryType === 'APPLICATION_FEE') {
      await prisma.application.update({
        where: { id: entry.applicationId },
        data: { appFeePaid: true },
      });
    }

    return NextResponse.json({ ok: true, walletBalanceUsd: newBalance });
  }

  if ((d.action === 'APPROVE_TOP_UP' || d.action === 'REJECT_TOP_UP') && d.transactionId) {
    if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    const tx = await prisma.walletTransaction.findUnique({
      where: { id: d.transactionId },
      include: { agency: true },
    });
    if (!tx || tx.status !== 'PENDING') {
      return NextResponse.json({ error: 'Pending top-up transaction not found' }, { status: 404 });
    }

    if (d.action === 'REJECT_TOP_UP') {
      await prisma.walletTransaction.update({
        where: { id: tx.id },
        data: { status: 'REJECTED' },
      });
      return NextResponse.json({ ok: true });
    }

    const newBalance = Number((tx.agency.walletBalanceUsd + tx.amountUsd).toFixed(2));
    await prisma.$transaction([
      prisma.agency.update({
        where: { id: tx.agencyId },
        data: { walletBalanceUsd: newBalance },
      }),
      prisma.walletTransaction.update({
        where: { id: tx.id },
        data: { status: 'COMPLETED', txType: 'TOP_UP_CREDIT', balanceAfter: newBalance },
      }),
    ]);
    return NextResponse.json({ ok: true, walletBalanceUsd: newBalance });
  }

  return NextResponse.json({ error: 'Unsupported wallet action' }, { status: 400 });
}
