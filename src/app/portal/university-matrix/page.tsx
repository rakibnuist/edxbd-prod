import React from 'react';
import { getSessionUser } from '@/lib/b2b-portal/auth';
import { redirectToPortalLogin } from '@/lib/b2b-portal/portal-nav-server';
import { prisma } from '@/lib/b2b-portal/prisma';
import { PortalUniversityMatrixClient } from '@/components/portal/PortalUniversityMatrixClient';

export const dynamic = 'force-dynamic';

export default async function PortalUniversityMatrixPage() {
  const user = await getSessionUser();
  if (!user) return await redirectToPortalLogin();

  const [destinations, cityRows] = await Promise.all([
    prisma.destination.findMany({
      where: { status: 'ACTIVE' },
      orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
      select: { slug: true, name: true },
    }),
    prisma.university.findMany({
      where: { isActive: true, destination: { status: 'ACTIVE' } },
      select: { city: true },
      distinct: ['city'],
      orderBy: { city: 'asc' },
    }),
  ]);

  return (
    <PortalUniversityMatrixClient
      user={user}
      destinations={destinations}
      cities={cityRows.map((c) => c.city).filter(Boolean)}
    />
  );
}
