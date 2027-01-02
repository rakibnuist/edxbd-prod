'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Globe,
  RefreshCw,
  Save,
  Search,
  SlidersHorizontal,
  Star,
  University as UniversityIcon,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import {
  formatBdt,
  type DestinationPricingConfig,
} from '@/lib/b2b-portal/commercial-schedule';

interface CatalogDestinationRow {
  id: string;
  slug: string;
  name: string;
  region: string;
  status: 'ACTIVE' | 'COMING_SOON';
  currencyCode: string;
  currencySymbol: string;
  localPerUsd: number;
  defaultCommercialModel: 'NET_SERVICE_FEE' | 'COMMISSIONABLE' | 'HYBRID';
  showServiceCharge: boolean;
  showCommission: boolean;
  commercialSummary: string;
  pricing: DestinationPricingConfig;
  totalUniversities: number;
  activeUniversities: number;
}

interface CatalogUniversityRow {
  id: string;
  slug: string;
  name: string;
  city: string;
  isActive: boolean;
  isFeatured: boolean;
  isCscDesignated: boolean;
  isMoeMbbsListed: boolean;
  commercialModel: 'NET_SERVICE_FEE' | 'COMMISSIONABLE' | 'HYBRID';
  tuitionSummary: string;
  destination: { id: string; slug: string; name: string; status: string };
  programCount: number;
}

export default function AdminB2BCatalogTab() {
  const { authenticatedFetch } = useAuth();
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [destinations, setDestinations] = useState<CatalogDestinationRow[]>([]);
  const [universities, setUniversities] = useState<CatalogUniversityRow[]>([]);

  // Destination inline pricing editor
  const [editingDestId, setEditingDestId] = useState<string | null>(null);
  const [destForm, setDestForm] = useState<DestinationPricingConfig | null>(null);

  // University selector filters & bulk selection
  const [destFilter, setDestFilter] = useState('all');
  const [uniSearch, setUniSearch] = useState('');
  const [visibilityFilter, setVisibilityFilter] = useState<'all' | 'active' | 'hidden'>('all');
  const [selectedUniIds, setSelectedUniIds] = useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (destFilter !== 'all') sp.set('destination', destFilter);
      if (visibilityFilter !== 'all') sp.set('active', visibilityFilter);
      if (uniSearch.trim()) sp.set('q', uniSearch.trim());
      const res = await authenticatedFetch(`/api/admin/b2b/catalog?${sp.toString()}`);
      if (!res.ok) return;
      const data = await res.json();
      setDestinations(data.destinations || []);
      setUniversities(data.universities || []);
    } finally {
      setLoading(false);
    }
  }, [authenticatedFetch, destFilter, visibilityFilter, uniSearch]);

  useEffect(() => {
    const t = setTimeout(() => void loadCatalog(), uniSearch.trim() ? 180 : 0);
    return () => clearTimeout(t);
  }, [loadCatalog, uniSearch]);

  const handleSyncCatalog = async () => {
    setSyncing(true);
    setNotice(null);
    try {
      const res = await authenticatedFetch('/api/admin/b2b/catalog/sync', { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice({ type: 'err', text: data.error || 'Catalog sync failed.' });
        return;
      }
      setNotice({
        type: 'ok',
        text: `Catalog synced into B2B Portal: ${data.destinationsCreated} new destination(s), ${data.universitiesImported} university(ies) & ${data.programsImported} program(s) imported. Existing manual toggles preserved.`,
      });
      await loadCatalog();
    } finally {
      setSyncing(false);
    }
  };

  const patchDestination = async (
    dest: CatalogDestinationRow,
    patch: {
      status?: 'ACTIVE' | 'COMING_SOON';
      defaultCommercialModel?: 'NET_SERVICE_FEE' | 'COMMISSIONABLE' | 'HYBRID';
      showServiceCharge?: boolean;
      showCommission?: boolean;
      pricing?: Partial<DestinationPricingConfig>;
    },
  ) => {
    setSavingId(`dest:${dest.id}`);
    setNotice(null);
    try {
      const res = await authenticatedFetch(`/api/admin/b2b/catalog/destinations/${dest.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice({ type: 'err', text: data.error || 'Failed to update destination settings.' });
        return;
      }
      setNotice({ type: 'ok', text: `Updated B2B Portal settings for ${dest.name}.` });
      if (editingDestId === dest.id && patch.pricing) {
        setEditingDestId(null);
        setDestForm(null);
      }
      await loadCatalog();
    } finally {
      setSavingId(null);
    }
  };

  const openDestPricingEditor = (dest: CatalogDestinationRow) => {
    if (editingDestId === dest.id) {
      setEditingDestId(null);
      setDestForm(null);
      return;
    }
    setEditingDestId(dest.id);
    setDestForm({ ...dest.pricing });
  };

  const toggleUniversityField = async (
    ids: string[],
    patch: {
      isActive?: boolean;
      isFeatured?: boolean;
      commercialModel?: 'NET_SERVICE_FEE' | 'COMMISSIONABLE' | 'HYBRID';
    },
    successText: string,
  ) => {
    if (ids.length === 0) return;
    setBulkBusy(true);
    setNotice(null);
    try {
      const res = await authenticatedFetch('/api/admin/b2b/catalog/universities', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids, ...patch }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice({ type: 'err', text: data.error || 'Failed to update universities.' });
        return;
      }
      setNotice({ type: 'ok', text: successText });
      setSelectedUniIds(new Set());
      await loadCatalog();
    } finally {
      setBulkBusy(false);
    }
  };

  const totalUnis = useMemo(
    () => destinations.reduce((sum, d) => sum + d.totalUniversities, 0),
    [destinations],
  );
  const activeUnis = useMemo(
    () => destinations.reduce((sum, d) => sum + d.activeUniversities, 0),
    [destinations],
  );
  const activeCountries = useMemo(
    () => destinations.filter((d) => d.status === 'ACTIVE').length,
    [destinations],
  );

  const allShownSelected =
    universities.length > 0 && universities.every((u) => selectedUniIds.has(u.id));

  const toggleSelectAllShown = () => {
    if (allShownSelected) {
      setSelectedUniIds(new Set());
    } else {
      setSelectedUniIds(new Set(universities.map((u) => u.id)));
    }
  };

  const toggleOneUni = (id: string) => {
    setSelectedUniIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div className="space-y-6">
      {/* Header & Sync Action */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div>
          <h3 className="font-display text-base font-black text-slate-900">
            B2B Portal Universities &amp; Country-Wise Commercial Controls
          </h3>
          <p className="mt-0.5 text-xs text-slate-600">
            Manually choose which universities appear inside <span className="font-mono">/portal</span> and independently control whether <strong>Service Charges</strong> and/or <strong>Commission Split</strong> details are visible for each individual country.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-bold text-slate-700">
            {activeCountries}/{destinations.length} Countries Live · {activeUnis}/{totalUnis} Universities Visible
          </span>
          <button
            type="button"
            onClick={() => void handleSyncCatalog()}
            disabled={syncing}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f3a5c] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#0b2b45] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'Syncing Main Catalog…' : 'Sync Main Catalog → Portal'}
          </button>
        </div>
      </div>

      {notice && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-semibold ${
            notice.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* SECTION A: COUNTRY-WISE COMMERCIAL VISIBILITY & PRICING */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        <div className="border-b border-slate-200 bg-slate-50/70 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-[#0f3a5c]" />
            <h4 className="font-display text-sm font-black text-slate-900">
              1. Country-Wise Portal Visibility, Service Charges &amp; Commission Settings
            </h4>
          </div>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Toggle Service Charge or Commission visibility per country. Partners see these live terms on <span className="font-mono">/portal/pricing</span> and <span className="font-mono">/portal/courses</span> without needing to re-sign their Master MOU.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Country &amp; Universities</th>
                <th className="px-4 py-3 font-semibold">Portal Status</th>
                <th className="px-4 py-3 font-semibold">Show Service Charge</th>
                <th className="px-4 py-3 font-semibold">Show Commission</th>
                <th className="px-4 py-3 font-semibold">Live Commercial Summary</th>
                <th className="px-4 py-3 text-right font-semibold">Configure</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {destinations.map((dest) => {
                const isSaving = savingId === `dest:${dest.id}`;
                const isEditing = editingDestId === dest.id;
                const isChina = dest.slug === 'china';
                return (
                  <React.Fragment key={dest.id}>
                    <tr className="hover:bg-slate-50/60">
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900">{dest.name}</div>
                        <div className="text-[11px] text-slate-500">
                          {dest.currencyCode} · {dest.activeUniversities} visible / {dest.totalUniversities} total uni(s)
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() =>
                            void patchDestination(dest, {
                              status: dest.status === 'ACTIVE' ? 'COMING_SOON' : 'ACTIVE',
                            })
                          }
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] font-bold transition ${
                            dest.status === 'ACTIVE'
                              ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          {dest.status === 'ACTIVE' ? (
                            <>
                              <CheckCircle2 className="h-3 w-3" /> Active on Portal
                            </>
                          ) : (
                            'Hidden / Coming Soon'
                          )}
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() =>
                            void patchDestination(dest, {
                              showServiceCharge: !dest.showServiceCharge,
                            })
                          }
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                            dest.showServiceCharge
                              ? 'border-sky-300 bg-sky-50 text-[#0f3a5c]'
                              : 'border-slate-200 bg-white text-slate-400 hover:text-slate-600'
                          }`}
                        >
                          {dest.showServiceCharge ? (
                            <>
                              <Eye className="h-3 w-3" /> Visible
                            </>
                          ) : (
                            <>
                              <EyeOff className="h-3 w-3" /> Hidden
                            </>
                          )}
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() =>
                            void patchDestination(dest, {
                              showCommission: !dest.showCommission,
                            })
                          }
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                            dest.showCommission
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                              : 'border-slate-200 bg-white text-slate-400 hover:text-slate-600'
                          }`}
                        >
                          {dest.showCommission ? (
                            <>
                              <Eye className="h-3 w-3" /> Visible
                            </>
                          ) : (
                            <>
                              <EyeOff className="h-3 w-3" /> Hidden
                            </>
                          )}
                        </button>
                      </td>
                      <td className="max-w-xs px-4 py-3 text-[11px] text-slate-600">
                        {dest.showServiceCharge && (
                          <div className="font-semibold text-[#0f3a5c]">
                            {isChina && dest.pricing.bdJw202Bdt && dest.pricing.bdFullPackageBdt
                              ? `JW202: ${formatBdt(dest.pricing.bdJw202Bdt)} | Full: ${formatBdt(dest.pricing.bdFullPackageBdt)} (incl. ${dest.pricing.includesAppFeesCount ?? 1} app fee)`
                              : dest.pricing.bdServiceFeeBdt != null && dest.pricing.bdServiceFeeBdt > 0
                                ? `Partner Fee: ${formatBdt(dest.pricing.bdServiceFeeBdt)}${dest.pricing.b2cReferenceBdt ? ` (vs ${formatBdt(dest.pricing.b2cReferenceBdt)} B2C)` : ''}`
                                : dest.pricing.serviceChargeLabel}
                          </div>
                        )}
                        {dest.showCommission && (
                          <div className="font-semibold text-emerald-700">
                            {dest.pricing.commissionShareMinPct != null &&
                            dest.pricing.commissionShareMaxPct != null
                              ? `Commission: ${dest.pricing.commissionShareMinPct}%–${dest.pricing.commissionShareMaxPct}% share`
                              : dest.pricing.commissionLabel}
                          </div>
                        )}
                        {!dest.showServiceCharge && !dest.showCommission && (
                          <span className="italic text-slate-400">
                            Ask Partner Desk (both hidden)
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => openDestPricingEditor(dest)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-[#0f3a5c] hover:bg-slate-50"
                        >
                          <SlidersHorizontal className="h-3 w-3" />
                          {isEditing ? 'Close' : 'Edit Rates'}
                        </button>
                      </td>
                    </tr>

                    {isEditing && destForm && (
                      <tr className="bg-sky-50/50">
                        <td colSpan={6} className="px-5 py-4">
                          <div className="space-y-3 rounded-xl border border-sky-200 bg-white p-4">
                            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                              <span className="font-display text-xs font-black text-[#0f3a5c]">
                                Edit B2B Commercial Rates for {dest.name}
                              </span>
                              <span className="text-[11px] text-slate-500">
                                Updates appear immediately on Partner Portal Schedule A
                              </span>
                            </div>

                            <div className="grid gap-3 sm:grid-cols-3">
                              {isChina ? (
                                <>
                                  <div>
                                    <label className="mb-1 block text-[11px] font-bold text-slate-600">
                                      China JW202 Package (BDT)
                                    </label>
                                    <input
                                      type="number"
                                      value={destForm.bdJw202Bdt ?? 50000}
                                      onChange={(e) =>
                                        setDestForm({
                                          ...destForm,
                                          bdJw202Bdt: Number(e.target.value || 0),
                                        })
                                      }
                                      className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                                    />
                                  </div>
                                  <div>
                                    <label className="mb-1 block text-[11px] font-bold text-slate-600">
                                      China Full Package (BDT)
                                    </label>
                                    <input
                                      type="number"
                                      value={destForm.bdFullPackageBdt ?? 100000}
                                      onChange={(e) =>
                                        setDestForm({
                                          ...destForm,
                                          bdFullPackageBdt: Number(e.target.value || 0),
                                        })
                                      }
                                      className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                                    />
                                  </div>
                                  <div>
                                    <label className="mb-1 block text-[11px] font-bold text-slate-600">
                                      Included Uni App Fees
                                    </label>
                                    <input
                                      type="number"
                                      value={destForm.includesAppFeesCount ?? 1}
                                      onChange={(e) =>
                                        setDestForm({
                                          ...destForm,
                                          includesAppFeesCount: Number(e.target.value || 0),
                                        })
                                      }
                                      className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                                    />
                                  </div>
                                </>
                              ) : (
                                <>
                                  <div>
                                    <label className="mb-1 block text-[11px] font-bold text-slate-600">
                                      B2B Partner Service Fee (BDT)
                                    </label>
                                    <input
                                      type="number"
                                      value={destForm.bdServiceFeeBdt ?? 60000}
                                      onChange={(e) =>
                                        setDestForm({
                                          ...destForm,
                                          bdServiceFeeBdt: Number(e.target.value || 0),
                                        })
                                      }
                                      className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                                    />
                                  </div>
                                  <div>
                                    <label className="mb-1 block text-[11px] font-bold text-slate-600">
                                      Standard B2C Reference Fee (BDT)
                                    </label>
                                    <input
                                      type="number"
                                      value={destForm.b2cReferenceBdt ?? 100000}
                                      onChange={(e) =>
                                        setDestForm({
                                          ...destForm,
                                          b2cReferenceBdt: Number(e.target.value || 0),
                                        })
                                      }
                                      className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                                    />
                                  </div>
                                </>
                              )}

                              <div>
                                <label className="mb-1 block text-[11px] font-bold text-slate-600">
                                  Commission Share Min (%)
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  max={100}
                                  value={destForm.commissionShareMinPct ?? 30}
                                  onChange={(e) =>
                                    setDestForm({
                                      ...destForm,
                                      commissionShareMinPct: Number(e.target.value || 0),
                                    })
                                  }
                                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                                />
                              </div>
                              <div>
                                <label className="mb-1 block text-[11px] font-bold text-slate-600">
                                  Commission Share Max (%)
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  max={100}
                                  value={destForm.commissionShareMaxPct ?? 70}
                                  onChange={(e) =>
                                    setDestForm({
                                      ...destForm,
                                      commissionShareMaxPct: Number(e.target.value || 0),
                                    })
                                  }
                                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                                />
                              </div>
                              <div>
                                <label className="mb-1 block text-[11px] font-bold text-slate-600">
                                  International USD Summary
                                </label>
                                <input
                                  value={destForm.usdSummary}
                                  onChange={(e) =>
                                    setDestForm({ ...destForm, usdSummary: e.target.value })
                                  }
                                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                                />
                              </div>

                              <div className="sm:col-span-3 grid gap-3 sm:grid-cols-2">
                                <div>
                                  <label className="mb-1 block text-[11px] font-bold text-slate-600">
                                    Service Charge Display Label
                                  </label>
                                  <input
                                    value={destForm.serviceChargeLabel}
                                    onChange={(e) =>
                                      setDestForm({
                                        ...destForm,
                                        serviceChargeLabel: e.target.value,
                                      })
                                    }
                                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                                  />
                                </div>
                                <div>
                                  <label className="mb-1 block text-[11px] font-bold text-slate-600">
                                    Commission Display Label
                                  </label>
                                  <input
                                    value={destForm.commissionLabel}
                                    onChange={(e) =>
                                      setDestForm({
                                        ...destForm,
                                        commissionLabel: e.target.value,
                                      })
                                    }
                                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                                  />
                                </div>
                              </div>

                              <div className="sm:col-span-3">
                                <label className="mb-1 block text-[11px] font-bold text-slate-600">
                                  Partner Notes &amp; Conditions
                                </label>
                                <input
                                  value={destForm.partnerNotes}
                                  onChange={(e) =>
                                    setDestForm({ ...destForm, partnerNotes: e.target.value })
                                  }
                                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                                />
                              </div>
                            </div>

                            <div className="flex justify-end gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingDestId(null);
                                  setDestForm(null);
                                }}
                                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                disabled={isSaving}
                                onClick={() =>
                                  void patchDestination(dest, { pricing: destForm })
                                }
                                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0b7a53] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#096845] disabled:opacity-50"
                              >
                                <Save className="h-3.5 w-3.5" />
                                {isSaving ? 'Saving…' : 'Save Country Rates'}
                              </button>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* SECTION B: MANUAL UNIVERSITY SELECTOR FOR B2B PORTAL */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        <div className="border-b border-slate-200 bg-slate-50/70 px-5 py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <UniversityIcon className="h-4 w-4 text-[#0f3a5c]" />
                <h4 className="font-display text-sm font-black text-slate-900">
                  2. Manual University Selection for B2B Portal ({universities.length} shown)
                </h4>
              </div>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Select or hide individual universities (or bulk-select by country). Only universities marked <strong>Visible on Portal</strong> appear in the partner course finder and application form.
              </p>
            </div>
            {selectedUniIds.size > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-[#0f3a5c]">
                  {selectedUniIds.size} selected
                </span>
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={() =>
                    void toggleUniversityField(
                      Array.from(selectedUniIds),
                      { isActive: true },
                      `Enabled ${selectedUniIds.size} university(ies) on the B2B Portal.`,
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-lg bg-[#0b7a53] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#096845] disabled:opacity-50"
                >
                  <Eye className="h-3.5 w-3.5" /> Show Selected on Portal
                </button>
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={() =>
                    void toggleUniversityField(
                      Array.from(selectedUniIds),
                      { isActive: false },
                      `Hidden ${selectedUniIds.size} university(ies) from the B2B Portal.`,
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-[11px] font-bold text-rose-800 hover:bg-rose-100 disabled:opacity-50"
                >
                  <EyeOff className="h-3.5 w-3.5" /> Hide Selected
                </button>
              </div>
            )}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2.5">
            <select
              value={destFilter}
              onChange={(e) => {
                setDestFilter(e.target.value);
                setSelectedUniIds(new Set());
              }}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900"
            >
              <option value="all">All Countries ({totalUnis})</option>
              {destinations.map((d) => (
                <option key={d.slug} value={d.slug}>
                  {d.name} ({d.activeUniversities}/{d.totalUniversities} visible)
                </option>
              ))}
            </select>

            <div className="relative min-w-[220px] flex-1 max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={uniSearch}
                onChange={(e) => setUniSearch(e.target.value)}
                placeholder="Search university name or city…"
                className="w-full rounded-xl border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900"
              />
            </div>

            <div className="flex items-center gap-1">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'active', label: 'Visible on Portal' },
                  { id: 'hidden', label: 'Hidden' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setVisibilityFilter(f.id)}
                  className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition ${
                    visibilityFilter === f.id
                      ? 'bg-[#0f3a5c] text-white'
                      : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {loading ? (
          <div className="p-10 text-center text-xs text-slate-500">
            Loading B2B Portal universities…
          </div>
        ) : universities.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            No universities found for this filter. Click <strong>Sync Main Catalog → Portal</strong> above to import all 12 destinations.
          </div>
        ) : (
          <div className="max-h-[560px] overflow-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 z-10 bg-slate-50 text-[11px] uppercase text-slate-500 shadow-2xs">
                <tr>
                  <th className="w-10 px-4 py-3">
                    <input
                      type="checkbox"
                      checked={allShownSelected}
                      onChange={toggleSelectAllShown}
                      aria-label="Select all visible universities"
                      className="h-3.5 w-3.5 rounded accent-[#0f3a5c]"
                    />
                  </th>
                  <th className="px-4 py-3 font-semibold">University &amp; City</th>
                  <th className="px-4 py-3 font-semibold">Country</th>
                  <th className="px-4 py-3 font-semibold">Commercial Track</th>
                  <th className="px-4 py-3 font-semibold">Featured</th>
                  <th className="px-4 py-3 text-right font-semibold">B2B Portal Visibility</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {universities.map((u) => (
                  <tr
                    key={u.id}
                    className={`transition hover:bg-slate-50/70 ${!u.isActive ? 'bg-slate-50/40 opacity-75' : ''}`}
                  >
                    <td className="px-4 py-2.5">
                      <input
                        type="checkbox"
                        checked={selectedUniIds.has(u.id)}
                        onChange={() => toggleOneUni(u.id)}
                        aria-label={`Select ${u.name}`}
                        className="h-3.5 w-3.5 rounded accent-[#0f3a5c]"
                      />
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="font-bold text-slate-900">{u.name}</div>
                      <div className="text-[11px] text-slate-500">
                        {u.city} · {u.programCount} program(s)
                        {u.isCscDesignated ? ' · CSC' : ''}
                        {u.isMoeMbbsListed ? ' · MOE MBBS' : ''}
                      </div>
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="font-semibold text-slate-700">{u.destination.name}</span>
                    </td>
                    <td className="px-4 py-2.5">
                      <select
                        disabled={bulkBusy}
                        value={u.commercialModel}
                        onChange={(e) =>
                          void toggleUniversityField(
                            [u.id],
                            {
                              commercialModel: e.target.value as
                                | 'NET_SERVICE_FEE'
                                | 'COMMISSIONABLE'
                                | 'HYBRID',
                            },
                            `Updated commercial track for ${u.name}.`,
                          )
                        }
                        className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700"
                      >
                        <option value="NET_SERVICE_FEE">Service Charge</option>
                        <option value="COMMISSIONABLE">Commissionable</option>
                        <option value="HYBRID">Hybrid</option>
                      </select>
                    </td>
                    <td className="px-4 py-2.5">
                      <button
                        type="button"
                        disabled={bulkBusy}
                        onClick={() =>
                          void toggleUniversityField(
                            [u.id],
                            { isFeatured: !u.isFeatured },
                            `${u.isFeatured ? 'Unfeatured' : 'Featured'} ${u.name} on the B2B Portal.`,
                          )
                        }
                        title={u.isFeatured ? 'Featured on top of Portal' : 'Mark as featured'}
                        className={`rounded-lg border p-1.5 transition ${
                          u.isFeatured
                            ? 'border-amber-300 bg-amber-50 text-amber-600'
                            : 'border-slate-200 bg-white text-slate-300 hover:text-slate-500'
                        }`}
                      >
                        <Star className={`h-3.5 w-3.5 ${u.isFeatured ? 'fill-amber-400' : ''}`} />
                      </button>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        disabled={bulkBusy}
                        onClick={() =>
                          void toggleUniversityField(
                            [u.id],
                            { isActive: !u.isActive },
                            `${u.isActive ? 'Hidden' : 'Enabled'} ${u.name} on the B2B Portal.`,
                          )
                        }
                        className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold transition ${
                          u.isActive
                            ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                            : 'bg-slate-200 text-slate-600 hover:bg-slate-300'
                        }`}
                      >
                        {u.isActive ? (
                          <>
                            <Eye className="h-3 w-3" /> Visible
                          </>
                        ) : (
                          <>
                            <EyeOff className="h-3 w-3" /> Hidden
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
