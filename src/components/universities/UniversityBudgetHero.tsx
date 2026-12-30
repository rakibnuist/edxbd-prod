'use client';

import { useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ChevronRight, GraduationCap, RotateCcw, Trophy } from 'lucide-react';
import type { DirectoryFilters, DirectoryUniversity } from '@/lib/university-directory';
import {
  findBracketIndex,
  formatBdtLakh,
  formatRankPill,
  getBudgetBrackets,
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

const LEVEL_TABS: { value: string; label: string; hint: string }[] = [
  { value: '', label: 'All levels', hint: 'Bachelor’s, Master’s, PhD, Language & Pathways' },
  { value: 'Bachelor', label: 'Bachelor’s', hint: 'For students with HSC, Alim, or A-Levels' },
  { value: 'Master', label: 'Master’s', hint: 'For Honours, BSc, BBA, or MBBS graduates' },
  { value: 'PhD', label: 'PhD', hint: 'For Master’s graduates seeking funded research' },
  { value: 'Language', label: 'Language', hint: 'Chinese language & preparatory pathways' },
];

const MAX_TILES_PER_COLUMN = 20;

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

function HistogramLogoTile({
  entry,
  onHover,
}: {
  entry: HistogramEntry;
  onHover: (entry: HistogramEntry | null) => void;
}) {
  const [failed, setFailed] = useState(false);
  const rank = formatRankPill(entry.ranking);
  const isActive = entry.matchesCurrentFilters && entry.matchesBudget;

  return (
    <Link
      href={`/universities/${entry.university.slug}`}
      onMouseEnter={() => onHover(entry)}
      onMouseLeave={() => onHover(null)}
      onFocus={() => onHover(entry)}
      onBlur={() => onHover(null)}
      aria-label={`${entry.university.name}${entry.parsedTuition ? `, ${entry.parsedTuition.fromLabel}` : ''}`}
      className={`relative flex h-[30px] w-[36px] shrink-0 items-center justify-center overflow-hidden rounded-[6px] bg-white p-[3px] shadow-xs transition-all duration-150 hover:z-20 hover:scale-110 hover:ring-2 hover:ring-lime focus-visible:z-20 focus-visible:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime sm:h-[32px] sm:w-[40px] ${
        rank?.isTop200 ? 'ring-[2px] ring-[#fbbf24]' : 'ring-1 ring-white/40'
      } ${isActive ? 'opacity-100' : 'opacity-[0.17] grayscale'}`}
    >
      {entry.university.logo && !failed ? (
        <Image
          src={entry.university.logo}
          alt={entry.university.name}
          width={34}
          height={26}
          loading="eager"
          unoptimized
          onError={() => setFailed(true)}
          className="max-h-full max-w-full object-contain"
        />
      ) : (
        <span className="text-[9px] font-black leading-none tracking-tight text-petrol-900">
          {tileInitials(entry.university)}
        </span>
      )}
    </Link>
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
  const [hovered, setHovered] = useState<HistogramEntry | null>(null);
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
    // Sort each bucket so matching & top-ranked universities appear cleanly at the bottom-front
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

  const top200InScope = useMemo(() => {
    return entries
      .filter((e) => e.matchesCurrentFilters && formatRankPill(e.ranking)?.isTop200)
      .sort(
        (a, b) =>
          (formatRankPill(a.ranking)?.numericRank ?? 999) -
          (formatRankPill(b.ranking)?.numericRank ?? 999),
      );
  }, [entries]);

  const medianSummary = useMemo(() => {
    const priced = entries
      .filter((e) => e.matchesCurrentFilters && e.parsedTuition)
      .map((e) => e.parsedTuition!)
      .sort((a, b) => a.bdtAnnual - b.bdtAnnual);
    if (!priced.length) return null;
    const mid = priced[Math.floor(priced.length / 2)];
    return {
      count: priced.length,
      bdtLabel: formatBdtLakh(mid.bdtLakh),
      nativeLabel:
        filters.country.toLowerCase() === 'china' || filters.country.toLowerCase() === 'malaysia'
          ? mid.fromLabel.replace(/^From\s+/i, '')
          : null,
    };
  }, [entries, filters.country]);

  const activeLevelTab =
    LEVEL_TABS.find((t) => t.value.toLowerCase() === (filters.level || '').toLowerCase()) ||
    LEVEL_TABS[0];

  const scopeLabel = filters.country ? `in ${filters.country}` : `across ${destinations.length} destinations`;
  const levelHeadingSuffix = filters.level ? ` (${activeLevelTab.label})` : '';

  const fillPercent = ((sliderValue + 1) / brackets.length) * 100;

  return (
    <section className="relative overflow-hidden bg-gradient-to-br from-[#071c2e] via-[#0b2b45] to-[#113d62] text-white">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-32 top-10 size-[420px] rounded-full bg-lime/[0.06] blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 top-0 size-[460px] rounded-full bg-sky-400/[0.08] blur-3xl"
      />

      <div className="relative mx-auto max-w-[1280px] px-4 pb-8 pt-[86px] sm:px-6 sm:pb-10 sm:pt-[100px] lg:px-8 lg:pb-11 lg:pt-[130px]">
        {/* Compact Breadcrumb */}
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-white/60">
          <Link href="/" className="hover:text-white">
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

        {/* Top Row: Headline Left + Study Level & Subject Controls Right */}
        <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:items-end lg:gap-10">
          <div>
            <p className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.08] px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-lime">
              <GraduationCap size={14} aria-hidden="true" />
              Verified University Directory · 2027 Intakes
            </p>
            <h1 className="mt-3 font-display text-[32px] font-black leading-[1.04] tracking-[-0.025em] text-white sm:text-[42px] lg:text-[46px] [text-wrap:balance]">
              {activeTotalCount} universities {scopeLabel}
              {levelHeadingSuffix},{' '}
              <span className="text-lime">lined up by what they cost.</span>
            </h1>
            <p className="mt-2.5 max-w-[60ch] text-[14.5px] leading-relaxed text-sky-100/80 sm:text-[15.5px]">
              Published annual tuition in local currency with indicative ৳ lakh estimates, QS world rankings, and verified scholarships.
            </p>
          </div>

          {/* Right Controls: Study Level Segmented Pills + Subject Select */}
          <div className="flex flex-col gap-3 lg:items-end">
            <div className="w-full lg:w-auto">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-sky-200/75 lg:text-right">
                Study level
              </span>
              <div
                role="tablist"
                aria-label="Filter by study level"
                className="mt-1.5 inline-flex max-w-full flex-wrap items-center gap-1 rounded-2xl border border-white/15 bg-white/[0.08] p-1 backdrop-blur-sm sm:rounded-full"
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
                      className={`min-h-9 rounded-full px-3.5 text-xs font-bold transition-all ${
                        active
                          ? 'bg-white text-petrol-900 shadow-sm'
                          : 'text-white/85 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
              <p className="mt-1.5 text-[12px] text-sky-100/70 lg:text-right">
                {activeLevelTab.hint}
              </p>
            </div>

            <div className="flex w-full items-center gap-2.5 sm:w-auto">
              <label htmlFor="hero-subject-select" className="shrink-0 text-xs font-semibold text-sky-100/80">
                Subject:
              </label>
              <select
                id="hero-subject-select"
                value={filters.subject}
                onChange={(e) => onSelectSubject(e.target.value)}
                className="h-10 min-w-0 flex-1 rounded-full border border-white/20 bg-white/10 px-4 py-0 pr-8 text-xs font-bold leading-normal text-white outline-none backdrop-blur-sm transition hover:bg-white/15 focus:border-lime sm:w-[240px] sm:flex-none [&>option]:bg-petrol-900 [&>option]:text-white"
              >
                <option value="">Any subject area</option>
                {subjects.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Destination Quick-Switch Strip inside Hero */}
        <div
          aria-label="Filter by destination country"
          className="mt-5 flex items-center gap-1.5 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:flex-wrap sm:overflow-visible sm:pb-0"
        >
          <button
            type="button"
            onClick={() => onSelectCountry('')}
            className={`inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold transition-all ${
              !filters.country
                ? 'bg-lime text-petrol-900 shadow-sm'
                : 'border border-white/15 bg-white/[0.07] text-white/85 hover:bg-white/15'
            }`}
          >
            <span>🌐</span>
            <span>All</span>
            <span className={`rounded-full px-1.5 py-0.5 text-[10.5px] tabular-nums ${!filters.country ? 'bg-petrol-900/15 text-petrol-900' : 'bg-white/10 text-white/80'}`}>
              {destinations.reduce((sum, d) => sum + d.count, 0)}
            </span>
          </button>
          {destinations.map((dest) => {
            const active = filters.country.toLowerCase() === dest.name.toLowerCase();
            return (
              <button
                key={dest.name}
                type="button"
                onClick={() => onSelectCountry(dest.name)}
                className={`inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold transition-all ${
                  active
                    ? 'bg-lime text-petrol-900 shadow-sm'
                    : 'border border-white/15 bg-white/[0.07] text-white/85 hover:bg-white/15'
                }`}
              >
                <span>{dest.flag || '🏛️'}</span>
                <span>{dest.name}</span>
                <span className={`rounded-full px-1.5 py-0.5 text-[10.5px] tabular-nums ${active ? 'bg-petrol-900/15 text-petrol-900' : 'bg-white/10 text-white/80'}`}>
                  {dest.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Interactive Logo-Stack Budget Histogram */}
        <div className="relative mt-6 rounded-[24px] border border-white/12 bg-[#061626]/55 p-4 shadow-inner backdrop-blur-sm sm:p-5">
          {/* Legend & Hover Preview Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2 text-sky-100/80">
              <span className="font-bold text-white">Annual tuition map</span>
              <span className="hidden text-white/35 sm:inline">·</span>
              <span className="text-sky-100/70">Click any column or slide below to cap your budget</span>
            </div>

            {top200InScope.length > 0 && (
              <div className="inline-flex items-center gap-2 text-[11.5px] font-semibold text-[#fcd34d]">
                <span className="inline-block size-3 rounded-[3px] bg-white ring-2 ring-[#fbbf24]" aria-hidden="true" />
                <span>
                  World Top 200 ({top200InScope.length}
                  {top200InScope.length <= 5
                    ? `: ${top200InScope
                        .slice(0, 4)
                        .map((e) => `${tileInitials(e.university)} #${formatRankPill(e.ranking)?.numericRank}`)
                        .join(', ')}`
                    : ' shown in gold'}
                  )
                </span>
              </div>
            )}
          </div>

          {/* Floating Tooltip Bar (stable height, zero layout jump) */}
          <div className="mt-2 min-h-[30px]">
            {hovered ? (
              <div className="inline-flex flex-wrap items-center gap-2 rounded-full bg-white px-3.5 py-1 text-xs font-bold text-petrol-900 shadow-lg">
                <span>{hovered.university.name}</span>
                {formatRankPill(hovered.ranking) && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#fbbf24] px-2 py-0.5 text-[10.5px] font-extrabold text-[#3d2000]">
                    <Trophy size={10} /> {formatRankPill(hovered.ranking)?.label}
                  </span>
                )}
                {hovered.parsedTuition && (
                  <span className="tabular-nums text-petrol-700">
                    {hovered.parsedTuition.fromLabel} ({hovered.parsedTuition.bdtApproxLabel})
                  </span>
                )}
                <span className="text-slate-400">· Click logo to open profile</span>
              </div>
            ) : (
              <p className="py-1 text-xs text-sky-200/70">
                {medianSummary ? (
                  <>
                    Half of {medianSummary.count} fee-verified universities here cost{' '}
                    <strong className="font-bold text-white">
                      {medianSummary.nativeLabel ? `${medianSummary.nativeLabel} (${medianSummary.bdtLabel})` : `${medianSummary.bdtLabel} / yr`}
                    </strong>{' '}
                    or less. Hover any university logo to inspect its fee.
                  </>
                ) : (
                  'Hover any university logo to inspect its annual tuition, or click to view full profile.'
                )}
              </p>
            )}
          </div>

          {/* 7-Column Stacked Logo Grid */}
          <div className="mt-3 grid grid-cols-7 items-end gap-1.5 sm:gap-2.5">
            {brackets.map((bracket, colIndex) => {
              const colEntries = columns[colIndex] || [];
              const activeInCol = colEntries.filter((e) => e.matchesCurrentFilters && e.matchesBudget).length;
              const withinSlider = colIndex <= sliderValue;
              const visibleTiles = colEntries.slice(0, MAX_TILES_PER_COLUMN);
              const overflowCount = Math.max(0, colEntries.length - MAX_TILES_PER_COLUMN);

              return (
                <div
                  key={bracket.id}
                  onClick={() =>
                    onSelectMaxBracket(maxBracketIndex === colIndex ? null : colIndex)
                  }
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectMaxBracket(maxBracketIndex === colIndex ? null : colIndex);
                    }
                  }}
                  aria-label={`Set budget ceiling to ${bracket.label} (${activeInCol} matching universities)`}
                  className={`group/col flex min-h-[138px] cursor-pointer flex-col items-center justify-end rounded-xl px-1 pb-2 pt-2 transition-all sm:min-h-[172px] sm:px-1.5 ${
                    withinSlider
                      ? 'bg-white/[0.04] hover:bg-white/[0.09]'
                      : 'bg-transparent opacity-45 hover:opacity-75'
                  } ${maxBracketIndex === colIndex ? 'ring-1 ring-[#fbbf24]/80 bg-white/[0.09]' : ''}`}
                >
                  {/* Bucket Count Badge */}
                  <span
                    className={`mb-2 text-[11px] font-extrabold tabular-nums ${
                      activeInCol > 0 ? 'text-white' : 'text-white/35'
                    }`}
                  >
                    {activeInCol}
                  </span>

                  {/* Overflow Badge for tall buckets */}
                  {overflowCount > 0 && (
                    <span className="mb-1 rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold tabular-nums text-sky-100">
                      +{overflowCount}
                    </span>
                  )}

                  {/* Bottom-up Stacked Logo Tiles */}
                  <div
                    className="flex flex-wrap-reverse justify-center gap-1"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {visibleTiles.map((entry) => (
                      <HistogramLogoTile
                        key={entry.university.id}
                        entry={entry}
                        onHover={setHovered}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Interactive Budget Slider Track */}
          <div className="mt-3 px-1">
            <div className="relative flex h-7 items-center">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#fbbf24] to-lime transition-all duration-150"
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
                aria-label="Maximum annual tuition budget"
                className="absolute inset-0 h-7 w-full cursor-pointer appearance-none bg-transparent [&::-moz-range-thumb]:size-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-petrol-900 [&::-moz-range-thumb]:bg-[#fbbf24] [&::-moz-range-thumb]:shadow-md [&::-webkit-slider-thumb]:size-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-petrol-900 [&::-webkit-slider-thumb]:bg-[#fbbf24] [&::-webkit-slider-thumb]:shadow-md"
              />
            </div>

            {/* Dual-Line Axis Labels */}
            <div className="mt-1 grid grid-cols-7 gap-1 text-center">
              {brackets.map((bracket, idx) => {
                const active = idx <= sliderValue;
                return (
                  <button
                    key={bracket.id}
                    type="button"
                    onClick={() => onSelectMaxBracket(idx >= brackets.length - 1 ? null : idx)}
                    className={`rounded-md py-0.5 transition-colors ${
                      active ? 'text-white' : 'text-white/40 hover:text-white/75'
                    }`}
                  >
                    <span className="block text-[10.5px] font-bold leading-tight tabular-nums sm:text-[11.5px]">
                      {bracket.shortLabel}
                    </span>
                    <span className="hidden text-[10px] leading-tight text-sky-200/70 md:block">
                      {bracket.subLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Budget Status Strip */}
          {maxBracketIndex !== null && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2.5 text-xs">
              <span className="text-sky-100">
                Budget cap active:{' '}
                <strong className="font-bold text-[#fcd34d]">
                  Up to {brackets[maxBracketIndex]?.label}
                </strong>{' '}
                · Showing <strong className="text-white">{matchingCount}</strong> matching{' '}
                {matchingCount === 1 ? 'university' : 'universities'}
              </span>
              <button
                type="button"
                onClick={() => onSelectMaxBracket(null)}
                className="inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold text-white hover:bg-white/20"
              >
                <RotateCcw size={11} aria-hidden="true" /> Show all budgets
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
