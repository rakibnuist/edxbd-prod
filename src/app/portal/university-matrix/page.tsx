import React from 'react';
import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/b2b-portal/auth';
import { prisma } from '@/lib/b2b-portal/prisma';
import { PortalUniversityMatrixClient } from '@/components/portal/PortalUniversityMatrixClient';

export const dynamic = 'force-dynamic';

export default async function PortalUniversityMatrixPage() {
  const user = await getSessionUser();
  if (!user) redirect('/portal/login');

  const cityRows = await prisma.university.findMany({
    where: { isActive: true },
    select: { city: true },
    distinct: ['city'],
    orderBy: { city: 'asc' },
  });

  return (
    <PortalUniversityMatrixClient
      user={user}
      cities={cityRows.map((c) => c.city).filter(Boolean)}
    />
  );
}
