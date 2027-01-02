import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/b2b-portal/prisma';
import { getSessionUser, isAdminRole } from '@/lib/b2b-portal/auth';

export async function GET(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const sp = request.nextUrl.searchParams;
  const q = (sp.get('q') || '').trim();
  const destination = (sp.get('destination') || '').trim().toLowerCase();
  const city = (sp.get('city') || '').trim();
  const commercialModel = (sp.get('commercialModel') || '').trim();
  const onlyIncreased = sp.get('onlyIncreased') === 'true';

  const agency = user.agencyId
    ? await prisma.agency.findUnique({
        where: { id: user.agencyId },
        select: { counselorHideCommissions: true },
      })
    : null;
  const hideCommissions =
    !isAdminRole(user.role) &&
    user.role === 'AGENCY_COUNSELOR' &&
    Boolean(agency?.counselorHideCommissions);

  const universities = await prisma.university.findMany({
    where: {
      isActive: true,
      destination: destination
        ? { status: 'ACTIVE', slug: destination }
        : { status: 'ACTIVE' },
      ...(q ? { OR: [{ name: { contains: q } }, { city: { contains: q } }] } : {}),
      ...(city ? { city } : {}),
      ...(commercialModel ? { commercialModel } : {}),
      ...(onlyIncreased ? { isIncreasedCommission: true } : {}),
    },
    orderBy: [{ isFeatured: 'desc' }, { rankingWorld: 'asc' }, { name: 'asc' }],
    include: {
      destination: {
        select: { name: true, slug: true, currencyCode: true, currencySymbol: true, localPerUsd: true },
      },
      _count: { select: { programs: { where: { isActive: true } }, scholarships: true } },
    },
    take: 400,
  });

  return NextResponse.json({
    hideCommissions,
    universities: universities.map((u) => ({
      id: u.id,
      slug: u.slug,
      name: u.name,
      city: u.city,
      logo: u.logo,
      destination: u.destination,
      isCscDesignated: u.isCscDesignated,
      isMoeMbbsListed: u.isMoeMbbsListed,
      rankingWorld: u.rankingWorld,
      intakes: JSON.parse(u.intakesJson || '[]'),
      levels: JSON.parse(u.levelsJson || '[]'),
      languages: JSON.parse(u.languagesJson || '[]'),
      tuitionMinLocal: u.tuitionMinLocal,
      tuitionMaxLocal: u.tuitionMaxLocal,
      applicationFeeLocal: u.applicationFeeLocal,
      depositLocal: u.depositLocal,
      minAcademicPercent: u.minAcademicPercent,
      maxStudyGapYears: u.maxStudyGapYears,
      ieltsOverall: u.ieltsOverall,
      ieltsMinBand: u.ieltsMinBand,
      hskLevel: u.hskLevel,
      moiAccepted: u.moiAccepted,
      cscaRequired: u.cscaRequired,
      offerTatDays: u.offerTatDays,
      jwTatDays: u.jwTatDays,
      prospectusUrl: u.prospectusUrl || u.officialUrl,
      commercialModel: u.commercialModel,
      commissionBasis: hideCommissions ? null : u.commissionBasis,
      commissionAoaNote: hideCommissions ? null : u.commissionAoaNote,
      commissionCoaNote: hideCommissions ? null : u.commissionCoaNote,
      commissionClawbackNote: hideCommissions ? null : u.commissionClawbackNote,
      isIncreasedCommission: u.isIncreasedCommission,
      programCount: u._count.programs,
      scholarshipCount: u._count.scholarships,
      updatedAt: u.updatedAt,
    })),
  });
}
