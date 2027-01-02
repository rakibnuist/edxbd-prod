import 'server-only';
/* eslint-disable @typescript-eslint/no-explicit-any -- Legacy database fields are normalized into CleanUniversityRecord here. */
import { existsSync } from 'node:fs';
import path from 'node:path';
import { cache } from 'react';
import prisma from '@/lib/prisma';
import { getOrSetMemoryCache } from '@/lib/memory-ttl-cache';
import { toSafeExternalUrl, toSafeExternalUrlList, toSafeSitePathOrUrl } from './safe-url';

export type CleanUniversityRecord = {
  id: string;
  slug: string;
  legacySlugs: string[];
  name: string;
  aliases: string[];
  location: string;
  country: string;
  city: string;
  intake: string[];
  degree: string[];
  taught: string[];
  rankings: { country?: number; world?: number; national?: number };
  publishedRankings?: { publisher: string; rank: string; scope: 'world' | 'national' | 'subject'; subject?: string }[];
  details: { majors: string[]; tuition: string; tuitionDetails: string[] };
  programs: {
    level: string;
    name: string;
    subject?: string;
    languages: string[];
    duration?: string;
    intakes: string[];
    tuition?: string;
    tuitionAfterScholarship?: string;
    applicationDeadline?: string;
    eligibility: string[];
    sourceUrl?: string;
    status: 'active' | 'planned' | 'paused';
  }[];
  fees: { item: string; cost: string; notes?: string; recipient?: string; refundable?: 'yes' | 'no' | 'conditional' | ''; validFor?: string; sourceUrl?: string }[];
  scholarships: { title: string; type?: string; details: string[]; amount?: string; condition?: string; eligiblePrograms: string[]; coverage?: string; renewal?: string; deadline?: string; sourceUrl?: string; status: 'active' | 'planned' | 'closed' }[];
  costPlans: { id: string; title: string; programName?: string; scholarshipTitle?: string; intake?: string; currency: string; tuitionBeforeScholarship?: string; scholarshipValue?: string; tuitionAfterScholarship?: string; applicationFee?: string; hostel?: string; insurance?: string; medical?: string; visa?: string; travel?: string; living?: string; serviceFee?: string; otherCosts: string[]; totalEstimate?: string; notes: string[]; sourceUrl?: string; lastVerifiedAt?: string; isPublished: boolean }[];
  documents: string[];
  deadlines: { application: string; startDate: string };
  notes: string[];
  badges: string[];
  logo?: string;
  isActive: boolean;
  officialUrl?: string;
  relationshipType: 'direct_partner' | 'authorized_representative' | 'network_access' | 'public_direct_application' | 'unverified';
  relationshipEvidenceUrl?: string;
  recognitionAuthority?: string;
  recognitionSourceUrl?: string;
  sourceUrls: string[];
  lastVerifiedAt?: string;
  verificationExpiresAt?: string;
  verificationStatus: 'verified' | 'under_verification' | 'expired';
  createdAt?: string;
  updatedAt?: string;
};

// Utility to parse JSON safely
const parseJson = (str: string | null | undefined, defaultVal: any = []) => {
  if (!str) return defaultVal;
  try { return JSON.parse(str); } catch { return defaultVal; }
};

// Robust utility to parse string arrays from JSON array, object, or string
const parseStringArray = (val: any): string[] => {
  if (!val) return [];
  if (Array.isArray(val)) {
    return Array.from(new Set(val.map(v => (typeof v === 'string' ? v.trim() : JSON.stringify(v))).filter(Boolean)));
  }
  if (typeof val === 'object') {
    return Object.entries(val).map(([k, v]) => `${k}: ${v}`).filter(Boolean);
  }
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return [];
    try {
      const parsed = JSON.parse(trimmed);
      return parseStringArray(parsed);
    } catch {
      return [trimmed];
    }
  }
  return [String(val).trim()].filter(Boolean);
};

// Utility to parse CSV strings
const parseCsv = (str: string | null | undefined) => {
  if (!str) return [];
  return Array.from(new Set(str.split(',').map(value => value.trim()).filter(Boolean)));
};

const normalizedKey = (...values: Array<string | null | undefined>) => values
  .map(value => (value || '').trim().toLowerCase().replace(/\s+/g, ' '))
  .join('|');

const dedupeBy = <T,>(items: T[], keyFor: (item: T) => string) => {
  const seen = new Set<string>();
  return items.filter(item => {
    const key = keyFor(item);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

// Map Prisma output to CleanUniversityRecord
function mapPrismaToClean(record: any): CleanUniversityRecord {
  type CleanProgram = CleanUniversityRecord['programs'][number];
  type CleanFee = CleanUniversityRecord['fees'][number];
  type CleanScholarship = CleanUniversityRecord['scholarships'][number];

  const programs: CleanUniversityRecord['programs'] = dedupeBy<CleanProgram>(
    record.programs.map((p: any): CleanProgram => ({
      level: p.level?.trim() || 'Program',
      name: p.name?.trim() || 'Study option',
      subject: p.subject?.trim() || undefined,
      languages: parseCsv(p.languages),
      duration: p.duration?.trim() || undefined,
      intakes: parseCsv(p.intakes),
      tuition: p.tuition?.trim() || undefined,
      tuitionAfterScholarship: p.tuitionAfterScholarship?.trim() || undefined,
      applicationDeadline: p.applicationDeadline?.trim() || undefined,
      eligibility: parseStringArray(p.eligibility),
      sourceUrl: toSafeExternalUrl(p.sourceUrl) ?? undefined,
      status: ['active', 'planned', 'paused'].includes(p.status) ? p.status : 'active',
    })),
    program => normalizedKey(program.level, program.name, program.tuition, program.applicationDeadline),
  );

  const fees: CleanUniversityRecord['fees'] = dedupeBy<CleanFee>(
    record.fees.map((f: any): CleanFee => ({
      item: f.item?.trim() || 'Additional fee',
      cost: f.cost?.trim() || 'Confirmed in the written cost plan',
      notes: f.notes?.trim() || undefined,
      recipient: f.recipient?.trim() || undefined,
      refundable: ['yes', 'no', 'conditional'].includes(f.refundable) ? f.refundable : '',
      validFor: f.validFor?.trim() || undefined,
      sourceUrl: toSafeExternalUrl(f.sourceUrl) ?? undefined,
    })),
    fee => normalizedKey(fee.item, fee.cost, fee.validFor),
  );

  const scholarships: CleanUniversityRecord['scholarships'] = dedupeBy<CleanScholarship>(
    record.scholarships.map((s: any): CleanScholarship => ({
      title: s.title?.trim() || 'Scholarship option',
      type: s.type?.trim() || undefined,
      details: parseStringArray(s.details),
      amount: s.amount?.trim() || undefined,
      condition: s.condition?.trim() || undefined,
      eligiblePrograms: parseStringArray(s.eligiblePrograms),
      coverage: s.coverage?.trim() || undefined,
      renewal: s.renewal?.trim() || undefined,
      deadline: s.deadline?.trim() || undefined,
      sourceUrl: toSafeExternalUrl(s.sourceUrl) ?? undefined,
      status: ['active', 'planned', 'closed'].includes(s.status) ? s.status : 'planned',
    })),
    scholarship => normalizedKey(scholarship.title, scholarship.type, scholarship.amount, scholarship.deadline),
  );

  return {
    id: record.id,
    slug: record.slug,
    legacySlugs: parseJson(record.legacySlugs, []),
    name: record.name,
    aliases: parseJson(record.aliases, []),
    location: record.location,
    country: record.country,
    city: record.city,
    intake: parseCsv(record.intake),
    degree: parseCsv(record.degree),
    taught: parseCsv(record.taught),
    rankings: {
      country: record.rankingCountry ?? undefined,
      world: record.rankingWorld ?? undefined,
      national: record.rankingNational ?? undefined,
    },
    details: {
      majors: parseCsv(record.majors),
      tuition: record.tuition,
      tuitionDetails: parseJson(record.tuitionDetails, []),
    },
    programs,
    fees,
    scholarships,
    costPlans: record.costPlans.map((plan: any) => ({
      id: plan.id,
      title: plan.title,
      programName: plan.programName || undefined,
      scholarshipTitle: plan.scholarshipTitle || undefined,
      intake: plan.intake || undefined,
      currency: plan.currency,
      tuitionBeforeScholarship: plan.tuitionBeforeScholarship || undefined,
      scholarshipValue: plan.scholarshipValue || undefined,
      tuitionAfterScholarship: plan.tuitionAfterScholarship || undefined,
      applicationFee: plan.applicationFee || undefined,
      hostel: plan.hostel || undefined,
      insurance: plan.insurance || undefined,
      medical: plan.medical || undefined,
      visa: plan.visa || undefined,
      travel: plan.travel || undefined,
      living: plan.living || undefined,
      serviceFee: plan.serviceFee || undefined,
      otherCosts: parseJson(plan.otherCosts, []),
      totalEstimate: plan.totalEstimate || undefined,
      notes: parseJson(plan.notes, []),
      sourceUrl: toSafeExternalUrl(plan.sourceUrl) ?? undefined,
      lastVerifiedAt: plan.lastVerifiedAt?.toISOString(),
      isPublished: plan.isPublished,
    })),
    documents: parseJson(record.documents, []),
    deadlines: {
      application: record.deadlineApplication ?? '',
      startDate: record.deadlineStartDate ?? '',
    },
    notes: parseJson(record.notes, []),
    badges: parseJson(record.badges, []),
    logo: (() => {
      const raw = toSafeSitePathOrUrl(record.logo) ?? undefined;
      if (!raw) return undefined;
      if (raw.startsWith('/')) {
        const filePath = path.join(process.cwd(), 'public', raw.split('?')[0]);
        return existsSync(filePath) ? raw : undefined;
      }
      return raw;
    })(),
    isActive: record.isActive,
    officialUrl: toSafeExternalUrl(record.officialUrl) ?? undefined,
    relationshipType: record.relationshipType as any,
    relationshipEvidenceUrl: toSafeExternalUrl(record.relationshipEvidenceUrl) ?? undefined,
    recognitionAuthority: record.recognitionAuthority ?? undefined,
    recognitionSourceUrl: toSafeExternalUrl(record.recognitionSourceUrl) ?? undefined,
    sourceUrls: toSafeExternalUrlList(parseJson(record.sourceUrls, [])),
    lastVerifiedAt: record.lastVerifiedAt ? record.lastVerifiedAt.toISOString() : undefined,
    verificationExpiresAt: record.verificationExpiresAt ? record.verificationExpiresAt.toISOString() : undefined,
    verificationStatus: record.verificationStatus as any,
    createdAt: record.createdAt ? record.createdAt.toISOString() : undefined,
    updatedAt: record.updatedAt ? record.updatedAt.toISOString() : undefined,
  };
}

const UNIVERSITIES_TTL_MS = 5 * 60 * 1000;

async function fetchAllUniversityRecordsCached(): Promise<CleanUniversityRecord[]> {
  return getOrSetMemoryCache('universities:all-records', UNIVERSITIES_TTL_MS, async () => {
    const records = await prisma.university.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
      include: {
        programs: true,
        fees: true,
        scholarships: true,
        costPlans: true,
      },
    });
    return records.map(mapPrismaToClean);
  });
}

export const getUniversityRecords = cache(async (country?: string): Promise<CleanUniversityRecord[]> => {
  const records = await fetchAllUniversityRecordsCached();
  if (!country) return records;
  const lower = country.toLowerCase();
  return records.filter(r => r.country.toLowerCase() === lower);
});

const CURATED_UNIVERSITY_SLUG_ALIASES: Record<string, string> = {
  'nanjing-university-of-information-science-and-technology': 'nuist',
  'northwestern-polytechnical-university': 'npu',
  'uestc': 'university-of-electronic-science-and-technology-of-china',
  'south-china-university-of-technology': 'scut',
  'harbin-institute-of-technology': 'hit-harbin',
  'hit': 'hit-harbin',
  'china-university-of-geosciences-wuhan': 'china-university-of-geosciences',
  'taylor-s-university': 'taylors-university',
  'china-university-of-petroleum-beijing': 'cupb',
  'zhengzhou-university': 'zzu',
  'nanjing-university-of-aeronautics-and-astronautics': 'nuaa',
  'nanjing-university-of-posts-and-telecommunications': 'njupt',
  'nanjing-tech-university': 'njtech',
  'nanjing-institute-of-technology': 'njit',
  'harbin-institute-of-technology-shenzhen': 'hitsz',
  'anhui-university-of-technology': 'ahut',
  'changzhou-university': 'cczu',
  'china-three-gorges-university': 'ctgu',
  'jiangsu-normal-university': 'jsnu',
};

function slugifyLookupName(value: string): string {
  return value
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function slugifyLookupNameKeepingApostropheHyphen(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export const getUniversityRoute = cache(async (slug: string) => {
  const normalizedSlug = slug.toLowerCase().trim();
  const aliasedCanonical = CURATED_UNIVERSITY_SLUG_ALIASES[normalizedSlug];
  const lookupSlug = aliasedCanonical || normalizedSlug;

  let record = await prisma.university.findFirst({
    where: { isActive: true, slug: lookupSlug },
    include: { programs: true, fees: true, scholarships: true, costPlans: true }
  });

  let isLegacySlug = Boolean(aliasedCanonical && record && record.slug !== normalizedSlug);

  if (!record) {
    // Fallback: match against legacySlugs, normalized university names, and normalized aliases
    const all = await prisma.university.findMany({
      where: { isActive: true },
      include: { programs: true, fees: true, scholarships: true, costPlans: true }
    });

    record = all.find(r => {
      const legacy = parseJson(r.legacySlugs, []) as string[];
      if (legacy.some(item => String(item).toLowerCase() === normalizedSlug)) return true;

      const nameBase = r.name.replace(/\s*\([^)]*\)\s*/g, ' ').trim();
      if (
        slugifyLookupName(r.name) === normalizedSlug ||
        slugifyLookupName(nameBase) === normalizedSlug ||
        slugifyLookupNameKeepingApostropheHyphen(r.name) === normalizedSlug ||
        slugifyLookupNameKeepingApostropheHyphen(nameBase) === normalizedSlug
      ) {
        return true;
      }

      const aliases = parseJson(r.aliases, []) as string[];
      return aliases.some(
        alias =>
          slugifyLookupName(String(alias)) === normalizedSlug ||
          slugifyLookupNameKeepingApostropheHyphen(String(alias)) === normalizedSlug
      );
    }) || null;

    if (record && record.slug !== normalizedSlug) isLegacySlug = true;
  }

  if (!record) return null;
  return { record: mapPrismaToClean(record), isLegacySlug };
});

export const getUniversityRouteSlugs = cache(async () => {
  const records = await prisma.university.findMany({
    where: { isActive: true },
    select: { slug: true, legacySlugs: true }
  });
  
  return records.flatMap(r => {
    const legacy = parseJson(r.legacySlugs, []) as string[];
    return [r.slug, ...legacy];
  }).filter(Boolean);
});

const FLAGSHIP_PREBUILD_SLUGS = [
  'nuist',
  'njupt',
  'nuaa',
  'njtech',
  'zzu',
  'npu',
  'hit-harbin',
  'scut',
  'asia-pacific-university',
  'taylors-university',
  'universiti-malaya',
  'sunway-university',
  'xiamen-university-malaysia',
];

/**
 * Returns only the top flagship university slugs for build-time SSG so `next build`
 * stays fast (<2 min instead of prebuilding 550+ long-tail profiles). All remaining
 * universities render on-demand and cache cleanly via ISR (`dynamicParams = true`).
 */
export const getFlagshipUniversityRouteSlugs = cache(async (limit = 36) => {
  const records = await prisma.university.findMany({
    where: { isActive: true },
    orderBy: [
      { verificationStatus: 'desc' },
      { rankingWorld: 'asc' },
      { name: 'asc' },
    ],
    select: { slug: true },
    take: Math.max(limit, 40),
  });

  const activeSet = new Set(records.map(r => r.slug));
  const picked: string[] = [];
  for (const slug of FLAGSHIP_PREBUILD_SLUGS) {
    if (activeSet.has(slug) || !picked.includes(slug)) {
      picked.push(slug);
    }
  }
  for (const r of records) {
    if (picked.length >= limit) break;
    if (!picked.includes(r.slug)) picked.push(r.slug);
  }
  return picked;
});
