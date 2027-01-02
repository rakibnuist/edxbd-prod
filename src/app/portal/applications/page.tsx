import React from 'react';
import { getSessionUser, isAdminRole } from '@/lib/b2b-portal/auth';
import { redirectToPortalLogin } from '@/lib/b2b-portal/portal-nav-server';
import { prisma } from '@/lib/b2b-portal/prisma';
import { PortalApplicationsClient } from '@/components/portal/PortalApplicationsClient';

export const dynamic = 'force-dynamic';

export default async function PortalApplicationsPage({
  searchParams,
}: {
  searchParams: Promise<{
    new?: string;
    studentId?: string;
    universityId?: string;
    programId?: string;
    status?: string;
    offer?: string;
  }>;
}) {
  const user = await getSessionUser();
  if (!user) return await redirectToPortalLogin();

  const sp = await searchParams;
  const admin = isAdminRole(user.role);

  const [students, universities] = await Promise.all([
    prisma.student.findMany({
      where: admin ? {} : { agencyId: user.agencyId ?? '__none__' },
      orderBy: { createdAt: 'desc' },
      select: { id: true, studentCode: true, firstName: true, lastName: true, nationality: true },
      take: 200,
    }),
    prisma.university.findMany({
      where: { isActive: true },
      orderBy: [{ isFeatured: 'desc' }, { name: 'asc' }],
      select: {
        id: true,
        name: true,
        city: true,
        commercialModel: true,
        destination: { select: { slug: true, name: true, currencyCode: true } },
        programs: {
          where: { isActive: true },
          orderBy: [{ level: 'asc' }, { name: 'asc' }],
          select: {
            id: true,
            name: true,
            level: true,
            commercialModel: true,
            b2bServiceFeeUsd: true,
            b2bCommissionType: true,
            b2bCommissionValue: true,
            serviceFeeTrigger: true,
            applicationFeeLocal: true,
          },
        },
      },
    }),
  ]);

  return (
    <PortalApplicationsClient
      user={user}
      students={students}
      universities={universities}
      initialNew={sp.new === '1'}
      initialStudentId={sp.studentId || ''}
      initialUniversityId={sp.universityId || ''}
      initialProgramId={sp.programId || ''}
      initialStatus={sp.status || ''}
      initialOffer={sp.offer || ''}
    />
  );
}
