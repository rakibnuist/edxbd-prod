import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/b2b-portal/prisma';
import { getSessionUser, isAdminRole } from '@/lib/b2b-portal/auth';
import { buildCsv } from '@/lib/b2b-portal/export';
import { localToUsd } from '@/lib/b2b-portal/currency';

export async function GET(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const type = request.nextUrl.searchParams.get('type') || 'applications';
  const admin = isAdminRole(user.role);
  const scope = admin ? {} : { agencyId: user.agencyId ?? '__none__' };

  let hideCounselorCommissions = false;
  if (!admin && user.role === 'AGENCY_COUNSELOR' && user.agencyId) {
    const ag = await prisma.agency.findUnique({
      where: { id: user.agencyId },
      select: { counselorHideCommissions: true },
    });
    hideCounselorCommissions = Boolean(ag?.counselorHideCommissions);
  }

  if (type === 'commissions' && hideCounselorCommissions) {
    return NextResponse.json(
      { error: 'Commission exports are restricted for counselor accounts.' },
      { status: 403, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  if (type === 'applications') {
    const apps = await prisma.application.findMany({
      where: scope,
      orderBy: { createdAt: 'desc' },
      include: {
        student: true,
        university: true,
        destination: true,
        agency: true,
        _count: { select: { documents: true } },
      },
    });
    const csv = buildCsv(
      [
        'Application No',
        'Created',
        'Agency Code',
        'Student',
        'Nationality',
        'Passport',
        'Destination',
        'University',
        'Level',
        'Program',
        'Intake',
        'Funding Track',
        'Status',
        'Visa / JW Status',
        'Commercial Model',
        'Univ App Fee (Local)',
        'B2B Service Fee (USD)',
        'Commission (USD)',
        'Docs Uploaded',
      ],
      apps.map((a) => [
        a.applicationNo,
        a.createdAt.toISOString().slice(0, 10),
        a.agency.code,
        `${a.student.firstName} ${a.student.lastName}`,
        a.student.nationality,
        a.student.passportNumber || '',
        a.destination.name,
        a.university.name,
        a.levelSnapshot,
        a.programNameSnapshot,
        a.intake,
        a.fundingTrack,
        a.status,
        a.visaStatus,
        a.commercialModelSnapshot,
        a.universityAppFeeLocal != null ? `${a.destination.currencyCode} ${a.universityAppFeeLocal}` : '',
        admin || a.destination.showServiceCharge ? (a.b2bServiceFeeUsd ?? '') : '',
        !hideCounselorCommissions && (admin || a.destination.showCommission) ? (a.commissionUsd ?? '') : '',
        a._count.documents,
      ])
    );

    return new NextResponse(csv, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="eduexpress-applications.csv"',
        'Cache-Control': 'no-store',
      },
    });
  }

  if (type === 'matrix' || type === 'commissions') {
    const unis = await prisma.university.findMany({
      where: { isActive: true, destination: { status: 'ACTIVE' } },
      orderBy: [{ isFeatured: 'desc' }, { name: 'asc' }],
      include: { destination: true },
    });
    const csv = buildCsv(
      [
        'University',
        'City',
        'Destination',
        'Currency',
        'Tuition Min (Local)',
        'Tuition Min (USD Est)',
        'App Fee (Local)',
        'Deposit (Local)',
        'Min Academic %',
        'Max Study Gap (Yrs)',
        'IELTS Overall',
        'MOI Accepted',
        'CSCA Required',
        'Offer TAT (Days)',
        'JW202 TAT (Days)',
        'Commercial Model',
        'Commission Basis',
        'AoA Terms',
        'Clawback / Remarks',
      ],
      unis.map((u) => {
        const allowCommission = !hideCounselorCommissions && (admin || u.destination.showCommission);
        return [
          u.name,
          u.city,
          u.destination.name,
          u.destination.currencyCode,
          u.tuitionMinLocal ?? '',
          u.tuitionMinLocal != null ? localToUsd(u.tuitionMinLocal, u.destination.localPerUsd) : '',
          u.applicationFeeLocal ?? '',
          u.depositLocal ?? '',
          u.minAcademicPercent ?? '',
          u.maxStudyGapYears ?? '',
          u.ieltsOverall ?? '',
          u.moiAccepted ? 'Yes' : 'No',
          u.cscaRequired ? 'Yes' : 'No',
          u.offerTatDays ?? '',
          u.jwTatDays ?? '',
          u.commercialModel,
          allowCommission ? (u.commissionBasis || '') : '',
          allowCommission ? (u.commissionAoaNote || '') : '',
          allowCommission ? (u.commissionClawbackNote || '') : '',
        ];
      })
    );
    return new NextResponse(csv, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="eduexpress-${type}.csv"`,
        'Cache-Control': 'no-store',
      },
    });
  }

  // finance export
  if (hideCounselorCommissions) {
    return NextResponse.json(
      { error: 'Financial ledger exports are restricted for counselor accounts.' },
      { status: 403, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  const entries = await prisma.ledgerEntry.findMany({
    where: scope,
    orderBy: { createdAt: 'desc' },
    include: { agency: true, application: true },
  });
  const csv = buildCsv(
    ['Entry Ref', 'Date', 'Agency', 'Application No', 'Type', 'Direction', 'Description', 'Amount USD', 'Status', 'Notes'],
    entries.map((e) => [
      e.entryNo,
      e.createdAt.toISOString().slice(0, 10),
      e.agency.code,
      e.application?.applicationNo || '',
      e.entryType,
      e.direction,
      e.description,
      e.amountUsd,
      e.status,
      e.referenceNote || '',
    ])
  );
  return new NextResponse(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="eduexpress-finance-ledger.csv"',
      'Cache-Control': 'no-store',
    },
  });
}
