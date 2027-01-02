import React from 'react';
import { getSessionUser } from '@/lib/b2b-portal/auth';
import { redirectToPortalLogin } from '@/lib/b2b-portal/portal-nav-server';
import { prisma } from '@/lib/b2b-portal/prisma';
import { PortalCourseFinderClient } from '@/components/portal/PortalCourseFinderClient';

export const dynamic = 'force-dynamic';

export default async function PortalCourseFinderPage() {
  const user = await getSessionUser();
  if (!user) return await redirectToPortalLogin();

  const [cityRows, levelRows] = await Promise.all([
    prisma.university.findMany({
      where: { isActive: true, destination: { status: 'ACTIVE' } },
      select: { city: true },
      distinct: ['city'],
      orderBy: { city: 'asc' },
    }),
    prisma.program.findMany({
      where: { isActive: true, university: { isActive: true, destination: { status: 'ACTIVE' } } },
      select: { level: true },
      distinct: ['level'],
      orderBy: { level: 'asc' },
    }),
  ]);

  return (
    <PortalCourseFinderClient
      user={user}
      cities={cityRows.map((c) => c.city).filter(Boolean)}
      levels={levelRows.map((l) => l.level).filter(Boolean)}
    />
  );
}
