import { NextRequest, NextResponse } from 'next/server';
import { isAdminRole } from '@/lib/auth';
import { verifyLiveAdminUser } from '@/lib/auth-user';
import { prisma as b2bPrisma } from '@/lib/b2b-portal/prisma';
import { parseDestinationPricingConfig } from '@/lib/b2b-portal/commercial-schedule';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const admin = await verifyLiveAdminUser(request);
  if (!admin || !isAdminRole(admin.role)) {
    return NextResponse.json({ error: 'Unauthorized — Admin access required' }, { status: 403 });
  }

  try {
    const sp = request.nextUrl.searchParams;
    const destinationSlug = (sp.get('destination') || 'all').trim().toLowerCase();
    const q = (sp.get('q') || '').trim();
    const activeFilter = (sp.get('active') || 'all').trim().toLowerCase();

    const destinationsRaw = await b2bPrisma.destination.findMany({
      orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
      include: {
        _count: { select: { universities: true } },
        universities: {
          where: { isActive: true },
          select: { id: true },
        },
      },
    });

    const destinations = destinationsRaw.map((d) => ({
      id: d.id,
      slug: d.slug,
      name: d.name,
      region: d.region,
      status: d.status,
      currencyCode: d.currencyCode,
      currencySymbol: d.currencySymbol,
      localPerUsd: d.localPerUsd,
      defaultCommercialModel: d.defaultCommercialModel,
      showServiceCharge: d.showServiceCharge,
      showCommission: d.showCommission,
      commercialSummary: d.commercialSummary,
      pricing: parseDestinationPricingConfig(d.slug, d.b2bPricingJson, {
        showServiceCharge: d.showServiceCharge,
        showCommission: d.showCommission,
      }),
      totalUniversities: d._count.universities,
      activeUniversities: d.universities.length,
    }));

    const selectedDest =
      destinationSlug && destinationSlug !== 'all'
        ? destinations.find((d) => d.slug === destinationSlug) ?? null
        : null;

    const universities = await b2bPrisma.university.findMany({
      where: {
        ...(selectedDest ? { destinationId: selectedDest.id } : {}),
        ...(activeFilter === 'active'
          ? { isActive: true }
          : activeFilter === 'hidden'
            ? { isActive: false }
            : {}),
        ...(q
          ? {
              OR: [
                { name: { contains: q } },
                { city: { contains: q } },
                { chineseName: { contains: q } },
                { destination: { name: { contains: q } } },
              ],
            }
          : {}),
      },
      orderBy: [
        { destination: { displayOrder: 'asc' } },
        { isActive: 'desc' },
        { isFeatured: 'desc' },
        { name: 'asc' },
      ],
      select: {
        id: true,
        slug: true,
        name: true,
        city: true,
        isActive: true,
        isFeatured: true,
        isCscDesignated: true,
        isMoeMbbsListed: true,
        commercialModel: true,
        tuitionSummary: true,
        destination: {
          select: { id: true, slug: true, name: true, status: true },
        },
        _count: { select: { programs: { where: { isActive: true } } } },
      },
      take: 600,
    });

    return NextResponse.json(
      {
        destinations,
        universities: universities.map((u) => ({
          id: u.id,
          slug: u.slug,
          name: u.name,
          city: u.city,
          isActive: u.isActive,
          isFeatured: u.isFeatured,
          isCscDesignated: u.isCscDesignated,
          isMoeMbbsListed: u.isMoeMbbsListed,
          commercialModel: u.commercialModel,
          tuitionSummary: u.tuitionSummary,
          destination: u.destination,
          programCount: u._count.programs,
        })),
      },
      { headers: { 'Cache-Control': 'no-store, private' } },
    );
  } catch (err) {
    console.error('GET /api/admin/b2b/catalog error:', err);
    return NextResponse.json({ error: 'Failed to load B2B portal catalog' }, { status: 500 });
  }
}
