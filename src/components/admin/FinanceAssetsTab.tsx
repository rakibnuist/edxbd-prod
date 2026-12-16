'use client';

import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Boxes,
  Calendar,
  CheckCircle2,
  Download,
  Loader2,
  Package,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  TrendingDown,
  Wrench,
  X,
} from 'lucide-react';
import {
  ASSET_CONDITIONS,
  ASSET_STATUSES,
  DEFAULT_ASSET_CATEGORIES,
  MIN_ASSET_USEFUL_LIFE_MONTHS,
  computeAssetValuation,
  dhakaCurrentDate,
  formatBdt,
  type AssetCondition,
  type AssetDepreciationMethod,
  type AssetStatus,
  type FinanceAssetEnrichedDto,
  type FinanceAssetsPortfolioSummary,
} from '@/lib/finance-logic';
import type { FinanceEmployeeOption } from '@/components/admin/FinanceEntryModal';

export interface FinanceAssetsResponse {
  asOfDate: string;
  rows: FinanceAssetEnrichedDto[];
  summary: FinanceAssetsPortfolioSummary;
  categories: string[];
}

interface FinanceAssetsTabProps {
  data: FinanceAssetsResponse | null;
  employees: FinanceEmployeeOption[];
  authenticatedFetch: (url: string, options?: RequestInit) => Promise<Response>;
  onReload: () => Promise<void>;
  onNotice: (tone: 'ok' | 'err', text: string) => void;
}

const USEFUL_LIFE_PRESETS = [
  { months: 12, label: '1 Year (12m)' },
  { months: 24, label: '2 Years (24m)' },
  { months: 36, label: '3 Years (36m)' },
  { months: 48, label: '4 Years (48m)' },
  { months: 60, label: '5 Years (60m)' },
  { months: 84, label: '7 Years (84m)' },
  { months: 120, label: '10 Years (120m)' },
] as const;

const CONDITION_LABELS: Record<AssetCondition, { label: string; cls: string }> = {
  excellent: { label: 'Excellent', cls: 'border-emerald-200 bg-emerald-50 text-emerald-800' },
  good: { label: 'Good', cls: 'border-sky-200 bg-sky-50 text-sky-800' },
  fair: { label: 'Fair', cls: 'border-amber-200 bg-amber-50 text-amber-800' },
  needs_repair: { label: 'Needs Repair', cls: 'border-rose-200 bg-rose-50 text-rose-800' },
};

const STATUS_LABELS: Record<AssetStatus, { label: string; cls: string }> = {
  active: { label: 'Active', cls: 'border-emerald-200 bg-emerald-50 text-emerald-800' },
  in_repair: { label: 'In Repair', cls: 'border-amber-200 bg-amber-50 text-amber-800' },
  disposed: { label: 'Disposed', cls: 'border-slate-200 bg-slate-100 text-slate-600' },
  retired: { label: 'Retired', cls: 'border-slate-200 bg-slate-100 text-slate-600' },
};

function formatLifeSpan(months: number): string {
  const yrs = months / 12;
  if (Number.isInteger(yrs)) return `${yrs} yr${yrs === 1 ? '' : 's'}`;
  return `${yrs.toFixed(1)} yrs (${months}m)`;
}

function escapeCsvCell(val: unknown): string {
  const s = String(val ?? '');
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  if (/[",\r\n]/.test(safe)) return `"${safe.replace(/"/g, '""')}"`;
  return safe;
}

export default function FinanceAssetsTab({
  data,
  employees,
  authenticatedFetch,
  onReload,
  onNotice,
}: FinanceAssetsTabProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<string>('active_all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<FinanceAssetEnrichedDto | null>(null);
  const [busyDeleteId, setBusyDeleteId] = useState<string | null>(null);

  const rows = useMemo(() => data?.rows ?? [], [data]);
  const summary = data?.summary;
  const categories = useMemo(
    () => (data?.categories && data.categories.length > 0 ? data.categories : [...DEFAULT_ASSET_CATEGORIES]),
    [data],
  );

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (categoryFilter !== 'all' && r.category !== categoryFilter) return false;
      if (statusFilter === 'active_all' && (r.status === 'disposed' || r.status === 'retired')) return false;
      if (statusFilter !== 'all' && statusFilter !== 'active_all' && r.status !== statusFilter) return false;
      if (q) {
        const hit = [
          r.assetCode,
          r.name,
          r.category,
          r.vendor,
          r.location,
          r.assignedTo,
          r.serialNumber,
          r.notes,
        ].some((v) => v && v.toLowerCase().includes(q));
        if (!hit) return false;
      }
      return true;
    });
  }, [rows, search, categoryFilter, statusFilter]);

  const handleExportCsv = () => {
    const headers = [
      'SL',
      'Asset Code',
      'Asset Name',
      'Category',
      'Quantity',
      'Purchase Date',
      'Useful Life (Months)',
      'Useful Life (Years)',
      'Depreciation Method',
      'Unit Cost (BDT)',
      'Total Cost (BDT)',
      'Salvage Value (BDT)',
      'Accumulated Depreciation (BDT)',
      'Current Book Value (BDT)',
      'Monthly Depreciation (BDT)',
      'Annual Depreciation (BDT)',
      'Months Elapsed',
      'Months Remaining',
      'End of Useful Life',
      'Vendor',
      'Location',
      'Custodian',
      'Serial / Tag',
      'Warranty Until',
      'Condition',
      'Status',
      'Notes',
    ];

    const lines = [headers.map(escapeCsvCell).join(',')];
    filteredRows.forEach((r, idx) => {
      const v = r.valuation;
      lines.push(
        [
          idx + 1,
          r.assetCode || '',
          r.name,
          r.category,
          r.quantity,
          r.purchaseDate,
          r.usefulLifeMonths,
          (r.usefulLifeMonths / 12).toFixed(1),
          r.depreciationMethod === 'none' ? 'Non-Depreciating' : 'Straight-Line',
          r.purchaseCost,
          v.totalOriginalCost,
          v.totalSalvageValue,
          v.accumulatedDepreciation,
          v.currentBookValue,
          v.monthlyDepreciation,
          v.annualDepreciation,
          v.monthsElapsed,
          v.monthsRemaining,
          v.endOfLifeDate,
          r.vendor || '',
          r.location || '',
          r.assignedTo || '',
          r.serialNumber || '',
          r.warrantyUntil || '',
          r.condition,
          r.status,
          r.notes || '',
        ]
          .map(escapeCsvCell)
          .join(','),
      );
    });

    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `eduexpress-fixed-assets-${dhakaCurrentDate()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDelete = async (asset: FinanceAssetEnrichedDto) => {
    const ok = window.confirm(`Permanently delete asset "${asset.assetCode || ''} ${asset.name}" from the Asset Register?`);
    if (!ok) return;
    setBusyDeleteId(asset.id);
    try {
      const res = await authenticatedFetch(`/api/admin/finance/assets/${asset.id}`, { method: 'DELETE' });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.error || 'Failed to delete asset');
      }
      onNotice('ok', `Deleted asset ${asset.assetCode || asset.name}.`);
      await onReload();
    } catch (err) {
      onNotice('err', err instanceof Error ? err.message : 'Unable to delete asset.');
    } finally {
      setBusyDeleteId(null);
    }
  };

  if (!data || !summary) {
    return (
      <div className="flex min-h-[260px] items-center justify-center rounded-2xl border border-slate-200 bg-white">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
          <Loader2 size={16} className="animate-spin text-[#0f3a5c]" />
          Loading Fixed Asset Register...
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* 4 Asset Portfolio KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#0f3a5c]/20 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
              Current Book Value
            </span>
            <Boxes size={15} className="text-[#0f3a5c]" />
          </div>
          <p className="mt-2 font-heading text-2xl font-bold tabular-nums text-[#071c2e]">
            {formatBdt(summary.totalBookValue)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
            Original Cost: {formatBdt(summary.activeOriginalCost)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
              Active Long-Term Assets
            </span>
            <Package size={15} className="text-[#0b7a53]" />
          </div>
          <p className="mt-2 font-heading text-2xl font-bold tabular-nums text-slate-900">
            {summary.activeItems}
            <span className="ml-1.5 text-xs font-semibold text-slate-500">
              ({summary.totalUnits} unit{summary.totalUnits === 1 ? '' : 's'})
            </span>
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Useful life ≥ 1 year (12+ months) · {summary.disposedOrRetiredItems} retired
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
              Annual Depreciation
            </span>
            <TrendingDown size={15} className="text-amber-700" />
          </div>
          <p className="mt-2 font-heading text-2xl font-bold tabular-nums text-amber-800">
            {formatBdt(summary.annualDepreciationRunRate)}
            <span className="text-xs font-semibold text-slate-400">/yr</span>
          </p>
          <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
            {formatBdt(summary.monthlyDepreciationRunRate)}/mo · Accum: {formatBdt(summary.totalAccumulatedDepreciation)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
              Health &amp; Warranty Watch
            </span>
            {summary.inRepairItems > 0 || summary.warrantyExpiringCount > 0 ? (
              <AlertTriangle size={15} className="text-rose-600" />
            ) : (
              <ShieldCheck size={15} className="text-emerald-600" />
            )}
          </div>
          <p className="mt-2 font-heading text-2xl font-bold tabular-nums text-slate-900">
            {summary.inRepairItems}
            <span className="ml-1.5 text-xs font-semibold text-slate-500">repair / alert</span>
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            {summary.warrantyExpiringCount} warrant{summary.warrantyExpiringCount === 1 ? 'y' : 'ies'} expiring within 60d
          </p>
        </div>
      </div>

      {/* Category Breakdown Strip */}
      {summary.byCategory.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
              Active Book Value by Asset Category (Click to Filter)
            </h3>
            {categoryFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setCategoryFilter('all')}
                className="text-[11px] font-bold text-[#0f3a5c] hover:underline"
              >
                Show all categories
              </button>
            )}
          </div>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {summary.byCategory.map((cat) => {
              const active = categoryFilter === cat.name;
              return (
                <button
                  key={cat.name}
                  type="button"
                  onClick={() => setCategoryFilter(active ? 'all' : cat.name)}
                  className={`rounded-xl border px-3 py-2 text-left transition ${
                    active
                      ? 'border-[#0f3a5c] bg-[#0f3a5c] text-white'
                      : 'border-slate-200 bg-slate-50/70 text-slate-800 hover:border-[#0f3a5c]/40 hover:bg-white'
                  }`}
                >
                  <div className="text-[11px] font-bold">{cat.name}</div>
                  <div className={`mt-0.5 font-mono text-[11px] font-extrabold tabular-nums ${active ? 'text-emerald-200' : 'text-[#0b7a53]'}`}>
                    {formatBdt(cat.bookValue)}{' '}
                    <span className={`font-sans text-[10px] font-normal ${active ? 'text-slate-200' : 'text-slate-500'}`}>
                      ({cat.count} · {cat.units}u)
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Toolbar & Register Table */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/60 px-5 py-4">
          <div>
            <h2 className="font-heading text-base font-bold text-[#071c2e]">
              Fixed Asset Register (Useful Life ≥ 1 Year)
            </h2>
            <p className="text-xs text-slate-500">
              Track company laptops, studio gear, furniture, appliances, software licenses &amp; deposits with automatic straight-line depreciation as of {data.asOfDate}.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f3a5c] px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#071c2e]"
            >
              <Plus size={14} /> Add Long-Term Asset
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredRows.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              <Download size={13} /> Export CSV
            </button>
          </div>
        </div>

        {/* Search & Filter Row */}
        <div className="grid grid-cols-1 gap-2.5 border-b border-slate-100 px-5 py-3 sm:grid-cols-12 print:hidden">
          <div className="relative sm:col-span-5">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search asset tag, name, serial, vendor, location, custodian..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-1.5 pl-9 pr-3 text-xs font-medium text-slate-900 focus:border-[#0f3a5c] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="sm:col-span-4">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 focus:border-[#0f3a5c] focus:outline-none"
            >
              <option value="all">All Categories</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-3">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 focus:border-[#0f3a5c] focus:outline-none"
            >
              <option value="active_all">Active &amp; In Repair ({summary.activeItems})</option>
              <option value="all">All Assets ({summary.totalItems})</option>
              <option value="active">Active Only</option>
              <option value="in_repair">In Repair</option>
              <option value="disposed">Disposed</option>
              <option value="retired">Retired</option>
            </select>
          </div>
        </div>

        {filteredRows.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <Boxes size={28} className="mx-auto text-slate-300" />
            <p className="mt-2 text-sm font-bold text-slate-800">
              {rows.length === 0 ? 'No long-term assets registered yet.' : 'No assets match the current filter.'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Click <strong>+ Add Long-Term Asset</strong> to register laptops, studio gear, furniture, office equipment, or deposits used for 1+ year.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Cards */}
            <div className="divide-y divide-slate-100 md:hidden print:hidden">
              {filteredRows.map((asset, idx) => {
                const v = asset.valuation;
                const cond = CONDITION_LABELS[asset.condition] || CONDITION_LABELS.good;
                const st = STATUS_LABELS[asset.status] || STATUS_LABELS.active;

                return (
                  <div key={`am-${asset.id}`} className="space-y-2 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded bg-[#0f3a5c] px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                            #{idx + 1}
                          </span>
                          {asset.assetCode && (
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#0f3a5c]">
                              {asset.assetCode}
                            </span>
                          )}
                          <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${st.cls}`}>
                            {st.label}
                          </span>
                        </div>
                        <h4 className="mt-1 text-sm font-bold text-slate-900">
                          {asset.name} {asset.quantity > 1 ? `×${asset.quantity}` : ''}
                        </h4>
                        <p className="text-[11px] text-slate-500">
                          {asset.category} · {asset.location || 'Dhanmondi HQ'}
                          {asset.assignedTo ? ` · ${asset.assignedTo}` : ''}
                        </p>
                      </div>
                      <div className="text-right">
                        <div className="font-mono text-sm font-extrabold tabular-nums text-[#0b7a53]">
                          {formatBdt(v.currentBookValue)}
                        </div>
                        <div className="font-mono text-[10px] text-slate-400">
                          Cost: {formatBdt(v.totalOriginalCost)}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                      <span>
                        Bought {asset.purchaseDate} · Life: <strong>{formatLifeSpan(asset.usefulLifeMonths)}</strong> ({v.monthsRemaining}m left)
                      </span>
                      <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${cond.cls}`}>
                        {cond.label}
                      </span>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(asset);
                          setModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700"
                      >
                        <Pencil size={11} /> Edit
                      </button>
                      <button
                        type="button"
                        disabled={busyDeleteId === asset.id}
                        onClick={() => handleDelete(asset)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 disabled:opacity-50"
                      >
                        <Trash2 size={11} /> Delete
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full min-w-[1060px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/90 text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                    <th className="w-12 px-2.5 py-3 text-center">SL</th>
                    <th className="px-3 py-3">Asset &amp; Tag</th>
                    <th className="px-3 py-3">Category · Location · Custodian</th>
                    <th className="px-3 py-3">Acquired &amp; Useful Life (≥1 Yr)</th>
                    <th className="px-3 py-3 text-right">Original Cost</th>
                    <th className="px-3 py-3 text-right">Depreciation</th>
                    <th className="px-3 py-3 text-right">Current Book Value</th>
                    <th className="px-3 py-3">Condition &amp; Status</th>
                    <th className="px-3 py-3 text-right print:hidden">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRows.map((asset, idx) => {
                    const v = asset.valuation;
                    const cond = CONDITION_LABELS[asset.condition] || CONDITION_LABELS.good;
                    const st = STATUS_LABELS[asset.status] || STATUS_LABELS.active;

                    return (
                      <tr key={asset.id} className="transition hover:bg-slate-50/70">
                        <td className="w-12 px-2.5 py-3 text-center align-top">
                          <span className="inline-flex min-w-[26px] items-center justify-center rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-extrabold tabular-nums text-slate-700">
                            {idx + 1}
                          </span>
                        </td>

                        <td className="px-3 py-3 align-top">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {asset.assetCode && (
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#0f3a5c]">
                                {asset.assetCode}
                              </span>
                            )}
                            {asset.quantity > 1 && (
                              <span className="rounded bg-blue-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-blue-800">
                                ×{asset.quantity}
                              </span>
                            )}
                          </div>
                          <div className="mt-1 font-bold text-slate-900">{asset.name}</div>
                          {(asset.serialNumber || asset.vendor) && (
                            <div className="mt-0.5 text-[11px] text-slate-500">
                              {[asset.vendor, asset.serialNumber ? `SN: ${asset.serialNumber}` : null]
                                .filter(Boolean)
                                .join(' · ')}
                            </div>
                          )}
                          {asset.notes && (
                            <div className="mt-0.5 max-w-[230px] truncate text-[10px] text-slate-400" title={asset.notes}>
                              {asset.notes}
                            </div>
                          )}
                        </td>

                        <td className="px-3 py-3 align-top">
                          <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                            {asset.category}
                          </span>
                          <div className="mt-1 font-semibold text-slate-800">{asset.location || 'Dhanmondi HQ'}</div>
                          {asset.assignedTo && (
                            <div className="mt-0.5 text-[11px] text-slate-500">Custodian: {asset.assignedTo}</div>
                          )}
                        </td>

                        <td className="px-3 py-3 align-top">
                          <div className="flex items-center gap-1 font-mono text-[11px] font-bold text-slate-800">
                            <Calendar size={11} className="text-slate-400" />
                            {asset.purchaseDate}
                          </div>
                          <div className="mt-1 border-l-2 border-slate-200 pl-2 text-[10px] text-slate-600">
                            <div>
                              Life: <strong>{formatLifeSpan(asset.usefulLifeMonths)}</strong>
                            </div>
                            <div className="font-mono text-slate-500">
                              {asset.status === 'disposed' || asset.status === 'retired'
                                ? `Closed ${asset.disposedOn || ''}`
                                : v.monthsRemaining > 0
                                  ? `${v.monthsRemaining}m left (to ${v.endOfLifeDate})`
                                  : 'Fully depreciated'}
                            </div>
                          </div>
                        </td>

                        <td className="px-3 py-3 text-right align-top font-mono tabular-nums">
                          <div className="font-bold text-slate-800">{formatBdt(v.totalOriginalCost)}</div>
                          {asset.quantity > 1 && (
                            <div className="text-[10px] text-slate-400">
                              {formatBdt(asset.purchaseCost)} / unit
                            </div>
                          )}
                          {v.totalSalvageValue > 0 && (
                            <div className="text-[10px] text-slate-400">Salvage: {formatBdt(v.totalSalvageValue)}</div>
                          )}
                        </td>

                        <td className="px-3 py-3 text-right align-top font-mono tabular-nums">
                          {asset.depreciationMethod === 'none' ? (
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-sans text-[10px] font-semibold text-slate-600">
                              Non-Depreciating
                            </span>
                          ) : (
                            <>
                              <div className="font-semibold text-amber-800">
                                -{formatBdt(v.accumulatedDepreciation)}
                              </div>
                              <div className="text-[10px] text-slate-500">
                                {formatBdt(v.monthlyDepreciation)}/mo ({v.depreciationPct}%)
                              </div>
                              <div className="ml-auto mt-1 h-1.5 w-20 overflow-hidden rounded-full bg-slate-200">
                                <div
                                  className="h-full rounded-full bg-amber-500"
                                  style={{ width: `${v.depreciationPct}%` }}
                                />
                              </div>
                            </>
                          )}
                        </td>

                        <td className="px-3 py-3 text-right align-top font-mono tabular-nums">
                          <div className="text-sm font-extrabold text-[#0b7a53]">
                            {formatBdt(v.currentBookValue)}
                          </div>
                          {asset.disposalValue !== null && asset.disposalValue !== undefined && (
                            <div className="text-[10px] text-slate-500">
                              Recovery: {formatBdt(asset.disposalValue)}
                            </div>
                          )}
                        </td>

                        <td className="px-3 py-3 align-top">
                          <div className="flex flex-col items-start gap-1">
                            <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${st.cls}`}>
                              {asset.status === 'in_repair' && <Wrench size={9} />}
                              {st.label}
                            </span>
                            <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${cond.cls}`}>
                              {cond.label}
                            </span>
                            {asset.warrantyUntil && (
                              <span
                                className={`font-mono text-[10px] font-semibold ${
                                  v.warrantyStatus === 'expiring_soon'
                                    ? 'text-amber-700'
                                    : v.warrantyStatus === 'expired'
                                      ? 'text-slate-400 line-through'
                                      : 'text-emerald-700'
                                }`}
                              >
                                War: {asset.warrantyUntil}
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="px-3 py-3 text-right align-top print:hidden">
                          <div className="inline-flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditing(asset);
                                setModalOpen(true);
                              }}
                              className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                              title="Edit asset"
                            >
                              <Pencil size={13} />
                            </button>
                            <button
                              type="button"
                              disabled={busyDeleteId === asset.id}
                              onClick={() => handleDelete(asset)}
                              className="rounded-lg border border-rose-200 bg-rose-50/70 p-1.5 text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                              title="Delete asset"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {modalOpen && (
        <AssetEntryModal
          initial={editing}
          categories={categories}
          employees={employees}
          authenticatedFetch={authenticatedFetch}
          onClose={() => {
            setModalOpen(false);
            setEditing(null);
          }}
          onSaved={async (msg) => {
            setModalOpen(false);
            setEditing(null);
            onNotice('ok', msg);
            await onReload();
          }}
        />
      )}
    </div>
  );
}

function AssetEntryModal({
  initial,
  categories,
  employees,
  authenticatedFetch,
  onClose,
  onSaved,
}: {
  initial: FinanceAssetEnrichedDto | null;
  categories: string[];
  employees: FinanceEmployeeOption[];
  authenticatedFetch: (url: string, options?: RequestInit) => Promise<Response>;
  onClose: () => void;
  onSaved: (message: string) => Promise<void>;
}) {
  const isEdit = Boolean(initial);
  const [name, setName] = useState(initial?.name || '');
  const [assetCode, setAssetCode] = useState(initial?.assetCode || '');
  const [category, setCategory] = useState(initial?.category || categories[0] || 'Computers & IT');
  const [purchaseDate, setPurchaseDate] = useState(initial?.purchaseDate || dhakaCurrentDate());
  const [purchaseCost, setPurchaseCost] = useState(initial ? String(initial.purchaseCost) : '');
  const [quantity, setQuantity] = useState(initial ? String(initial.quantity) : '1');
  const [salvageValue, setSalvageValue] = useState(initial ? String(initial.salvageValue) : '0');
  const [usefulLifeMonths, setUsefulLifeMonths] = useState(initial ? String(initial.usefulLifeMonths) : '36');
  const [depreciationMethod, setDepreciationMethod] = useState<AssetDepreciationMethod>(
    initial?.depreciationMethod || 'straight_line',
  );
  const [vendor, setVendor] = useState(initial?.vendor || '');
  const [location, setLocation] = useState(initial?.location || 'Dhanmondi HQ');
  const [employeeId, setEmployeeId] = useState(initial?.employeeId || '');
  const [assignedTo, setAssignedTo] = useState(initial?.assignedTo || '');
  const [serialNumber, setSerialNumber] = useState(initial?.serialNumber || '');
  const [warrantyUntil, setWarrantyUntil] = useState(initial?.warrantyUntil || '');
  const [condition, setCondition] = useState<AssetCondition>(initial?.condition || 'excellent');
  const [status, setStatus] = useState<AssetStatus>(initial?.status || 'active');
  const [disposedOn, setDisposedOn] = useState(initial?.disposedOn || '');
  const [disposalValue, setDisposalValue] = useState(
    initial?.disposalValue !== null && initial?.disposalValue !== undefined ? String(initial.disposalValue) : '',
  );
  const [notes, setNotes] = useState(initial?.notes || '');
  const [recordAsExpense, setRecordAsExpense] = useState(false);

  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const preview = useMemo(() => {
    const costNum = Number(purchaseCost) || 0;
    const salvageNum = Number(salvageValue) || 0;
    const lifeNum = Math.max(MIN_ASSET_USEFUL_LIFE_MONTHS, Number(usefulLifeMonths) || 36);
    const qtyNum = Math.max(1, Math.round(Number(quantity) || 1));
    return computeAssetValuation({
      purchaseDate: purchaseDate || dhakaCurrentDate(),
      purchaseCost: costNum,
      salvageValue: salvageNum,
      usefulLifeMonths: lifeNum,
      depreciationMethod,
      quantity: qtyNum,
      status,
      disposedOn: disposedOn || null,
      warrantyUntil: warrantyUntil || null,
    });
  }, [purchaseDate, purchaseCost, salvageValue, usefulLifeMonths, depreciationMethod, quantity, status, disposedOn, warrantyUntil]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);

    const lifeNum = Math.round(Number(usefulLifeMonths));
    if (!Number.isFinite(lifeNum) || lifeNum < MIN_ASSET_USEFUL_LIFE_MONTHS) {
      setErr('Useful life must be at least 12 months (1 year) for a fixed asset.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        assetCode: assetCode.trim() || null,
        name: name.trim(),
        category: category.trim(),
        purchaseDate,
        purchaseCost: Number(purchaseCost) || 0,
        quantity: Math.max(1, Math.round(Number(quantity) || 1)),
        salvageValue: Number(salvageValue) || 0,
        usefulLifeMonths: lifeNum,
        depreciationMethod,
        vendor: vendor.trim() || null,
        location: location.trim() || 'Dhanmondi HQ',
        employeeId: employeeId || null,
        assignedTo: assignedTo.trim() || null,
        serialNumber: serialNumber.trim() || null,
        warrantyUntil: warrantyUntil || null,
        condition,
        status,
        disposedOn: status === 'disposed' || status === 'retired' ? disposedOn || dhakaCurrentDate() : null,
        disposalValue: status === 'disposed' || status === 'retired' && disposalValue !== '' ? Number(disposalValue) : null,
        notes: notes.trim() || null,
        ...(!isEdit ? { recordAsExpense } : {}),
      };

      const url = isEdit ? `/api/admin/finance/assets/${initial!.id}` : '/api/admin/finance/assets';
      const res = await authenticatedFetch(url, {
        method: isEdit ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || json.message || 'Unable to save asset');

      await onSaved(
        isEdit
          ? `Updated asset "${name.trim()}".`
          : `Added asset "${name.trim()}"${json.linkedExpenseId ? ' and recorded matching cashbook expense' : ''}.`,
      );
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h3 className="font-heading text-base font-bold text-[#071c2e]">
              {isEdit ? `Edit Asset (${initial?.assetCode || 'Asset'})` : 'Register Long-Term Asset (≥ 1 Year)'}
            </h3>
            <p className="text-xs text-slate-500">
              Capital assets used by EduExpress for 12 months or longer with automatic book-value tracking.
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5 text-xs">
          {err && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 font-semibold text-rose-800">
              {err}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block font-bold text-slate-700">Asset Name *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., MacBook Air M2, Dhanmondi 2-Ton AC, Studio Camera"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900 focus:border-[#0f3a5c] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block font-bold text-slate-700">Asset Code</label>
              <input
                type="text"
                value={assetCode}
                onChange={(e) => setAssetCode(e.target.value)}
                placeholder="Auto (AST-0001)"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-slate-900 focus:border-[#0f3a5c] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block font-bold text-slate-700">Category *</label>
              <select
                value={category}
                onChange={(e) => {
                  const next = e.target.value;
                  setCategory(next);
                  if (next === 'Security Deposits') setDepreciationMethod('none');
                }}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-slate-900 focus:border-[#0f3a5c] focus:outline-none"
              >
                {categories.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-bold text-slate-700">Purchase Date *</label>
              <input
                type="date"
                required
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900 focus:border-[#0f3a5c] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block font-bold text-slate-700">Quantity</label>
              <input
                type="number"
                min={1}
                max={10000}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 tabular-nums text-slate-900 focus:border-[#0f3a5c] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block font-bold text-slate-700">Unit Cost (BDT ৳) *</label>
              <input
                type="number"
                required
                min={0}
                step="1"
                value={purchaseCost}
                onChange={(e) => setPurchaseCost(e.target.value)}
                placeholder="85000"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono tabular-nums text-slate-900 focus:border-[#0f3a5c] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block font-bold text-slate-700">Salvage Value (৳)</label>
              <input
                type="number"
                min={0}
                step="1"
                value={salvageValue}
                onChange={(e) => setSalvageValue(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono tabular-nums text-slate-900 focus:border-[#0f3a5c] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block font-bold text-slate-700">Useful Life (Months, ≥12) *</label>
              <input
                type="number"
                required
                min={MIN_ASSET_USEFUL_LIFE_MONTHS}
                max={600}
                value={usefulLifeMonths}
                onChange={(e) => setUsefulLifeMonths(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono tabular-nums text-slate-900 focus:border-[#0f3a5c] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block font-bold text-slate-700">Depreciation</label>
              <select
                value={depreciationMethod}
                onChange={(e) => setDepreciationMethod(e.target.value as AssetDepreciationMethod)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-slate-900 focus:border-[#0f3a5c] focus:outline-none"
              >
                <option value="straight_line">Straight-Line</option>
                <option value="none">None (e.g. Deposit)</option>
              </select>
            </div>
          </div>

          {/* Quick Useful Life Presets */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Presets:</span>
            {USEFUL_LIFE_PRESETS.map((p) => (
              <button
                key={p.months}
                type="button"
                onClick={() => setUsefulLifeMonths(String(p.months))}
                className={`rounded-lg border px-2 py-0.5 text-[10px] font-bold transition ${
                  Number(usefulLifeMonths) === p.months
                    ? 'border-[#0f3a5c] bg-[#0f3a5c] text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* Live Valuation Preview */}
          <div className="grid grid-cols-3 gap-2 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 text-center">
            <div>
              <div className="text-[10px] font-bold uppercase text-slate-500">Total Cost</div>
              <div className="mt-0.5 font-mono text-sm font-extrabold text-slate-900">
                {formatBdt(preview.totalOriginalCost)}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase text-slate-500">Current Book Value</div>
              <div className="mt-0.5 font-mono text-sm font-extrabold text-[#0b7a53]">
                {formatBdt(preview.currentBookValue)}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase text-slate-500">Monthly / Yearly Dep.</div>
              <div className="mt-0.5 font-mono text-xs font-bold text-amber-800">
                {formatBdt(preview.monthlyDepreciation)}/mo · {formatBdt(preview.annualDepreciation)}/yr
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block font-bold text-slate-700">Location / Branch</label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Dhanmondi HQ"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900 focus:border-[#0f3a5c] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block font-bold text-slate-700">Assigned Custodian</label>
              <select
                value={employeeId}
                onChange={(e) => {
                  const id = e.target.value;
                  setEmployeeId(id);
                  const emp = employees.find((x) => x.id === id);
                  if (emp) setAssignedTo(emp.name);
                }}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-slate-900 focus:border-[#0f3a5c] focus:outline-none"
              >
                <option value="">Office / Shared</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-bold text-slate-700">Vendor / Supplier</label>
              <input
                type="text"
                value={vendor}
                onChange={(e) => setVendor(e.target.value)}
                placeholder="Star Tech, Hatil, Ryans..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900 focus:border-[#0f3a5c] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block font-bold text-slate-700">Serial / Invoice #</label>
              <input
                type="text"
                value={serialNumber}
                onChange={(e) => setSerialNumber(e.target.value)}
                placeholder="SN / IMEI / Inv#"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-slate-900 focus:border-[#0f3a5c] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block font-bold text-slate-700">Warranty Until</label>
              <input
                type="date"
                value={warrantyUntil}
                onChange={(e) => setWarrantyUntil(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900 focus:border-[#0f3a5c] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block font-bold text-slate-700">Condition</label>
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value as AssetCondition)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-slate-900 focus:border-[#0f3a5c] focus:outline-none"
              >
                {ASSET_CONDITIONS.map((c) => (
                  <option key={c} value={c}>
                    {CONDITION_LABELS[c].label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-bold text-slate-700">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as AssetStatus)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-slate-900 focus:border-[#0f3a5c] focus:outline-none"
              >
                {ASSET_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABELS[s].label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {(status === 'disposed' || status === 'retired') && (
            <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-bold text-slate-700">Disposal / Retirement Date</label>
                <input
                  type="date"
                  value={disposedOn}
                  onChange={(e) => setDisposedOn(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-slate-900 focus:border-[#0f3a5c] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">Sale / Recovery Value (BDT ৳)</label>
                <input
                  type="number"
                  min={0}
                  value={disposalValue}
                  onChange={(e) => setDisposalValue(e.target.value)}
                  placeholder="0"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-slate-900 focus:border-[#0f3a5c] focus:outline-none"
                />
              </div>
            </div>
          )}

          <div>
            <label className="mb-1 block font-bold text-slate-700">Notes</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Specs, receipt reference, maintenance notes..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900 focus:border-[#0f3a5c] focus:outline-none"
            />
          </div>

          {!isEdit && (
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-blue-200 bg-blue-50/60 px-3 py-2.5 text-xs font-semibold text-blue-950">
              <input
                type="checkbox"
                checked={recordAsExpense}
                onChange={(e) => setRecordAsExpense(e.target.checked)}
                className="rounded border-blue-300 text-[#0f3a5c]"
              />
              Also record this purchase in the Cashbook Expense Ledger (leave unchecked if registering an existing office asset already paid for earlier)
            </label>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 font-bold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f3a5c] px-4 py-2 font-bold text-white shadow-xs hover:bg-[#071c2e] disabled:opacity-50"
            >
              {saving ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
              {isEdit ? 'Save Changes' : 'Register Asset'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
