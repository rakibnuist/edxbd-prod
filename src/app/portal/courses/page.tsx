import React from 'react';
import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/b2b-portal/auth';
import { prisma } from '@/lib/b2b-portal/prisma';
import { PortalCoursesClient } from '@/components/portal/PortalCoursesClient';

export const dynamic = 'force-dynamic';

export default async function PortalCoursesPage({
  searchParams,
}: {
  searchParams: Promise<{ destination?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect('/portal/login');

  const sp = await searchParams;
  const [destinations, cityRows, levelRows] = await Promise.all([
    prisma.destination.findMany({
      where: { status: 'ACTIVE' },
      orderBy: { displayOrder: 'asc' },
      select: {
        slug: true,
        name: true,
        currencyCode: true,
        defaultCommercialModel: true,
        _count: { select: { universities: { where: { isActive: true } } } },
      },
    }),
    prisma.university.findMany({
      where: { isActive: true, destination: { status: 'ACTIVE' } },
      select: { city: true },
      distinct: ['city'],
      orderBy: { city: 'asc' },
    }),
    prisma.program.findMany({
      where: { isActive: true, university: { destination: { status: 'ACTIVE' } } },
      select: { level: true },
      distinct: ['level'],
      orderBy: { level: 'asc' },
    }),
  ]);

  return (
    <PortalCoursesClient
      user={user}
      initialDestination={sp.destination || 'all'}
      destinations={destinations.map((d) => ({
        slug: d.slug,
        name: d.name,
        currencyCode: d.currencyCode,
        defaultCommercialModel: d.defaultCommercialModel,
        uniCount: d._count.universities,
      }))}
      cities={cityRows.map((c) => c.city).filter(Boolean)}
      levels={levelRows.map((l) => l.level).filter(Boolean)}
    />
  );
}
