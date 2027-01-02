'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ChevronDown,
  HandCoins,
  Loader2,
  ReceiptText,
  RotateCcw,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import type { SessionUser } from '@/lib/b2b-portal/auth';
import { PortalShell } from '@/components/portal/PortalShell';
import { QUICK_FILTER_CHIPS, type CriterionEvaluation } from '@/lib/b2b-portal/eligibility';
import {
  formatCommissionAmount,
  formatDualRange,
  formatUsd,
  type CurrencyConfig,
} from '@/lib/b2b-portal/currency';

interface MatchedProgram {
  id: string;
  name: string;
  level: string;
  languages: string[];
  intakes: string[];
  duration: string | null;
  tuitionMinLocal: number | null;
  tuitionMaxLocal: number | null;
  applicationFeeLocal: number | null;
  offerTatDays: number | null;
  hasScholarship: boolean;
  cscaRequired: boolean;
  commercialModel: string;
  b2bServiceFeeUsd: number | null;
  b2bCommissionType?: string | null;
  b2bCommissionValue: number | null;
  university: {
    id: string;
    slug: string;
    name: string;
    city: string;
    logo: string | null;
    isCscDesignated: boolean;
  };
  verdict: 'QUALIFIES' | 'NEAR_MISS' | 'NOT_ELIGIBLE';
  criteria: CriterionEvaluation[];
}

export function PortalCourseFinderClient({
  user,
  cities,
  levels,
}: {
  user: SessionUser;
  cities: string[];
  levels: string[];
}) {
  // Student profile inputs (QE Group style — blank = reported, never guessed)
  const [lastAcademicLevel, setLastAcademicLevel] = useState('');
  const [academicPercent, setAcademicPercent] = useState('');
  const [studyGapYears, setStudyGapYears] = useState('');
  const [passportValidityMonths, setPassportValidityMonths] = useState('');
  const [age, setAge] = useState('');
  const [englishTest, setEnglishTest] = useState('');
  const [englishOverall, setEnglishOverall] = useState('');
  const [showBands, setShowBands] = useState(false);
  const [reading, setReading] = useState('');
  const [writing, setWriting] = useState('');
  const [listening, setListening] = useState('');
  const [speaking, setSpeaking] = useState('');
  const [hskLevel, setHskLevel] = useState('');

  // Program filters + 12 CourseFinder Quick Filter Chips
  const [showMore, setShowMore] = useState(false);
  const [q, setQ] = useState('');
  const [level, setLevel] = useState('');
  const [city, setCity] = useState('');
  const [maxFeeUsd, setMaxFeeUsd] = useState('');
  const [quickFilters, setQuickFilters] = useState<string[]>(['ENGLISH_TAUGHT']);
  const [verdict, setVerdict] = useState<'' | 'QUALIFIES' | 'NEAR_MISS' | 'NOT_ELIGIBLE'>('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<MatchedProgram[]>([]);
  const [counts, setCounts] = useState({ QUALIFIES: 0, NEAR_MISS: 0, NOT_ELIGIBLE: 0 });
  const [considered, setConsidered] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [currency, setCurrency] = useState<CurrencyConfig>({
    currencyCode: 'CNY',
    currencySymbol: '¥',
    localPerUsd: 7.25,
  });

  const runSearch = useCallback(
    async (targetPage = page, targetVerdict = verdict) => {
      setLoading(true);
      try {
        const res = await fetch('/api/portal/course-finder', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            destination: 'china',
            lastAcademicLevel,
            academicPercent: academicPercent === '' ? null : Number(academicPercent),
            studyGapYears: studyGapYears === '' ? null : Number(studyGapYears),
            passportValidityMonths:
              passportValidityMonths === '' ? null : Number(passportValidityMonths),
            age: age === '' ? null : Number(age),
            englishTest,
            englishOverall: englishOverall === '' ? null : Number(englishOverall),
            englishBands: showBands
              ? {
                  reading: reading === '' ? null : Number(reading),
                  writing: writing === '' ? null : Number(writing),
                  listening: listening === '' ? null : Number(listening),
                  speaking: speaking === '' ? null : Number(speaking),
                }
              : undefined,
            hskLevel,
            q,
            level,
            city,
            maxFeeUsd: maxFeeUsd === '' ? null : Number(maxFeeUsd),
            quickFilters,
            verdict: targetVerdict,
            page: targetPage,
            limit: 20,
          }),
        });
        if (!res.ok) return;
        const data = await res.json();
        setItems(data.items || []);
        setCounts(data.counts || { QUALIFIES: 0, NEAR_MISS: 0, NOT_ELIGIBLE: 0 });
        setConsidered(data.considered || 0);
        setTotalPages(data.totalPages || 1);
        if (data.destination) setCurrency(data.destination);
      } finally {
        setLoading(false);
      }
    },
    [
      lastAcademicLevel,
      academicPercent,
      studyGapYears,
      passportValidityMonths,
      age,
      englishTest,
      englishOverall,
      showBands,
      reading,
      writing,
      listening,
      speaking,
      hskLevel,
      q,
      level,
      city,
      maxFeeUsd,
      quickFilters,
      verdict,
      page,
    ]
  );

  useEffect(() => {
    const t = setTimeout(() => {
      void runSearch(page, verdict);
    }, 0);
    return () => clearTimeout(t);
  }, [page, verdict, quickFilters]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleQuickFilter = (id: string) => {
    setPage(1);
    setQuickFilters((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const resetAll = () => {
    setLastAcademicLevel('');
    setAcademicPercent('');
    setStudyGapYears('');
    setPassportValidityMonths('');
    setAge('');
    setEnglishTest('');
    setEnglishOverall('');
    setReading('');
    setWriting('');
    setListening('');
    setSpeaking('');
    setHskLevel('');
    setQ('');
    setLevel('');
    setCity('');
    setMaxFeeUsd('');
    setQuickFilters([]);
    setVerdict('');
    setPage(1);
  };

  const statusTone = (status: CriterionEvaluation['status']) => {
    switch (status) {
      case 'MEETS':
        return 'border-jade-600/30 bg-jade-50 text-jade-700';
      case 'JUST_SHORT':
        return 'border-amberx-500/40 bg-amberx-50 text-amberx-600';
      case 'DOES_NOT_MEET':
        return 'border-red-300 bg-red-50 text-red-700';
      default:
        return 'border-rule bg-surface-subtle text-ink-mute';
    }
  };

  return (
    <PortalShell user={user}>
      <div className="space-y-5">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <span className="rounded bg-jade-50 px-2 py-0.5 text-[10px] font-extrabold uppercase text-jade-700">
              Eligibility Matcher
            </span>
            <h1 className="mt-1 font-display text-2xl font-extrabold text-brand-950">
              Program Matcher — Match Student Profile to Verified Programs
            </h1>
            <p className="mt-0.5 text-xs text-ink-soft">
              Shows which Chinese university programs a student qualifies for — and the ones they
              nearly qualify for. Leave anything unknown blank; it is reported honestly, never
              guessed.
            </p>
          </div>
          <Link href="/portal/university-matrix" className="btn-outline py-2 text-xs">
            View Full Entry Matrix →
          </Link>
        </div>

        {/* Eligibility Form Card (QE Group Pattern) */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            void runSearch(1, verdict);
          }}
          className="card space-y-4 p-5"
        >
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <div>
              <label className="label-text">Last Academic Level</label>
              <select
                value={lastAcademicLevel}
                onChange={(e) => setLastAcademicLevel(e.target.value)}
                className="input-field"
              >
                <option value="">Any</option>
                <option value="HIGH_SCHOOL">High School / 12th</option>
                <option value="DIPLOMA">Diploma / Associate</option>
                <option value="BACHELOR">Bachelor’s Degree</option>
                <option value="MASTER">Master’s Degree</option>
              </select>
            </div>
            <div>
              <label className="label-text">Academic Score (%)</label>
              <input
                type="number"
                min={0}
                max={100}
                value={academicPercent}
                onChange={(e) => setAcademicPercent(e.target.value)}
                placeholder="e.g. 72"
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Study Gap (Years)</label>
              <input
                type="number"
                min={0}
                max={20}
                step="0.5"
                value={studyGapYears}
                onChange={(e) => setStudyGapYears(e.target.value)}
                placeholder="e.g. 1"
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Passport Validity (Mo)</label>
              <input
                type="number"
                min={0}
                max={120}
                value={passportValidityMonths}
                onChange={(e) => setPassportValidityMonths(e.target.value)}
                placeholder="e.g. 24"
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">English Test / MOI</label>
              <select
                value={englishTest}
                onChange={(e) => setEnglishTest(e.target.value)}
                className="input-field"
              >
                <option value="">Any</option>
                <option value="IELTS">IELTS</option>
                <option value="TOEFL">TOEFL iBT</option>
                <option value="PTE">PTE Academic</option>
                <option value="DUOLINGO">Duolingo (DET)</option>
                <option value="MOI">MOI Certificate</option>
                <option value="NONE">No English Proof Yet</option>
              </select>
            </div>
            <div>
              <label className="label-text">Overall Score</label>
              <input
                type="number"
                step="0.5"
                value={englishOverall}
                onChange={(e) => setEnglishOverall(e.target.value)}
                placeholder="e.g. 6.0 / 80"
                disabled={!englishTest || englishTest === 'MOI' || englishTest === 'NONE'}
                className="input-field disabled:bg-surface-muted"
              />
            </div>
          </div>

          {showBands && (
            <div className="grid gap-3 rounded-lg border border-rule bg-surface-subtle p-3 sm:grid-cols-4 lg:grid-cols-6">
              <div>
                <label className="label-text">Reading</label>
                <input
                  type="number"
                  step="0.5"
                  value={reading}
                  onChange={(e) => setReading(e.target.value)}
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Writing</label>
                <input
                  type="number"
                  step="0.5"
                  value={writing}
                  onChange={(e) => setWriting(e.target.value)}
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Listening</label>
                <input
                  type="number"
                  step="0.5"
                  value={listening}
                  onChange={(e) => setListening(e.target.value)}
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Speaking</label>
                <input
                  type="number"
                  step="0.5"
                  value={speaking}
                  onChange={(e) => setSpeaking(e.target.value)}
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Student Age</label>
                <input
                  type="number"
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  placeholder="e.g. 20"
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Chinese HSK</label>
                <select
                  value={hskLevel}
                  onChange={(e) => setHskLevel(e.target.value)}
                  className="input-field"
                >
                  <option value="">None / Any</option>
                  <option value="HSK 3">HSK 3</option>
                  <option value="HSK 4">HSK 4</option>
                  <option value="HSK 5">HSK 5</option>
                  <option value="HSK 6">HSK 6</option>
                </select>
              </div>
            </div>
          )}

          {showMore && (
            <div className="grid gap-3 rounded-lg border border-rule bg-surface-subtle p-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="label-text">Program / University Keyword</label>
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="e.g. Software, MBBS, Nanjing..."
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Target Program Level</label>
                <select
                  value={level}
                  onChange={(e) => setLevel(e.target.value)}
                  className="input-field"
                >
                  <option value="">All Levels</option>
                  {levels.map((lv) => (
                    <option key={lv} value={lv}>
                      {lv}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label-text">City in China</label>
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="input-field"
                >
                  <option value="">All Cities</option>
                  {cities.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label-text">Max Annual Tuition (USD)</label>
                <input
                  type="number"
                  value={maxFeeUsd}
                  onChange={(e) => setMaxFeeUsd(e.target.value)}
                  placeholder="e.g. 3500"
                  className="input-field"
                />
              </div>
            </div>
          )}

          {/* CourseFinder.ai Style Quick Filter Chips */}
          <div className="border-t border-rule pt-3">
            <div className="mb-2 text-[10px] font-bold uppercase tracking-wider text-ink-mute">
              Quick Filters
            </div>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_FILTER_CHIPS.map((chip) => {
                const active = quickFilters.includes(chip.id);
                return (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => toggleQuickFilter(chip.id)}
                    className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                      active
                        ? 'border-brand-700 bg-brand-700 text-white'
                        : 'border-rule bg-surface-subtle text-ink-soft hover:border-brand-300'
                    }`}
                  >
                    {chip.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowBands((v) => !v)}
                className="btn-outline py-1.5 text-xs"
              >
                Bands, Age &amp; HSK{' '}
                <ChevronDown className={`h-3.5 w-3.5 transition ${showBands ? 'rotate-180' : ''}`} />
              </button>
              <button
                type="button"
                onClick={() => setShowMore((v) => !v)}
                className="btn-outline py-1.5 text-xs"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" /> More Filters
              </button>
              <button
                type="button"
                onClick={resetAll}
                className="inline-flex items-center gap-1 px-2 text-xs font-semibold text-ink-soft hover:text-brand-700"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset
              </button>
            </div>
            <button type="submit" disabled={loading} className="btn-primary py-2 text-xs">
              {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
              Find Eligible Courses
            </button>
          </div>
        </form>

        {/* Verdict Summary Bar + Legend (QE Group Pattern) */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setVerdict('');
                setPage(1);
              }}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                verdict === ''
                  ? 'bg-brand-900 text-white'
                  : 'border border-rule bg-white text-ink-soft'
              }`}
            >
              All ({considered})
            </button>
            <button
              type="button"
              onClick={() => {
                setVerdict('QUALIFIES');
                setPage(1);
              }}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                verdict === 'QUALIFIES'
                  ? 'bg-jade-600 text-white'
                  : 'border border-jade-600/30 bg-jade-50 text-jade-700'
              }`}
            >
              {counts.QUALIFIES} Qualifies
            </button>
            <button
              type="button"
              onClick={() => {
                setVerdict('NEAR_MISS');
                setPage(1);
              }}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                verdict === 'NEAR_MISS'
                  ? 'bg-amberx-500 text-white'
                  : 'border border-amberx-500/30 bg-amberx-50 text-amberx-600'
              }`}
            >
              {counts.NEAR_MISS} Near Miss
            </button>
            <button
              type="button"
              onClick={() => {
                setVerdict('NOT_ELIGIBLE');
                setPage(1);
              }}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                verdict === 'NOT_ELIGIBLE'
                  ? 'bg-red-600 text-white'
                  : 'border border-red-200 bg-red-50 text-red-700'
              }`}
            >
              {counts.NOT_ELIGIBLE} Not Eligible
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px] text-ink-mute">
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-jade-600" /> Meets
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-amberx-500" /> Just short
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-red-600" /> Does not meet
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-slate-400" /> Not provided
            </span>
          </div>
        </div>

        {/* Results Table */}
        <div className="card overflow-hidden">
          {loading ? (
            <div className="p-10 text-center text-xs text-ink-mute">
              Evaluating verified China programs against student profile...
            </div>
          ) : items.length === 0 ? (
            <div className="p-10 text-center text-sm text-ink-soft">
              No programs matched in this verdict group. Try switching verdict tabs or submitting an{' '}
              <Link href="/portal/enquiries?new=1" className="font-bold text-brand-700 underline">
                Enquiry for Custom Options
              </Link>
              .
            </div>
          ) : (
            <div className="divide-y divide-rule">
              {items.map((p, idx) => {
                const tuition = formatDualRange(
                  p.tuitionMinLocal,
                  p.tuitionMaxLocal,
                  currency,
                  'BOTH',
                  '/yr'
                );
                return (
                  <div
                    key={p.id}
                    className="grid gap-4 p-4 hover:bg-surface-subtle/50 lg:grid-cols-12 lg:items-center"
                  >
                    {/* Program + Uni */}
                    <div className="lg:col-span-4">
                      <div className="flex items-start gap-2.5">
                        <span className="mt-0.5 text-[11px] font-bold text-ink-mute">
                          {(page - 1) * 20 + idx + 1}.
                        </span>
                        <div>
                          <div className="font-display text-sm font-bold text-ink">{p.name}</div>
                          <div className="text-xs font-semibold text-brand-700">
                            {p.university.name} · {p.university.city}
                          </div>
                          <div className="mt-1 flex flex-wrap gap-1.5 text-[11px] text-ink-soft">
                            <span className="rounded bg-brand-50 px-1.5 py-0.5 font-semibold text-brand-800">
                              {p.level}
                            </span>
                            <span>{tuition.primary}</span>
                            {tuition.secondary && (
                              <span className="font-semibold text-jade-700">
                                ({tuition.secondary})
                              </span>
                            )}
                          </div>
                          <div className="mt-1 flex flex-wrap gap-2 text-[10px]">
                            {p.commercialModel === 'COMMISSIONABLE' ? (
                              <span className="inline-flex items-center gap-0.5 font-bold text-jade-700">
                                <HandCoins className="h-3 w-3" /> Commission Eligible
                                {(() => {
                                  const comm = formatCommissionAmount(
                                    p.b2bCommissionValue,
                                    p.b2bCommissionType
                                  );
                                  return comm ? ` (${comm})` : '';
                                })()}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-0.5 font-semibold text-brand-800">
                                <ReceiptText className="h-3 w-3" /> Net Service Fee
                                {p.b2bServiceFeeUsd ? ` (${formatUsd(p.b2bServiceFeeUsd)})` : ''}
                              </span>
                            )}
                            {p.offerTatDays && (
                              <span className="text-ink-mute">Offer TAT: ~{p.offerTatDays}d</span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Verdict Badge */}
                    <div className="lg:col-span-2">
                      <span
                        className={`inline-block rounded-full px-3 py-1 text-[11px] font-extrabold uppercase ${
                          p.verdict === 'QUALIFIES'
                            ? 'bg-jade-100 text-jade-700'
                            : p.verdict === 'NEAR_MISS'
                            ? 'bg-amberx-100 text-amberx-600'
                            : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {p.verdict.replace(/_/g, ' ')}
                      </span>
                    </div>

                    {/* How Student Measures Up */}
                    <div className="flex flex-wrap gap-1.5 lg:col-span-5">
                      {p.criteria.map((c) => (
                        <div
                          key={c.key}
                          className={`rounded-md border px-2 py-1 text-[10px] leading-tight ${statusTone(c.status)}`}
                        >
                          <div className="font-bold">{c.label}</div>
                          <div>
                            Req: {c.requirement} · <span className="font-semibold">{c.studentValue}</span>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Apply CTA */}
                    <div className="text-right lg:col-span-1">
                      <Link
                        href={`/portal/applications?new=1&universityId=${encodeURIComponent(
                          p.university.id
                        )}&programId=${encodeURIComponent(p.id)}`}
                        className="inline-flex items-center gap-1 rounded-md bg-brand-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-brand-800"
                      >
                        Apply <ArrowRight className="h-3 w-3" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-rule px-4 py-3 text-xs">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="btn-outline py-1.5 text-xs disabled:opacity-40"
              >
                Previous
              </button>
              <span className="font-semibold text-ink-soft">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="btn-outline py-1.5 text-xs disabled:opacity-40"
              >
                Next
              </button>
            </div>
          )}
        </div>
      </div>
    </PortalShell>
  );
}
