import React from 'react';
import { getSessionUser } from '@/lib/b2b-portal/auth';
import { redirectToPortalLogin } from '@/lib/b2b-portal/portal-nav-server';
import { prisma } from '@/lib/b2b-portal/prisma';
import { PortalEnquiriesClient } from '@/components/portal/PortalEnquiriesClient';

export const dynamic = 'force-dynamic';

export default async function PortalEnquiriesPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) return await redirectToPortalLogin();
  const sp = await searchParams;

  const universities = await prisma.university.findMany({
    where: { isActive: true },
    orderBy: [{ isFeatured: 'desc' }, { name: 'asc' }],
    select: { id: true, name: true, city: true },
    take: 150,
  });

  return (
    <PortalEnquiriesClient
      user={user}
      universities={universities}
      initialNew={sp.new === '1'}
    />
  );
}
