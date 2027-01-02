import { NextRequest, NextResponse } from 'next/server';
import type { Prisma } from '@eduexpress/b2b-prisma';
import { prisma } from '@/lib/b2b-portal/prisma';
import { getSessionUser, isAdminRole } from '@/lib/b2b-portal/auth';
import { parseDestinationPricingConfig } from '@/lib/b2b-portal/commercial-schedule';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const view = sp.get('view') === 'universities' ? 'universities' : 'programs';
    const destinationSlug = (sp.get('destination') || 'all').trim().toLowerCase();
    const q = (sp.get('q') || '').trim();
    const level = (sp.get('level') || '').trim();
    const language = (sp.get('language') || '').trim();
    const city = (sp.get('city') || '').trim();
    const subject = (sp.get('subject') || '').trim();
    const intake = (sp.get('intake') || '').trim();
    const universityId = (sp.get('universityId') || '').trim();
    const sort = (sp.get('sort') || 'best').trim();
    const scholarship = sp.get('scholarship') === 'true';
    const cscOnly = sp.get('csc') === 'true';
    const mbbsOnly = sp.get('mbbs') === 'true';
    const moiOnly = sp.get('moi') === 'true';
    const commercialModel = (sp.get('commercialModel') || '').trim();
    const maxTuitionUsdRaw = sp.get('maxTuitionUsd');
    const maxTuitionLocalRaw = sp.get('maxTuitionLocal');
    const maxTuitionUsd = maxTuitionUsdRaw ? Number(maxTuitionUsdRaw) : null;
    const maxTuitionLocalDirect = maxTuitionLocalRaw ? Number(maxTuitionLocalRaw) : null;
    const page = Math.max(1, Number(sp.get('page') || 1));
    const limit = Math.min(60, Math.max(6, Number(sp.get('limit') || 18)));
    const skip = (page - 1) * limit;

    // Only expose wholesale B2B fees & commission numbers to authenticated portal users
    const session = await getSessionUser();
    const includeB2bPricing = Boolean(session);

    let hideCounselorCommissions = false;
    if (session && !isAdminRole(session.role) && session.role === 'AGENCY_COUNSELOR' && session.agencyId) {
      const ag = await prisma.agency.findUnique({
        where: { id: session.agencyId },
        select: { counselorHideCommissions: true },
      });
      hideCounselorCommissions = Boolean(ag?.counselorHideCommissions);
    }

    const isAllDestinations = destinationSlug === 'all' || destinationSlug === '';
    const destination = isAllDestinations
      ? null
      : await prisma.destination.findUnique({ where: { slug: destinationSlug } });

    if (!isAllDestinations && !destination) {
      return NextResponse.json({ error: 'Destination not found' }, { status: 404 });
    }

    const activeDestinationsRaw = await prisma.destination.findMany({
      where: { status: 'ACTIVE' },
      orderBy: { displayOrder: 'asc' },
      select: {
        id: true,
        slug: true,
        name: true,
        currencyCode: true,
        currencySymbol: true,
        localPerUsd: true,
        defaultCommercialModel: true,
        showServiceCharge: true,
        showCommission: true,
        b2bPricingJson: true,
      },
    });

    const activeDestinations = activeDestinationsRaw.map((d) => ({
      id: d.id,
      slug: d.slug,
      name: d.name,
      currencyCode: d.currencyCode,
      currencySymbol: d.currencySymbol,
      localPerUsd: d.localPerUsd,
      defaultCommercialModel: d.defaultCommercialModel,
      showServiceCharge: d.showServiceCharge,
      showCommission: d.showCommission,
      ...(includeB2bPricing
        ? {
            pricing: parseDestinationPricingConfig(d.slug, d.b2bPricingJson, {
              showServiceCharge: d.showServiceCharge,
              showCommission: d.showCommission,
            }),
          }
        : {}),
    }));

    const destinationFilter: Prisma.UniversityWhereInput = destination
      ? { destinationId: destination.id }
      : { destination: { status: 'ACTIVE' } };

    const defaultFx = destination?.localPerUsd ?? 7.25;
    const maxTuitionLocal =
      maxTuitionLocalDirect && Number.isFinite(maxTuitionLocalDirect) && maxTuitionLocalDirect > 0
        ? Math.round(maxTuitionLocalDirect)
        : maxTuitionUsd && Number.isFinite(maxTuitionUsd) && maxTuitionUsd > 0
          ? Math.round(maxTuitionUsd * defaultFx)
          : null;

    if (view === 'universities') {
      const where: Prisma.UniversityWhereInput = {
        ...destinationFilter,
        isActive: true,
        ...(q
          ? {
              OR: [
                { name: { contains: q } },
                { city: { contains: q } },
                { chineseName: { contains: q } },
                { destination: { name: { contains: q } } },
                { programs: { some: { name: { contains: q }, isActive: true } } },
              ],
            }
          : {}),
        ...(city ? { city: { equals: city } } : {}),
        ...(level ? { levelsJson: { contains: `"${level}"` } } : {}),
        ...(language ? { languagesJson: { contains: `"${language}"` } } : {}),
        ...(scholarship ? { hasScholarships: true } : {}),
        ...(cscOnly ? { isCscDesignated: true } : {}),
        ...(mbbsOnly ? { isMoeMbbsListed: true } : {}),
        ...(includeB2bPricing && commercialModel ? { commercialModel } : {}),
        ...(maxTuitionLocal ? { tuitionMinLocal: { lte: maxTuitionLocal } } : {}),
      };

      const [total, universities] = await Promise.all([
        prisma.university.count({ where }),
        prisma.university.findMany({
          where,
          orderBy: [
            { isFeatured: 'desc' },
            { rankingWorld: 'asc' },
            { isCscDesignated: 'desc' },
            { name: 'asc' },
          ],
          skip,
          take: limit,
          include: {
            destination: {
              select: {
                slug: true,
                name: true,
                currencyCode: true,
                currencySymbol: true,
                localPerUsd: true,
                showServiceCharge: true,
                showCommission: true,
                b2bPricingJson: true,
              },
            },
            _count: {
              select: { programs: { where: { isActive: true } }, scholarships: true },
            },
          },
        }),
      ]);

      return NextResponse.json({
        view: 'universities',
        destination: destination
          ? {
              slug: destination.slug,
              name: destination.name,
              currencyCode: destination.currencyCode,
              currencySymbol: destination.currencySymbol,
              localPerUsd: destination.localPerUsd,
              showServiceCharge: destination.showServiceCharge,
              showCommission: destination.showCommission,
            }
          : {
              slug: 'all',
              name: 'All Active Markets',
              currencyCode: 'CNY',
              currencySymbol: '¥',
              localPerUsd: 7.25,
              showServiceCharge: true,
              showCommission: true,
            },
        activeDestinations,
        total,
        page,
        totalPages: Math.max(1, Math.ceil(total / limit)),
        items: universities.map((u) => ({
          id: u.id,
          slug: u.slug,
          name: u.name,
          chineseName: u.chineseName,
          city: u.city,
          province: u.province,
          institutionType: u.institutionType,
          isCscDesignated: u.isCscDesignated,
          isMoeMbbsListed: u.isMoeMbbsListed,
          rankingWorld: u.rankingWorld,
          intakes: JSON.parse(u.intakesJson || '[]'),
          levels: JSON.parse(u.levelsJson || '[]'),
          languages: JSON.parse(u.languagesJson || '[]'),
          tuitionSummary: u.tuitionSummary,
          tuitionMinLocal: u.tuitionMinLocal,
          tuitionMaxLocal: u.tuitionMaxLocal,
          applicationFeeLocal: u.applicationFeeLocal,
          applicationDeadline: u.applicationDeadline,
          logo: u.logo,
          hasEnglishPrograms: u.hasEnglishPrograms,
          hasScholarships: u.hasScholarships,
          programCount: u._count.programs,
          scholarshipCount: u._count.scholarships,
          destination: {
            slug: u.destination.slug,
            name: u.destination.name,
            currencyCode: u.destination.currencyCode,
            currencySymbol: u.destination.currencySymbol,
            localPerUsd: u.destination.localPerUsd,
            showServiceCharge: u.destination.showServiceCharge,
            showCommission: u.destination.showCommission,
          },
          ...(includeB2bPricing ? { commercialModel: u.commercialModel } : {}),
        })),
      });
    }

    // Default view: Programs
    const programWhere: Prisma.ProgramWhereInput = {
      isActive: true,
      university: {
        ...destinationFilter,
        isActive: true,
        ...(city ? { city: { equals: city } } : {}),
        ...(cscOnly ? { isCscDesignated: true } : {}),
        ...(mbbsOnly ? { isMoeMbbsListed: true } : {}),
      },
      ...(q
        ? {
            OR: [
              { name: { contains: q } },
              { subject: { contains: q } },
              { university: { name: { contains: q } } },
              { university: { city: { contains: q } } },
              { university: { destination: { name: { contains: q } } } },
            ],
          }
        : {}),
      ...(level ? { level: { equals: level } } : {}),
      ...(language ? { languagesJson: { contains: `"${language}"` } } : {}),
      ...(subject
        ? { OR: [{ subject: { contains: subject } }, { name: { contains: subject } }] }
        : {}),
      ...(intake ? { intakesJson: { contains: intake } } : {}),
      ...(universityId ? { universityId } : {}),
      ...(scholarship ? { hasScholarship: true } : {}),
      ...(moiOnly ? { moiAccepted: true } : {}),
      ...(includeB2bPricing && commercialModel ? { commercialModel } : {}),
      ...(maxTuitionLocal ? { tuitionMinLocal: { lte: maxTuitionLocal } } : {}),
    };

    const programOrderBy: Prisma.ProgramOrderByWithRelationInput[] =
      sort === 'name_asc'
        ? [{ name: 'asc' }]
        : sort === 'tuition_asc'
          ? [{ tuitionMinLocal: 'asc' }, { name: 'asc' }]
          : sort === 'tuition_desc'
            ? [{ tuitionMinLocal: 'desc' }, { name: 'asc' }]
            : sort === 'service_fee_asc'
              ? [{ b2bServiceFeeUsd: 'asc' }, { name: 'asc' }]
              : sort === 'commission_desc'
                ? [{ b2bCommissionValue: 'desc' }, { name: 'asc' }]
                : [
                    { university: { isFeatured: 'desc' } },
                    { university: { rankingWorld: 'asc' } },
                    { name: 'asc' },
                  ];

    const [total, programs] = await Promise.all([
      prisma.program.count({ where: programWhere }),
      prisma.program.findMany({
        where: programWhere,
        orderBy: programOrderBy,
        skip,
        take: limit,
        include: {
          university: {
            select: {
              id: true,
              slug: true,
              name: true,
              city: true,
              province: true,
              logo: true,
              isCscDesignated: true,
              isMoeMbbsListed: true,
              rankingWorld: true,
              hostelMinLocal: true,
              applicationFeeLocal: true,
              destination: {
                select: {
                  slug: true,
                  name: true,
                  currencyCode: true,
                  currencySymbol: true,
                  localPerUsd: true,
                  showServiceCharge: true,
                  showCommission: true,
                  b2bPricingJson: true,
                },
              },
            },
          },
        },
      }),
    ]);

    return NextResponse.json({
      view: 'programs',
      destination: destination
        ? {
            slug: destination.slug,
            name: destination.name,
            currencyCode: destination.currencyCode,
            currencySymbol: destination.currencySymbol,
            localPerUsd: destination.localPerUsd,
            showServiceCharge: destination.showServiceCharge,
            showCommission: destination.showCommission,
          }
        : {
            slug: 'all',
            name: 'All Active Markets',
            currencyCode: 'CNY',
            currencySymbol: '¥',
            localPerUsd: 7.25,
            showServiceCharge: true,
            showCommission: true,
          },
      activeDestinations,
      total,
      page,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      items: programs.map((p) => {
        const dest = p.university.destination;
        const pricing = includeB2bPricing
          ? parseDestinationPricingConfig(dest.slug, dest.b2bPricingJson, {
              showServiceCharge: dest.showServiceCharge,
              showCommission: dest.showCommission,
            })
          : null;
        const allowServiceCharge = includeB2bPricing && dest.showServiceCharge;
        const allowCommission =
          includeB2bPricing && dest.showCommission && !hideCounselorCommissions;

        return {
          id: p.id,
          level: p.level,
          name: p.name,
          subject: p.subject,
          languages: JSON.parse(p.languagesJson || '[]'),
          duration: p.duration,
          intakes: JSON.parse(p.intakesJson || '[]'),
          tuitionText: p.tuitionText,
          tuitionMinLocal: p.tuitionMinLocal,
          tuitionMaxLocal: p.tuitionMaxLocal,
          tuitionAfterScholarship: p.tuitionAfterScholarship,
          applicationFeeLocal: p.applicationFeeLocal ?? p.university.applicationFeeLocal,
          depositLocal: p.depositLocal,
          applicationDeadline: p.applicationDeadline,
          hasScholarship: p.hasScholarship,
          moiAccepted: p.moiAccepted,
          cscaRequired: p.cscaRequired,
          offerTatDays: p.offerTatDays,
          destination: {
            slug: dest.slug,
            name: dest.name,
            currencyCode: dest.currencyCode,
            currencySymbol: dest.currencySymbol,
            localPerUsd: dest.localPerUsd,
            showServiceCharge: dest.showServiceCharge,
            showCommission: dest.showCommission && !hideCounselorCommissions,
            ...(pricing ? { pricing } : {}),
          },
          university: {
            id: p.university.id,
            slug: p.university.slug,
            name: p.university.name,
            city: p.university.city,
            province: p.university.province,
            logo: p.university.logo,
            isCscDesignated: p.university.isCscDesignated,
            isMoeMbbsListed: p.university.isMoeMbbsListed,
            rankingWorld: p.university.rankingWorld,
            hostelMinLocal: p.university.hostelMinLocal,
            applicationFeeLocal: p.university.applicationFeeLocal,
          },
          ...(includeB2bPricing
            ? {
                commercialModel: p.commercialModel,
                b2bServiceFeeUsd: allowServiceCharge ? p.b2bServiceFeeUsd : null,
                serviceFeeTrigger: allowServiceCharge
                  ? p.serviceFeeTrigger || 'Due on JW201/202'
                  : allowCommission
                    ? p.serviceFeeTrigger || 'After Enrolment'
                    : null,
                b2bCommissionType: allowCommission ? p.b2bCommissionType : null,
                b2bCommissionValue: allowCommission ? p.b2bCommissionValue : null,
                b2bNotes: p.b2bNotes,
              }
            : {}),
        };
      }),
    });
  } catch (err) {
    console.error('GET /api/catalog error:', err);
    return NextResponse.json({ error: 'Failed to query catalog' }, { status: 500 });
  }
}
