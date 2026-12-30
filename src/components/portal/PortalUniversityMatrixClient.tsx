'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Download, ExternalLink, Printer, Search } from 'lucide-react';
import type { SessionUser } from '@/lib/b2b-portal/auth';
import { PortalShell } from '@/components/portal/PortalShell';
import { formatDualSingle } from '@/lib/b2b-portal/currency';

interface MatrixRow {
  id: string;
  slug: string;
  name: string;
  city: string;
  logo: string | null;
  destination: { name: string; currencyCode: string; currencySymbol: string; localPerUsd: number };
  isCscDesignated: boolean;
  intakes: string[];
  minAcademicPercent: number | null;
  maxStudyGapYears: number | null;
  ieltsOverall: number | null;
  ieltsMinBand: number | null;
  moiAccepted: boolean;
  cscaRequired: boolean;
  applicationFeeLocal: number | null;
  depositLocal: number | null;
  offerTatDays: number | null;
  jwTatDays: number | null;
  prospectusUrl: string | null;
  commercialModel: string;
  programCount: number;
}

export function PortalUniversityMatrixClient({
  user,
  cities,
}: {
  user: SessionUser;
  cities: string[];
}) {
  const [q, setQ] = useState('');
  const [city, setCity] = useState('');
  const [commercialModel, setCommercialModel] = useState('');
  const [rows, setRows] = useState<MatrixRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (q.trim()) sp.set('q', q.trim());
      if (city) sp.set('city', city);
      if (commercialModel) sp.set('commercialModel', commercialModel);
      const res = await fetch(`/api/portal/university-matrix?${sp.toString()}`);
      if (!res.ok) return;
      const data = await res.json();
      setRows(data.universities || []);
    } finally {
      setLoading(false);
    }
  }, [q, city, commercialModel]);

  useEffect(() => {
    const t = setTimeout(() => void load(), 180);
    return () => clearTimeout(t);
  }, [load]);

  return (
    <PortalShell user={user}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-extrabold text-brand-950">
              University Entry &amp; Turnaround Matrix
            </h1>
            <p className="mt-0.5 text-xs text-ink-soft">
              One-glance counselor cheat sheet across {rows.length} verified universities — Academic
              %, IELTS/MOI, Study Gap, CSCA, App Fee, Deposit, Offer &amp; JW202 TAT, and Prospectus
              links.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 print:hidden">
            <a
              href="/api/portal/export?type=matrix"
              className="btn-outline py-2 text-xs"
            >
              <Download className="h-3.5 w-3.5" /> Export Excel / CSV
            </a>
            <button
              type="button"
              onClick={() => window.print()}
              className="btn-navy py-2 text-xs"
            >
              <Printer className="h-3.5 w-3.5" /> Print PDF Matrix
            </button>
          </div>
        </div>

        <div className="card grid gap-3 p-4 md:grid-cols-4 print:hidden">
          <div className="relative md:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-ink-mute" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search university name or city..."
              className="input-field pl-9"
            />
          </div>
          <select value={city} onChange={(e) => setCity(e.target.value)} className="input-field">
            <option value="">All Cities</option>
            {cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            value={commercialModel}
            onChange={(e) => setCommercialModel(e.target.value)}
            className="input-field"
          >
            <option value="">All B2B Models</option>
            <option value="COMMISSIONABLE">Commission Eligible (Self-Funded)</option>
            <option value="NET_SERVICE_FEE">Net Service Fee Tracks</option>
          </select>
        </div>

        <div className="card overflow-hidden">
          {loading ? (
            <div className="p-10 text-center text-xs text-ink-mute">Loading matrix...</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-surface-subtle text-[10px] uppercase text-ink-mute">
                  <tr>
                    <th className="px-4 py-3 font-semibold">University &amp; Intakes</th>
                    <th className="px-3 py-3 font-semibold">Min %</th>
                    <th className="px-3 py-3 font-semibold">IELTS / MOI</th>
                    <th className="px-3 py-3 font-semibold">Max Gap</th>
                    <th className="px-3 py-3 font-semibold">CSCA</th>
                    <th className="px-3 py-3 font-semibold">App Fee / Deposit</th>
                    <th className="px-3 py-3 font-semibold">Offer / JW TAT</th>
                    <th className="px-3 py-3 font-semibold">B2B Model</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-rule">
                  {rows.slice(0, 120).map((u) => (
                    <tr key={u.id} className="hover:bg-surface-subtle/50">
                      <td className="px-4 py-3">
                        <div className="font-bold text-ink">{u.name}</div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-ink-mute">
                          <span>
                            {u.city}, {u.destination.name}
                          </span>
                          <span>• {u.intakes.join('/')}</span>
                          {u.prospectusUrl && (
                            <a
                              href={u.prospectusUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-0.5 font-semibold text-brand-700 hover:underline"
                            >
                              Prospectus <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-3 font-semibold text-ink">
                        {u.minAcademicPercent ? `${u.minAcademicPercent}%` : '—'}
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-semibold text-ink">
                          {u.ieltsOverall ? `IELTS ${u.ieltsOverall}` : '—'}
                        </div>
                        <div className="text-[10px] text-ink-mute">
                          MOI: {u.moiAccepted ? 'Accepted' : 'Not Accepted'}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-ink-soft">
                        {u.maxStudyGapYears ? `${u.maxStudyGapYears} yrs` : 'Flexible'}
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            u.cscaRequired
                              ? 'bg-amberx-50 text-amberx-600'
                              : 'bg-surface-muted text-ink-mute'
                          }`}
                        >
                          {u.cscaRequired ? 'UG Prep Rec.' : 'Optional'}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-semibold text-ink">
                          App: {formatDualSingle(u.applicationFeeLocal, u.destination, 'LOCAL')}
                        </div>
                        <div className="text-[10px] text-ink-mute">
                          Dep: {formatDualSingle(u.depositLocal, u.destination, 'LOCAL')}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-ink-soft">
                        <div>Offer: ~{u.offerTatDays ?? 14}d</div>
                        <div className="text-[10px] text-ink-mute">JW202: ~{u.jwTatDays ?? 21}d</div>
                      </td>
                      <td className="px-3 py-3">
                        {u.commercialModel === 'COMMISSIONABLE' ? (
                          <span className="rounded bg-jade-50 px-2 py-0.5 text-[10px] font-bold text-jade-700">
                            Self-Funded Comm.
                          </span>
                        ) : (
                          <span className="rounded bg-brand-50 px-2 py-0.5 text-[10px] font-semibold text-brand-800">
                            Net Service Fee
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </PortalShell>
  );
}
