import { NextResponse } from 'next/server';
import { prisma } from '@/lib/b2b-portal/prisma';
import { getSessionUser, isAdminRole } from '@/lib/b2b-portal/auth';

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const admin = isAdminRole(user.role);
  const scopeWhere = admin ? {} : { agencyId: user.agencyId ?? '__none__' };

  const [
    agency,
    studentCount,
    applications,
    ledgerEntries,
    activeDestinations,
    chinaUniversityCount,
    commissionableProgramCount,
  ] = await Promise.all([
    user.agencyId
      ? prisma.agency.findUnique({ where: { id: user.agencyId } })
      : Promise.resolve(null),
    prisma.student.count({ where: scopeWhere }),
    prisma.application.findMany({
      where: scopeWhere,
      orderBy: { updatedAt: 'desc' },
      include: {
        student: { select: { firstName: true, lastName: true, nationality: true, studentCode: true } },
        university: { select: { name: true, city: true, slug: true, logo: true } },
        destination: { select: { name: true, currencyCode: true, localPerUsd: true } },
        agency: { select: { name: true, code: true } },
      },
      take: 25,
    }),
    prisma.ledgerEntry.findMany({
      where: scopeWhere,
      orderBy: { createdAt: 'desc' },
    }),
    prisma.destination.findMany({
      orderBy: { displayOrder: 'asc' },
      select: { id: true, slug: true, name: true, status: true, currencyCode: true, defaultCommercialModel: true },
    }),
    prisma.university.count({ where: { isActive: true } }),
    prisma.program.count({ where: { isActive: true, commercialModel: 'COMMISSIONABLE' } }),
  ]);

  const statusCounts: Record<string, number> = {};
  for (const app of applications) {
    statusCounts[app.status] = (statusCounts[app.status] || 0) + 1;
  }

  const offersIssued = applications.filter((a) =>
    ['CONDITIONAL_OFFER', 'DEPOSIT_PAID', 'OFFICIAL_OFFER_JW', 'VISA_APPROVED', 'ENROLLED'].includes(a.status)
  ).length;

  const serviceReceivableUsd = ledgerEntries
    .filter((l) => l.direction === 'RECEIVABLE_FROM_AGENCY' && !['PAID', 'CANCELLED'].includes(l.status))
    .reduce((sum, l) => sum + l.amountUsd, 0);

  const commissionPendingUsd = ledgerEntries
    .filter((l) => l.direction === 'PAYABLE_TO_AGENCY' && ['PENDING', 'APPROVED'].includes(l.status))
    .reduce((sum, l) => sum + l.amountUsd, 0);

  const commissionPaidUsd = ledgerEntries
    .filter((l) => l.direction === 'PAYABLE_TO_AGENCY' && l.status === 'PAID')
    .reduce((sum, l) => sum + l.amountUsd, 0);

  return NextResponse.json({
    user,
    agency,
    kpis: {
      students: studentCount,
      totalApplications: applications.length,
      offersIssued,
      enrolled: statusCounts.ENROLLED || 0,
      serviceDueUsd: Math.round(serviceReceivableUsd),
      commissionPendingUsd: Math.round(commissionPendingUsd),
      commissionPaidUsd: Math.round(commissionPaidUsd),
      activeUniversities: chinaUniversityCount,
      commissionablePrograms: commissionableProgramCount,
    },
    statusCounts,
    recentApplications: applications.slice(0, 10),
    destinations: activeDestinations,
  });
}
