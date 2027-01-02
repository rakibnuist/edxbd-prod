import 'server-only';

import mainPrisma from '@/lib/prisma';
import { prisma as b2bPrisma } from '@/lib/b2b-portal/prisma';
import { getDefaultDestinationPricing } from '@/lib/b2b-portal/commercial-schedule';

interface DestinationSeedMeta {
  slug: string;
  name: string;
  region: string;
  currencyCode: string;
  currencySymbol: string;
  localPerUsd: number;
  tagline: string;
  visaType: string;
  defaultCommercialModel: 'NET_SERVICE_FEE' | 'COMMISSIONABLE' | 'HYBRID';
  defaultStatus: 'ACTIVE' | 'COMING_SOON';
  displayOrder: number;
}

export const B2B_DESTINATION_CATALOG_META: DestinationSeedMeta[] = [
  {
    slug: 'china',
    name: 'China',
    region: 'Asia',
    currencyCode: 'CNY',
    currencySymbol: '¥',
    localPerUsd: 7.25,
    tagline: 'Flagship CSC, Provincial & English-taught degrees across 350+ universities.',
    visaType: 'X1 / X2 Student Visa (JW201 / JW202)',
    defaultCommercialModel: 'NET_SERVICE_FEE',
    defaultStatus: 'ACTIVE',
    displayOrder: 1,
  },
  {
    slug: 'malaysia',
    name: 'Malaysia',
    region: 'Asia',
    currencyCode: 'MYR',
    currencySymbol: 'RM',
    localPerUsd: 4.45,
    tagline: 'Affordable English-taught private & branch campus degrees with EMGS eVAL.',
    visaType: 'EMGS eVAL + Single Entry Visa (SEV)',
    defaultCommercialModel: 'COMMISSIONABLE',
    defaultStatus: 'ACTIVE',
    displayOrder: 2,
  },
  {
    slug: 'cyprus',
    name: 'Cyprus (Republic of Cyprus)',
    region: 'Europe',
    currencyCode: 'EUR',
    currencySymbol: '€',
    localPerUsd: 0.92,
    tagline: 'EU Member State CYQAA-accredited degrees — 5 verified partner institutions.',
    visaType: 'Republic of Cyprus CRMD Entry Permit (Blue Slip)',
    defaultCommercialModel: 'COMMISSIONABLE',
    defaultStatus: 'ACTIVE',
    displayOrder: 3,
  },
  {
    slug: 'north-cyprus',
    name: 'North Cyprus',
    region: 'Europe',
    currencyCode: 'EUR',
    currencySymbol: '€',
    localPerUsd: 0.92,
    tagline: 'YÖDAK-accredited programs with automatic 50%–75% tuition waivers.',
    visaType: 'TRNC Student Residence Permit',
    defaultCommercialModel: 'COMMISSIONABLE',
    defaultStatus: 'ACTIVE',
    displayOrder: 4,
  },
  {
    slug: 'greece',
    name: 'Greece',
    region: 'Europe',
    currencyCode: 'EUR',
    currencySymbol: '€',
    localPerUsd: 0.92,
    tagline: 'Schengen EU UK/US partner & public degrees — 5 verified institutions.',
    visaType: 'Greece National Type-D Student Visa',
    defaultCommercialModel: 'COMMISSIONABLE',
    defaultStatus: 'ACTIVE',
    displayOrder: 5,
  },
  {
    slug: 'united-kingdom',
    name: 'United Kingdom',
    region: 'Europe',
    currencyCode: 'GBP',
    currencySymbol: '£',
    localPerUsd: 0.79,
    tagline: 'Globally ranked UK Bachelor & 1-Year Master pathways with CAS support.',
    visaType: 'UK Student Route Visa (CAS)',
    defaultCommercialModel: 'HYBRID',
    defaultStatus: 'COMING_SOON',
    displayOrder: 6,
  },
  {
    slug: 'hungary',
    name: 'Hungary',
    region: 'Europe',
    currencyCode: 'EUR',
    currencySymbol: '€',
    localPerUsd: 0.92,
    tagline: 'Schengen European public universities in Medicine, IT & Engineering.',
    visaType: 'Hungary Type-D Schengen Student Visa',
    defaultCommercialModel: 'NET_SERVICE_FEE',
    defaultStatus: 'COMING_SOON',
    displayOrder: 7,
  },
  {
    slug: 'finland',
    name: 'Finland',
    region: 'Europe',
    currencyCode: 'EUR',
    currencySymbol: '€',
    localPerUsd: 0.92,
    tagline: 'Nordic innovation universities with English Bachelor & Master tracks.',
    visaType: 'Finnish Student Residence Permit',
    defaultCommercialModel: 'NET_SERVICE_FEE',
    defaultStatus: 'COMING_SOON',
    displayOrder: 8,
  },
  {
    slug: 'south-korea',
    name: 'South Korea',
    region: 'Asia',
    currencyCode: 'KRW',
    currencySymbol: '₩',
    localPerUsd: 1380,
    tagline: 'High-tech Korean universities with GKS & merit tuition scholarships.',
    visaType: 'South Korea D-2 / D-4 Student Visa',
    defaultCommercialModel: 'HYBRID',
    defaultStatus: 'COMING_SOON',
    displayOrder: 9,
  },
  {
    slug: 'malta',
    name: 'Malta',
    region: 'Europe',
    currencyCode: 'EUR',
    currencySymbol: '€',
    localPerUsd: 0.92,
    tagline: 'English-speaking EU Schengen destination for Business, IT & Hospitality.',
    visaType: 'Malta Schengen National Student Visa',
    defaultCommercialModel: 'NET_SERVICE_FEE',
    defaultStatus: 'COMING_SOON',
    displayOrder: 10,
  },
  {
    slug: 'georgia',
    name: 'Georgia',
    region: 'Europe',
    currencyCode: 'USD',
    currencySymbol: '$',
    localPerUsd: 1,
    tagline: 'English-taught MD / MBBS & European higher-education pathways.',
    visaType: 'Georgia D3 Immigration Student Visa',
    defaultCommercialModel: 'NET_SERVICE_FEE',
    defaultStatus: 'COMING_SOON',
    displayOrder: 11,
  },
  {
    slug: 'croatia',
    name: 'Croatia',
    region: 'Europe',
    currencyCode: 'EUR',
    currencySymbol: '€',
    localPerUsd: 0.92,
    tagline: 'EU Schengen member universities in Engineering, Business & Medicine.',
    visaType: 'Croatia Long-Stay Student Visa',
    defaultCommercialModel: 'NET_SERVICE_FEE',
    defaultStatus: 'COMING_SOON',
    displayOrder: 12,
  },
  {
    slug: 'thailand',
    name: 'Thailand',
    region: 'Asia',
    currencyCode: 'THB',
    currencySymbol: '฿',
    localPerUsd: 35.5,
    tagline: 'International Asian campuses with English-taught Business, Tech & Hospitality.',
    visaType: 'Thailand Non-Immigrant ED Visa',
    defaultCommercialModel: 'HYBRID',
    defaultStatus: 'COMING_SOON',
    displayOrder: 13,
  },
];

function countryNameToSlug(country: string): string {
  const norm = country.trim().toLowerCase();
  if (norm === 'united kingdom' || norm === 'uk' || norm === 'great britain') return 'united-kingdom';
  if (norm === 'south korea' || norm === 'korea') return 'south-korea';
  if (norm === 'north cyprus' || norm === 'northern cyprus') return 'north-cyprus';
  return norm.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function splitCsv(val: string | null | undefined, fallback: string[]): string[] {
  if (!val) return fallback;
  const items = val
    .split(/[,;/|]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  return items.length > 0 ? Array.from(new Set(items)) : fallback;
}

function parseFirstNumber(text: string | null | undefined): number | null {
  if (!text) return null;
  const cleaned = text.replace(/,/g, '');
  const m = cleaned.match(/\d{3,7}/);
  if (!m) return null;
  const n = Number(m[0]);
  return Number.isFinite(n) ? n : null;
}

export interface CatalogSyncReport {
  destinationsCreated: number;
  destinationsSeededPricing: number;
  universitiesImported: number;
  universitiesExisting: number;
  programsImported: number;
}

/**
 * Idempotently syncs all destinations and active universities/programs from the main
 * `edxbd.db` catalog into `b2b-portal.db` WITHOUT overwriting any Admin manual
 * `University.isActive` toggles or customized `Destination.b2bPricingJson` settings.
 */
export async function syncMainCatalogToB2BPortal(): Promise<CatalogSyncReport> {
  let destinationsCreated = 0;
  let destinationsSeededPricing = 0;
  let universitiesImported = 0;
  let universitiesExisting = 0;
  let programsImported = 0;

  const destinationBySlug = new Map<string, { id: string; defaultCommercialModel: string }>();

  // 1. Ensure all 13 destinations exist and have baseline pricing/visibility populated
  for (const meta of B2B_DESTINATION_CATALOG_META) {
    const defaultPricing = getDefaultDestinationPricing(meta.slug);
    const existing = await b2bPrisma.destination.findUnique({ where: { slug: meta.slug } });

    if (!existing) {
      const created = await b2bPrisma.destination.create({
        data: {
          slug: meta.slug,
          name: meta.name,
          region: meta.region,
          status: meta.defaultStatus,
          currencyCode: meta.currencyCode,
          currencySymbol: meta.currencySymbol,
          localPerUsd: meta.localPerUsd,
          tagline: meta.tagline,
          visaType: meta.visaType,
          defaultCommercialModel: meta.defaultCommercialModel,
          showServiceCharge: defaultPricing.showServiceCharge,
          showCommission: defaultPricing.showCommission,
          b2bPricingJson: JSON.stringify(defaultPricing),
          commercialSummary: defaultPricing.showCommission && !defaultPricing.showServiceCharge
            ? defaultPricing.commissionLabel
            : defaultPricing.serviceChargeLabel,
          displayOrder: meta.displayOrder,
        },
      });
      destinationsCreated += 1;
      destinationBySlug.set(meta.slug, {
        id: created.id,
        defaultCommercialModel: created.defaultCommercialModel,
      });
    } else {
      // Seed default pricing JSON & visibility ONLY if not yet configured
      if (!existing.b2bPricingJson) {
        const updated = await b2bPrisma.destination.update({
          where: { id: existing.id },
          data: {
            showServiceCharge: defaultPricing.showServiceCharge,
            showCommission: defaultPricing.showCommission,
            b2bPricingJson: JSON.stringify(defaultPricing),
            defaultCommercialModel: meta.defaultCommercialModel,
            commercialSummary:
              existing.commercialSummary ||
              (defaultPricing.showCommission && !defaultPricing.showServiceCharge
                ? defaultPricing.commissionLabel
                : defaultPricing.serviceChargeLabel),
          },
        });
        destinationsSeededPricing += 1;
        destinationBySlug.set(meta.slug, {
          id: updated.id,
          defaultCommercialModel: updated.defaultCommercialModel,
        });
      } else {
        destinationBySlug.set(meta.slug, {
          id: existing.id,
          defaultCommercialModel: existing.defaultCommercialModel,
        });
      }
    }
  }

  // 2. Import missing active universities & programs from main `edxbd.db`
  const [mainUniversities, existingB2BUnis] = await Promise.all([
    mainPrisma.university.findMany({
      where: { isActive: true },
      include: {
        programs: { where: { status: 'active' } },
        scholarships: { where: { status: 'active' } },
      },
    }),
    b2bPrisma.university.findMany({
      select: { id: true, slug: true, destinationId: true, _count: { select: { programs: true } } },
    }),
  ]);

  const existingBySlug = new Map(existingB2BUnis.map((u) => [u.slug, u]));

  for (const mu of mainUniversities) {
    const destSlug = countryNameToSlug(mu.country);
    const dest = destinationBySlug.get(destSlug);
    if (!dest) continue;

    const already = existingBySlug.get(mu.slug);
    if (already) {
      universitiesExisting += 1;
      // Backfill programs if university exists in b2b-portal.db with 0 programs
      if (already._count.programs === 0 && mu.programs.length > 0) {
        for (const mp of mu.programs) {
          const tuitionMin = parseFirstNumber(mp.tuition);
          await b2bPrisma.program.create({
            data: {
              universityId: already.id,
              level: mp.level || 'Bachelor',
              name: mp.name,
              subject: mp.subject || null,
              languagesJson: JSON.stringify(splitCsv(mp.languages, ['English'])),
              duration: mp.duration || null,
              intakesJson: JSON.stringify(splitCsv(mp.intakes, ['September'])),
              tuitionText: mp.tuition || mu.tuition || 'Verify on schedule',
              tuitionMinLocal: tuitionMin,
              tuitionAfterScholarship: mp.tuitionAfterScholarship || null,
              applicationDeadline: mp.applicationDeadline || mu.deadlineApplication || null,
              hasScholarship: Boolean(mp.tuitionAfterScholarship || mu.scholarships.length > 0),
              sourceUrl: mp.sourceUrl || mu.officialUrl || null,
              isActive: true,
              commercialModel: dest.defaultCommercialModel,
              b2bServiceFeeUsd: dest.defaultCommercialModel === 'COMMISSIONABLE' ? 0 : 350,
              serviceFeeTrigger:
                destSlug === 'china'
                  ? 'Due on JW201/202'
                  : dest.defaultCommercialModel === 'COMMISSIONABLE'
                    ? 'After Enrolment'
                    : 'Due on Visa Approval',
            },
          });
          programsImported += 1;
        }
      }
      continue;
    }

    const levels = splitCsv(mu.degree, ['Bachelor', 'Master']);
    const languages = splitCsv(mu.taught, ['English']);
    const intakes = splitCsv(mu.intake, ['September']);
    const tuitionMin = parseFirstNumber(mu.tuition);

    const createdUni = await b2bPrisma.university.create({
      data: {
        destinationId: dest.id,
        slug: mu.slug,
        name: mu.name,
        chineseName: mu.chineseName || null,
        city: mu.city || mu.location || mu.country,
        province: mu.province || null,
        cscAgencyNumber: mu.cscAgencyNumber || null,
        isCscDesignated: mu.isCscDesignated,
        isMoeMbbsListed: mu.isMoeMbbsListed,
        rankingWorld: mu.rankingWorld,
        rankingNational: mu.rankingNational,
        intakesJson: JSON.stringify(intakes),
        levelsJson: JSON.stringify(levels),
        languagesJson: JSON.stringify(languages),
        tuitionSummary: mu.tuition || 'See university fee schedule',
        tuitionMinLocal: tuitionMin,
        applicationDeadline: mu.deadlineApplication || null,
        officialUrl: mu.officialUrl || null,
        recognitionAuthority: mu.recognitionAuthority || null,
        recognitionSourceUrl: mu.recognitionSourceUrl || null,
        logo: mu.logo || null,
        badgesJson: mu.badges || '[]',
        notesJson: mu.notes || '[]',
        hasEnglishPrograms: languages.some((l) => l.toLowerCase().includes('english')),
        hasScholarships: mu.scholarships.length > 0,
        commercialModel: dest.defaultCommercialModel,
        isActive: true,
      },
    });
    universitiesImported += 1;

    // Import its active programs (or create 1 representative program if main DB only lists majors)
    if (mu.programs.length > 0) {
      for (const mp of mu.programs) {
        await b2bPrisma.program.create({
          data: {
            universityId: createdUni.id,
            level: mp.level || levels[0] || 'Bachelor',
            name: mp.name,
            subject: mp.subject || null,
            languagesJson: JSON.stringify(splitCsv(mp.languages, languages)),
            duration: mp.duration || null,
            intakesJson: JSON.stringify(splitCsv(mp.intakes, intakes)),
            tuitionText: mp.tuition || mu.tuition || 'See fee schedule',
            tuitionMinLocal: parseFirstNumber(mp.tuition) ?? tuitionMin,
            tuitionAfterScholarship: mp.tuitionAfterScholarship || null,
            applicationDeadline: mp.applicationDeadline || mu.deadlineApplication || null,
            hasScholarship: Boolean(mp.tuitionAfterScholarship || mu.scholarships.length > 0),
            sourceUrl: mp.sourceUrl || mu.officialUrl || null,
            isActive: true,
            commercialModel: dest.defaultCommercialModel,
            b2bServiceFeeUsd: dest.defaultCommercialModel === 'COMMISSIONABLE' ? 0 : 350,
            serviceFeeTrigger:
              destSlug === 'china'
                ? 'Due on JW201/202'
                : dest.defaultCommercialModel === 'COMMISSIONABLE'
                  ? 'After Enrolment'
                  : 'Due on Visa Approval',
          },
        });
        programsImported += 1;
      }
    } else {
      const majors = splitCsv(mu.majors, ['General Degree Programs']).slice(0, 4);
      for (const major of majors) {
        await b2bPrisma.program.create({
          data: {
            universityId: createdUni.id,
            level: levels[0] || 'Bachelor',
            name: major,
            subject: major,
            languagesJson: JSON.stringify(languages),
            intakesJson: JSON.stringify(intakes),
            tuitionText: mu.tuition || 'See university fee schedule',
            tuitionMinLocal: tuitionMin,
            hasScholarship: mu.scholarships.length > 0,
            sourceUrl: mu.officialUrl || null,
            isActive: true,
            commercialModel: dest.defaultCommercialModel,
            b2bServiceFeeUsd: dest.defaultCommercialModel === 'COMMISSIONABLE' ? 0 : 350,
            serviceFeeTrigger:
              destSlug === 'china'
                ? 'Due on JW201/202'
                : dest.defaultCommercialModel === 'COMMISSIONABLE'
                  ? 'After Enrolment'
                  : 'Due on Visa Approval',
          },
        });
        programsImported += 1;
      }
    }
  }

  return {
    destinationsCreated,
    destinationsSeededPricing,
    universitiesImported,
    universitiesExisting,
    programsImported,
  };
}
