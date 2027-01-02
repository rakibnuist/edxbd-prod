'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  Loader2,
  Plane,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import type { SessionUser } from '@/lib/b2b-portal/auth';
import { isBrowserPortalHost, portalPath } from '@/lib/b2b-portal/portal-host';
import { PortalShell } from '@/components/portal/PortalShell';

interface VisaSuccessRow {
  id: string;
  applicationNo: string;
  status: string;
  visaStatus: string;
  intake: string;
  programName: string;
  level: string;
  approvedYear: string;
  approvedAt: string;
  student: {
    id: string;
    studentCode: string;
    firstName: string;
    lastName: string;
    email: string;
    phone: string | null;
    passportNumber: string | null;
    nationality: string;
  };
  university: { id: string; name: string; city: string; slug: string };
  destination: { id: string; slug: string; name: string };
  agency: { id: string; code: string; name: string };
}

export function PortalVisaSuccessClient({ user }: { user: SessionUser }) {
  const [isPortalHost] = useState<boolean>(() => isBrowserPortalHost());
  const toHref = (subpath: string) => portalPath(subpath, isPortalHost);
  const isAdmin = user.role === 'SUPER_ADMIN' || user.role === 'OPS_ADMIN';

  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<VisaSuccessRow[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [years, setYears] = useState<Array<{ year: string; count: number }>>([]);
  const [destinations, setDestinations] = useState<Array<{ slug: string; name: string }>>([]);

  const [selectedYear, setSelectedYear] = useState('');
  const [selectedDestination, setSelectedDestination] = useState('');
  const [q, setQ] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (selectedYear) sp.set('year', selectedYear);
      if (selectedDestination) sp.set('destination', selectedDestination);
      if (q.trim()) sp.set('q', q.trim());
      const res = await fetch(`/api/portal/visa-success?${sp.toString()}`, { cache: 'no-store' });
      if (!res.ok) return;
      const d = await res.json();
      setItems(d.items || []);
      setTotalCount(d.totalCount || 0);
      setYears(d.years || []);
      setDestinations(d.destinations || []);
    } finally {
      setLoading(false);
    }
  }, [selectedYear, selectedDestination, q]);

  useEffect(() => {
    const t = setTimeout(() => void load(), 150);
    return () => clearTimeout(t);
  }, [load]);

  return (
    <PortalShell user={user}>
      <div className="space-y-5">
        <div>
          <h1 className="font-display text-xl font-extrabold uppercase tracking-wide text-slate-900 sm:text-2xl">
            Visa Success
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Applications with an approved visa, by the year it was approved. Newest approval first.
          </p>
        </div>

        {/* Year Filter Pills */}
        <div className="flex flex-wrap items-center gap-2" role="navigation" aria-label="Year the visa was approved">
          <button
            type="button"
            onClick={() => setSelectedYear('')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
              selectedYear === ''
                ? 'bg-[var(--ap-brand)] text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            <span>All</span>
            <span className="rounded-full bg-black/10 px-1.5 py-0.5 text-[10px] ap-num">
              {totalCount}
            </span>
          </button>
          {years.map((y) => (
            <button
              key={y.year}
              type="button"
              onClick={() => setSelectedYear(y.year)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                selectedYear === y.year
                  ? 'bg-[var(--ap-brand)] text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <span>{y.year}</span>
              <span className="rounded-full bg-black/10 px-1.5 py-0.5 text-[10px] ap-num">
                {y.count}
              </span>
            </button>
          ))}
        </div>

        {/* Search & Filters */}
        <div className="ap-card space-y-3 p-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[240px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search by student, passport, email, phone, application ID or institute"
                className="input-field pl-9"
              />
            </div>
            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              className="btn-outline py-2 text-xs"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" /> Filters
            </button>
          </div>

          {showFilters && (
            <div className="grid gap-3 border-t border-slate-100 pt-3 sm:grid-cols-3">
              <div>
                <label className="label-text">Destination</label>
                <select
                  value={selectedDestination}
                  onChange={(e) => setSelectedDestination(e.target.value)}
                  className="input-field"
                >
                  <option value="">All destinations</option>
                  {destinations.map((d) => (
                    <option key={d.slug} value={d.slug}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>

        {/* Table / Empty State */}
        <div className="ap-card overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-16 text-xs text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading visa approvals…
            </div>
          ) : items.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-teal-50 text-teal-600">
                <Plane className="h-6 w-6" />
              </div>
              <h2 className="mt-3 font-display text-base font-bold text-slate-900">
                No visa approvals yet
              </h2>
              <p className="mx-auto mt-1 max-w-md text-xs text-slate-500">
                An application appears here automatically once its visa status is set to approved or
                enrolled.
              </p>
              <div className="mt-4">
                <Link href={toHref('/applications')} className="btn-outline py-2 text-xs">
                  View active applications
                </Link>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 bg-slate-50 text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Application / Student</th>
                    <th className="px-4 py-3">Passport &amp; Contact</th>
                    <th className="px-4 py-3">Institute &amp; Program</th>
                    <th className="px-4 py-3">Visa Status</th>
                    <th className="px-4 py-3">Approved</th>
                    <th className="px-4 py-3 text-right">Dossier</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5">
                        <div className="font-mono text-[11px] font-bold text-[var(--ap-brand)]">
                          {item.applicationNo}
                        </div>
                        <div className="font-bold text-slate-900">
                          {item.student.firstName} {item.student.lastName}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {item.student.nationality}
                          {isAdmin ? ` · ${item.agency.code}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-mono text-xs font-semibold text-slate-800">
                          {item.student.passportNumber || '—'}
                        </div>
                        <div className="text-[11px] text-slate-500">{item.student.email}</div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-bold text-slate-900">{item.university.name}</div>
                        <div className="text-[11px] text-slate-600">
                          {item.level} · {item.programName}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {item.destination.name} · {item.intake}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[10.5px] font-bold text-emerald-700">
                          <CheckCircle2 className="h-3 w-3" />{' '}
                          {item.status === 'ENROLLED' ? 'Enrolled' : 'Visa Approved'}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-slate-600 ap-num">
                        {new Date(item.approvedAt).toLocaleDateString('en-GB', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <Link
                          href={toHref(`/applications/${item.id}`)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-[var(--ap-brand)] hover:bg-[var(--ap-tint)]"
                        >
                          Open <ArrowRight className="h-3 w-3" />
                        </Link>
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
