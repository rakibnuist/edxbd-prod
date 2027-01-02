import React from 'react';
import { getSessionUser, isAdminRole } from '@/lib/b2b-portal/auth';
import { redirectToPortalLogin } from '@/lib/b2b-portal/portal-nav-server';
import { prisma } from '@/lib/b2b-portal/prisma';
import { parseDestinationPricingConfig } from '@/lib/b2b-portal/commercial-schedule';
import { PortalCoursesClient } from '@/components/portal/PortalCoursesClient';

export const dynamic = 'force-dynamic';

export default async function PortalCoursesPage({
  searchParams,
}: {
  searchParams: Promise<{ destination?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) return await redirectToPortalLogin();

  const sp = await searchParams;
  const [agency, destinations, cityRows, levelRows] = await Promise.all([
    user.agencyId
      ? prisma.agency.findUnique({
          where: { id: user.agencyId },
          select: { counselorHideCommissions: true },
        })
      : Promise.resolve(null),
    prisma.destination.findMany({
      where: { status: 'ACTIVE' },
      orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
      select: {
        slug: true,
        name: true,
        currencyCode: true,
        defaultCommercialModel: true,
        showServiceCharge: true,
        showCommission: true,
        b2bPricingJson: true,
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
      where: { isActive: true, university: { isActive: true, destination: { status: 'ACTIVE' } } },
      select: { level: true },
      distinct: ['level'],
      orderBy: { level: 'asc' },
    }),
  ]);

  const hideCommissionsForCounselor =
    !isAdminRole(user.role) &&
    user.role === 'AGENCY_COUNSELOR' &&
    Boolean(agency?.counselorHideCommissions);

  return (
    <PortalCoursesClient
      user={user}
      initialDestination={sp.destination || 'all'}
      destinations={destinations.map((d) => ({
        slug: d.slug,
        name: d.name,
        currencyCode: d.currencyCode,
        defaultCommercialModel: d.defaultCommercialModel,
        showServiceCharge: d.showServiceCharge,
        showCommission: hideCommissionsForCounselor ? false : d.showCommission,
        pricing: parseDestinationPricingConfig(d.slug, d.b2bPricingJson, {
          showServiceCharge: d.showServiceCharge,
          showCommission: hideCommissionsForCounselor ? false : d.showCommission,
        }),
        uniCount: d._count.universities,
      }))}
      cities={cityRows.map((c) => c.city).filter(Boolean)}
      levels={levelRows.map((l) => l.level).filter(Boolean)}
    />
  );
}
