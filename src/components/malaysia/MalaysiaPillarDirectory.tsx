'use client';

import { useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Award, ExternalLink, MapPin, Search, Sparkles } from 'lucide-react';

export type MalaysiaPillarUniCard = {
  slug: string;
  name: string;
  city: string;
  area: string;
  kind: 'Public' | 'Private' | 'College';
  kindLabel: string;
  qsRankNumber: number | null;
  qsRankDisplay: string | null;
  tuition: string;
  bachelorStart?: string;
  bachelorFull?: string;
  levels: string[];
  subjects: string[];
  hasScholarship: boolean;
  logo: string;
};

type FilterTab = 'all' | 'Public' | 'Private' | 'College' | 'qs' | 'scholarship';

export default function MalaysiaPillarDirectory({
  universities,
}: {
  universities: MalaysiaPillarUniCard[];
}) {
  const [tab, setTab] = useState<FilterTab>('all');
  const [query, setQuery] = useState('');
  const [showAll, setShowAll] = useState(false);

  const counts = useMemo(
    () => ({
      all: universities.length,
      Public: universities.filter((u) => u.kind === 'Public').length,
      Private: universities.filter((u) => u.kind === 'Private').length,
      College: universities.filter((u) => u.kind === 'College').length,
      qs: universities.filter((u) => u.qsRankNumber !== null).length,
      scholarship: universities.filter((u) => u.hasScholarship).length,
    }),
    [universities],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return universities.filter((u) => {
      if (tab === 'Public' && u.kind !== 'Public') return false;
      if (tab === 'Private' && u.kind !== 'Private') return false;
      if (tab === 'College' && u.kind !== 'College') return false;
      if (tab === 'qs' && u.qsRankNumber === null) return false;
      if (tab === 'scholarship' && !u.hasScholarship) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.city.toLowerCase().includes(q) ||
        u.area.toLowerCase().includes(q) ||
        u.subjects.some((s) => s.toLowerCase().includes(q)) ||
        u.levels.some((l) => l.toLowerCase().includes(q))
      );
    });
  }, [universities, tab, query]);

  const visible = showAll || query.trim().length > 0 || tab !== 'all' ? filtered : filtered.slice(0, 18);
  const hiddenCount = filtered.length - visible.length;

  return (
    <div>
      {/* Clean Filter & Search Controls */}
      <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-rule bg-canvas-soft/60 p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter Malaysian universities">
          {(
            [
              ['all', `All ${counts.all}`],
              ['qs', `QS Ranked (${counts.qs})`],
              ['Public', `Public (${counts.Public})`],
              ['Private', `Private (${counts.Private})`],
              ['College', `Colleges (${counts.College})`],
              ['scholarship', `Scholarships (${counts.scholarship})`],
            ] as [FilterTab, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`min-h-[36px] rounded-full px-3.5 text-xs font-bold transition ${
                tab === id
                  ? 'bg-[#061c2e] text-[#9fe870] shadow-xs'
                  : 'border border-rule bg-white text-petrol-800 hover:border-petrol-800/40'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <label className="relative block w-full lg:w-72">
          <span className="sr-only">Search Malaysian universities by name, city, or subject</span>
          <Search
            size={15}
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search UM, Taylor’s, Penang, IT…"
            className="h-10 w-full rounded-full border border-rule bg-white pl-9 pr-4 text-xs font-medium text-petrol-800 outline-none transition placeholder:text-slate-400 focus:border-[#0b7a53] focus:ring-2 focus:ring-[#0b7a53]/15"
          />
        </label>
      </div>

      {/* University Cards Grid */}
      {visible.length === 0 ? (
        <div className="rounded-2xl border border-rule bg-white p-8 text-center text-sm text-slate-600">
          No Malaysian universities matched &ldquo;{query}&rdquo;. Try clearing the search or switching tabs.
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {visible.map((uni) => (
            <article
              key={uni.slug}
              className="flex flex-col justify-between rounded-3xl border border-rule bg-white p-5 shadow-xs transition hover:-translate-y-0.5 hover:border-[#0b7a53]/40 hover:shadow-md"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="relative size-14 shrink-0 overflow-hidden rounded-2xl border border-rule bg-white p-1.5">
                    <Image
                      src={uni.logo}
                      alt={`${uni.name} logo`}
                      fill
                      unoptimized
                      sizes="56px"
                      className="object-contain p-1"
                    />
                  </div>
                  <div className="flex flex-wrap justify-end gap-1.5">
                    {uni.qsRankDisplay ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#061c2e] px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#9fe870]">
                        <Award size={11} aria-hidden="true" />
                        QS #{uni.qsRankDisplay}
                      </span>
                    ) : null}
                    <span className="rounded-full bg-canvas-soft px-2.5 py-0.5 text-[10.5px] font-bold text-petrol-800">
                      {uni.kind}
                    </span>
                    {uni.hasScholarship ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2 py-0.5 text-[10px] font-bold text-[#0b7a53]">
                        <Sparkles size={10} aria-hidden="true" />
                        Scholarship
                      </span>
                    ) : null}
                  </div>
                </div>

                <h3 className="mt-3.5 text-[15.5px] font-extrabold leading-snug text-petrol-800">
                  <Link href={`/universities/${uni.slug}`} className="hover:text-[#0b7a53] hover:underline">
                    {uni.name}
                  </Link>
                </h3>
                <p className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                  <MapPin size={12} className="shrink-0 text-[#0b7a53]" aria-hidden="true" />
                  {uni.city} · {uni.area}
                </p>

                <div className="mt-3 rounded-xl border border-slate-200/80 bg-canvas-soft/70 px-3 py-2">
                  <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
                    Annual Tuition Est.
                  </p>
                  <p className="mt-0.5 text-xs font-extrabold tabular-nums text-petrol-800">{uni.tuition}</p>
                  {uni.bachelorStart && uni.bachelorFull ? (
                    <p className="mt-0.5 text-[11px] text-slate-600">
                      Bachelor start: <strong>{uni.bachelorStart}</strong> · Full: {uni.bachelorFull}
                    </p>
                  ) : null}
                </div>

                <div className="mt-3 flex flex-wrap gap-1">
                  {uni.levels.map((lvl) => (
                    <span
                      key={lvl}
                      className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700"
                    >
                      {lvl}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-rule pt-3">
                <Link
                  href={`/universities/${uni.slug}`}
                  className="inline-flex items-center gap-1 text-xs font-extrabold text-petrol-800 hover:text-[#0b7a53]"
                >
                  Fees &amp; Courses
                  <ArrowRight size={13} aria-hidden="true" />
                </Link>
                <a
                  href="#check-eligibility"
                  className="text-xs font-bold text-[#0b7a53] hover:underline"
                >
                  Free ClearCost
                </a>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Expand All 60 + Link to Full Interactive Finder */}
      <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
        {hiddenCount > 0 ? (
          <button
            type="button"
            onClick={() => setShowAll(true)}
            className="ed-btn ed-btn-signal min-h-[46px] px-6 text-xs font-extrabold"
          >
            Show All {filtered.length} Active Malaysian Universities (+{hiddenCount} more)
          </button>
        ) : null}
        <Link
          href="/universities?country=Malaysia"
          className="ed-btn ed-btn-outline min-h-[46px] px-6 text-xs font-extrabold"
        >
          Open Interactive Malaysia Fee &amp; Subject Finder
          <ExternalLink size={14} aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
