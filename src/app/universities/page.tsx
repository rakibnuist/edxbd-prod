import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { getOrSetMemoryCache } from '@/lib/memory-ttl-cache';
import {
  ArrowRight,
  Check,
  ShieldCheck,
} from 'lucide-react';
import { JsonLd, kit } from '@/components/page/PageKit';
import HomeLeadForm from '@/components/lead/HomeLeadForm';
import UpdateCard from '@/components/updates/UpdateCard';
import { getPublishedUpdates } from '@/lib/content-records';
import { config } from '@/lib/config';
import { openByDeadline, requestTime } from '@/lib/update-deadlines';
import { pageMetadata } from '@/lib/seo';
import UniversitiesClient from './UniversitiesClient';
import { compactDirectory } from '@/lib/university-directory-compact';
import { getUniversityRankingsMap } from '@/lib/university-rankings';
import { getAllUniversityProfileDetails } from '@/lib/university-profile-details';
import { getUniversityRecords } from '@/lib/university-records';
import { filterUniversities, intakeMonths, readDirectoryFilters, type DirectoryUniversity } from '@/lib/university-directory';
import { feeText, normalizeProgramLevel, programMergeKey } from '@/lib/university-profile-view';
import { evergreenText, prepareUniversityScholarship } from '@/lib/university-profile-public';
import { scholarshipReductionLabel } from '@/lib/university-scholarship-view';
import { universityProfileLogo } from '@/lib/university-profile-assets';
import { activeCountries } from '@/lib/countries';
import { destinationPath } from '@/lib/site-urls';

const PATH = '/universities';
const canonical = `https://eduexpressint.com${PATH}`;
export const revalidate = 3600;
const programName = (value: string) => evergreenText(value).replace(/\s*\([^)]*\b(?:till|until|deadline)\b[^)]*\)/gi, '').trim();

type Query = Record<string, string | string[] | undefined>;
type Props = { searchParams: Promise<Query> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const query = await searchParams;
  return pageMetadata({
    title: 'University & Program Finder 2027 | EduExpress International',
    description: 'Find and compare 2027 universities, programs, tuition and scholarships across destinations. Verified fees, rankings and intake months with sources.',
    path: PATH,
    image: { url: '/og-image.jpg', width: 1200, height: 630, alt: 'EduExpress International — university and program finder' },
    noindex: Object.values(query).some(value => Array.isArray(value) ? value.some(Boolean) : Boolean(value)),
  });
}

async function getUniversities(): Promise<DirectoryUniversity[]> {
  return getOrSetMemoryCache('universities:directory-view', 5 * 60 * 1000, async () => {
    try {
      const [records, profiles, rankingsBySlug] = await Promise.all([
        getUniversityRecords(),
        getAllUniversityProfileDetails(),
        getUniversityRankingsMap(),
      ]);
      const profileBySlug = new Map(profiles.map(profile => [profile.slug, profile]));
      return records.map(record => {
        const rankings = rankingsBySlug.get(record.slug) ?? [];
        const profile = profileBySlug.get(record.slug);
        const awards = profile?.scholarshipOptions?.map(prepareUniversityScholarship) || [];
        const programs: DirectoryUniversity['programs'] = profile?.programs.length ? profile.programs.map(program => {
          const prior = record.programs.find(item => item.name === program.name && normalizeProgramLevel(item.level) === normalizeProgramLevel(program.level));
          const tuition = program.fees.find(fee => fee.key === 'tuition' && !fee.optional);
          const profileTuitionText = tuition ? feeText(tuition) : undefined;
          const resolvedTuition =
            record.country.toLowerCase() !== 'china' &&
            tuition?.currency === 'CNY' &&
            prior?.tuition &&
            !/\b(CNY|RMB)\b/i.test(prior.tuition)
              ? prior.tuition
              : profileTuitionText || prior?.tuition;
          return {
            name: programName(program.name), level: normalizeProgramLevel(program.level), languages: program.languages,
            subject: programName(program.name), duration: evergreenText(program.duration), intakes: intakeMonths([program.intake || '', ...(prior?.intakes || [])]),
            tuition: resolvedTuition, eligibility: [...(prior?.eligibility || []), ...program.qualifications, ...program.languageRequirements, ...program.notes],
            sourceUrl: prior?.sourceUrl || record.officialUrl || (record.sourceUrls && record.sourceUrls[0]),
            status: prior?.status === 'active' ? 'active' as const : 'planned' as const,
          };
        }) : [];
        // Stored programme records the detailed profile does not cover
        const covered = new Set((profile?.programs || []).map(program => programMergeKey(program.level, program.name)));
        programs.push(...record.programs
          .filter(program => !covered.has(programMergeKey(program.level, program.name)))
          .map(program => ({ ...program, name: programName(program.name), ...(program.subject ? { subject: programName(program.subject) } : {}), intakes: intakeMonths(program.intakes) })));
        const { id, slug, name, aliases, city, country, isActive, degree, taught, intake, details, scholarships } = record;
        const relationshipLabels = { direct_partner: 'Direct university partner', authorized_representative: 'Authorized representative', network_access: 'Network access', public_direct_application: 'Public direct application' } as const;
        return {
          id, slug, name, aliases, city, country, isActive, degree, taught, intake, details, scholarships, programs, logo: universityProfileLogo(record),
          verification: { status: record.verificationStatus, ...(record.lastVerifiedAt ? { lastVerifiedAt: record.lastVerifiedAt } : {}) },
          ...(record.relationshipType && record.relationshipType !== 'unverified' && relationshipLabels[record.relationshipType] ? { relationship: relationshipLabels[record.relationshipType] } : {}),
          clearCost: record.costPlans.some(plan => plan.isPublished),
          publishedRankings: rankings.length
            ? rankings.map(({ publisher, rank, scope, subject }) => ({ publisher, rank, scope, ...(subject ? { subject } : {}) }))
            : [
                ...(record.rankings.world ? [{ publisher: 'QS', rank: String(record.rankings.world), scope: 'world' as const }] : []),
                ...(record.rankings.country || record.rankings.national
                  ? [{ publisher: 'National', rank: String(record.rankings.country || record.rankings.national), scope: 'national' as const }]
                  : []),
              ],
          ...(awards.length ? {
            fundingRoutes: awards.map(award => ({
              title: award.title, value: scholarshipReductionLabel(award) || award.coverage[0] || '', levels: award.levels,
              ...(award.languages ? { languages: award.languages } : {}),
              ...((award.programNames?.length || award.programIds?.length) ? { programNames: [...new Set([...(award.programNames || []), ...(award.programIds || []).flatMap(id => profile?.programs.filter(program => program.id === id).map(program => program.name) || [])])] } : {}),
            }))
          } : {}),
        };
      });
    } catch (err) {
      console.error('getUniversities error in /universities:', err);
      return [];
    }
  });
}

export default async function UniversitiesPage({ searchParams }: Props) {
  const universities = await getUniversities();
  const query = await searchParams;
  const params = new URLSearchParams(Object.entries(query).flatMap(([key, value]) => value ? [[key, Array.isArray(value) ? value[0] : value]] : []));
  const matching = filterUniversities(universities, readDirectoryFilters(params));
  const rawLimit = params.get('limit') || '24';
  const limit = /^\d+$/.test(rawLimit) ? Math.max(24, Math.min(Number(rawLimit), universities.length || 24)) : 24;
  const visibleUniversities = matching.slice(0, limit);

  const destinations = activeCountries.map(country => {
    const inDirectory = universities.filter(university => university.isActive && university.country.toLowerCase() === country.name.toLowerCase()).length;
    return {
      name: country.name, flag: country.flag, count: inDirectory,
      href: inDirectory ? '/universities?country=' + encodeURIComponent(country.name) : destinationPath(country.slug),
      hasDirectoryData: inDirectory > 0,
    };
  });
  const listedDestinations = destinations.filter(item => item.hasDirectoryData).sort((a, b) => b.count - a.count);
  const activeCount = universities.filter(u => u.isActive).length;

  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': `${canonical}#page`,
        url: canonical,
        mainEntityOfPage: canonical,
        name: 'Universities and Study Options',
        description:
          'Find and compare verified universities, programs, tuition and scholarships across global study destinations for international students.',
        inLanguage: 'en-BD',
        primaryImageOfPage: { '@type': 'ImageObject', url: 'https://eduexpressint.com/og-image.jpg' },
        isPartOf: { '@id': 'https://eduexpressint.com/#website' },
        publisher: { '@id': 'https://eduexpressint.com/#organization' },
        breadcrumb: { '@id': `${canonical}#breadcrumb` },
        mainEntity: { '@id': `${canonical}#directory` },
      },
      {
        '@type': 'ItemList',
        '@id': `${canonical}#directory`,
        numberOfItems: visibleUniversities.length,
        itemListElement: visibleUniversities.map((item, index) => ({
          '@type': 'ListItem', position: index + 1, name: item.name, url: `${canonical}/${item.slug}`
        })),
      },
    ],
  };

  const now = requestTime();
  const openDeadlines = await getPublishedUpdates(undefined, false)
    .then(updates => openByDeadline(updates.filter(update => !update.archived), now).slice(0, 4))
    .catch(() => []);
  const waNumber = config.contact.whatsapp.replace(/\D/g, '');
  const formWa = `https://wa.me/${waNumber}?text=${encodeURIComponent('Assalamu alaikum. I am looking at universities on your website. Please suggest a shortlist for me.')}`;

  return (
    <>
      <JsonLd data={schema} />

      {/* Interactive Budget Histogram Hero + Full-Width Portrait Directory */}
      <Suspense fallback={<div className="min-h-[640px] bg-petrol-800 px-5 pt-40 text-center text-base font-semibold text-white/80">Loading university catalog…</div>}>
        <UniversitiesClient directory={compactDirectory(universities)} showHero />
      </Suspense>

      {/* Open Scholarship Deadlines */}
      {openDeadlines.length > 0 && (
        <section aria-labelledby="open-deadlines" className="border-t border-slate-200 bg-white py-14">
          <div className={kit.wrap}>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-800">Time-Sensitive Deadlines</span>
                <h2 id="open-deadlines" className="mt-1 font-display text-2xl font-black text-petrol-800 sm:text-3xl">
                  Scholarship Applications Open Now
                </h2>
              </div>
              <Link href="/updates" className="inline-flex min-h-11 items-center gap-1.5 text-xs font-bold text-petrol-800 underline-offset-4 hover:underline">
                View All Scholarship Deadlines <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
            <ul className="mt-6 grid gap-4 md:grid-cols-2">
              {openDeadlines.map(update => (
                <li key={update.id}><UpdateCard update={update} now={now} variant="row" /></li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* Complete Server-Rendered Crawl Index of All Active Universities by Country */}
      <section aria-labelledby="complete-university-index" className="border-t border-slate-200 bg-white py-12">
        <div className={kit.wrap}>
          <details className="group rounded-3xl border border-slate-200 bg-canvas-soft p-6 sm:p-8" open>
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                  Complete Accredited Institution Index · {activeCount} Verified Profiles
                </span>
                <h2 id="complete-university-index" className="mt-1 font-display text-xl font-black text-petrol-800 sm:text-2xl">
                  Browse All {activeCount} Verified Universities by Destination (A–Z)
                </h2>
              </div>
              <span className="rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-petrol-800 shadow-2xs">
                Direct Profile Links
              </span>
            </summary>
            <div className="mt-6 space-y-6 border-t border-slate-200/80 pt-6">
              {listedDestinations.map((dest) => {
                const countryUnis = universities
                  .filter((u) => u.isActive && u.country.toLowerCase() === dest.name.toLowerCase())
                  .sort((a, b) => a.name.localeCompare(b.name));
                if (countryUnis.length === 0) return null;
                return (
                  <div key={dest.name}>
                    <h3 className="text-sm font-extrabold uppercase tracking-wider text-petrol-800">
                      {dest.flag} {dest.name} ({countryUnis.length})
                    </h3>
                    <ul className="mt-2.5 grid grid-cols-1 gap-x-6 gap-y-1.5 text-xs sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                      {countryUnis.map((u) => (
                        <li key={u.slug} className="truncate">
                          <Link
                            href={`/universities/${u.slug}`}
                            className="text-slate-700 hover:font-semibold hover:text-petrol-800 hover:underline"
                          >
                            {u.name}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          </details>
        </div>
      </section>

      {/* Bottom Shortlist Conversion Section */}
      <section id="shortlist" className="scroll-mt-24 bg-petrol-800 py-16 text-white lg:py-20" data-cta-band>
        <div className={`${kit.wrap} grid gap-10 lg:grid-cols-[1fr_.95fr] lg:items-center lg:gap-16`}>
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-lime">Free Expert Guidance</span>
            <h2 className="mt-1 font-display text-[36px] font-black leading-[0.98] text-white sm:text-[48px]">
              Get a customized university shortlist.
            </h2>
            <p className="mt-4 max-w-xl text-[16px] leading-[1.6] text-white/85">
              Submit your academic transcripts, budget, and career goals. An EduExpress counselor matches you with the right universities and scholarships, with every cost itemized in writing before you commit.
            </p>
            <ul className="mt-6 grid gap-2.5 text-sm text-white/85">
              <li className="flex gap-2.5">
                <Check size={18} className="mt-0.5 shrink-0 text-lime" aria-hidden="true" />
                Matched to your CGPA, IELTS, or medium-of-instruction pathway
              </li>
              <li className="flex gap-2.5">
                <Check size={18} className="mt-0.5 shrink-0 text-lime" aria-hidden="true" />
                Tuition, hostel, and monthly living costs in writing (MYR, RMB, BDT)
              </li>
              <li className="flex gap-2.5">
                <Check size={18} className="mt-0.5 shrink-0 text-lime" aria-hidden="true" />
                BDT 0 agency service charge for Malaysia · Visa-First pledge for China
              </li>
            </ul>
            <p className="mt-6 flex items-center gap-2 text-xs text-white/60">
              <ShieldCheck size={16} className="text-lime" aria-hidden="true" />
              Fees, accreditations, and rankings verified at source.
            </p>
          </div>

          <div className="rounded-3xl bg-white p-1 text-ink shadow-2xl">
            <HomeLeadForm
              whatsappHref={formWa}
              source="universities_finder"
              topic="University shortlist from the finder"
              eyebrow="Free shortlist"
              heading="Which universities fit me?"
              intro="Share a few details. A counselor calls you within one working day."
            />
          </div>
        </div>
      </section>
    </>
  );
}
