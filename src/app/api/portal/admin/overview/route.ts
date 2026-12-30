import { NextResponse } from 'next/server';
import { prisma } from '@/lib/b2b-portal/prisma';
import { getSessionUser, isAdminRole } from '@/lib/b2b-portal/auth';

export async function GET() {
  const user = await getSessionUser();
  if (!user || !isAdminRole(user.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const [partnerApplications, studentLeads, agencies, destinations] = await Promise.all([
    prisma.partnerApplication.findMany({
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
      include: { agency: { select: { code: true, name: true } } },
      take: 100,
    }),
    prisma.studentLead.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
    }),
    prisma.agency.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        _count: { select: { users: true, students: true, applications: true } },
      },
    }),
    prisma.destination.findMany({
      orderBy: { displayOrder: 'asc' },
      include: { _count: { select: { universities: true } } },
    }),
  ]);

  return NextResponse.json({
    partnerApplications,
    studentLeads,
    agencies,
    destinations,
  });
}
