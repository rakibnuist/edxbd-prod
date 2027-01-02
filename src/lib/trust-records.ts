import 'server-only';

import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import prisma from '@/lib/prisma';
import { withPublicTestimonials } from '@/lib/testimonial-visibility';
import { DEFAULT_OFFICE_RECORD } from '@/lib/office-record';
import { toSafeSitePathOrUrl } from '@/lib/safe-url';

const parseList = (value: string) => {
  try { return JSON.parse(value) as string[]; } catch { return []; }
};

type TrustQueries = Awaited<ReturnType<typeof queryTrustRecords>>;

const queryTrustRecords = () =>
  Promise.all([
    prisma.trustMetric.findMany({ where: { isPublished: true }, orderBy: [{ displayOrder: 'asc' }, { updatedAt: 'desc' }] }),
    prisma.evidenceAsset.findMany({
      where: { isPublished: true, privacyStatus: 'redacted' },
      orderBy: [{ displayOrder: 'asc' }, { issuedAt: 'desc' }],
      select: {
        id: true,
        type: true,
        title: true,
        summary: true,
        organization: true,
        country: true,
        thumbnailUrl: true,
        issuedAt: true,
        validUntil: true,
        university: { select: { name: true, slug: true } },
      },
    }),
    prisma.office.findMany({ where: { isPublished: true }, orderBy: [{ isHeadOffice: 'desc' }, { name: 'asc' }] }),
    prisma.teamMember.findMany({ where: { isPublished: true, consentConfirmedAt: { not: null } }, orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }] }),
    prisma.servicePackage.findMany({ where: { isPublished: true }, orderBy: [{ displayOrder: 'asc' }, { title: 'asc' }] }),
    prisma.testimonial.findMany({
      where: withPublicTestimonials({ content: { not: '' } }),
      orderBy: [{ featured: 'desc' }, { updatedAt: 'desc' }],
      take: 16,
      select: { id: true, studentName: true, displayName: true, content: true, university: true, program: true, location: true, country: true, image: true, rating: true },
    }),
    prisma.testimonial.count({ where: withPublicTestimonials({ content: { not: '' } }) }),
  ]);

const fetchPrimaryOfficeCached = unstable_cache(
  async () => {
    try {
      const office = await prisma.office.findFirst({
        where: { isPublished: true },
        orderBy: [{ isHeadOffice: 'desc' }, { name: 'asc' }],
      });
      const raw = office ?? {
        id: 'default-dhanmondi-office',
        ...DEFAULT_OFFICE_RECORD,
        createdAt: new Date(0),
        updatedAt: new Date(0),
      };
      return {
        ...raw,
        mapUrl: toSafeSitePathOrUrl(raw.mapUrl),
        photoUrl: toSafeSitePathOrUrl(raw.photoUrl),
      };
    } catch {
      return {
        id: 'default-dhanmondi-office',
        ...DEFAULT_OFFICE_RECORD,
        createdAt: new Date(0),
        updatedAt: new Date(0),
        mapUrl: toSafeSitePathOrUrl(DEFAULT_OFFICE_RECORD.mapUrl),
        photoUrl: toSafeSitePathOrUrl(DEFAULT_OFFICE_RECORD.photoUrl),
      };
    }
  },
  ['primary-office-record-v1'],
  { revalidate: 300, tags: ['trust-records'] },
);

/** Lightweight single-row cached office lookup for RootLayout & Footer. */
export const getPrimaryOfficeRecord = cache(async () => fetchPrimaryOfficeCached());

const fetchPublicTrustRecordsCached = unstable_cache(
  async () => {
    let rows: TrustQueries;
    try {
      rows = await queryTrustRecords();
    } catch (error) {
      console.warn('Trust records unavailable; using the default office record.', error instanceof Error ? error.message.split('\n').filter(Boolean).pop() : error);
      rows = [[], [], [], [], [], [], 0];
    }
    const [metrics, evidence, offices, team, servicePackages, testimonials, storyCount] = rows;

    const rawOffices = offices.length > 0 ? offices : [{
      id: 'default-dhanmondi-office',
      ...DEFAULT_OFFICE_RECORD,
      createdAt: new Date(0),
      updatedAt: new Date(0),
    }];
    const publicOffices = rawOffices.map(office => ({
      ...office,
      mapUrl: toSafeSitePathOrUrl(office.mapUrl),
      photoUrl: toSafeSitePathOrUrl(office.photoUrl),
    }));

    return {
      metrics,
      evidence: evidence.map(asset => ({
        ...asset,
        thumbnailUrl: toSafeSitePathOrUrl(asset.thumbnailUrl),
      })),
      offices: publicOffices,
      team: team.map(member => ({
        ...member,
        photoUrl: toSafeSitePathOrUrl(member.photoUrl),
        specialties: parseList(member.specialties),
      })),
      servicePackages: servicePackages.map(item => ({
        ...item,
        includedItems: parseList(item.includedItems),
        excludedItems: parseList(item.excludedItems),
        securityOptions: parseList(item.securityOptions),
      })),
      testimonials,
      storyCount,
    };
  },
  ['public-trust-records-v1'],
  { revalidate: 300, tags: ['trust-records'] },
);

/**
 * Public trust records for pages that display metrics, evidence, team, and stories.
 */
export const getPublicTrustRecords = cache(async () => fetchPublicTrustRecordsCached());
