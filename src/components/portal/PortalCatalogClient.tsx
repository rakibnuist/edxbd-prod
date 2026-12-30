'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Search,
  HandCoins,
  ReceiptText,
  ArrowRight,
  Edit3,
  Check,
  X,
  MapPin,
} from 'lucide-react';
import type { SessionUser } from '@/lib/b2b-portal/auth';
import { PortalShell } from '@/components/portal/PortalShell';
import { formatDualRange, formatDualSingle, formatUsd, type CurrencyConfig } from '@/lib/b2b-portal/currency';

interface B2bProgram {
  id: string;
  level: string;
  name: string;
  languages: string[];
  duration: string | null;
  tuitionMinLocal: number | null;
  tuitionMaxLocal: number | null;
  applicationFeeLocal: number | null;
  hasScholarship: boolean;
  commercialModel: string;
  b2bServiceFeeUsd: number | null;
  b2bCommissionType: string | null;
  b2bCommissionValue: number | null;
  b2bNotes: string | null;
  university: {
    id: string;
    slug: string;
    name: string;
    city: string;
    logo: string | null;
    isCscDesignated: boolean;
  };
}

export function PortalCatalogClient({
  user,
  cities,
  levels,
}: {
  user: SessionUser;
  cities: string[];
  levels: string[];
}) {
  const isAdmin = user.role === 'SUPER_ADMIN' || user.role === 'OPS_ADMIN';
  const [q, setQ] = useState('');
  const [level, setLevel] = useState('');
  const [language, setLanguage] = useState('English');
  const [city, setCity] = useState('');
  const [commercialModel, setCommercialModel] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<B2bProgram[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [currency, setCurrency] = useState<CurrencyConfig>({
    currencyCode: 'CNY',
    currencySymbol: '¥',
    localPerUsd: 7.25,
  });

  // Admin inline commercial edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editModel, setEditModel] = useState<'NET_SERVICE_FEE' | 'COMMISSIONABLE' | 'HYBRID'>(
    'NET_SERVICE_FEE'
  );
  const [editServiceFee, setEditServiceFee] = useState('350');
  const [editCommission, setEditCommission] = useState('300');
  const [savingEdit, setSavingEdit] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams({
        view: 'programs',
        destination: 'china',
        page: String(page),
        limit: '20',
      });
      if (q.trim()) sp.set('q', q.trim());
      if (level) sp.set('level', level);
      if (language) sp.set('language', language);
      if (city) sp.set('city', city);
      if (commercialModel) sp.set('commercialModel', commercialModel);

      const res = await fetch(`/api/catalog?${sp.toString()}`);
      if (!res.ok) return;
      const data = await res.json();
      setItems(data.items || []);
      setTotal(data.total || 0);
      setTotalPages(data.totalPages || 1);
      if (data.destination) setCurrency(data.destination);
    } finally {
      setLoading(false);
    }
  }, [q, level, language, city, commercialModel, page]);

  useEffect(() => {
    const t = setTimeout(() => void load(), 180);
    return () => clearTimeout(t);
  }, [load]);

  const startEdit = (p: B2bProgram) => {
    setEditingId(p.id);
    setEditModel(
      (p.commercialModel as 'NET_SERVICE_FEE' | 'COMMISSIONABLE' | 'HYBRID') || 'NET_SERVICE_FEE'
    );
    setEditServiceFee(String(p.b2bServiceFeeUsd ?? 350));
    setEditCommission(String(p.b2bCommissionValue ?? 300));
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
          b2bCommissionType: editModel === 'COMMISSIONABLE' ? 'FIXED_USD' : null,
          b2bCommissionValue: editModel === 'COMMISSIONABLE' ? Number(editCommission || 0) : null,
        }),
      });
      if (res.ok) {
        setEditingId(null);
        await load();
      }
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <PortalShell user={user}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-extrabold text-brand-950">
              B2B Program &amp; Commercial Catalog (China)
            </h1>
            <p className="mt-0.5 text-xs text-ink-soft">
              Partner-only commercial view displaying official CNY + USD tuition, university
              application fees, and whether each track is Net Service Fee or Commission Eligible.
            </p>
          </div>
          <div className="text-xs font-semibold text-ink-soft">
            {total.toLocaleString()} matching programs
          </div>
        </div>

        {/* Filters */}
        <div className="card grid gap-3 p-4 md:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-ink-mute" />
            <input
              type="text"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Search university, major, or city..."
              className="input-field pl-9"
            />
          </div>

          <select
            value={level}
            onChange={(e) => {
              setLevel(e.target.value);
              setPage(1);
            }}
            className="input-field"
          >
            <option value="">All Levels</option>
            {levels.map((lv) => (
              <option key={lv} value={lv}>
                {lv}
              </option>
            ))}
          </select>

          <select
            value={language}
            onChange={(e) => {
              setLanguage(e.target.value);
              setPage(1);
            }}
            className="input-field"
          >
            <option value="">All Languages</option>
            <option value="English">English</option>
            <option value="Chinese">Chinese</option>
          </select>

          <select
            value={city}
            onChange={(e) => {
              setCity(e.target.value);
              setPage(1);
            }}
            className="input-field"
          >
            <option value="">All Cities</option>
            {cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={commercialModel}
            onChange={(e) => {
              setCommercialModel(e.target.value);
              setPage(1);
            }}
            className="input-field"
          >
            <option value="">All B2B Tracks</option>
            <option value="COMMISSIONABLE">Commission Eligible (Self-Funded)</option>
            <option value="NET_SERVICE_FEE">Net Service Fee Tracks</option>
          </select>
        </div>

        {/* Table */}
        <div className="card overflow-hidden">
          {loading ? (
            <div className="p-10 text-center text-xs text-ink-mute">
              Loading partner catalog...
            </div>
          ) : items.length === 0 ? (
            <div className="p-10 text-center text-sm text-ink-soft">
              No programs found for your selected filters.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-surface-subtle text-[11px] uppercase text-ink-mute">
                  <tr>
                    <th className="px-4 py-3 font-semibold">University &amp; Program</th>
                    <th className="px-4 py-3 font-semibold">Tuition ({currency.currencyCode} &amp; USD)</th>
                    <th className="px-4 py-3 font-semibold">Univ. App Fee</th>
                    <th className="px-4 py-3 font-semibold">B2B Commercial Terms</th>
                    <th className="px-4 py-3 text-right font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-rule">
                  {items.map((p) => {
                    const tuition = formatDualRange(
                      p.tuitionMinLocal,
                      p.tuitionMaxLocal,
                      currency,
                      'BOTH',
                      '/yr'
                    );
                    const isEditing = editingId === p.id;
                    return (
                      <tr key={p.id} className="hover:bg-surface-subtle/50">
                        <td className="px-4 py-3.5">
                          <div className="flex items-start gap-2.5">
                            {p.university.logo && (
                              <img
                                src={p.university.logo}
                                alt={p.university.name}
                                className="mt-0.5 h-8 w-8 shrink-0 rounded border border-rule bg-white object-contain p-0.5"
                              />
                            )}
                            <div>
                              <div className="font-bold text-ink">{p.name}</div>
                              <div className="text-[11px] font-semibold text-brand-700">
                                {p.university.name}
                              </div>
                              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-ink-mute">
                                <span className="inline-flex items-center gap-0.5">
                                  <MapPin className="h-3 w-3" /> {p.university.city}
                                </span>
                                <span>• {p.level}</span>
                                <span>• {p.languages.join('/')}</span>
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="font-semibold text-ink">{tuition.primary}</div>
                          {tuition.secondary && (
                            <div className="text-[11px] font-medium text-jade-700">
                              {tuition.secondary}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-ink-soft">
                          {formatDualSingle(p.applicationFeeLocal, currency, 'BOTH')}
                        </td>
                        <td className="px-4 py-3.5">
                          {isEditing ? (
                            <div className="space-y-1.5">
                              <select
                                value={editModel}
                                onChange={(e) =>
                                  setEditModel(
                                    e.target.value as
                                      | 'NET_SERVICE_FEE'
                                      | 'COMMISSIONABLE'
                                      | 'HYBRID'
                                  )
                                }
                                className="rounded border border-rule px-2 py-1 text-[11px]"
                              >
                                <option value="NET_SERVICE_FEE">Net Service Fee</option>
                                <option value="COMMISSIONABLE">Commission Eligible</option>
                              </select>
                              {editModel === 'COMMISSIONABLE' ? (
                                <input
                                  type="number"
                                  value={editCommission}
                                  onChange={(e) => setEditCommission(e.target.value)}
                                  className="w-24 rounded border border-rule px-2 py-1 text-[11px]"
                                  placeholder="USD Comm."
                                />
                              ) : (
                                <input
                                  type="number"
                                  value={editServiceFee}
                                  onChange={(e) => setEditServiceFee(e.target.value)}
                                  className="w-24 rounded border border-rule px-2 py-1 text-[11px]"
                                  placeholder="USD Fee"
                                />
                              )}
                              <div className="flex gap-1">
                                <button
                                  type="button"
                                  disabled={savingEdit}
                                  onClick={() => saveEdit(p.id)}
                                  className="inline-flex items-center gap-0.5 rounded bg-jade-600 px-2 py-0.5 text-[10px] font-bold text-white"
                                >
                                  <Check className="h-3 w-3" /> Save
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingId(null)}
                                  className="inline-flex items-center gap-0.5 rounded border border-rule px-2 py-0.5 text-[10px]"
                                >
                                  <X className="h-3 w-3" /> Cancel
                                </button>
                              </div>
                            </div>
                          ) : p.commercialModel === 'COMMISSIONABLE' ? (
                            <div>
                              <span className="inline-flex items-center gap-1 rounded bg-jade-50 px-2 py-0.5 text-[11px] font-bold text-jade-700">
                                <HandCoins className="h-3 w-3" /> Commission Eligible
                              </span>
                              <div className="mt-1 text-[11px] font-semibold text-ink">
                                {formatUsd(p.b2bCommissionValue || 300)} (Self-Funded)
                              </div>
                            </div>
                          ) : (
                            <div>
                              <span className="inline-flex items-center gap-1 rounded bg-brand-50 px-2 py-0.5 text-[11px] font-bold text-brand-800">
                                <ReceiptText className="h-3 w-3" /> Net Service Fee
                              </span>
                              <div className="mt-1 text-[11px] font-semibold text-ink">
                                B2B Processing: {formatUsd(p.b2bServiceFeeUsd ?? 350)}
                              </div>
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <div className="flex items-center justify-end gap-2">
                            {isAdmin && !isEditing && (
                              <button
                                type="button"
                                onClick={() => startEdit(p)}
                                className="rounded border border-rule p-1.5 text-ink-soft hover:bg-surface-subtle hover:text-brand-700"
                                title="Edit B2B commercial terms"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                            )}
                            <Link
                              href={`/portal/applications?new=1&universityId=${encodeURIComponent(
                                p.university.id
                              )}&programId=${encodeURIComponent(p.id)}`}
                              className="inline-flex items-center gap-1 rounded-md bg-brand-700 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-brand-800"
                            >
                              Apply <ArrowRight className="h-3 w-3" />
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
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
