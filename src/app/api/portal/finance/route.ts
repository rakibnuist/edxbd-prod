import { NextResponse } from 'next/server';
import { prisma } from '@/lib/b2b-portal/prisma';
import { getSessionUser, isAdminRole } from '@/lib/b2b-portal/auth';

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = isAdminRole(user.role);
  const entries = await prisma.ledgerEntry.findMany({
    where: admin ? {} : { agencyId: user.agencyId ?? '__none__' },
    orderBy: { createdAt: 'desc' },
    include: {
      agency: { select: { name: true, code: true, payoutMethod: true } },
      application: {
        select: {
          id: true,
          applicationNo: true,
          status: true,
          programNameSnapshot: true,
          university: { select: { name: true } },
          student: { select: { firstName: true, lastName: true } },
        },
      },
    },
  });

  const serviceItems = entries.filter((e) => e.direction === 'RECEIVABLE_FROM_AGENCY');
  const commissionItems = entries.filter((e) => e.direction === 'PAYABLE_TO_AGENCY');

  const appFeeItems = serviceItems.filter((e) => e.entryType === 'APPLICATION_FEE');
  const b2bServiceItems = serviceItems.filter((e) => e.entryType !== 'APPLICATION_FEE');

  const summary = {
    servicePendingUsd: Math.round(
      serviceItems
        .filter((e) => ['PENDING', 'INVOICED'].includes(e.status))
        .reduce((s, e) => s + e.amountUsd, 0)
    ),
    servicePaidUsd: Math.round(
      serviceItems.filter((e) => e.status === 'PAID').reduce((s, e) => s + e.amountUsd, 0)
    ),
    appFeePendingCny: Math.round(
      appFeeItems
        .filter((e) => ['PENDING', 'INVOICED'].includes(e.status) && e.currencyCode === 'CNY')
        .reduce((s, e) => s + e.amount, 0)
    ),
    b2bChargePendingUsd: Math.round(
      b2bServiceItems
        .filter((e) => ['PENDING', 'INVOICED'].includes(e.status))
        .reduce((s, e) => s + e.amountUsd, 0)
    ),
    commissionForecastUsd: Math.round(
      commissionItems.filter((e) => e.status === 'PENDING').reduce((s, e) => s + e.amountUsd, 0)
    ),
    commissionApprovedUsd: Math.round(
      commissionItems.filter((e) => e.status === 'APPROVED').reduce((s, e) => s + e.amountUsd, 0)
    ),
    commissionPaidUsd: Math.round(
      commissionItems.filter((e) => e.status === 'PAID').reduce((s, e) => s + e.amountUsd, 0)
    ),
  };

  return NextResponse.json({
    summary,
    serviceItems,
    commissionItems,
    allEntries: entries,
  });
}
