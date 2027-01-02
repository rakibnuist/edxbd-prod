import React from 'react';
import { getSessionUser, isAdminRole } from '@/lib/b2b-portal/auth';
import { redirectToPortalLogin } from '@/lib/b2b-portal/portal-nav-server';
import { prisma } from '@/lib/b2b-portal/prisma';
import {
  parseAgencyCommercialSchedule,
  parseDestinationPricingConfig,
} from '@/lib/b2b-portal/commercial-schedule';
import { PortalPricingClient } from '@/components/portal/PortalPricingClient';

export const dynamic = 'force-dynamic';

export default async function PortalPricingPage() {
  const user = await getSessionUser();
  if (!user) return await redirectToPortalLogin();

  const [agency, destinationsRaw] = await Promise.all([
    user.agencyId
      ? prisma.agency.findUnique({
          where: { id: user.agencyId },
          select: {
            country: true,
            commercialTermsJson: true,
            counselorHideCommissions: true,
          },
        })
      : Promise.resolve(null),
    prisma.destination.findMany({
      where: { status: 'ACTIVE' },
      orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
      select: {
        id: true,
        slug: true,
        name: true,
        region: true,
        currencyCode: true,
        currencySymbol: true,
        defaultCommercialModel: true,
        showServiceCharge: true,
        showCommission: true,
        b2bPricingJson: true,
        commercialSummary: true,
        _count: { select: { universities: { where: { isActive: true } } } },
      },
    }),
  ]);

  const hideCommissionsForCounselor =
    !isAdminRole(user.role) &&
    user.role === 'AGENCY_COUNSELOR' &&
    Boolean(agency?.counselorHideCommissions);

  const schedule = parseAgencyCommercialSchedule(
    agency?.commercialTermsJson,
    agency?.country || 'Bangladesh',
  );

  const destinations = destinationsRaw.map((d) => ({
    id: d.id,
    slug: d.slug,
    name: d.name,
    region: d.region,
    currencyCode: d.currencyCode,
    defaultCommercialModel: d.defaultCommercialModel,
    showServiceCharge: d.showServiceCharge,
    showCommission: hideCommissionsForCounselor ? false : d.showCommission,
    uniCount: d._count.universities,
    pricing: parseDestinationPricingConfig(d.slug, d.b2bPricingJson, {
      showServiceCharge: d.showServiceCharge,
      showCommission: hideCommissionsForCounselor ? false : d.showCommission,
    }),
  }));

  return (
    <PortalPricingClient
      user={user}
      schedule={schedule}
      agencyCountry={agency?.country || 'Bangladesh'}
      hasCustomAgencyTerms={Boolean(agency?.commercialTermsJson)}
      destinations={destinations}
      hideCommissionsForCounselor={hideCommissionsForCounselor}
    />
  );
}
