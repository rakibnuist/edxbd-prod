import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/b2b-portal/prisma';
import { getSessionUser, isAdminRole } from '@/lib/b2b-portal/auth';

export interface UnifiedUpdateItem {
  id: string;
  category: 'stages' | 'documents' | 'payments';
  title: string;
  summary: string;
  actor: string;
  studentName?: string;
  applicationNo?: string;
  applicationId?: string;
  meta?: string;
  createdAt: string;
}

export async function GET(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = isAdminRole(user.role);
  const filter = (request.nextUrl.searchParams.get('category') || 'all').toLowerCase();
  const scopeWhere = admin ? {} : { agencyId: user.agencyId ?? '__none__' };

  const [appEvents, ledgerEntries, walletTxs] = await Promise.all([
    prisma.applicationEvent.findMany({
      where: admin ? {} : { application: { agencyId: user.agencyId ?? '__none__' } },
      orderBy: { createdAt: 'desc' },
      take: 60,
      include: {
        application: {
          select: {
            id: true,
            applicationNo: true,
            status: true,
            university: { select: { name: true } },
            student: { select: { firstName: true, lastName: true } },
          },
        },
      },
    }),
    prisma.ledgerEntry.findMany({
      where: scopeWhere,
      orderBy: { updatedAt: 'desc' },
      take: 40,
      include: {
        application: {
          select: {
            id: true,
            applicationNo: true,
            student: { select: { firstName: true, lastName: true } },
          },
        },
      },
    }),
    prisma.walletTransaction.findMany({
      where: scopeWhere,
      orderBy: { createdAt: 'desc' },
      take: 30,
    }),
  ]);

  const items: UnifiedUpdateItem[] = [];

  for (const ev of appEvents) {
    const category: UnifiedUpdateItem['category'] =
      ev.eventType === 'DOCUMENT_UPLOAD'
        ? 'documents'
        : ev.eventType === 'FINANCIAL_UPDATE'
          ? 'payments'
          : 'stages';
    items.push({
      id: `ev-${ev.id}`,
      category,
      title:
        ev.eventType === 'DOCUMENT_UPLOAD'
          ? 'Document uploaded'
          : ev.eventType === 'FINANCIAL_UPDATE'
            ? 'Billing update'
            : ev.eventType === 'MESSAGE'
              ? 'Admissions desk note'
              : 'Stage moved',
      summary: ev.message,
      actor: ev.authorName,
      studentName: `${ev.application.student.firstName} ${ev.application.student.lastName}`.trim(),
      applicationNo: ev.application.applicationNo,
      applicationId: ev.application.id,
      meta: ev.application.university.name,
      createdAt: ev.createdAt.toISOString(),
    });
  }

  for (const led of ledgerEntries) {
    const isCommission = led.direction === 'PAYABLE_TO_AGENCY';
    const amtLabel =
      led.currencyCode === 'CNY'
        ? `CNY ${Math.round(led.amount).toLocaleString()}`
        : `$${Math.round(led.amountUsd).toLocaleString()} USD`;
    items.push({
      id: `led-${led.id}`,
      category: 'payments',
      title:
        led.status === 'PAID'
          ? isCommission
            ? 'Commission settled'
            : 'Bill paid'
          : isCommission
            ? 'Commission recorded'
            : led.entryType === 'APPLICATION_FEE'
              ? 'University app fee billed'
              : 'B2B service charge logged',
      summary: `${led.description} — ${amtLabel} (${led.status.replace(/_/g, ' ')})`,
      actor: 'EduExpress Accounts',
      studentName: led.application
        ? `${led.application.student.firstName} ${led.application.student.lastName}`.trim()
        : undefined,
      applicationNo: led.application?.applicationNo,
      applicationId: led.application?.id,
      meta: led.billingTrigger || led.entryNo,
      createdAt: (led.paidAt ?? led.updatedAt ?? led.createdAt).toISOString(),
    });
  }

  for (const tx of walletTxs) {
    items.push({
      id: `wlt-${tx.id}`,
      category: 'payments',
      title:
        tx.txType === 'TOP_UP_CREDIT'
          ? 'Wallet credited'
          : tx.txType === 'TOP_UP_REQUEST'
            ? 'Wallet top-up submitted'
            : 'Wallet payment',
      summary: `${tx.description} (${tx.amountUsd >= 0 ? '+' : ''}$${Math.round(tx.amountUsd).toLocaleString()} USD)`,
      actor: 'Partner Wallet',
      meta: `${tx.txNo} · ${tx.status}`,
      createdAt: tx.createdAt.toISOString(),
    });
  }

  items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const filtered =
    filter === 'stages' || filter === 'documents' || filter === 'payments'
      ? items.filter((i) => i.category === filter)
      : items;

  return NextResponse.json({
    counts: {
      all: items.length,
      stages: items.filter((i) => i.category === 'stages').length,
      documents: items.filter((i) => i.category === 'documents').length,
      payments: items.filter((i) => i.category === 'payments').length,
    },
    items: filtered.slice(0, 80),
  });
}
