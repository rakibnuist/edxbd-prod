import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/b2b-portal/prisma';
import { getSessionUser, isAdminRole } from '@/lib/b2b-portal/auth';
import {
  evaluateProgramEligibility,
  type StudentEligibilityInput,
  type EligibilityVerdict,
} from '@/lib/b2b-portal/eligibility';

export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const body = await request.json();
    const student: StudentEligibilityInput = {
      lastAcademicLevel: body.lastAcademicLevel || undefined,
      academicPercent:
        body.academicPercent !== '' && body.academicPercent != null
          ? Number(body.academicPercent)
          : null,
      studyGapYears:
        body.studyGapYears !== '' && body.studyGapYears != null ? Number(body.studyGapYears) : null,
      jobExperienceYears:
        body.jobExperienceYears !== '' && body.jobExperienceYears != null
          ? Number(body.jobExperienceYears)
          : null,
      passportValidityMonths:
        body.passportValidityMonths !== '' && body.passportValidityMonths != null
          ? Number(body.passportValidityMonths)
          : null,
      age: body.age !== '' && body.age != null ? Number(body.age) : null,
      nationality: body.nationality || undefined,
      englishTest: body.englishTest || undefined,
      englishOverall:
        body.englishOverall !== '' && body.englishOverall != null
          ? Number(body.englishOverall)
          : null,
      englishBands: body.englishBands || undefined,
      hskLevel: body.hskLevel || undefined,
    };

    const destinationSlug = String(body.destination || 'china').toLowerCase();
    const q = String(body.q || '').trim().toLowerCase();
    const level = String(body.level || '').trim();
    const city = String(body.city || '').trim();
    const universityId = String(body.universityId || '').trim();
    const maxFeeUsd = body.maxFeeUsd ? Number(body.maxFeeUsd) : null;
    const verdictFilter = String(body.verdict || '').toUpperCase();
    const quickFilters: string[] = Array.isArray(body.quickFilters) ? body.quickFilters : [];
    const page = Math.max(1, Number(body.page || 1));
    const limit = Math.min(50, Math.max(10, Number(body.limit || 25)));

    const dest = await prisma.destination.findUnique({ where: { slug: destinationSlug } });
    if (!dest || dest.status !== 'ACTIVE') {
      return NextResponse.json({ error: 'Destination is not currently active for B2B' }, { status: 404 });
    }

    // Check counselor commission visibility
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

    const maxFeeLocal =
      maxFeeUsd && Number.isFinite(maxFeeUsd) && maxFeeUsd > 0
        ? Math.round(maxFeeUsd * dest.localPerUsd)
        : null;

    const programs = await prisma.program.findMany({
      where: {
        isActive: true,
        ...(level ? { level } : {}),
        ...(universityId ? { universityId } : {}),
        ...(maxFeeLocal ? { tuitionMinLocal: { lte: maxFeeLocal } } : {}),
        university: {
          destinationId: dest.id,
          isActive: true,
          ...(city ? { city } : {}),
        },
      },
      include: {
        university: {
          select: {
            id: true,
            slug: true,
            name: true,
            city: true,
            logo: true,
            isCscDesignated: true,
            isMoeMbbsListed: true,
            rankingWorld: true,
            jwTatDays: true,
          },
        },
      },
    });

    const filtered = programs.filter((p) => {
      if (q) {
        const hay = `${p.name} ${p.university.name} ${p.university.city} ${p.level}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (quickFilters.length > 0) {
        const tags: string[] = JSON.parse(p.quickTagsJson || '[]');
        for (const qf of quickFilters) {
          if (qf === 'SCHOLARSHIP') {
            if (!p.hasScholarship) return false;
          } else if (qf === 'COMMISSION_ELIGIBLE') {
            if (p.commercialModel !== 'COMMISSIONABLE') return false;
          } else if (!tags.includes(qf)) {
            return false;
          }
        }
      }
      return true;
    });

    const evaluated = filtered.map((p) => {
      const languages: string[] = JSON.parse(p.languagesJson || '["English"]');
      const intakes: string[] = JSON.parse(p.intakesJson || '["September"]');
      const quickTags: string[] = JSON.parse(p.quickTagsJson || '[]');

      const evaluation = evaluateProgramEligibility(student, {
        level: p.level,
        languages,
        minAcademicPercent: p.minAcademicPercent,
        maxStudyGapYears: p.maxStudyGapYears,
        minAge: p.minAge,
        maxAge: p.maxAge,
        ieltsOverall: p.ieltsOverall,
        ieltsMinBand: p.ieltsMinBand,
        hskLevel: p.hskLevel,
        moiAccepted: p.moiAccepted,
        cscaRequired: p.cscaRequired,
        tuitionMinLocal: p.tuitionMinLocal,
      });

      return {
        id: p.id,
        name: p.name,
        level: p.level,
        languages,
        intakes,
        duration: p.duration,
        tuitionText: p.tuitionText,
        tuitionMinLocal: p.tuitionMinLocal,
        tuitionMaxLocal: p.tuitionMaxLocal,
        applicationFeeLocal: p.applicationFeeLocal,
        depositLocal: p.depositLocal,
        offerTatDays: p.offerTatDays,
        hasScholarship: p.hasScholarship,
        cscaRequired: p.cscaRequired,
        moiAccepted: p.moiAccepted,
        quickTags,
        commercialModel: p.commercialModel,
        b2bServiceFeeUsd: !dest.showServiceCharge || hideCommissions ? null : p.b2bServiceFeeUsd,
        b2bCommissionType: !dest.showCommission || hideCommissions ? null : p.b2bCommissionType,
        b2bCommissionValue: !dest.showCommission || hideCommissions ? null : p.b2bCommissionValue,
        university: p.university,
        verdict: evaluation.verdict,
        criteria: evaluation.criteria,
        score: evaluation.score,
      };
    });

    const counts: Record<EligibilityVerdict, number> = {
      QUALIFIES: 0,
      NEAR_MISS: 0,
      NOT_ELIGIBLE: 0,
    };
    for (const item of evaluated) counts[item.verdict] += 1;

    const verdictMatched = verdictFilter
      ? evaluated.filter((item) => item.verdict === verdictFilter)
      : evaluated;

    verdictMatched.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));

    const total = verdictMatched.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const slice = verdictMatched.slice((page - 1) * limit, page * limit);

    return NextResponse.json({
      destination: {
        slug: dest.slug,
        name: dest.name,
        currencyCode: dest.currencyCode,
        currencySymbol: dest.currencySymbol,
        localPerUsd: dest.localPerUsd,
      },
      counts,
      considered: evaluated.length,
      total,
      page,
      totalPages,
      items: slice,
    });
  } catch (err) {
    console.error('POST /api/portal/course-finder error:', err);
    return NextResponse.json({ error: 'Eligibility search failed' }, { status: 500 });
  }
}
