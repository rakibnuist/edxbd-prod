'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Award,
  Check,
  Edit3,
  ExternalLink,
  FilePlus2,
  Globe,
  Loader2,
  MessageCircle,
  Search,
  SlidersHorizontal,
  UserPlus,
  X,
} from 'lucide-react';
import type { SessionUser } from '@/lib/b2b-portal/auth';
import { PortalShell } from '@/components/portal/PortalShell';
import { SITE_CONFIG } from '@/lib/b2b-portal/constants';
import {
  formatCommissionAmount,
  formatUniversityFee,
  formatUsd,
  PARTNER_COMMISSION_BAND,
  type CurrencyConfig,
} from '@/lib/b2b-portal/currency';
import { formatBdt, type DestinationPricingConfig } from '@/lib/b2b-portal/commercial-schedule';

interface DestinationTab {
  slug: string;
  name: string;
  currencyCode: string;
  defaultCommercialModel: string;
  showServiceCharge: boolean;
  showCommission: boolean;
  pricing: DestinationPricingConfig;
  uniCount: number;
}

interface B2bCourseItem {
  id: string;
  level: string;
  name: string;
  subject: string | null;
  languages: string[];
  duration: string | null;
  intakes: string[];
  tuitionText: string;
  tuitionMinLocal: number | null;
  tuitionMaxLocal: number | null;
  tuitionAfterScholarship: string | null;
  applicationFeeLocal: number | null;
  depositLocal: number | null;
  hasScholarship: boolean;
  moiAccepted: boolean;
  cscaRequired: boolean;
  offerTatDays: number | null;
  commercialModel: string;
  b2bServiceFeeUsd: number | null;
  serviceFeeTrigger: string | null;
  b2bCommissionType: string | null;
  b2bCommissionValue: number | null;
  b2bNotes: string | null;
  destination: {
    slug: string;
    name: string;
    currencyCode: string;
    currencySymbol: string;
    localPerUsd: number;
    showServiceCharge?: boolean;
    showCommission?: boolean;
    pricing?: DestinationPricingConfig;
  };
  university: {
    id: string;
    slug: string;
    name: string;
    city: string;
    logo: string | null;
    isCscDesignated: boolean;
    isMoeMbbsListed: boolean;
    rankingWorld: number | null;
    hostelMinLocal: number | null;
    applicationFeeLocal: number | null;
  };
}

const TRIGGERS = [
  'Due on JW201/202',
  'Due on Visa Approval',
  'Due on Pre-Admission',
  'Split: 50% Offer / 50% JW202',
  'After Enrolment',
  'Ask Partner Desk',
];

function marketBadge(slug: string, name?: string): { label: string; cls: string } {
  if (slug === 'cyprus') {
    return {
      label: 'Cyprus · EU CYQAA',
      cls: 'bg-blue-50 text-blue-700 border border-blue-200',
    };
  }
  if (slug === 'north-cyprus') {
    return {
      label: 'North Cyprus · YÖDAK',
      cls: 'bg-jade-50 text-jade-700 border border-jade-600/20',
    };
  }
  if (slug === 'china') {
    return {
      label: 'China · MOE',
      cls: 'bg-brand-50 text-brand-800 border border-brand-200',
    };
  }
  if (slug === 'malaysia') {
    return {
      label: 'Malaysia · EMGS',
      cls: 'bg-jade-50 text-jade-700 border border-jade-600/20',
    };
  }
  if (slug === 'greece') {
    return {
      label: 'Greece · EU Schengen',
      cls: 'bg-blue-50 text-blue-700 border border-blue-200',
    };
  }
  return {
    label: name || slug.toUpperCase(),
    cls: 'bg-surface-subtle text-ink border border-rule',
  };
}

export function PortalCoursesClient({
  user,
  initialDestination,
  destinations,
  cities,
  levels,
}: {
  user: SessionUser;
  initialDestination: string;
  destinations: DestinationTab[];
  cities: string[];
  levels: string[];
}) {
  const isAdmin = user.role === 'SUPER_ADMIN' || user.role === 'OPS_ADMIN';
  const tierRaw = (user.agencyTier || 'STANDARD').toUpperCase();
  const tierLabel = tierRaw.charAt(0) + tierRaw.slice(1).toLowerCase() + ' partner';

  const [destination, setDestination] = useState(initialDestination || 'all');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState('best');
  const [level, setLevel] = useState('');
  const [language, setLanguage] = useState('');
  const [city, setCity] = useState('');
  const [commercialModel, setCommercialModel] = useState('');
  const [scholarship, setScholarship] = useState(false);
  const [cscOnly, setCscOnly] = useState(false);
  const [mbbsOnly, setMbbsOnly] = useState(false);
  const [moiOnly, setMoiOnly] = useState(false);

  const [page, setPage] = useState(1);
  const [items, setItems] = useState<B2bCourseItem[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  // Inline admin commercial edit
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editModel, setEditModel] = useState<'NET_SERVICE_FEE' | 'COMMISSIONABLE' | 'HYBRID'>(
    'NET_SERVICE_FEE'
  );
  const [editServiceFee, setEditServiceFee] = useState('350');
  const [editTrigger, setEditTrigger] = useState('Due on JW201/202');
  const [editCommission, setEditCommission] = useState('800');
  const [editCommissionType, setEditCommissionType] = useState<'FIXED_USD' | 'FIXED_EUR'>('FIXED_USD');
  const [savingEdit, setSavingEdit] = useState(false);

  const buildParams = useCallback(
    (targetPage: number) => {
      const sp = new URLSearchParams({
        view: 'programs',
        destination,
        page: String(targetPage),
        limit: '60',
        sort,
      });
      if (q.trim()) sp.set('q', q.trim());
      if (level) sp.set('level', level);
      if (language) sp.set('language', language);
      if (city) sp.set('city', city);
      if (commercialModel) sp.set('commercialModel', commercialModel);
      if (scholarship) sp.set('scholarship', 'true');
      if (cscOnly) sp.set('csc', 'true');
      if (mbbsOnly) sp.set('mbbs', 'true');
      if (moiOnly) sp.set('moi', 'true');
      return sp.toString();
    },
    [destination, q, sort, level, language, city, commercialModel, scholarship, cscOnly, mbbsOnly, moiOnly]
  );

  const loadFirstPage = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/catalog?${buildParams(1)}`);
      if (!res.ok) return;
      const data = await res.json();
      setItems(data.items || []);
      setTotal(data.total || 0);
      setTotalPages(data.totalPages || 1);
      setPage(1);
    } finally {
      setLoading(false);
    }
  }, [buildParams]);

  useEffect(() => {
    const delay = q.trim() ? 160 : 0;
    const t = setTimeout(() => void loadFirstPage(), delay);
    return () => clearTimeout(t);
  }, [loadFirstPage, q]);

  const loadMore = async () => {
    if (page >= totalPages || loadingMore) return;
    setLoadingMore(true);
    const nextPage = page + 1;
    try {
      const res = await fetch(`/api/catalog?${buildParams(nextPage)}`);
      if (!res.ok) return;
      const data = await res.json();
      setItems((prev) => [...prev, ...(data.items || [])]);
      setPage(nextPage);
    } finally {
      setLoadingMore(false);
    }
  };

  const resetFilters = () => {
    setQ('');
    setSort('best');
    setLevel('');
    setLanguage('');
    setCity('');
    setCommercialModel('');
    setScholarship(false);
    setCscOnly(false);
    setMbbsOnly(false);
    setMoiOnly(false);
  };

  const activeFilterCount = [
    level,
    language,
    city,
    commercialModel,
    scholarship ? '1' : '',
    cscOnly ? '1' : '',
    mbbsOnly ? '1' : '',
    moiOnly ? '1' : '',
  ].filter(Boolean).length;

  const startEdit = (p: B2bCourseItem) => {
    setEditingId(p.id);
    setEditModel(
      (p.commercialModel as 'NET_SERVICE_FEE' | 'COMMISSIONABLE' | 'HYBRID') || 'NET_SERVICE_FEE'
    );
    setEditServiceFee(String(p.b2bServiceFeeUsd ?? 350));
    setEditTrigger(p.serviceFeeTrigger || 'Due on JW201/202');
    setEditCommission(String(p.b2bCommissionValue ?? 800));
    setEditCommissionType(p.b2bCommissionType === 'FIXED_EUR' ? 'FIXED_EUR' : 'FIXED_USD');
  };

  const saveEdit = async (programId: string) => {
    setSavingEdit(true);
    try {
      const res = await fetch(`/api/portal/admin/programs/${programId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          commercialModel: editModel,
          b2bServiceFeeUsd: editModel === 'COMMISSIONABLE' ? 0 : Number(editServiceFee || 0),
          serviceFeeTrigger: editModel === 'COMMISSIONABLE' ? 'After Enrolment' : editTrigger,
          b2bCommissionType: editModel === 'COMMISSIONABLE' ? editCommissionType : null,
          b2bCommissionValue: editModel === 'COMMISSIONABLE' ? Number(editCommission || 0) : null,
        }),
      });
      if (res.ok) {
        setEditingId(null);
        await loadFirstPage();
      }
    } finally {
      setSavingEdit(false);
    }
  };

  const whatsappDeskUrl = (p: B2bCourseItem) =>
    `https://wa.me/${SITE_CONFIG.whatsappDigits}?text=${encodeURIComponent(
      `Hi EduExpress Partner Desk (${user.agencyCode || 'Partner'}), please confirm B2B terms & seat availability for ${p.name} (${p.level}) at ${p.university.name} (${p.destination.name}).`
    )}`;

  return (
    <PortalShell user={user}>
      <div className="space-y-5">
        {/* Header Row */}
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-2xl font-extrabold text-ink">Browse courses</h1>
              <span className="inline-flex items-center gap-1 rounded-full border border-marigold-200 bg-marigold-50 px-2.5 py-0.5 text-xs font-semibold text-marigold-700">
                <Award className="h-3 w-3 text-marigold-600" /> {tierLabel}
              </span>
            </div>
            <p className="mt-1 max-w-2xl text-sm text-ink-soft">
              Compare official university fees across{' '}
              <strong className="text-ink">{destinations.length} active destinations</strong> alongside each country&apos;s live B2B service charge or partner commission terms.
            </p>
          </div>
          <div className="shrink-0 text-right">
            <div className="font-display text-xl font-extrabold text-ink ap-num">
              {total.toLocaleString()}
            </div>
            <div className="text-[11px] font-medium text-ink-mute">matching programs</div>
          </div>
        </div>

        {/* 3-Market Launch Destination Switcher */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setDestination('all');
              setCity('');
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
              destination === 'all'
                ? 'border-brand-700 bg-brand-700 text-white'
                : 'border-rule bg-white text-ink-soft hover:border-brand-300 hover:text-ink'
            }`}
          >
            <Globe className="h-3.5 w-3.5" /> All Active Markets ({destinations.length})
          </button>

          {destinations.map((d) => {
            const active = destination === d.slug;
            const shortModel =
              d.showServiceCharge && d.showCommission
                ? 'Service + Comm.'
                : d.showCommission
                  ? 'Commission'
                  : d.showServiceCharge
                    ? 'Service Charge'
                    : 'Ask Desk';
            return (
              <button
                key={d.slug}
                type="button"
                onClick={() => {
                  setDestination(d.slug);
                  setCity('');
                  if (d.slug !== 'china') {
                    setCscOnly(false);
                  }
                }}
                className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                  active
                    ? 'border-brand-700 bg-brand-700 text-white'
                    : 'border-rule bg-white text-ink hover:border-brand-300 hover:bg-brand-50/40'
                }`}
              >
                <span>{d.name}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                    active
                      ? 'bg-white/20 text-white'
                      : d.showCommission && !d.showServiceCharge
                        ? 'bg-jade-50 text-jade-700'
                        : 'bg-amberx-50 text-amberx-600'
                  }`}
                >
                  {d.uniCount} · {shortModel}
                </span>
              </button>
            );
          })}
        </div>

        {/* Dynamic Country-Wise Commercial Banner (respects Admin Show Service Charge / Show Commission toggles) */}
        {(() => {
          const activeDestObj =
            destination !== 'all' ? destinations.find((d) => d.slug === destination) : null;
          if (!activeDestObj) return null;
          return (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-200 bg-brand-50/60 px-4 py-3 text-xs text-brand-900">
              <div className="space-y-1">
                <div className="font-bold text-brand-950">
                  {activeDestObj.name} · Live B2B Commercial Terms
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-ink-soft">
                  {activeDestObj.showServiceCharge && (
                    <span>
                      <strong className="text-brand-800">Service Charge:</strong>{' '}
                      {activeDestObj.pricing.serviceChargeLabel}
                    </span>
                  )}
                  {activeDestObj.showCommission && (
                    <span>
                      <strong className="text-jade-700">Commission:</strong>{' '}
                      {activeDestObj.pricing.commissionLabel}
                    </span>
                  )}
                  {!activeDestObj.showServiceCharge && !activeDestObj.showCommission && (
                    <span>Commercial terms for {activeDestObj.name} are quoted via the B2B Partner Desk.</span>
                  )}
                </div>
              </div>
              <Link
                href="/portal/pricing"
                className="shrink-0 font-bold text-brand-700 hover:underline"
              >
                Full Schedule A →
              </Link>
            </div>
          );
        })()}

        {/* Search, Sort & Pill Filter Bar */}
        <div className="ap-card space-y-3 p-4">
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-ink-mute" />
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search course, university, city, or country (e.g. UoL, Neapolis, Frederick, MBBS, Computer Science)..."
                className="input-field pl-10"
              />
            </div>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="input-field sm:w-56"
              aria-label="Sort courses"
            >
              <option value="best">Sort: Best match</option>
              <option value="commission_desc">Highest commission first</option>
              <option value="tuition_asc">Lowest official tuition</option>
              <option value="service_fee_asc">Lowest USD service fee</option>
              <option value="name_asc">Course name A–Z</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-ink-mute">
              <SlidersHorizontal className="h-3.5 w-3.5" /> Filters:
            </span>

            <select
              value={level}
              onChange={(e) => setLevel(e.target.value)}
              className="rounded-full border border-rule bg-surface-subtle px-3 py-1.5 text-xs font-medium text-ink focus:border-brand-600 focus:outline-none"
            >
              <option value="">Study level</option>
              {levels.map((lv) => (
                <option key={lv} value={lv}>
                  {lv}
                </option>
              ))}
            </select>

            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="rounded-full border border-rule bg-surface-subtle px-3 py-1.5 text-xs font-medium text-ink focus:border-brand-600 focus:outline-none"
            >
              <option value="">Language</option>
              <option value="English">English-taught</option>
              <option value="Chinese">Chinese-taught</option>
            </select>

            <select
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="rounded-full border border-rule bg-surface-subtle px-3 py-1.5 text-xs font-medium text-ink focus:border-brand-600 focus:outline-none"
            >
              <option value="">City</option>
              {cities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              value={commercialModel}
              onChange={(e) => setCommercialModel(e.target.value)}
              className="rounded-full border border-rule bg-surface-subtle px-3 py-1.5 text-xs font-medium text-ink focus:border-brand-600 focus:outline-none"
            >
              <option value="">B2B term</option>
              <option value="COMMISSIONABLE">Commission Eligible (You earn)</option>
              <option value="NET_SERVICE_FEE">Net Service Charge (China)</option>
              <option value="HYBRID">Hybrid / Ask Desk</option>
            </select>

            <button
              type="button"
              onClick={() => setScholarship((v) => !v)}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                scholarship
                  ? 'border-brand-700 bg-brand-700 text-white'
                  : 'border-rule bg-white text-ink-soft hover:border-brand-300'
              }`}
            >
              Scholarship
            </button>

            {(destination === 'all' || destination === 'china') && (
              <button
                type="button"
                onClick={() => setCscOnly((v) => !v)}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  cscOnly
                    ? 'border-brand-700 bg-brand-700 text-white'
                    : 'border-rule bg-white text-ink-soft hover:border-brand-300'
                }`}
              >
                China CSC
              </button>
            )}

            <button
              type="button"
              onClick={() => setMbbsOnly((v) => !v)}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                mbbsOnly
                  ? 'border-brand-700 bg-brand-700 text-white'
                  : 'border-rule bg-white text-ink-soft hover:border-brand-300'
              }`}
            >
              Medicine / MBBS
            </button>

            <button
              type="button"
              onClick={() => setMoiOnly((v) => !v)}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                moiOnly
                  ? 'border-brand-700 bg-brand-700 text-white'
                  : 'border-rule bg-white text-ink-soft hover:border-brand-300'
              }`}
            >
              MOI OK
            </button>

            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold text-clay-600 hover:bg-clay-50"
              >
                <X className="h-3 w-3" /> Clear ({activeFilterCount})
              </button>
            )}
          </div>
        </div>

        {/* 4-Column Dense Commercial Course Table */}
        <div className="ap-card overflow-hidden">
          <div className="hidden grid-cols-12 gap-4 border-b border-rule bg-surface-subtle px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-ink-mute lg:grid">
            <div className="col-span-5">Course &amp; University</div>
            <div className="col-span-2">App fee &amp; deposit</div>
            <div className="col-span-2">Official tuition</div>
            <div className="col-span-3 text-right">Your B2B term &amp; action</div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-2 py-16 text-sm text-ink-mute">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading courses...
            </div>
          ) : items.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <p className="font-display text-sm font-bold text-ink">No matching programs found</p>
              <p className="mt-1 text-xs text-ink-soft">
                Try switching destination tabs or clearing a filter.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="btn-outline mt-4 py-2 text-xs"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div className="divide-y divide-rule">
              {items.map((p) => {
                const cur: CurrencyConfig = {
                  currencyCode: p.destination.currencyCode,
                  currencySymbol: p.destination.currencySymbol,
                  localPerUsd: p.destination.localPerUsd,
                };
                const appFeeStr =
                  p.applicationFeeLocal === 0
                    ? `${cur.currencyCode} 0 (Free)`
                    : formatUniversityFee(p.applicationFeeLocal, {
                        currency: cur,
                        showUsdEstimate: user.showUsdEstimate,
                        fallback: `${cur.currencyCode} 400–600`,
                      }).primary;

                const tuition = formatUniversityFee(p.tuitionMinLocal, {
                  currency: cur,
                  showUsdEstimate: user.showUsdEstimate,
                  suffix: '/yr',
                  fallback: p.tuitionText || 'On schedule',
                });

                const badge = marketBadge(p.destination.slug, p.destination.name);
                const allowService = p.destination.showServiceCharge !== false;
                const allowCommission = p.destination.showCommission === true;
                const destPricing = p.destination.pricing;

                const isCommission =
                  allowCommission &&
                  (p.commercialModel === 'COMMISSIONABLE' || !allowService);
                const isAskDesk =
                  (!allowService && !allowCommission) ||
                  (!isCommission &&
                    (p.serviceFeeTrigger === 'Ask Partner Desk' ||
                      (p.commercialModel === 'HYBRID' && !p.b2bServiceFeeUsd && !destPricing?.bdServiceFeeBdt)));
                const serviceFeeAmt = p.b2bServiceFeeUsd ?? 350;
                const triggerLabel = p.serviceFeeTrigger || 'Due on JW201/202';
                const isEditing = editingId === p.id;

                return (
                  <div
                    key={p.id}
                    className="grid grid-cols-1 items-center gap-4 px-5 py-4 transition hover:bg-surface-subtle/60 lg:grid-cols-12"
                  >
                    {/* Col 1: Course & University */}
                    <div className="flex min-w-0 items-start gap-3 pr-2 lg:col-span-5">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-rule bg-white text-xs font-extrabold text-brand-800">
                        {p.university.logo ? (
                          <img
                            src={p.university.logo}
                            alt={p.university.name}
                            className="h-full w-full object-contain p-1"
                          />
                        ) : (
                          p.university.name.slice(0, 2).toUpperCase()
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <Link
                          href={`/universities/${p.university.slug}`}
                          target="_blank"
                          className="group flex max-w-full items-center gap-1 font-display text-[14.5px] font-bold leading-snug text-ink hover:text-brand-700"
                        >
                          <span className="truncate">{p.name}</span>
                          <ExternalLink className="h-3 w-3 shrink-0 opacity-0 transition group-hover:opacity-70" />
                        </Link>
                        <div className="mt-0.5 text-xs text-ink-soft">
                          {p.university.name} · {p.university.city} · {p.level}
                          {p.languages.length > 0 ? ` · ${p.languages.join('/')}` : ''}
                        </div>
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${badge.cls}`}>
                            {badge.label}
                          </span>
                          {p.university.isCscDesignated && (
                            <span className="rounded border border-marigold-200 bg-marigold-50 px-1.5 py-0.5 text-[10px] font-bold text-marigold-700">
                              CSC
                            </span>
                          )}
                          {p.hasScholarship && (
                            <span className="rounded bg-jade-50 px-1.5 py-0.5 text-[10px] font-semibold text-jade-700">
                              Scholarship
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Col 2: App fee & deposit */}
                    <div className="lg:col-span-2">
                      <div className="text-[11px] font-semibold text-ink-mute lg:hidden">
                        App fee &amp; deposit
                      </div>
                      <div className="text-sm font-bold text-ink ap-num">{appFeeStr}</div>
                      <div className="text-[11px] text-ink-mute ap-num">
                        {p.depositLocal
                          ? `Deposit: ${cur.currencyCode} ${p.depositLocal.toLocaleString()}`
                          : p.b2bNotes && /deposit:/i.test(p.b2bNotes)
                            ? p.b2bNotes.match(/Deposit:\s*[^.]+/i)?.[0] || 'Tuition after visa'
                            : p.b2bNotes && /tuition fee after visa/i.test(p.b2bNotes)
                              ? 'Tuition fee after visa'
                              : 'University portal fee'}
                      </div>
                    </div>

                    {/* Col 3: Official Tuition */}
                    <div className="lg:col-span-2">
                      <div className="text-[11px] font-semibold text-ink-mute lg:hidden">
                        Official tuition
                      </div>
                      <div className="text-sm font-bold text-ink ap-num">{tuition.primary}</div>
                      <div className="text-[11px] text-ink-mute">
                        {p.duration || 'Standard duration'}
                      </div>
                      {p.tuitionAfterScholarship && (
                        <div className="mt-0.5 line-clamp-1 text-[11px] font-medium text-jade-700">
                          {p.tuitionAfterScholarship}
                        </div>
                      )}
                      {tuition.estimate && (
                        <div className="text-[11px] text-ink-mute ap-num">{tuition.estimate}</div>
                      )}
                    </div>

                    {/* Col 4: Your B2B Term & Action */}
                    <div className="flex flex-wrap items-center justify-between gap-3 lg:col-span-3 lg:justify-end">
                      {isEditing ? (
                        <div className="w-full space-y-2 rounded-lg border border-brand-200 bg-brand-50/40 p-2.5 text-left">
                          <select
                            value={editModel}
                            onChange={(e) =>
                              setEditModel(
                                e.target.value as 'NET_SERVICE_FEE' | 'COMMISSIONABLE' | 'HYBRID'
                              )
                            }
                            className="input-field py-1.5 text-xs"
                          >
                            <option value="NET_SERVICE_FEE">Net Service Charge</option>
                            <option value="COMMISSIONABLE">Commission Eligible</option>
                            <option value="HYBRID">Hybrid / Ask Desk</option>
                          </select>

                          {editModel === 'COMMISSIONABLE' ? (
                            <div className="grid grid-cols-2 gap-1.5">
                              <input
                                type="number"
                                value={editCommission}
                                onChange={(e) => setEditCommission(e.target.value)}
                                placeholder="Commission"
                                className="input-field py-1.5 text-xs"
                              />
                              <select
                                value={editCommissionType}
                                onChange={(e) =>
                                  setEditCommissionType(e.target.value as 'FIXED_USD' | 'FIXED_EUR')
                                }
                                className="input-field py-1.5 text-xs"
                              >
                                <option value="FIXED_USD">USD ($)</option>
                                <option value="FIXED_EUR">EUR (€)</option>
                              </select>
                            </div>
                          ) : (
                            <div className="grid grid-cols-2 gap-1.5">
                              <input
                                type="number"
                                value={editServiceFee}
                                onChange={(e) => setEditServiceFee(e.target.value)}
                                placeholder="Fee USD"
                                className="input-field py-1.5 text-xs"
                              />
                              <select
                                value={editTrigger}
                                onChange={(e) => setEditTrigger(e.target.value)}
                                className="input-field py-1.5 text-xs"
                              >
                                {TRIGGERS.map((tr) => (
                                  <option key={tr} value={tr}>
                                    {tr}
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}

                          <div className="flex justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="rounded border border-rule bg-white px-2 py-1 text-[11px] font-semibold text-ink-soft"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={savingEdit}
                              onClick={() => void saveEdit(p.id)}
                              className="inline-flex items-center gap-1 rounded bg-brand-700 px-2.5 py-1 text-[11px] font-semibold text-white"
                            >
                              <Check className="h-3 w-3" /> Save
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="text-left lg:text-right">
                            {isCommission ? (
                              <>
                                <div className="text-sm font-extrabold text-jade-700 ap-num">
                                  {(() => {
                                    const formattedComm = formatCommissionAmount(
                                      p.b2bCommissionValue,
                                      p.b2bCommissionType,
                                      { withCode: true }
                                    );
                                    if (formattedComm) return `You earn ${formattedComm}`;
                                    return PARTNER_COMMISSION_BAND;
                                  })()}
                                </div>
                                <div className="text-[11px] font-medium text-jade-600">
                                  {p.serviceFeeTrigger && p.serviceFeeTrigger !== 'After Enrolment'
                                    ? p.serviceFeeTrigger
                                    : 'After verified enrolment'}
                                </div>
                              </>
                            ) : isAskDesk ? (
                              <>
                                <a
                                  href={whatsappDeskUrl(p)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-sm font-bold text-[#0f7a3f] hover:underline"
                                >
                                  <MessageCircle className="h-3.5 w-3.5" /> Ask desk
                                </a>
                                <div className="text-[11px] text-ink-mute">
                                  Confirm custom partner rate
                                </div>
                              </>
                            ) : (
                              <>
                                <div className="text-sm font-extrabold text-brand-800 ap-num">
                                  {p.destination.slug === 'china' && destPricing?.bdJw202Bdt
                                    ? `From ${formatBdt(destPricing.bdJw202Bdt)}`
                                    : destPricing?.bdServiceFeeBdt && destPricing.bdServiceFeeBdt > 0
                                      ? formatBdt(destPricing.bdServiceFeeBdt)
                                      : `Service fee ${formatUsd(serviceFeeAmt, false)}`}
                                </div>
                                <div className="text-[11px] font-medium text-amberx-600">
                                  {p.destination.slug === 'china' && destPricing?.bdFullPackageBdt
                                    ? `Full ${formatBdt(destPricing.bdFullPackageBdt)} · ${triggerLabel}`
                                    : triggerLabel}
                                </div>
                              </>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5">
                            {isAdmin && (
                              <button
                                type="button"
                                onClick={() => startEdit(p)}
                                title="Edit B2B commercial term"
                                className="rounded-lg border border-rule bg-white p-2 text-ink-mute transition hover:border-brand-300 hover:text-brand-700"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                            )}
                            <Link
                              href={`/portal/apply?program=${p.id}&university=${p.university.id}`}
                              title="Apply an existing student"
                              className="rounded-lg border border-rule bg-white p-2 text-ink-soft transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-800"
                            >
                              <FilePlus2 className="h-3.5 w-3.5" />
                            </Link>
                            <Link
                              href={`/portal/students/new?program=${p.id}&university=${p.university.id}`}
                              className="btn-primary whitespace-nowrap px-3 py-2 text-xs"
                            >
                              <UserPlus className="h-3.5 w-3.5" /> Add student
                            </Link>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {!loading && page < totalPages && (
            <div className="border-t border-rule bg-surface-subtle/50 px-5 py-4 text-center">
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => void loadMore()}
                className="btn-outline py-2 text-xs"
              >
                {loadingMore ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading more...
                  </>
                ) : (
                  `Show 60 more (showing ${items.length} of ${total.toLocaleString()})`
                )}
              </button>
            </div>
          )}
        </div>

        {/* Partner Support Footer Bar */}
        <div className="ap-card flex flex-wrap items-center justify-between gap-4 px-5 py-4">
          <div>
            <div className="text-sm font-bold text-ink">
              Partner support — EduExpress International B2B Desk (China · Malaysia · Cyprus · North Cyprus · Greece)
            </div>
            <p className="text-xs text-ink-soft">
              Need custom CSC / MBBS quota verification or direct Cyprus / North Cyprus scholarship
              offers? Message our partner desk on WhatsApp.
            </p>
          </div>
          <a
            href={`https://wa.me/${SITE_CONFIG.whatsappDigits}?text=${encodeURIComponent(
              `Hi EduExpress Partner Desk (${user.agencyCode || 'Partner'}), I need B2B admissions support.`
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-wa py-2 text-xs"
          >
            <MessageCircle className="h-4 w-4" /> Ask on WhatsApp
          </a>
        </div>
      </div>
    </PortalShell>
  );
}
