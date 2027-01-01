import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { verifyLiveStaffUser } from '@/lib/auth-user';
import { getUniversityRoute } from '@/lib/university-records';
import { getUniversityProfileDetails } from '@/lib/university-profile-details';
import {
  prepareUniversityProfile,
  prepareUniversityPrograms,
  prepareUniversityScholarship,
} from '@/lib/university-profile-public';
import { profilePrograms, programMergeKey, recordPrograms } from '@/lib/university-profile-view';
import {
  getClearCostBlueprintsForUniversity,
  mergePrismaDepositsIntoPrograms,
} from '@/lib/clear-cost-blueprint';
import { normalizeClearCostDegreeLevel } from '@/lib/clear-cost-blueprint-shared';
import type { UniversityScholarshipOption } from '@/types/university-scholarship';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, private' };

/**
 * Staff-only ClearCost catalog endpoint:
 * - GET /api/admin/clear-cost/catalog?q=nuist -> top matching universities with Blueprint readiness stats
 * - GET /api/admin/clear-cost/catalog?mode=readiness&country=China&filter=all|verified|unverified -> Studio readiness table
 * - GET /api/admin/clear-cost/catalog?slug=nuist -> full aligned programs (with Prisma deposits merged),
 *   scholarships, saved ClearCostBlueprints & degreeLevels
 */
export async function GET(request: NextRequest) {
  const actor = await verifyLiveStaffUser(request);
  if (!actor) {
    return NextResponse.json(
      { message: 'Unauthorized - Staff access required' },
      { status: 403, headers: NO_STORE_HEADERS },
    );
  }

  try {
    const { searchParams } = new URL(request.url);
    const slug = (searchParams.get('slug') || '').trim();
    const q = (searchParams.get('q') || '').trim();
    const countryFilter = (searchParams.get('country') || '').trim();
    const readyFilter = (searchParams.get('filter') || 'all').trim();

    if (slug) {
      const route = await getUniversityRoute(slug);
      if (!route) {
        return NextResponse.json({ error: 'University not found.' }, { status: 404, headers: NO_STORE_HEADERS });
      }
      const university = route.record;
      const [details, blueprints] = await Promise.all([
        getUniversityProfileDetails(university.slug),
        getClearCostBlueprintsForUniversity(university.slug),
      ]);
      const publicDetails = details ? prepareUniversityProfile(details) : undefined;

      const legacyAwards: UniversityScholarshipOption[] = university.scholarships
        .map<UniversityScholarshipOption>((award, index) => ({
          id: `${university.slug}-recorded-${index}`,
          title: award.title,
          type: award.type || 'University funding route',
          levels: [],
          coverage: [award.coverage, award.amount].filter((v): v is string => Boolean(v)),
          conditions: [...award.details, ...(award.condition ? [award.condition] : [])],
          renewal: award.renewal ? [award.renewal] : [],
          documents: [],
          applicationSteps: [],
          status: award.status === 'closed' ? 'closed' : 'confirm',
          notes: [],
        }))
        .map(prepareUniversityScholarship);

      const extraRecordPrograms = () => {
        if (!publicDetails) return [];
        const known = new Set(publicDetails.programs.map((p) => programMergeKey(p.level, p.name)));
        return prepareUniversityPrograms(recordPrograms(university))
          .filter((p) => !known.has(programMergeKey(p.level, p.name)))
          .map((p) => ({ ...p, id: p.id.replace(`${university.slug}-`, `${university.slug}-r`) }));
      };

      const rawPrograms = publicDetails?.programs.length
        ? [...publicDetails.programs, ...extraRecordPrograms()]
        : prepareUniversityPrograms(profilePrograms(university, details));

      // Permanently close split-brain gap: merge Prisma Fee deposits (e.g. Enrollment/Dormitory Deposit) into programs!
      const programs = mergePrismaDepositsIntoPrograms(rawPrograms, university.fees, university.country);

      const scholarshipOptions = publicDetails?.scholarshipOptions?.length
        ? publicDetails.scholarshipOptions
        : legacyAwards;

      const degreeLevels = Array.from(
        new Set([
          ...programs.map((p) => normalizeClearCostDegreeLevel(p.level)),
          ...blueprints.map((b) => normalizeClearCostDegreeLevel(b.degreeLevel)),
        ]),
      ).filter(Boolean);

      return NextResponse.json(
        {
          university: {
            id: university.id,
            slug: university.slug,
            name: university.name,
            city: university.city,
            country: university.country,
            documents: university.documents,
            fees: university.fees,
          },
          programs,
          scholarshipOptions,
          blueprints,
          degreeLevels,
        },
        { headers: NO_STORE_HEADERS },
      );
    }

    const whereClause: Record<string, unknown> = { isActive: true };
    if (countryFilter && countryFilter !== 'all') {
      whereClause.country = countryFilter;
    }

    const [universities, allBlueprints] = await Promise.all([
      prisma.university.findMany({
        where: whereClause,
        orderBy: [{ country: 'asc' }, { name: 'asc' }],
        select: {
          id: true,
          slug: true,
          name: true,
          city: true,
          country: true,
          degree: true,
          tuition: true,
          _count: { select: { programs: true, scholarships: true, fees: true } },
        },
      }),
      prisma.clearCostBlueprint.findMany({
        select: {
          id: true,
          universitySlug: true,
          degreeLevel: true,
          verificationStatus: true,
          scholarshipRulesJson: true,
          noScholarshipConfirmed: true,
          updatedAt: true,
        },
      }),
    ]);

    const bpBySlug = new Map<
      string,
      Array<{
        id: string;
        degreeLevel: string;
        verificationStatus: string;
        scholarshipCount: number;
        noScholarshipConfirmed: boolean;
        updatedAt: string;
      }>
    >();

    for (const bp of allBlueprints) {
      let scCount = 0;
      try {
        const parsed = JSON.parse(bp.scholarshipRulesJson);
        if (Array.isArray(parsed)) scCount = parsed.length;
      } catch {
        scCount = 0;
      }
      const list = bpBySlug.get(bp.universitySlug) || [];
      list.push({
        id: bp.id,
        degreeLevel: bp.degreeLevel,
        verificationStatus: bp.verificationStatus,
        scholarshipCount: scCount,
        noScholarshipConfirmed: bp.noScholarshipConfirmed,
        updatedAt: bp.updatedAt.toISOString(),
      });
      bpBySlug.set(bp.universitySlug, list);
    }

    const countryCountsMap = new Map<string, number>();
    for (const u of universities) {
      countryCountsMap.set(u.country, (countryCountsMap.get(u.country) || 0) + 1);
    }
    const countries = Array.from(countryCountsMap.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([country, count]) => ({ country, count }));

    let mapped = universities.map((u) => {
      const bps = bpBySlug.get(u.slug) || [];
      const verifiedCount = bps.filter((b) => b.verificationStatus === 'VERIFIED').length;
      const draftCount = bps.filter((b) => b.verificationStatus !== 'VERIFIED').length;
      return {
        id: u.id,
        slug: u.slug,
        name: u.name,
        city: u.city,
        country: u.country,
        degree: u.degree,
        tuition: u.tuition,
        programCount: u._count.programs,
        scholarshipCount: u._count.scholarships,
        feeCount: u._count.fees,
        verifiedBlueprintCount: verifiedCount,
        draftBlueprintCount: draftCount,
        blueprints: bps,
      };
    });

    const totalActiveUniversities = mapped.length;

    // Case-insensitive search across name, slug, city, country, common aliases (UK, Korea, North Cyprus) & acronyms
    if (q) {
      const needle = q.toLowerCase();
      const aliases: string[] = [needle];
      if (needle === 'uk') aliases.push('united kingdom');
      if (needle === 'korea') aliases.push('south korea');
      if (needle.includes('north cyprus') || needle === 'trnc') aliases.push('cyprus');

      mapped = mapped.filter((u) => {
        const hay = `${u.name} ${u.slug} ${u.city} ${u.country}`.toLowerCase();
        if (aliases.some((a) => hay.includes(a))) return true;
        // Initialism/acronym match (e.g. "nuist", "njupt", "hitsz", "zju")
        const initials = u.name
          .split(/[\s,\-()]+/)
          .filter((w) => w && !/^(of|and|the|in|for|at|to)$/i.test(w))
          .map((w) => w[0])
          .join('')
          .toLowerCase();
        return initials.includes(needle);
      });
    }

    if (readyFilter === 'verified') {
      mapped = mapped.filter((u) => u.verifiedBlueprintCount > 0);
    } else if (readyFilter === 'needs_blueprint') {
      mapped = mapped.filter((u) => u.verifiedBlueprintCount === 0);
    }

    // Always pin Verified Blueprints to the top so counselors find verified schools immediately, then exact slug match, then alphabetical
    const lowerQ = q.toLowerCase();
    mapped.sort((a, b) => {
      if (lowerQ) {
        const aExact = a.slug.toLowerCase() === lowerQ ? 1 : 0;
        const bExact = b.slug.toLowerCase() === lowerQ ? 1 : 0;
        if (bExact !== aExact) return bExact - aExact;
      }
      if (b.verifiedBlueprintCount !== a.verifiedBlueprintCount) {
        return b.verifiedBlueprintCount - a.verifiedBlueprintCount;
      }
      return a.name.localeCompare(b.name);
    });

    return NextResponse.json(
      {
        universities: mapped,
        countries,
        summary: {
          totalUniversities: totalActiveUniversities,
          matchedUniversities: mapped.length,
          totalBlueprints: allBlueprints.length,
          verifiedBlueprints: allBlueprints.filter((b) => b.verificationStatus === 'VERIFIED').length,
          draftBlueprints: allBlueprints.filter((b) => b.verificationStatus !== 'VERIFIED').length,
        },
      },
      { headers: NO_STORE_HEADERS },
    );
  } catch (err) {
    console.error('ClearCost catalog API error:', err);
    return NextResponse.json(
      { error: 'Failed to load university catalog.' },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
