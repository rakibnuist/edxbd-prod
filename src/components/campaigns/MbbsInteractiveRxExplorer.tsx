'use client';

import { useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  Award,
  BadgeCheck,
  Bookmark,
  BookmarkCheck,
  ExternalLink,
  Hospital,
  MapPin,
  Plane,
  Search,
  SlidersHorizontal,
  Sparkles,
  Stethoscope,
  X,
} from 'lucide-react';
import { MOE_MBBS_UNIVERSITIES, type MoeMbbsUniversityRecord } from '@/data/bangladeshVsChinaMbbs';
import { MBBS_CNY_TO_BDT_ESTIMATE, MOE_45_LOGO_MAP } from '@/data/mbbsCampaign2027';

type VibePreset = 'all' | 'budget' | 'closest' | 'elite' | 'scholarship' | 'bd_intern';
type SortKey = 'tuition_asc' | 'moe_no' | 'scholarship';
type CurrencyMode = 'BDT' | 'CNY';
type DormMode = 'twin' | 'single';

const CLOSEST_PROVINCES = new Set(['Yunnan', 'Guangxi', 'Guangdong', 'Fujian', 'Sichuan', 'Chongqing']);

const VIBE_PRESETS: { key: VibePreset; label: string; hint: string }[] = [
  { key: 'all', label: 'All 45 MOE', hint: 'Every authorized school' },
  { key: 'budget', label: 'Lowest Tuition (≤28k)', hint: 'CNY 24k–28k/yr' },
  { key: 'closest', label: 'Closest to Dhaka', hint: 'Yunnan · South/SW China' },
  { key: 'elite', label: 'C9 / 985 / 211 Elite', hint: 'Top national research tiers' },
  { key: 'scholarship', label: 'High Scholarships', hint: 'Strong Year-1 grants' },
  { key: 'bd_intern', label: 'BD Internship OK', hint: 'Approved BD hospital option' },
];

function fmtMoney(cny: number, mode: CurrencyMode): string {
  if (mode === 'CNY') return `CNY ${Math.round(cny).toLocaleString('en-US')}`;
  return `BDT ${((cny * MBBS_CNY_TO_BDT_ESTIMATE) / 100000).toFixed(2)}L`;
}

function fmtLakhShort(cny: number): string {
  return `≈ BDT ${((cny * MBBS_CNY_TO_BDT_ESTIMATE) / 100000).toFixed(1)} Lakh`;
}

function getLogo(slug: string): string {
  return MOE_45_LOGO_MAP[slug] || '/images/universities/medical-logos/wenzhou-medical-university.svg';
}

export default function MbbsInteractiveRxExplorer({
  onSelectForForm,
}: {
  onSelectForForm: (payload: { name: string; note: string; budgetTier?: string }) => void;
}) {
  const [preset, setPreset] = useState<VibePreset>('all');
  const [query, setQuery] = useState('');
  const [maxTuition, setMaxTuition] = useState<number>(75000);
  const [sortBy, setSortBy] = useState<SortKey>('tuition_asc');
  const [currency, setCurrency] = useState<CurrencyMode>('BDT');
  const [dormMode, setDormMode] = useState<DormMode>('twin');
  const [activeSlug, setActiveSlug] = useState<string>('wenzhou-medical-university');
  const [pinnedSlugs, setPinnedSlugs] = useState<string[]>(['wenzhou-medical-university', 'ctgu']);

  const filteredList = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = MOE_MBBS_UNIVERSITIES.filter(uni => {
      if (uni.tuitionRmb > maxTuition) return false;
      if (preset === 'budget' && uni.tuitionRmb > 28000) return false;
      if (preset === 'closest' && !CLOSEST_PROVINCES.has(uni.province)) return false;
      if (preset === 'elite' && uni.tierGroup !== 'C9 / 985 / 211') return false;
      if (preset === 'scholarship' && uni.scholarshipLevel !== 'High') return false;
      if (preset === 'bd_intern' && !/bd hospital/i.test(uni.internshipPolicy)) return false;
      if (q) {
        const hay = `${uni.name} ${uni.chineseName} ${uni.city} ${uni.province} ${uni.tier} ${uni.scholarshipDetail}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    if (sortBy === 'tuition_asc') {
      sorted.sort((a, b) => a.tuitionRmb - b.tuitionRmb || a.no - b.no);
    } else if (sortBy === 'scholarship') {
      const rank = { High: 0, Moderate: 1, Low: 2 };
      sorted.sort((a, b) => rank[a.scholarshipLevel] - rank[b.scholarshipLevel] || a.tuitionRmb - b.tuitionRmb);
    } else {
      sorted.sort((a, b) => a.no - b.no);
    }
    return sorted;
  }, [preset, query, maxTuition, sortBy]);

  const activeUni: MoeMbbsUniversityRecord =
    filteredList.find(u => u.slug === activeSlug) ??
    filteredList[0] ??
    MOE_MBBS_UNIVERSITIES.find(u => u.slug === activeSlug) ??
    MOE_MBBS_UNIVERSITIES[23];

  const pinnedUnis = MOE_MBBS_UNIVERSITIES.filter(u => pinnedSlugs.includes(u.slug));
  const isPinned = pinnedSlugs.includes(activeUni.slug);

  const togglePin = (slug: string) => {
    setPinnedSlugs(prev => {
      if (prev.includes(slug)) return prev.filter(item => item !== slug);
      if (prev.length >= 3) return [...prev.slice(1), slug];
      return [...prev, slug];
    });
  };

  const annualDorm = dormMode === 'twin' ? activeUni.hostelRmb : activeUni.hostelRmb + 3500;
  const annualUniTotal = activeUni.tuitionRmb + annualDorm + activeUni.otherFeesRmb;
  const sixYearUniTotal = annualUniTotal * 6;
  const sixYearBdtLakh = (sixYearUniTotal * MBBS_CNY_TO_BDT_ESTIMATE) / 100000;
  const barWidth = Math.min(96, Math.max(28, Math.round((sixYearBdtLakh / 55) * 100)));

  const handleSendSingleUni = (uni: MoeMbbsUniversityRecord) => {
    const dormLabel = dormMode === 'twin' ? 'Twin dorm' : 'Single dorm';
    const sixYr = (uni.tuitionRmb + (dormMode === 'twin' ? uni.hostelRmb : uni.hostelRmb + 3500) + uni.otherFeesRmb) * 6;
    onSelectForForm({
      name: uni.name,
      note: `MOE-45 #${uni.no} · ${uni.city} · CNY ${uni.tuitionRmb.toLocaleString('en-US')}/yr · ${dormLabel} (${fmtLakhShort(sixYr)} 6-yr uni)`,
      budgetTier:
        uni.tuitionRmb <= 28000
          ? 'Budget MOE-45 Tier (CNY 24,000–26,000/yr tuition)'
          : 'Flagship Provincial & 211 Tier (CNY 30,000–35,000/yr)',
    });
  };

  const handleSendShortlist = () => {
    if (pinnedUnis.length === 0) return;
    const names = pinnedUnis.map(u => u.name).join(' / ');
    const minFee = Math.min(...pinnedUnis.map(u => u.tuitionRmb));
    const maxFee = Math.max(...pinnedUnis.map(u => u.tuitionRmb));
    onSelectForForm({
      name: names,
      note: `Custom ${pinnedUnis.length}-Uni MOE-45 Shortlist (CNY ${minFee.toLocaleString('en-US')}–${maxFee.toLocaleString('en-US')}/yr)`,
    });
  };

  const activeLogo = getLogo(activeUni.slug);
  const activeLogoUnoptimized = activeLogo.endsWith('.gif') || activeLogo.endsWith('.svg');

  return (
    <section
      id="universities"
      className="scroll-mt-24 border-b border-slate-200 bg-[#f8fafc] px-4 py-14 sm:px-8 lg:py-16"
    >
      <div className="mx-auto max-w-[1200px]">
        {/* Section Heading */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-[0.14em] text-[#0b7a53]">
              <Stethoscope size={14} aria-hidden="true" />
              Interactive MOE-45 Medical Matchmaker
            </p>
            <h2 className="mt-1.5 font-display text-3xl font-black tracking-tight text-[#0b2b45] sm:text-4xl">
              Explore all 45 MOE medical universities — live fees &amp; instant shortlist.
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Filter by budget, flight distance from Dhaka, elite 985/211 tier, or Bangladesh internship eligibility. Tap any school to inspect its live fee card or pin up to 3 schools to your personal ClearCost Sheet.
            </p>
          </div>

          {/* Live Currency Switcher */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-500">Show fees in:</span>
            <div
              className="inline-flex rounded-xl border border-slate-300 bg-white p-1 text-xs font-extrabold shadow-sm"
              role="group"
              aria-label="Fee currency display"
            >
              {(['BDT', 'CNY'] as const).map(mode => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setCurrency(mode)}
                  className={`min-h-[34px] rounded-lg px-3.5 transition ${
                    currency === mode ? 'bg-[#0b2b45] text-white' : 'text-slate-600 hover:text-[#0b2b45]'
                  }`}
                >
                  {mode === 'BDT' ? 'BDT (Lakh)' : 'CNY (RMB)'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Interactive Clinical Matcher Console */}
        <div className="mt-7 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-md">
          {/* Top Console Filter Bar */}
          <div className="border-b border-slate-200 bg-gradient-to-r from-[#041826] via-[#082c3f] to-[#0a4349] p-5 text-white sm:p-6">
            {/* 6 Creative Vibe Presets */}
            <div className="flex flex-wrap gap-2">
              {VIBE_PRESETS.map(item => {
                const active = preset === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      setPreset(item.key);
                      if (item.key === 'budget') setMaxTuition(28000);
                      else if (maxTuition < 75000 && item.key !== 'all') setMaxTuition(75000);
                    }}
                    className={`min-h-[38px] rounded-xl border px-3.5 py-1.5 text-xs font-extrabold transition ${
                      active
                        ? 'border-emerald-300 bg-emerald-300 text-[#041826] shadow-sm'
                        : 'border-white/20 bg-white/10 text-white/90 hover:border-white/40 hover:bg-white/15'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            {/* Search + Tuition Slider + Sort */}
            <div className="mt-4 grid gap-4 lg:grid-cols-[1.1fr_1.15fr_0.75fr] lg:items-center">
              {/* Instant Search */}
              <div className="relative">
                <Search
                  size={15}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-white/60"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  placeholder="Search city, province, or uni (e.g. Kunming, Wenzhou, 211)..."
                  aria-label="Search 45 MOE medical universities"
                  className="h-11 w-full rounded-xl border border-white/20 bg-white/10 pl-10 pr-4 text-xs font-medium text-white placeholder:text-white/60 outline-none transition focus:border-emerald-300 focus:bg-white/15"
                />
              </div>

              {/* Max Annual Tuition Slider */}
              <div className="rounded-xl border border-white/15 bg-white/[0.07] px-4 py-2.5">
                <div className="flex items-center justify-between gap-2 text-[11.5px]">
                  <label htmlFor="rx-tuition-slider" className="inline-flex items-center gap-1.5 font-bold text-white/85">
                    <SlidersHorizontal size={12} className="text-emerald-300" aria-hidden="true" />
                    Max Tuition:
                  </label>
                  <span className="font-display font-black tabular-nums text-emerald-300">
                    {fmtMoney(maxTuition, currency)}/yr
                  </span>
                </div>
                <input
                  id="rx-tuition-slider"
                  type="range"
                  min={24000}
                  max={75000}
                  step={2000}
                  value={maxTuition}
                  onChange={e => setMaxTuition(Number(e.target.value))}
                  className="mt-1.5 h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-white/25 accent-emerald-300"
                />
              </div>

              {/* Sort + Live Match Badge */}
              <div className="flex items-center justify-between gap-2">
                <select
                  aria-label="Sort matched universities"
                  value={sortBy}
                  onChange={e => setSortBy(e.target.value as SortKey)}
                  className="h-11 flex-1 rounded-xl border border-white/20 bg-[#072638] px-3 text-xs font-bold text-white outline-none focus:border-emerald-300"
                >
                  <option value="tuition_asc">Lowest Tuition First</option>
                  <option value="scholarship">Best Scholarship First</option>
                  <option value="moe_no">MOE List #1 – #45</option>
                </select>
                <span className="shrink-0 rounded-xl border border-emerald-300/35 bg-emerald-400/15 px-3 py-2.5 text-xs font-black tabular-nums text-emerald-200">
                  {filteredList.length}/45
                </span>
              </div>
            </div>
          </div>

          {/* 2-Pane Split Workbench: Left Scrollable Roster + Right Live Clinical Dossier */}
          <div className="grid lg:grid-cols-[0.95fr_1.15fr]">
            {/* Left Pane: Compact Scrollable 45-University Roster */}
            <div className="border-b border-slate-200 bg-slate-50/70 lg:border-b-0 lg:border-r">
              <div className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-2.5 text-[11.5px] font-bold text-slate-500">
                <span>Tap any school to inspect live fees &amp; rules</span>
                {(preset !== 'all' || query || maxTuition < 75000) && (
                  <button
                    type="button"
                    onClick={() => {
                      setPreset('all');
                      setQuery('');
                      setMaxTuition(75000);
                    }}
                    className="text-[#12436b] underline underline-offset-2"
                  >
                    Reset all
                  </button>
                )}
              </div>

              {filteredList.length === 0 ? (
                <div className="p-8 text-center">
                  <p className="text-sm font-bold text-[#0b2b45]">No MOE-45 schools match that filter.</p>
                  <button
                    type="button"
                    onClick={() => {
                      setPreset('all');
                      setQuery('');
                      setMaxTuition(75000);
                    }}
                    className="mt-3 rounded-xl bg-[#0b2b45] px-4 py-2 text-xs font-bold text-white"
                  >
                    Show All 45 MOE Universities
                  </button>
                </div>
              ) : (
                <ul className="max-h-[380px] divide-y divide-slate-200/80 overflow-y-auto lg:max-h-[540px]">
                  {filteredList.map(uni => {
                    const selected = uni.slug === activeUni.slug;
                    const pinned = pinnedSlugs.includes(uni.slug);
                    const logo = getLogo(uni.slug);
                    const unopt = logo.endsWith('.gif') || logo.endsWith('.svg');
                    return (
                      <li key={uni.slug}>
                        <div
                          className={`flex items-center gap-3 px-4 py-3 transition ${
                            selected
                              ? 'bg-[#eef5fb] ring-1 ring-inset ring-[#12436b]/25'
                              : 'bg-white hover:bg-slate-50'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => setActiveSlug(uni.slug)}
                            className="flex min-w-0 flex-1 items-center gap-3 text-left"
                          >
                            <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white p-1">
                              <Image
                                src={logo}
                                alt={`${uni.name} crest`}
                                width={32}
                                height={32}
                                unoptimized={unopt}
                                className="h-7 w-7 object-contain"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-[13.5px] font-extrabold text-[#0b2b45]">{uni.name}</p>
                              <p className="truncate text-[11.5px] text-slate-500">
                                #{uni.no} · {uni.city}, {uni.province}
                                {uni.tierGroup === 'C9 / 985 / 211' ? ' · 985/211' : ''}
                              </p>
                            </div>
                            <div className="shrink-0 text-right">
                              <p className="font-display text-[13.5px] font-black tabular-nums text-[#0b7a53]">
                                {fmtMoney(uni.tuitionRmb, currency)}
                              </p>
                              <p className="text-[10.5px] font-semibold text-slate-400">/yr tuition</p>
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() => togglePin(uni.slug)}
                            aria-label={pinned ? `Remove ${uni.name} from shortlist` : `Pin ${uni.name} to shortlist`}
                            title={pinned ? 'Pinned to shortlist' : 'Pin to shortlist (up to 3)'}
                            className={`grid size-8 shrink-0 place-items-center rounded-lg border transition ${
                              pinned
                                ? 'border-[#0b7a53] bg-[#0b7a53] text-white'
                                : 'border-slate-200 bg-slate-50 text-slate-500 hover:border-[#0b7a53] hover:text-[#0b7a53]'
                            }`}
                          >
                            {pinned ? <BookmarkCheck size={15} /> : <Bookmark size={15} />}
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* Right Pane: Live Interactive University Clinical Dossier */}
            <div className="flex flex-col justify-between p-5 sm:p-7">
              <div>
                {/* Dossier Identity Header */}
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
                      <Image
                        src={activeLogo}
                        alt={`${activeUni.name} official crest`}
                        width={46}
                        height={46}
                        unoptimized={activeLogoUnoptimized}
                        className="h-11 w-11 object-contain"
                      />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2.5 py-0.5 text-[11px] font-extrabold text-green-900">
                          <BadgeCheck size={12} aria-hidden="true" />
                          MOE-45 #{activeUni.no} · WDOMS
                        </span>
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-[#12436b]">
                          {activeUni.tier}
                        </span>
                      </div>
                      <h3 className="mt-1.5 font-display text-2xl font-black leading-tight text-[#0b2b45]">
                        {activeUni.name}
                      </h3>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2.5 text-xs font-semibold text-slate-500">
                        <span>{activeUni.chineseName}</span>
                        <span aria-hidden="true">•</span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin size={12} className="text-[#0b7a53]" aria-hidden="true" />
                          {activeUni.city}, {activeUni.province}
                        </span>
                        {CLOSEST_PROVINCES.has(activeUni.province) && (
                          <span className="inline-flex items-center gap-1 text-[#0b7a53]">
                            <Plane size={11} aria-hidden="true" />
                            Short flight from Dhaka
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Live Interactive Fee Card inside Dossier */}
                <div className="mt-5 rounded-2xl border border-slate-200 bg-[#f8fafc] p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                      Live Annual &amp; 6-Year Estimate
                    </span>
                    <div className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5 text-[11px] font-bold">
                      {(['twin', 'single'] as const).map(mode => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setDormMode(mode)}
                          className={`rounded-md px-2.5 py-1 transition ${
                            dormMode === mode ? 'bg-[#0b2b45] text-white' : 'text-slate-600'
                          }`}
                        >
                          {mode === 'twin' ? 'Twin Dorm' : 'Single (+3.5k)'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="mt-3.5 grid grid-cols-3 gap-2.5">
                    <div className="rounded-xl border border-slate-200 bg-white p-3">
                      <p className="text-[10.5px] font-bold uppercase text-slate-500">Tuition / Yr</p>
                      <p className="mt-1 font-display text-lg font-black tabular-nums text-[#0b2b45]">
                        {fmtMoney(activeUni.tuitionRmb, currency)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-3">
                      <p className="text-[10.5px] font-bold uppercase text-slate-500">Dorm + Ins / Yr</p>
                      <p className="mt-1 font-display text-lg font-black tabular-nums text-[#0b2b45]">
                        {fmtMoney(annualDorm + activeUni.otherFeesRmb, currency)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-green-200 bg-green-50/75 p-3">
                      <p className="text-[10.5px] font-bold uppercase text-[#0b7a53]">6-Yr Uni Total</p>
                      <p className="mt-1 font-display text-lg font-black tabular-nums text-[#0b7a53]">
                        {fmtMoney(sixYearUniTotal, currency)}
                      </p>
                    </div>
                  </div>

                  {/* Mini Visual Savings Bar vs BD Private Medical */}
                  <div className="mt-4 space-y-2 border-t border-slate-200 pt-3.5 text-[11.5px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-600">vs. BD Private Medical (BDT 35–45+ Lakh · 12.74L Day 1)</span>
                      <span className="font-extrabold text-[#0b7a53]">BDT 0 upfront capitation</span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#0b7a53] to-emerald-400 transition-all duration-300"
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* 4 Clinical Medical Passport Cards */}
                <dl className="mt-4 grid gap-2.5 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs">
                    <dt className="font-bold text-slate-500">Counselor Target GPA</dt>
                    <dd className="mt-0.5 font-extrabold text-[#0b2b45]">{activeUni.counselorTargetGpa}</dd>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs">
                    <dt className="font-bold text-slate-500">Entrance / CSCA</dt>
                    <dd className="mt-0.5 font-extrabold text-[#0b2b45]">{activeUni.cscaStatus}</dd>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs">
                    <dt className="font-bold text-slate-500">Clinical Chinese (HSK)</dt>
                    <dd className="mt-0.5 font-extrabold text-[#0b2b45]">{activeUni.hskRule}</dd>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs">
                    <dt className="font-bold text-slate-500">Hospital Internship</dt>
                    <dd className="mt-0.5 flex items-center gap-1 font-extrabold text-[#0b2b45]">
                      <Hospital size={12} className="shrink-0 text-[#0b7a53]" aria-hidden="true" />
                      <span>{activeUni.internshipPolicy}</span>
                    </dd>
                  </div>
                </dl>

                {/* Scholarship Highlight */}
                <div className="mt-3.5 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-950">
                  <Award size={15} className="mt-0.5 shrink-0 text-amber-700" aria-hidden="true" />
                  <p>
                    <strong>Scholarship Track ({activeUni.scholarshipLevel}):</strong> {activeUni.scholarshipDetail}
                  </p>
                </div>
              </div>

              {/* Dossier Conversion & Outbound Profile Links */}
              <div className="mt-5 space-y-2.5 border-t border-slate-200 pt-4">
                <div className="flex flex-col gap-2 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => handleSendSingleUni(activeUni)}
                    className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#0b7a53] px-4 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#096845]"
                  >
                    Get Written ClearCost for {activeUni.name.split(' ').slice(0, 2).join(' ')}
                    <ArrowRight size={15} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => togglePin(activeUni.slug)}
                    className={`inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border px-4 text-xs font-extrabold transition ${
                      isPinned
                        ? 'border-[#0b7a53] bg-green-50 text-[#0b7a53]'
                        : 'border-slate-300 bg-white text-[#0b2b45] hover:bg-slate-50'
                    }`}
                  >
                    {isPinned ? <BookmarkCheck size={15} /> : <Bookmark size={15} />}
                    {isPinned ? 'Pinned ✓' : 'Pin to Shortlist'}
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
                  <Link
                    href={`/universities/${activeUni.slug}`}
                    className="inline-flex items-center gap-1 text-[#12436b] hover:underline"
                  >
                    Open full university profile
                    <ExternalLink size={12} aria-hidden="true" />
                  </Link>
                  <Link
                    href={`/universities/${activeUni.slug}/clear-cost`}
                    className="inline-flex items-center gap-1 text-[#0b7a53] hover:underline"
                  >
                    View dedicated ClearCost page →
                  </Link>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Interactive "My White-Coat Prescription Shortlist" Tray */}
          <div className="border-t border-slate-200 bg-[#eef5fb] px-5 py-4 sm:px-6">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#12436b]">
                  <Sparkles size={13} aria-hidden="true" />
                  Your Shortlist ({pinnedUnis.length}/3):
                </span>

                {pinnedUnis.length === 0 ? (
                  <span className="text-xs font-medium text-slate-600">
                    Click the bookmark icon on up to 3 universities to build a custom ClearCost pack.
                  </span>
                ) : (
                  pinnedUnis.map(uni => (
                    <span
                      key={uni.slug}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#12436b]/25 bg-white px-3 py-1 text-xs font-bold text-[#0b2b45] shadow-sm"
                    >
                      <button
                        type="button"
                        onClick={() => setActiveSlug(uni.slug)}
                        className="hover:text-[#0b7a53]"
                      >
                        {uni.name}
                      </button>
                      <button
                        type="button"
                        onClick={() => togglePin(uni.slug)}
                        aria-label={`Remove ${uni.name}`}
                        className="text-slate-400 hover:text-red-600"
                      >
                        <X size={12} />
                      </button>
                    </span>
                  ))
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {pinnedUnis.length > 0 && (
                  <button
                    type="button"
                    onClick={handleSendShortlist}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#0b2b45] px-4 text-xs font-extrabold text-white transition hover:bg-[#0b7a53]"
                  >
                    Send {pinnedUnis.length}-Uni Shortlist to Form
                    <ArrowRight size={14} aria-hidden="true" />
                  </button>
                )}
                <Link
                  href="/bangladesh-vs-china-mbbs"
                  className="text-xs font-extrabold text-[#12436b] underline underline-offset-4"
                >
                  Compare All 45 vs BD Private →
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
