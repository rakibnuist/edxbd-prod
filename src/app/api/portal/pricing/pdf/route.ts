import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser, isAdminRole as isPortalAdminRole } from '@/lib/b2b-portal/auth';
import { isAdminRole as isMainAdminRole } from '@/lib/auth';
import { verifyLiveAdminUser } from '@/lib/auth-user';
import { prisma } from '@/lib/b2b-portal/prisma';
import {
  parseAgencyCommercialSchedule,
  parseDestinationPricingConfig,
} from '@/lib/b2b-portal/commercial-schedule';
import { buildLiveScheduleAPdf } from '@/lib/b2b-portal/schedule-a-pdf';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const [portalUser, mainAdmin] = await Promise.all([
    getSessionUser(),
    verifyLiveAdminUser(request).catch(() => null),
  ]);

  const isAdmin =
    (portalUser && isPortalAdminRole(portalUser.role)) ||
    Boolean(mainAdmin && isMainAdminRole(mainAdmin.role));

  if (!portalUser && !isAdmin) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const requestedAgencyId = request.nextUrl.searchParams.get('agencyId')?.trim();
  const targetAgencyId = isAdmin && requestedAgencyId ? requestedAgencyId : portalUser?.agencyId ?? null;

  const [agency, destinationsRaw] = await Promise.all([
    targetAgencyId
      ? prisma.agency.findUnique({ where: { id: targetAgencyId } })
      : Promise.resolve(null),
    prisma.destination.findMany({
      where: { status: 'ACTIVE' },
      orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
      select: {
        slug: true,
        name: true,
        currencyCode: true,
        showServiceCharge: true,
        showCommission: true,
        b2bPricingJson: true,
        _count: { select: { universities: { where: { isActive: true } } } },
      },
    }),
  ]);

  const hideCommissions =
    !isAdmin &&
    portalUser?.role === 'AGENCY_COUNSELOR' &&
    Boolean(agency?.counselorHideCommissions);

  const schedule = parseAgencyCommercialSchedule(
    agency?.commercialTermsJson,
    agency?.country || 'Bangladesh',
  );

  const destinations = destinationsRaw.map((d) => ({
    slug: d.slug,
    name: d.name,
    currencyCode: d.currencyCode,
    showServiceCharge: d.showServiceCharge,
    showCommission: hideCommissions ? false : d.showCommission,
    uniCount: d._count.universities,
    pricing: parseDestinationPricingConfig(d.slug, d.b2bPricingJson, {
      showServiceCharge: d.showServiceCharge,
      showCommission: hideCommissions ? false : d.showCommission,
    }),
  }));

  const pdfBytes = await buildLiveScheduleAPdf({
    agencyName: agency?.name || 'EduExpress B2B Partner Network',
    agencyCode: agency?.code || 'STANDARD-SCHEDULE',
    agencyCountry: agency?.country || 'Bangladesh',
    agencyTier: agency?.tier || 'STANDARD',
    schedule,
    destinations,
    hideCommissions,
  });

  const safeCode = (agency?.code || 'STANDARD').replace(/[^A-Z0-9_-]/gi, '');
  return new NextResponse(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="EduExpress-B2B-Schedule-A-${safeCode}.pdf"`,
      'Cache-Control': 'no-store, max-age=0',
    },
  });
}
