'use client';

import { useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, ChevronDown, ExternalLink, MapPin, Plane, Search, ShieldCheck } from 'lucide-react';
import {
  CNY_TO_BDT_PLANNING_RATE,
  aerospaceApplyHref,
  type AerospaceUniversityOption,
} from '@/data/chinaAerospaceGuide';
import { toSafeExternalUrl } from '@/lib/safe-url';

const formatCny = (amount: number) => new Intl.NumberFormat('en-US').format(amount);
const formatBdtLakh = (cny: number) => ((cny * CNY_TO_BDT_PLANNING_RATE) / 100000).toFixed(2);

const control =
  'min-h-[50px] w-full rounded-xl border border-petrol-800 bg-white text-[16px] text-petrol-800 focus:outline-none focus:ring-4 focus:ring-lime/60';
const label = 'mb-1.5 block text-[14px] font-semibold text-petrol-800';

type TrackFilter = 'all' | 'spotlight' | 'foundation' | 'postgrad';

export default function AerospaceUniversityFinder({
  universities,
}: {
  universities: AerospaceUniversityOption[];
}) {
  const [query, setQuery] = useState('');
  const [track, setTrack] = useState<TrackFilter>('all');
  const [budget, setBudget] = useState('all');
  const [cscOnly, setCscOnly] = useState(false);
  const [sort, setSort] = useState<'featured' | 'fees' | 'name'>('featured');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return universities
      .filter((item) => {
        const haystack = [
          item.name,
          item.shortName,
          item.chineseName,
          item.city,
          item.province,
          item.highlight,
          item.tierLabel,
          ...item.coreAerospaceMajors,
          ...item.tags,
        ]
          .join(' ')
          .toLowerCase();
        const matchesQuery = !q || haystack.includes(q);
        const matchesTrack =
          track === 'all' ||
          (track === 'spotlight' && Boolean(item.spotlight)) ||
          (track === 'foundation' && Boolean(item.foundationNote)) ||
          (track === 'postgrad' &&
            (item.degrees.includes('Master') || item.degrees.includes('PhD')));
        const matchesBudget = budget === 'all' || item.bachelorTuitionCny <= Number(budget);
        const matchesCsc = !cscOnly || item.cscDesignated;
        return matchesQuery && matchesTrack && matchesBudget && matchesCsc;
      })
      .sort((a, b) => {
        if (sort === 'fees') return a.bachelorTuitionCny - b.bachelorTuitionCny;
        if (sort === 'name') return a.name.localeCompare(b.name);
        return 0;
      });
  }, [universities, query, track, budget, cscOnly, sort]);

  const reset = () => {
    setQuery('');
    setTrack('all');
    setBudget('all');
    setCscOnly(false);
    setSort('featured');
  };

  return (
    <div>
      <form
        onSubmit={(event) => event.preventDefault()}
        role="search"
        aria-label="Filter Chinese aerospace and aeronautical universities"
        className="rounded-3xl bg-canvas-soft p-5 sm:p-6"
      >
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <label htmlFor="aero-search" className={label}>
              University, acronym or city
            </label>
            <div className="relative">
              <Search
                size={18}
                className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-mute"
                aria-hidden="true"
              />
              <input
                id="aero-search"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Try NUAA, Beihang, Shenyang, NPU, Xi'an..."
                className={`${control} pl-11 pr-4 placeholder:text-ink-mute`}
              />
            </div>
          </div>

          <div>
            <label htmlFor="aero-track" className={label}>
              Study track
            </label>
            <select
              id="aero-track"
              value={track}
              onChange={(event) => setTrack(event.target.value as TrackFilter)}
              className={`${control} px-4`}
            >
              <option value="all">All 9 aerospace universities</option>
              <option value="spotlight">Spotlight trio (NUAA · Beihang · SAU)</option>
              <option value="foundation">0.5+4 / Foundation bridge</option>
              <option value="postgrad">Master &amp; PhD tracks</option>
            </select>
          </div>

          <div>
            <label htmlFor="aero-budget" className={label}>
              Annual Bachelor tuition
            </label>
            <select
              id="aero-budget"
              value={budget}
              onChange={(event) => setBudget(event.target.value)}
              className={`${control} px-4`}
            >
              <option value="all">All tuition levels</option>
              <option value="20000">Up to CNY 20,000 (~BDT 3.4L)</option>
              <option value="26000">Up to CNY 26,000 (~BDT 4.4L)</option>
            </select>
          </div>

          <div>
            <label htmlFor="aero-sort" className={label}>
              Sort by
            </label>
            <select
              id="aero-sort"
              value={sort}
              onChange={(event) => setSort(event.target.value as 'featured' | 'fees' | 'name')}
              className={`${control} px-4`}
            >
              <option value="featured">Spotlight first (NUAA, Beihang, SAU)</option>
              <option value="fees">Tuition: low to high</option>
              <option value="name">University name (A–Z)</option>
            </select>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2.5 text-[15px] font-medium text-petrol-800">
            <input
              type="checkbox"
              checked={cscOnly}
              onChange={(event) => setCscOnly(event.target.checked)}
              className="size-5 accent-petrol-800"
            />
            Show CSC-designated universities only
          </label>
          <button
            type="button"
            onClick={reset}
            className="min-h-[44px] text-[15px] font-semibold text-petrol-800 underline-offset-4 hover:underline"
          >
            Reset filters
          </button>
        </div>
      </form>

      <p role="status" aria-live="polite" className="my-5 text-[15px] text-ink-soft">
        {filtered.length} {filtered.length === 1 ? 'university' : 'universities'} · Published
        English-medium engineering tuition before scholarship · BDT estimates use 1 CNY ≈{' '}
        {CNY_TO_BDT_PLANNING_RATE} BDT
      </p>

      <div className="grid items-start gap-5 md:grid-cols-2 lg:grid-cols-3">
        {filtered.map((item) => {
          const safeOfficial = toSafeExternalUrl(item.officialUrl);
          return (
            <article
              key={item.id}
              id={`aero-${item.id}`}
              className={`scroll-mt-32 overflow-hidden rounded-3xl border bg-white ${
                item.spotlight ? 'border-petrol-800 shadow-sm' : 'border-canvas-soft'
              }`}
            >
              <div className="p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-bold uppercase tracking-wide ${
                      item.spotlight
                        ? 'bg-petrol-800 text-lime'
                        : item.tier === 'elite-985'
                          ? 'bg-lime-pale text-lime-deep'
                          : 'bg-canvas-soft text-petrol-800'
                    }`}
                  >
                    {item.tierLabel}
                  </span>
                  {item.cscDesignated && (
                    <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-lime-deep">
                      <ShieldCheck size={14} aria-hidden="true" />
                      {item.cscAgencyNumber ? `CSC ${item.cscAgencyNumber}` : 'CSC'}
                    </span>
                  )}
                </div>

                <div className="mt-4 flex min-h-[64px] items-start gap-3">
                  <div className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-2xl border border-canvas-soft bg-white p-1.5 shadow-sm">
                    {item.logo ? (
                      <Image
                        src={item.logo}
                        alt={`${item.name} emblem`}
                        width={56}
                        height={56}
                        unoptimized
                        className="size-full object-contain"
                      />
                    ) : (
                      <Plane size={26} className="text-petrol-800" aria-hidden="true" />
                    )}
                  </div>
                  <div>
                    <h3 className="text-[18px] font-semibold leading-6 text-petrol-800">
                      {item.name}
                    </h3>
                    <p className="mt-1 inline-flex flex-wrap items-center gap-1 text-[14px] text-ink-soft">
                      <MapPin size={14} className="shrink-0" aria-hidden="true" />
                      {item.city}, {item.province} · {item.chineseName}
                    </p>
                  </div>
                </div>

                <p
                  className={`mt-4 min-h-12 rounded-2xl px-3.5 py-2.5 text-[14px] font-semibold leading-5 ${
                    item.spotlight ? 'bg-lime-pale text-lime-deep' : 'bg-canvas-soft text-petrol-800'
                  }`}
                >
                  {item.highlight}
                </p>

                <dl className="mt-5">
                  <dt className="text-[14px] text-ink-soft">Annual Bachelor tuition (before scholarship)</dt>
                  <dd className="mt-1 font-display text-[30px] font-black leading-none tracking-[-0.01em] text-petrol-800">
                    CNY {formatCny(item.bachelorTuitionCny)}
                    <span className="ml-1 font-sans text-[14px] font-normal tracking-normal text-ink-soft">
                      /year
                    </span>
                  </dd>
                </dl>
                <p className="mt-1.5 text-[14px] font-medium text-ink-soft">
                  ≈ BDT {formatBdtLakh(item.bachelorTuitionCny)} Lakh/year · {item.teachingLanguages}
                </p>
                <p className="mt-1 text-[13.5px] text-ink-soft">
                  Degrees: {item.degrees.join(', ')}
                </p>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {item.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full bg-canvas-soft px-2.5 py-1 text-[12px] font-semibold text-petrol-800"
                    >
                      {tag}
                    </span>
                  ))}
                </div>

                <Link
                  href={`/universities/${item.profileSlug}#programs`}
                  className="mt-3 inline-flex min-h-[44px] items-center gap-1.5 text-[15px] font-semibold text-petrol-800 underline-offset-4 hover:underline"
                >
                  View full {item.shortName} profile &amp; fees
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>

                <Link
                  href={aerospaceApplyHref(item.name)}
                  className="ed-btn ed-btn-signal mt-2 min-h-[48px] w-full justify-between"
                >
                  Shortlist {item.shortName}
                  <ArrowRight size={17} aria-hidden="true" />
                </Link>
              </div>

              <details className="group border-t border-canvas-soft">
                <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-2 px-6 py-3 text-[15px] font-semibold text-petrol-800 [&::-webkit-details-marker]:hidden">
                  Majors, scholarships &amp; entry details
                  <ChevronDown
                    size={18}
                    className="shrink-0 transition-transform group-open:rotate-180 motion-reduce:transform-none"
                    aria-hidden="true"
                  />
                </summary>
                <dl className="space-y-4 px-6 pb-6 text-[15px] leading-6 text-ink-soft">
                  <div>
                    <dt className="font-semibold text-petrol-800">Core aerospace &amp; engineering majors</dt>
                    <dd className="mt-1">
                      <ul className="list-disc space-y-1 pl-4">
                        {item.coreAerospaceMajors.map((major) => (
                          <li key={major}>{major}</li>
                        ))}
                      </ul>
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-petrol-800">Bachelor &amp; postgraduate tuition</dt>
                    <dd className="mt-1">
                      {item.bachelorTuitionNote}. {item.postgradTuitionNote}.
                    </dd>
                  </div>
                  {item.foundationNote && (
                    <div>
                      <dt className="font-semibold text-petrol-800">Foundation / fast-track route</dt>
                      <dd className="mt-1">{item.foundationNote}</dd>
                    </div>
                  )}
                  <div>
                    <dt className="font-semibold text-petrol-800">Scholarships &amp; funding</dt>
                    <dd className="mt-1">{item.scholarships}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-petrol-800">Academic entry</dt>
                    <dd className="mt-1">{item.admissionRequirements}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-petrol-800">CSCA &amp; English proof</dt>
                    <dd className="mt-1">{item.cscaAndLanguage}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-petrol-800">Accommodation &amp; living</dt>
                    <dd className="mt-1">{item.housingAndLiving}</dd>
                  </div>
                  {safeOfficial && (
                    <div>
                      <dt className="font-semibold text-petrol-800">Official admissions source</dt>
                      <dd className="mt-1">
                        <a
                          href={safeOfficial}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 font-semibold text-petrol-800 underline-offset-4 hover:underline"
                        >
                          {item.officialLabel}
                          <ExternalLink size={14} aria-hidden="true" />
                        </a>
                      </dd>
                    </div>
                  )}
                </dl>
              </details>
            </article>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div className="rounded-3xl border border-dashed border-petrol-800/30 p-8 text-center">
          <p className="text-[16px] font-semibold text-petrol-800">
            No aerospace universities match those filters. Try widening the tuition cap or resetting.
          </p>
          <button
            type="button"
            onClick={reset}
            className="ed-btn ed-btn-soft mt-4 min-h-[48px] px-6"
          >
            Show all 9 universities
          </button>
        </div>
      )}
    </div>
  );
}
