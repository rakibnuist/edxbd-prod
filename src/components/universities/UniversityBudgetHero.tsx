'use client';

import { useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowDown,
  ArrowUpRight,
  ChevronDown,
  ChevronRight,
  MapPin,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trophy,
} from 'lucide-react';
import type { DirectoryFilters, DirectoryUniversity } from '@/lib/university-directory';
import {
  findBracketIndex,
  formatBdtLakh,
  formatRankPill,
  getBudgetBrackets,
  getCountryNativeCurrency,
  type BudgetBracket,
  type ParsedAnnualTuition,
} from '@/lib/university-cost-brackets';

export type HistogramEntry = {
  university: DirectoryUniversity;
  parsedTuition: ParsedAnnualTuition | null;
  ranking?: { publisher: string; rank: string; scope: string };
  matchesCurrentFilters: boolean;
  matchesBudget: boolean;
};

type DestinationTab = {
  name: string;
  flag: string;
  count: number;
};

type Props = {
  entries: HistogramEntry[];
  activeTotalCount: number;
  matchingCount: number;
  destinations: DestinationTab[];
  subjects: string[];
  filters: DirectoryFilters;
  maxBracketIndex: number | null;
  onSelectCountry: (country: string) => void;
  onSelectLevel: (level: string) => void;
  onSelectSubject: (subject: string) => void;
  onSelectMaxBracket: (index: number | null) => void;
};

const LEVEL_TABS: { value: string; label: string; short: string; hint: string }[] = [
  { value: '', label: 'All levels', short: 'All', hint: 'Bachelor’s, Master’s, PhD & Language pathways' },
  { value: 'Bachelor', label: 'Bachelor’s', short: 'Bachelor’s', hint: 'For HSC, Alim & A-Level graduates' },
  { value: 'Master', label: 'Master’s', short: 'Master’s', hint: 'For Honours, BSc, BBA & MBBS graduates' },
  { value: 'PhD', label: 'PhD', short: 'PhD', hint: 'Funded research & CSC doctoral tracks' },
  { value: 'Language', label: 'Language', short: 'Language', hint: 'Chinese language & preparatory year' },
];

const DESTINATION_BACKDROPS: Record<string, { src: string; alt: string }> = {
  china: { src: '/images/destinations/china-hero.webp', alt: 'China destination landmark backdrop' },
  malaysia: { src: '/images/destinations/malaysia-hero.webp', alt: 'Kuala Lumpur skyline backdrop' },
  'united kingdom': { src: '/images/destinations/united-kingdom-hero.webp', alt: 'London skyline backdrop' },
  'south korea': { src: '/images/destinations/south-korea-hero.webp', alt: 'Seoul cityscape backdrop' },
  hungary: { src: '/images/destinations/hungary-hero.webp', alt: 'Budapest landmark backdrop' },
  finland: { src: '/images/destinations/finland-hero.webp', alt: 'Finland destination backdrop' },
  cyprus: { src: '/images/destinations/cyprus-hero.webp', alt: 'Cyprus coastal backdrop' },
  georgia: { src: '/images/destinations/georgia-hero.webp', alt: 'Tbilisi destination backdrop' },
  greece: { src: '/images/destinations/greece-hero.webp', alt: 'Athens landmark backdrop' },
  thailand: { src: '/images/destinations/thailand-hero.webp', alt: 'Thailand landmark backdrop' },
  croatia: { src: '/images/destinations/croatia-hero.webp', alt: 'Croatia coastal backdrop' },
  malta: { src: '/images/destinations/malta-hero.webp', alt: 'Malta harbor backdrop' },
};

const COMPACT_COUNTRY_LABEL: Record<string, string> = {
  'United Kingdom': 'UK',
  'South Korea': 'S. Korea',
};

const EUROPE_COUNTRIES = new Set([
  'united kingdom',
  'uk',
  'hungary',
  'finland',
  'cyprus',
  'georgia',
  'greece',
  'croatia',
  'malta',
]);

function getCountryFeePolicy(country: string): {
  eyebrow: string;
  statValue: string;
  statLabel: string;
} {
  const key = country.trim().toLowerCase();
  if (key === 'china') {
    return {
      eyebrow: 'China · CNY Tuition · BDT 0 Service Fee Before Visa',
      statValue: 'BDT 0',
      statLabel: 'Before visa approval',
    };
  }
  if (key === 'malaysia') {
    return {
      eyebrow: 'Malaysia · MYR Tuition · BDT 0 Free Consultancy',
      statValue: 'BDT 0',
      statLabel: 'Free consultancy',
    };
  }
  if (EUROPE_COUNTRIES.has(key)) {
    return {
      eyebrow: `${country} · Verified Native Fees · BDT 0 Before Visa`,
      statValue: 'BDT 0',
      statLabel: 'Before visa approval',
    };
  }
  if (key) {
    return {
      eyebrow: `${country} · Verified 2027 Directory · Written Costs`,
      statValue: 'BDT 0',
      statLabel: 'File-opening fee',
    };
  }
  return {
    eyebrow: 'Verified 2027 Atlas · 12 Destinations · Written Costs',
    statValue: 'BDT 0',
    statLabel: 'File-opening fee',
  };
}

function flagForCountry(country: string): string {
  const c = country.toLowerCase();
  if (c.includes('china')) return '🇨🇳';
  if (c.includes('malaysia')) return '🇲🇾';
  if (c.includes('united kingdom') || c === 'uk') return '🇬🇧';
  if (c.includes('korea')) return '🇰🇷';
  if (c.includes('hungary')) return '🇭🇺';
  if (c.includes('finland')) return '🇫🇮';
  if (c.includes('cyprus')) return '🇨🇾';
  if (c.includes('georgia')) return '🇬🇪';
  if (c.includes('greece')) return '🇬🇷';
  if (c.includes('thailand')) return '🇹🇭';
  if (c.includes('croatia')) return '🇭🇷';
  if (c.includes('malta')) return '🇲🇹';
  return '🌐';
}

function tileInitials(u: DirectoryUniversity): string {
  return (
    u.aliases.find((a) => /^[A-Z]{2,5}$/.test(a)) ||
    u.name
      .split(/\s+/)
      .map((w) => w.replace(/[^A-Za-z0-9]/g, ''))
      .filter((w) => w.length > 0 && !/^(of|and|the|in|for|at)$/i.test(w))
      .map((w) => w[0])
      .join('')
      .slice(0, 4)
      .toUpperCase()
  );
}

function SkylineCrest({
  entry,
  isSelected,
  onInspect,
}: {
  entry: HistogramEntry;
  isSelected: boolean;
  onInspect: (entry: HistogramEntry) => void;
}) {
  const [failed, setFailed] = useState(false);
  const rank = formatRankPill(entry.ranking);
  const isActive = entry.matchesCurrentFilters && entry.matchesBudget;

  return (
    <Link
      href={`/universities/${entry.university.slug}`}
      onMouseEnter={() => onInspect(entry)}
      onFocus={() => onInspect(entry)}
      aria-label={`${entry.university.name}${entry.parsedTuition ? `, ${entry.parsedTuition.fromLabel}` : ''}`}
      className={`relative flex size-[26px] shrink-0 items-center justify-center overflow-hidden rounded-[7px] bg-white p-[3px] shadow-sm transition-all duration-150 hover:z-20 hover:scale-110 focus-visible:z-20 focus-visible:scale-110 focus-visible:outline-none sm:size-[30px] ${
        isSelected
          ? 'z-10 scale-105 ring-2 ring-lime shadow-md'
          : rank?.isTop200
            ? 'ring-[2px] ring-[#fbbf24]'
            : 'ring-1 ring-white/50'
      } ${isActive ? 'opacity-100' : 'opacity-25 grayscale'}`}
    >
      {entry.university.logo && !failed ? (
        <Image
          src={entry.university.logo}
          alt={entry.university.name}
          width={26}
          height={26}
          loading="eager"
          unoptimized
          onError={() => setFailed(true)}
          className="max-h-full max-w-full object-contain"
        />
      ) : (
        <span className="text-[8px] font-black leading-none tracking-tight text-petrol-900">
          {tileInitials(entry.university)}
        </span>
      )}
    </Link>
  );
}

function SpotlightLogo({ university, isTop200 }: { university: DirectoryUniversity; isTop200?: boolean }) {
  const [failed, setFailed] = useState(false);
  return (
    <span
      className={`flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-1.5 shadow-sm sm:size-12 ${
        isTop200 ? 'ring-2 ring-[#fbbf24]' : 'ring-1 ring-white/30'
      }`}
    >
      {university.logo && !failed ? (
        <Image
          src={university.logo}
          alt={`${university.name} crest`}
          width={40}
          height={40}
          loading="eager"
          unoptimized
          onError={() => setFailed(true)}
          className="max-h-full max-w-full object-contain"
        />
      ) : (
        <span className="text-[11px] font-black tracking-tight text-petrol-900">{tileInitials(university)}</span>
      )}
    </span>
  );
}

export default function UniversityBudgetHero({
  entries,
  activeTotalCount,
  matchingCount,
  destinations,
  subjects,
  filters,
  maxBracketIndex,
  onSelectCountry,
  onSelectLevel,
  onSelectSubject,
  onSelectMaxBracket,
}: Props) {
  const [inspectedSlug, setInspectedSlug] = useState<string | null>(null);
  const brackets: BudgetBracket[] = useMemo(() => getBudgetBrackets(filters.country), [filters.country]);
  const sliderValue = maxBracketIndex === null ? brackets.length - 1 : maxBracketIndex;

  const columns = useMemo(() => {
    const grouped: HistogramEntry[][] = brackets.map(() => []);
    for (const entry of entries) {
      if (!entry.parsedTuition) continue;
      const idx = findBracketIndex(entry.parsedTuition, brackets);
      if (idx >= 0 && idx < grouped.length) {
        grouped[idx].push(entry);
      }
    }
    for (const col of grouped) {
      col.sort((a, b) => {
        const aOn = a.matchesCurrentFilters && a.matchesBudget ? 0 : 1;
        const bOn = b.matchesCurrentFilters && b.matchesBudget ? 0 : 1;
        if (aOn !== bOn) return aOn - bOn;
        const aRank = formatRankPill(a.ranking)?.numericRank ?? 99999;
        const bRank = formatRankPill(b.ranking)?.numericRank ?? 99999;
        if (aRank !== bRank) return aRank - bRank;
        return (a.parsedTuition?.bdtAnnual ?? 0) - (b.parsedTuition?.bdtAnnual ?? 0);
      });
    }
    return grouped;
  }, [entries, brackets]);

  const maxColTotal = useMemo(
    () => Math.max(1, ...columns.map((col) => col.length)),
    [columns],
  );

  const top200InScope = useMemo(() => {
    return entries
      .filter((e) => e.matchesCurrentFilters && formatRankPill(e.ranking)?.isTop200)
      .sort(
        (a, b) =>
          (formatRankPill(a.ranking)?.numericRank ?? 999) -
          (formatRankPill(b.ranking)?.numericRank ?? 999),
      );
  }, [entries]);

  const defaultSpotlight = useMemo(() => {
    const eligible = entries.filter((e) => e.matchesCurrentFilters && e.matchesBudget && e.parsedTuition);
    const pool = eligible.length ? eligible : entries.filter((e) => e.parsedTuition);
    if (!pool.length) return entries[0] || null;
    const sorted = [...pool].sort((a, b) => {
      const aRank = formatRankPill(a.ranking)?.numericRank ?? 99999;
      const bRank = formatRankPill(b.ranking)?.numericRank ?? 99999;
      if (aRank !== bRank) return aRank - bRank;
      return (a.parsedTuition?.bdtAnnual ?? 0) - (b.parsedTuition?.bdtAnnual ?? 0);
    });
    return sorted[0] || null;
  }, [entries]);

  const spotlight = useMemo(() => {
    if (inspectedSlug) {
      const found = entries.find((e) => e.university.slug === inspectedSlug);
      if (found) return found;
    }
    return defaultSpotlight;
  }, [inspectedSlug, entries, defaultSpotlight]);

  const medianSummary = useMemo(() => {
    const priced = entries
      .filter((e) => e.matchesCurrentFilters && e.parsedTuition)
      .map((e) => e.parsedTuition!)
      .sort((a, b) => a.bdtAnnual - b.bdtAnnual);
    if (!priced.length) return null;
    const mid = priced[Math.floor(priced.length / 2)];
    const nativeCompact = filters.country
      ? mid.fromLabel.replace(/^From\s+/i, '').replace(/\s*\/\s*yr$/i, '')
      : null;
    return {
      count: priced.length,
      primaryValue: nativeCompact || formatBdtLakh(mid.bdtLakh).replace(/^≈\s*/, ''),
      subLabel: nativeCompact ? `${formatBdtLakh(mid.bdtLakh)} / yr` : 'Median annual fee',
    };
  }, [entries, filters.country]);

  const activeLevelTab =
    LEVEL_TABS.find((t) => t.value.toLowerCase() === (filters.level || '').toLowerCase()) ||
    LEVEL_TABS[0];

  const countryKey = filters.country.trim().toLowerCase();
  const backdrop = countryKey ? DESTINATION_BACKDROPS[countryKey] : null;
  const nativeCurrency = filters.country ? getCountryNativeCurrency(filters.country) : null;
  const policy = getCountryFeePolicy(filters.country);
  const unitBadge = nativeCurrency ? `${nativeCurrency} / yr · ৳ est.` : 'BDT ৳ lakh / yr';

  const fillPercent = ((sliderValue + 1) / brackets.length) * 100;
  const spotlightRank = spotlight ? formatRankPill(spotlight.ranking) : null;
  const totalDestinationsCount = destinations.reduce((sum, d) => sum + d.count, 0);

  return (
    <section className="relative overflow-hidden border-b border-petrol-800/40 bg-[#061829] text-white">
      {/* Subtle Architectural Coordinate Grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.38]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.045) 1px, transparent 1px)',
          backgroundSize: '36px 36px',
        }}
      />

      {/* Dynamic Verified Country Backdrop Photography (cross-fades when country selected) */}
      {backdrop && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <Image
            key={backdrop.src}
            src={backdrop.src}
            alt={backdrop.alt}
            fill
            priority
            sizes="100vw"
            className="object-cover object-center opacity-[0.24] scale-[1.03] transition-opacity duration-500"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#061829] via-[#061829]/88 to-[#061829]/55" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#061829] via-transparent to-[#061829]/70" />
        </div>
      )}

      {/* Atmospheric Petrol, Lime & Prestige Gold Ambient Glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-28 top-12 size-[420px] rounded-full bg-lime/[0.08] blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-12 size-[460px] rounded-full bg-sky-400/[0.11] blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 right-1/3 size-[300px] rounded-full bg-[#fbbf24]/[0.05] blur-3xl"
      />

      <div className="relative mx-auto max-w-[1280px] px-4 pb-6 pt-[84px] sm:px-6 sm:pb-7 sm:pt-[96px] lg:px-8 lg:pb-7 lg:pt-[122px]">
        {/* Top Micro Row: Breadcrumb + Dynamic EduExpress Policy Pill */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-white/60">
            <Link href="/" className="transition-colors hover:text-white">
              Home
            </Link>
            <ChevronRight size={13} className="text-white/35" aria-hidden="true" />
            <span className="text-white/90">Universities</span>
            {filters.country && (
              <>
                <ChevronRight size={13} className="text-white/35" aria-hidden="true" />
                <span className="text-lime">{filters.country}</span>
              </>
            )}
          </nav>

          <p className="inline-flex max-w-full items-center gap-2 rounded-full border border-white/15 bg-white/[0.07] px-3 py-1 text-[11px] font-bold tracking-wide text-sky-100 backdrop-blur-sm">
            <span className="size-1.5 shrink-0 rounded-full bg-lime shadow-[0_0_8px_#9fe870]" aria-hidden="true" />
            <span className="truncate">{policy.eyebrow}</span>
          </p>
        </div>

        {/* Main 2-Column Asymmetric Command Stage (Fits Above the Fold on Desktop) */}
        <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,0.96fr)_minmax(0,1.24fr)] lg:items-center lg:gap-8">
          {/* LEFT COLUMN: Editorial Headline + Live Metrics + Control Dock */}
          <div className="min-w-0">
            <h1 className="font-display text-[32px] font-black leading-[1.03] tracking-[-0.03em] text-white sm:text-[40px] lg:text-[45px] [text-wrap:balance]">
              {filters.country ? (
                <>
                  {activeTotalCount} {filters.country} universities,{' '}
                  <span className="text-lime">
                    in {nativeCurrency || 'native fees'} &amp; ৳ lakh.
                  </span>
                </>
              ) : (
                <>
                  {activeTotalCount} verified universities,{' '}
                  <span className="text-lime">mapped by real tuition.</span>
                </>
              )}
            </h1>

            <p className="mt-2.5 max-w-[52ch] text-[14px] leading-relaxed text-sky-100/80 sm:text-[15px]">
              Compare published annual tuition in local currency with indicative ৳ lakh estimates, QS world standings, and written scholarship routes
              {filters.level ? ` for ${activeLevelTab.label}` : ''}.
            </p>

            {/* 3 Live Metric Tiles */}
            <div className="mt-4 grid grid-cols-3 gap-2 sm:gap-2.5">
              <div className="min-w-0 rounded-2xl border border-white/12 bg-white/[0.06] px-2.5 py-2.5 backdrop-blur-sm sm:px-3">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-sky-200/70 sm:text-[10.5px]">
                  Median fee
                </span>
                <span className="mt-0.5 block truncate font-display text-[15px] font-black leading-tight tabular-nums text-white sm:text-[19px]">
                  {medianSummary?.primaryValue || '—'}
                </span>
                <span className="mt-0.5 block truncate text-[10px] text-sky-100/65 sm:text-[10.5px]">
                  {medianSummary?.subLabel || 'Annual tuition'}
                </span>
              </div>

              <div className="min-w-0 rounded-2xl border border-[#fbbf24]/25 bg-[#fbbf24]/[0.07] px-2.5 py-2.5 backdrop-blur-sm sm:px-3">
                <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#fcd34d] sm:text-[10.5px]">
                  <Trophy size={11} className="shrink-0" aria-hidden="true" /> Top 200
                </span>
                <span className="mt-0.5 block font-display text-[15px] font-black leading-tight tabular-nums text-white sm:text-[19px]">
                  {top200InScope.length}
                </span>
                <span className="mt-0.5 block truncate text-[10px] text-[#fcd34d]/80 sm:text-[10.5px]">
                  World-ranked
                </span>
              </div>

              <div className="min-w-0 rounded-2xl border border-lime/25 bg-lime/[0.08] px-2.5 py-2.5 backdrop-blur-sm sm:px-3">
                <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-lime sm:text-[10.5px]">
                  <ShieldCheck size={11} className="shrink-0" aria-hidden="true" /> Our fee
                </span>
                <span className="mt-0.5 block font-display text-[15px] font-black leading-tight tabular-nums text-white sm:text-[19px]">
                  {policy.statValue}
                </span>
                <span className="mt-0.5 block truncate text-[10px] text-sky-100/75 sm:text-[10.5px]">
                  {policy.statLabel}
                </span>
              </div>
            </div>

            {/* Integrated Study Level + Subject + Browse Dock */}
            <div className="mt-4 rounded-2xl border border-white/12 bg-[#04111f]/65 p-3 backdrop-blur-md">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-sky-200/75">
                  Study level
                </span>
                <span className="text-[11px] text-sky-100/65">{activeLevelTab.hint}</span>
              </div>

              <div
                role="tablist"
                aria-label="Filter by study level"
                className="mt-2 flex flex-wrap gap-1 rounded-xl bg-white/[0.06] p-1 sm:grid sm:grid-cols-5"
              >
                {LEVEL_TABS.map((tab) => {
                  const active = tab.value.toLowerCase() === (filters.level || '').toLowerCase();
                  return (
                    <button
                      key={tab.label}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => onSelectLevel(tab.value)}
                      className={`min-h-8 flex-1 rounded-lg px-2 text-[11px] font-bold transition-all sm:flex-none sm:text-xs ${
                        active
                          ? 'bg-white text-petrol-900 shadow-sm'
                          : 'text-white/80 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      {tab.short}
                    </button>
                  );
                })}
              </div>

              {/* Subject Selector + Quick Action */}
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <div className="relative min-w-[180px] flex-1">
                  <label htmlFor="hero-subject-select" className="sr-only">
                    Filter by subject area
                  </label>
                  <select
                    id="hero-subject-select"
                    value={filters.subject}
                    onChange={(e) => onSelectSubject(e.target.value)}
                    className="w-full cursor-pointer appearance-none rounded-xl border border-white/18 bg-white/[0.08] py-[10px] pl-3.5 pr-9 text-xs font-bold leading-[18px] text-white outline-none transition hover:bg-white/[0.13] focus:border-lime [&>option]:bg-petrol-900 [&>option]:text-white"
                  >
                    <option value="">All subject areas</option>
                    {subjects.map((sub) => (
                      <option key={sub} value={sub}>
                        {sub}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    size={15}
                    aria-hidden="true"
                    className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sky-200/80"
                  />
                </div>

                <a
                  href="#university-results"
                  className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-lime px-4 text-xs font-extrabold text-petrol-900 shadow-sm transition hover:bg-lime-hover"
                >
                  <span>Browse {matchingCount}</span>
                  <ArrowDown size={14} aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: Interactive ClearCost Tuition Skyline Deck */}
          <div className="min-w-0 rounded-[24px] border border-white/15 bg-[#04111f]/80 p-4 shadow-[0_24px_60px_-24px_rgba(0,0,0,0.65)] backdrop-blur-md sm:p-5">
            {/* Deck Header */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold tracking-tight text-white">
                  <Sparkles size={13} className="text-lime" aria-hidden="true" />
                  ClearCost Tuition Skyline
                </span>
                <span className="rounded-full border border-white/12 bg-white/[0.07] px-2.5 py-0.5 text-[10.5px] font-bold text-sky-100/85">
                  {unitBadge}
                </span>
              </div>

              {maxBracketIndex !== null ? (
                <button
                  type="button"
                  onClick={() => onSelectMaxBracket(null)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#fbbf24]/45 bg-[#fbbf24]/15 px-2.5 py-1 text-[11px] font-bold text-[#fcd34d] transition hover:bg-[#fbbf24]/25"
                >
                  <span>≤ {brackets[maxBracketIndex]?.shortLabel} ({matchingCount})</span>
                  <RotateCcw size={11} aria-hidden="true" />
                </button>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#fcd34d]">
                  <span className="inline-block size-2.5 rounded-[3px] bg-white ring-2 ring-[#fbbf24]" aria-hidden="true" />
                  Gold ring = World Top 200
                </span>
              )}
            </div>

            {/* Live University Spotlight Card (Always Populated, Morphs on Crest Hover) */}
            {spotlight && (
              <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl border border-white/12 bg-gradient-to-r from-white/[0.08] via-white/[0.05] to-transparent px-3 py-2.5">
                <div className="flex min-w-0 items-center gap-3">
                  <SpotlightLogo
                    key={spotlight.university.slug}
                    university={spotlight.university}
                    isTop200={spotlightRank?.isTop200}
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate text-[13.5px] font-extrabold text-white">
                        {spotlight.university.name}
                      </span>
                      {spotlightRank && (
                        <span
                          className={`inline-flex shrink-0 items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                            spotlightRank.isTop200
                              ? 'bg-[#fbbf24] text-[#3d2000]'
                              : 'bg-white/15 text-sky-100'
                          }`}
                        >
                          {spotlightRank.isTop200 && <Trophy size={9} aria-hidden="true" />}
                          {spotlightRank.label}
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] text-sky-100/75">
                      <span className="inline-flex items-center gap-1">
                        <MapPin size={10} className="text-sky-300/80" aria-hidden="true" />
                        {flagForCountry(spotlight.university.country)}{' '}
                        {spotlight.university.city || spotlight.university.country}
                      </span>
                      {spotlight.parsedTuition && (
                        <>
                          <span className="text-white/30">·</span>
                          <span className="font-bold tabular-nums text-lime">
                            {spotlight.parsedTuition.fromLabel}
                          </span>
                          <span className="hidden tabular-nums text-sky-200/70 sm:inline">
                            ({spotlight.parsedTuition.bdtApproxLabel})
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <Link
                  href={`/universities/${spotlight.university.slug}`}
                  className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full border border-white/18 bg-white/10 px-3 text-[11.5px] font-bold text-white transition hover:border-lime hover:bg-lime hover:text-petrol-900"
                >
                  <span>Profile</span>
                  <ArrowUpRight size={13} aria-hidden="true" />
                </Link>
              </div>
            )}

            {/* 7-Column Proportional Glass Tuition Skyline */}
            <div className="mt-3.5 grid h-[182px] grid-cols-7 items-stretch gap-1 sm:h-[196px] sm:gap-2">
              {brackets.map((bracket, colIndex) => {
                const colEntries = columns[colIndex] || [];
                const activeInCol = colEntries.filter((e) => e.matchesCurrentFilters && e.matchesBudget).length;
                const withinSlider = colIndex <= sliderValue;
                const isCeiling = maxBracketIndex === colIndex;
                const ratio = colEntries.length / maxColTotal;
                const barHeightPct = colEntries.length === 0 ? 10 : Math.max(38, Math.round(34 + ratio * 66));
                const maxCrests = barHeightPct >= 80 ? 3 : barHeightPct >= 58 ? 2 : 1;
                const visibleCrests = colEntries.slice(0, maxCrests);
                const hiddenCount = Math.max(0, activeInCol - visibleCrests.length);

                return (
                  <div
                    key={bracket.id}
                    onClick={() => onSelectMaxBracket(maxBracketIndex === colIndex ? null : colIndex)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectMaxBracket(maxBracketIndex === colIndex ? null : colIndex);
                      }
                    }}
                    aria-label={`Cap annual tuition at ${bracket.label} (${activeInCol} matching universities)`}
                    className="group/col flex h-full cursor-pointer flex-col items-center justify-end focus-visible:outline-none"
                  >
                    {/* Live Column Count Above Bar */}
                    <span
                      className={`mb-1.5 shrink-0 text-[11px] font-extrabold tabular-nums transition-colors ${
                        isCeiling
                          ? 'text-[#fcd34d]'
                          : activeInCol > 0 && withinSlider
                            ? 'text-white'
                            : 'text-white/35'
                      }`}
                    >
                      {activeInCol}
                    </span>

                    {/* Proportional Glass Column */}
                    <div className="flex w-full flex-1 items-end">
                      <div
                        style={{ height: `${barHeightPct}%` }}
                        className={`relative flex w-full flex-col items-center justify-end overflow-hidden rounded-t-xl border-x border-t px-0.5 py-1.5 transition-all duration-300 sm:px-1 ${
                          isCeiling
                            ? 'border-[#fbbf24] bg-gradient-to-t from-[#0d3b5c] via-[#13557a]/90 to-[#fbbf24]/25 shadow-[0_0_24px_-6px_rgba(251,191,36,0.45)]'
                            : withinSlider
                              ? 'border-lime/55 bg-gradient-to-t from-[#0a2c47]/95 via-[#0f4568]/80 to-lime/[0.18] group-hover/col:border-lime group-hover/col:to-lime/[0.28]'
                              : 'border-white/10 bg-white/[0.04] opacity-40 group-hover/col:opacity-70'
                        }`}
                      >
                        {hiddenCount > 0 && (
                          <span className="mb-1 shrink-0 rounded-full bg-[#04111f]/70 px-1.5 py-0.5 text-[9px] font-bold leading-none tabular-nums text-sky-100/90">
                            +{hiddenCount}
                          </span>
                        )}

                        <div
                          className="flex flex-col-reverse items-center gap-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {visibleCrests.map((entry) => (
                            <SkylineCrest
                              key={entry.university.id}
                              entry={entry}
                              isSelected={spotlight?.university.slug === entry.university.slug}
                              onInspect={(e) => setInspectedSlug(e.university.slug)}
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Interactive Budget Ceiling Slider */}
            <div className="mt-2.5 px-0.5">
              <div className="relative flex h-6 items-center">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#fbbf24] via-[#d9f99d] to-lime transition-all duration-150"
                    style={{ width: `${fillPercent}%` }}
                  />
                </div>
                <input
                  type="range"
                  min={0}
                  max={brackets.length - 1}
                  step={1}
                  value={sliderValue}
                  onChange={(e) => {
                    const next = Number(e.target.value);
                    onSelectMaxBracket(next >= brackets.length - 1 ? null : next);
                  }}
                  aria-label="Maximum annual tuition budget ceiling"
                  className="absolute inset-0 h-6 w-full cursor-pointer appearance-none bg-transparent [&::-moz-range-thumb]:size-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-petrol-900 [&::-moz-range-thumb]:bg-[#fbbf24] [&::-moz-range-thumb]:shadow-md [&::-webkit-slider-thumb]:size-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-petrol-900 [&::-webkit-slider-thumb]:bg-[#fbbf24] [&::-webkit-slider-thumb]:shadow-md"
                />
              </div>

              {/* Dual-Line Price Axis Labels */}
              <div className="mt-1 grid grid-cols-7 gap-1 text-center">
                {brackets.map((bracket, idx) => {
                  const active = idx <= sliderValue;
                  const isCeiling = maxBracketIndex === idx;
                  return (
                    <button
                      key={bracket.id}
                      type="button"
                      onClick={() => onSelectMaxBracket(idx >= brackets.length - 1 ? null : idx)}
                      className={`rounded-md py-0.5 transition-colors ${
                        isCeiling
                          ? 'text-[#fcd34d]'
                          : active
                            ? 'text-white'
                            : 'text-white/40 hover:text-white/75'
                      }`}
                    >
                      <span className="block text-[10px] font-extrabold leading-tight tabular-nums sm:text-[11px]">
                        {bracket.shortLabel}
                      </span>
                      <span className="hidden text-[9.5px] leading-tight text-sky-200/65 sm:block">
                        {bracket.subLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Single-Row Destination Switcher Ribbon */}
        <div
          aria-label="Filter by destination country"
          className="mt-5 rounded-2xl border border-white/12 bg-[#04111f]/60 p-1.5 backdrop-blur-md"
        >
          <div className="flex items-center gap-1 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden xl:justify-between xl:gap-0.5">
            <button
              type="button"
              onClick={() => {
                setInspectedSlug(null);
                onSelectCountry('');
              }}
              aria-label={`All destinations (${totalDestinationsCount} universities)`}
              className={`inline-flex min-h-8 shrink-0 items-center gap-1 rounded-xl px-2.5 text-[11px] font-bold transition-all xl:px-2 ${
                !filters.country
                  ? 'bg-lime text-petrol-900 shadow-sm'
                  : 'text-white/80 hover:bg-white/10 hover:text-white'
              }`}
            >
              <span>🌐</span>
              <span>All</span>
              <span
                className={`rounded-full px-1 py-0.5 text-[9.5px] font-extrabold tabular-nums ${
                  !filters.country ? 'bg-petrol-900/15 text-petrol-900' : 'bg-white/10 text-sky-100/80'
                }`}
              >
                {totalDestinationsCount}
              </span>
            </button>

            {destinations.map((dest) => {
              const active = filters.country.toLowerCase() === dest.name.toLowerCase();
              const label = COMPACT_COUNTRY_LABEL[dest.name] || dest.name;
              return (
                <button
                  key={dest.name}
                  type="button"
                  onClick={() => {
                    setInspectedSlug(null);
                    onSelectCountry(dest.name);
                  }}
                  aria-label={`${dest.name} (${dest.count} universities)`}
                  className={`inline-flex min-h-8 shrink-0 items-center gap-1 rounded-xl px-2 text-[11px] font-bold transition-all xl:px-[7px] ${
                    active
                      ? 'bg-lime text-petrol-900 shadow-sm'
                      : 'text-white/80 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span>{dest.flag || '🏛️'}</span>
                  <span>{label}</span>
                  <span
                    className={`rounded-full px-1 py-0.5 text-[9.5px] font-extrabold tabular-nums ${
                      active ? 'bg-petrol-900/15 text-petrol-900' : 'bg-white/10 text-sky-100/75'
                    }`}
                  >
                    {dest.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
