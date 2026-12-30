import React from 'react';
import { redirect } from 'next/navigation';
import { getSessionUser, isAdminRole } from '@/lib/b2b-portal/auth';
import { prisma } from '@/lib/b2b-portal/prisma';
import { PortalApplyClient } from '@/components/portal/PortalApplyClient';

export const dynamic = 'force-dynamic';

export default async function PortalApplyPage({
  searchParams,
}: {
  searchParams: Promise<{ studentId?: string; university?: string; program?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect('/portal/login');

  const sp = await searchParams;
  const admin = isAdminRole(user.role);

  const [students, destinations, universities] = await Promise.all([
    prisma.student.findMany({
      where: {
        ...(admin ? {} : { agencyId: user.agencyId ?? '__none__' }),
        isArchived: false,
      },
      orderBy: { createdAt: 'desc' },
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
      take: 200,
    }),
    prisma.destination.findMany({
      where: { status: 'ACTIVE' },
      orderBy: { displayOrder: 'asc' },
      select: {
        slug: true,
        name: true,
        currencyCode: true,
        currencySymbol: true,
        localPerUsd: true,
      },
    }),
    prisma.university.findMany({
      where: { isActive: true, destination: { status: 'ACTIVE' } },
      orderBy: [{ isFeatured: 'desc' }, { name: 'asc' }],
      select: {
        id: true,
        name: true,
        city: true,
        applicationFeeLocal: true,
        destination: {
          select: {
            slug: true,
            name: true,
            currencyCode: true,
            currencySymbol: true,
            localPerUsd: true,
          },
        },
      },
    }),
  ]);

  return (
    <PortalApplyClient
      user={user}
      students={students}
      destinations={destinations}
      universities={universities}
      initialStudentId={sp.studentId}
      initialUniversityId={sp.university}
      initialProgramId={sp.program}
    />
  );
}
