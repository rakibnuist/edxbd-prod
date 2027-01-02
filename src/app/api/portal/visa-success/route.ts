import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/b2b-portal/prisma';
import { getSessionUser, isAdminRole } from '@/lib/b2b-portal/auth';

export async function GET(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = isAdminRole(user.role);
  const scopeWhere = admin ? {} : { agencyId: user.agencyId ?? '__none__' };
  const q = (request.nextUrl.searchParams.get('q') || '').trim().toLowerCase();
  const yearFilter = (request.nextUrl.searchParams.get('year') || '').trim();
  const destinationFilter = (request.nextUrl.searchParams.get('destination') || '').trim().toLowerCase();

  const approved = await prisma.application.findMany({
    where: {
      ...scopeWhere,
      OR: [
        { status: { in: ['VISA_APPROVED', 'ENROLLED'] } },
        { visaStatus: 'VISA_APPROVED' },
      ],
    },
    orderBy: { updatedAt: 'desc' },
    include: {
      student: {
        select: {
          id: true,
          studentCode: true,
          firstName: true,
          lastName: true,
          email: true,
          phone: true,
          passportNumber: true,
          nationality: true,
        },
      },
      university: { select: { id: true, name: true, city: true, slug: true } },
      destination: { select: { id: true, slug: true, name: true } },
      agency: { select: { id: true, code: true, name: true } },
    },
    take: 300,
  });

  const yearCounts: Record<string, number> = {};
  const destinationMap = new Map<string, string>();

  const enriched = approved.map((app) => {
    const year = String(new Date(app.updatedAt).getFullYear());
    yearCounts[year] = (yearCounts[year] || 0) + 1;
    destinationMap.set(app.destination.slug, app.destination.name);
    return {
      id: app.id,
      applicationNo: app.applicationNo,
      status: app.status,
      visaStatus: app.visaStatus,
      intake: app.intake,
      programName: app.programNameSnapshot,
      level: app.levelSnapshot,
      approvedYear: year,
      approvedAt: app.updatedAt.toISOString(),
      student: app.student,
      university: app.university,
      destination: app.destination,
      agency: app.agency,
    };
  });

  const filtered = enriched.filter((item) => {
    if (yearFilter && item.approvedYear !== yearFilter) return false;
    if (destinationFilter && item.destination.slug.toLowerCase() !== destinationFilter) return false;
    if (q) {
      const hay = [
        item.applicationNo,
        item.student.firstName,
        item.student.lastName,
        item.student.passportNumber || '',
        item.student.email,
        item.student.phone || '',
        item.university.name,
        item.programName,
        item.destination.name,
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const years = Object.entries(yearCounts)
    .map(([year, count]) => ({ year, count }))
    .sort((a, b) => Number(b.year) - Number(a.year));

  return NextResponse.json({
    totalCount: enriched.length,
    years,
    destinations: Array.from(destinationMap.entries()).map(([slug, name]) => ({ slug, name })),
    items: filtered,
  });
}
