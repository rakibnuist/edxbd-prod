'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Check, Plus, Trophy } from 'lucide-react';
import type { DirectoryUniversity } from '@/lib/university-directory';
import {
  formatRankPill,
  getVerifiedCampusImage,
  type ParsedAnnualTuition,
} from '@/lib/university-cost-brackets';

export type UniversityCardRow = {
  university: DirectoryUniversity;
  tuition: string;
  showTuition: boolean;
  parsedTuition: ParsedAnnualTuition | null;
  intake: string[];
  ranking?: { publisher: string; rank: string; scope: string };
  awardValue: string;
  levels: string[];
  englishTaught: boolean;
  cscaFree?: boolean;
  relationship?: string;
};

type Props = {
  row: UniversityCardRow;
  flag: string;
  selectedForCompare: boolean;
  onToggleCompare: (slug: string) => void;
  onProfileClick: (university: DirectoryUniversity) => void;
};

function shortInitials(university: DirectoryUniversity): string {
  return (
    university.aliases.find((alias) => /^[A-Z]{2,7}$/.test(alias)) ||
    university.name
      .split(/\s+/)
      .map((word) => word.replace(/[^A-Za-z0-9]/g, ''))
      .filter((word) => word.length > 0 && !/^(of|and|the|in|for|at)$/i.test(word))
      .map((word) => word[0])
      .join('')
      .slice(0, 5)
      .toUpperCase()
  );
}

function cardToneClasses(country: string): string {
  const c = country.toLowerCase();
  if (c === 'malaysia') {
    return 'from-[#072133] via-[#0c3c54] to-[#135c6b]';
  }
  if (c === 'china') {
    return 'from-[#071c2e] via-[#0d3556] to-[#164f7c]';
  }
  if (c === 'united kingdom' || c === 'uk') {
    return 'from-[#091c34] via-[#13325c] to-[#1d4c80]';
  }
  return 'from-[#081f33] via-[#103859] to-[#19537d]';
}

function compactScholarshipNote(value: string): string {
  if (!value) return '';
  if (/100%|full tuition|fully funded/i.test(value)) return 'Up to 100% tuition waiver';
  if (/tuition\s*&\s*accommodation/i.test(value)) return 'Tuition + hostel scholarship';
  if (value.length > 34) return `${value.slice(0, 32).trim()}…`;
  return value;
}

export default function UniversityPortraitCard({
  row,
  flag,
  selectedForCompare,
  onToggleCompare,
  onProfileClick,
}: Props) {
  const { university, parsedTuition, ranking, awardValue, englishTaught, cscaFree } = row;
  const [logoFailed, setLogoFailed] = useState(false);

  const campusImage = getVerifiedCampusImage(university.slug);
  const rankPill = formatRankPill(ranking);
  const isMalaysia = university.country.toLowerCase() === 'malaysia';
  const isChina = university.country.toLowerCase() === 'china';

  const priceCapsule = parsedTuition
    ? parsedTuition.fromLabel
    : row.showTuition
      ? row.tuition
      : 'View program fees';

  const trustBits: string[] = [];
  if (parsedTuition) {
    trustBits.push(parsedTuition.bdtApproxLabel.replace(' / yr', '/yr'));
  }
  const shortAward = compactScholarshipNote(awardValue);
  if (shortAward) {
    trustBits.push(shortAward);
  } else if (isMalaysia) {
    trustBits.push('BDT 0 service fee');
  } else if (isChina) {
    trustBits.push(cscaFree ? 'No CSCA required' : 'BDT 0 pre-visa');
  } else if (englishTaught) {
    trustBits.push('English-taught');
  } else if (row.intake.length) {
    trustBits.push(`${row.intake.slice(0, 2).join(' / ')} intake`);
  }

  const locationLine = university.city
    ? `${university.city}, ${university.country}`
    : university.country;

  return (
    <article
      aria-label={university.name}
      className={`group relative isolate flex aspect-[4/4.85] w-full flex-col justify-between overflow-hidden rounded-[24px] bg-gradient-to-br ${cardToneClasses(
        university.country,
      )} shadow-[0_10px_28px_-16px_rgba(7,28,46,0.45)] ring-1 ring-slate-900/10 transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_24px_46px_-18px_rgba(7,28,46,0.62)]`}
    >
      {/* Background: Verified Campus Photo OR Subtle Brand Light Sweep */}
      {campusImage ? (
        <>
          <Image
            src={campusImage.src}
            alt={campusImage.alt}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
            className="object-cover object-[50%_38%] transition-transform duration-500 ease-out group-hover:scale-105"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#071c2e]/15 via-[#071c2e]/60 to-[#071c2e]/95"
          />
        </>
      ) : (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_85%_12%,rgba(159,232,112,0.14),transparent_48%),radial-gradient(circle_at_15%_90%,rgba(102,181,224,0.14),transparent_52%)]"
        />
      )}

      {/* Top Row: Compact Logo (photo mode) or Compare Toggle + Gold QS Rank Pill */}
      <div className="relative z-20 flex items-start justify-between gap-2 p-4">
        <div className="flex items-center gap-2">
          {campusImage && (
            <span className="flex h-[52px] w-[92px] shrink-0 items-center justify-center overflow-hidden rounded-[14px] bg-white px-2.5 py-1.5 shadow-md">
              {university.logo && !logoFailed ? (
                <Image
                  src={university.logo}
                  alt={`${university.name} official logo`}
                  width={76}
                  height={40}
                  unoptimized
                  onError={() => setLogoFailed(true)}
                  className="max-h-full max-w-full object-contain"
                />
              ) : (
                <span className="text-xs font-black tracking-tight text-petrol-900">
                  {shortInitials(university)}
                </span>
              )}
            </span>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onToggleCompare(university.slug);
            }}
            aria-pressed={selectedForCompare}
            aria-label={
              selectedForCompare
                ? `Remove ${university.name} from comparison`
                : `Add ${university.name} to comparison`
            }
            title={selectedForCompare ? 'Selected for comparison' : 'Compare side by side'}
            className={`grid size-9 shrink-0 place-items-center rounded-full border backdrop-blur-md transition-all ${
              selectedForCompare
                ? 'border-lime bg-lime text-petrol-900 shadow-sm'
                : 'border-white/25 bg-[#071c2e]/45 text-white/90 hover:border-white hover:bg-white hover:text-petrol-900'
            }`}
          >
            {selectedForCompare ? <Check size={15} strokeWidth={2.75} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}
          </button>
        </div>

        {rankPill && (
          <span
            className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1 text-[12px] font-extrabold leading-none tracking-tight shadow-sm ${
              rankPill.isWorld
                ? 'bg-[#fbbf24] text-[#3d2000]'
                : 'border border-white/25 bg-white/15 text-white backdrop-blur-md'
            }`}
            title={`${ranking?.publisher || ''} rank #${ranking?.rank || ''}`}
          >
            {rankPill.isTop200 && <Trophy size={11} className="shrink-0" aria-hidden="true" />}
            {rankPill.label}
          </span>
        )}
      </div>

      {/* Centered White Logo Plaque (Photo-less fallback — crisp branded visual focal point) */}
      {!campusImage && (
        <div className="relative z-10 flex flex-1 items-center justify-center px-5 pb-1">
          <div className="flex h-[88px] w-[74%] max-w-[192px] items-center justify-center overflow-hidden rounded-2xl bg-white px-4 py-3 shadow-[0_14px_32px_-12px_rgba(0,0,0,0.48)] transition-transform duration-300 group-hover:scale-[1.04]">
            {university.logo && !logoFailed ? (
              <Image
                src={university.logo}
                alt={`${university.name} official logo`}
                width={156}
                height={66}
                unoptimized
                onError={() => setLogoFailed(true)}
                className="max-h-full max-w-full object-contain"
              />
            ) : (
              <span className="font-display text-2xl font-black tracking-tight text-petrol-800">
                {shortInitials(university)}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Bottom Content Stack */}
      <div className="relative z-10 mt-auto px-4 pb-4 pt-3">
        <h3 className="font-display text-[17.5px] font-bold leading-[1.22] tracking-[-0.01em] text-white line-clamp-2 [text-wrap:balance]">
          <Link
            href={`/universities/${university.slug}`}
            onClick={() => onProfileClick(university)}
            className="after:absolute after:inset-0 after:z-10 focus-visible:outline-none focus-visible:underline"
          >
            {university.name}
          </Link>
        </h3>

        <p className="mt-1 flex items-center gap-1.5 truncate text-[13.5px] font-medium text-sky-100/85">
          <span aria-hidden="true" className="text-[13px]">{flag}</span>
          <span className="truncate">{locationLine}</span>
        </p>

        {/* High-Contrast White Tuition Pill */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="inline-flex max-w-full items-center truncate rounded-full bg-white px-3.5 py-1.5 text-[13.5px] font-extrabold tabular-nums tracking-[-0.01em] text-petrol-900 shadow-sm">
            {priceCapsule}
          </span>
        </div>

        {/* Honest 1-Line BDT / Scholarship / Fee Trust Note */}
        <p className="mt-2 truncate text-[12.5px] font-medium text-sky-100/80">
          {trustBits.length > 0
            ? trustBits.join(' · ')
            : `${row.levels.slice(0, 2).join(', ') || 'Degree programs'} · Official record`}
        </p>
      </div>
    </article>
  );
}
