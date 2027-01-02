'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Plus,
  Search,
  ArrowRight,
  X,
  Loader2,
  HandCoins,
  ReceiptText,
} from 'lucide-react';
import type { SessionUser } from '@/lib/b2b-portal/auth';
import { PortalShell } from '@/components/portal/PortalShell';
import { APPLICATION_STATUSES, FUNDING_TRACKS } from '@/lib/b2b-portal/constants';
import { formatCommissionAmount, formatUsd } from '@/lib/b2b-portal/currency';

interface AppRow {
  id: string;
  applicationNo: string;
  programNameSnapshot: string;
  levelSnapshot: string;
  intake: string;
  fundingTrack: string;
  status: string;
  commercialModelSnapshot: string;
  universityAppFeeLocal: number | null;
  b2bServiceFeeUsd: number | null;
  commissionUsd: number | null;
  student: { firstName: string; lastName: string; nationality: string; studentCode: string };
  university: { name: string; city: string; slug: string };
  destination: { name: string; currencyCode: string };
  agency: { name: string; code: string };
  _count: { documents: number; events: number };
}

interface UniOption {
  id: string;
  name: string;
  city: string;
  commercialModel: string;
  destination?: { slug: string; name: string; currencyCode: string };
  programs: Array<{
    id: string;
    name: string;
    level: string;
    commercialModel: string;
    b2bServiceFeeUsd: number | null;
    b2bCommissionType?: string | null;
    b2bCommissionValue: number | null;
    serviceFeeTrigger?: string | null;
    applicationFeeLocal: number | null;
  }>;
}

interface StudentOption {
  id: string;
  studentCode: string;
  firstName: string;
  lastName: string;
  nationality: string;
}

export function PortalApplicationsClient({
  user,
  students,
  universities,
  initialNew,
  initialStudentId,
  initialUniversityId,
  initialProgramId,
  initialStatus = '',
  initialOffer = '',
}: {
  user: SessionUser;
  students: StudentOption[];
  universities: UniOption[];
  initialNew: boolean;
  initialStudentId: string;
  initialUniversityId: string;
  initialProgramId: string;
  initialStatus?: string;
  initialOffer?: string;
}) {
  const router = useRouter();
  const isAdmin = user.role === 'SUPER_ADMIN' || user.role === 'OPS_ADMIN';
  const [apps, setApps] = useState<AppRow[]>([]);
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState(initialStatus);
  const [offerFilter, setOfferFilter] = useState(initialOffer);
  const [loading, setLoading] = useState(true);

  const [showNew, setShowNew] = useState(initialNew);
  const [studentId, setStudentId] = useState(initialStudentId || students[0]?.id || '');
  const [uniSearch, setUniSearch] = useState('');
  const [universityId, setUniversityId] = useState(initialUniversityId || universities[0]?.id || '');
  const [programId, setProgramId] = useState(initialProgramId || '');
  const [intake, setIntake] = useState('September 2027');
  const [fundingTrack, setFundingTrack] = useState('SELF_FUNDED');
  const [agencyNotes, setAgencyNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const filteredUnis = uniSearch.trim()
    ? universities.filter(
        (u) =>
          u.name.toLowerCase().includes(uniSearch.toLowerCase()) ||
          u.city.toLowerCase().includes(uniSearch.toLowerCase())
      )
    : universities;

  const selectedUni = universities.find((u) => u.id === universityId);
  const selectedProgram = selectedUni?.programs.find((p) => p.id === programId);

  const isChinaSelected = (selectedUni?.destination?.slug || 'china') === 'china';
  const previewCommercialModel = isChinaSelected
    ? (selectedProgram?.commercialModel || selectedUni?.commercialModel) === 'COMMISSIONABLE' &&
      fundingTrack === 'SELF_FUNDED'
      ? 'COMMISSIONABLE'
      : 'NET_SERVICE_FEE'
    : (selectedProgram?.commercialModel || selectedUni?.commercialModel) === 'COMMISSIONABLE'
      ? 'COMMISSIONABLE'
      : 'NET_SERVICE_FEE';

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (q.trim()) sp.set('q', q.trim());
      if (statusFilter) sp.set('status', statusFilter);
      if (offerFilter) sp.set('offer', offerFilter);
      const res = await fetch(`/api/portal/applications?${sp.toString()}`);
      if (!res.ok) return;
      const data = await res.json();
      setApps(data.applications || []);
    } finally {
      setLoading(false);
    }
  }, [q, statusFilter, offerFilter]);

  useEffect(() => {
    const t = setTimeout(() => void load(), 150);
    return () => clearTimeout(t);
  }, [load]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/portal/applications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId,
          universityId,
          programId: programId || undefined,
          intake,
          fundingTrack,
          agencyNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not submit application');
        return;
      }
      setShowNew(false);
      router.push(`/portal/applications/${data.application.id}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PortalShell user={user}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-extrabold text-brand-950">
              Applications Pipeline
            </h1>
            <p className="mt-0.5 text-xs text-ink-soft">
              Track student submissions from Pre-Screening to Conditional Offer, JW201/JW202, and
              Enrollment.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 print:hidden">
            <a
              href="/api/portal/export?type=applications"
              className="btn-outline py-2 text-xs"
            >
              Export CSV / Excel
            </a>
            <button
              type="button"
              onClick={() => window.print()}
              className="btn-outline py-2 text-xs"
            >
              Print PDF
            </button>
            <Link href="/portal/apply" className="btn-primary py-2 text-xs">
              <Plus className="h-4 w-4" /> New application
            </Link>
          </div>
        </div>

        {/* Filters */}
        <div className="card grid gap-3 p-4 md:grid-cols-3">
          <div className="relative md:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-ink-mute" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search application ref, student name, university, or program..."
              className="input-field pl-9"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              if (e.target.value) setOfferFilter('');
            }}
            className="input-field"
          >
            <option value="">{offerFilter === 'issued' ? 'Offers Issued Only' : 'All Statuses'}</option>
            {APPLICATION_STATUSES.map((st) => (
              <option key={st.code} value={st.code}>
                {st.label}
              </option>
            ))}
          </select>
          {offerFilter === 'issued' && (
            <div className="flex items-center justify-between rounded-lg bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-800 md:col-span-3">
              <span>Showing applications with offers issued</span>
              <button
                type="button"
                onClick={() => setOfferFilter('')}
                className="underline hover:no-underline"
              >
                Show all applications
              </button>
            </div>
          )}
        </div>

        {/* Table */}
        <div className="card overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-xs text-ink-mute">Loading applications...</div>
          ) : apps.length === 0 ? (
            <div className="p-10 text-center text-sm text-ink-soft">
              No applications matched your filter.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-surface-subtle text-[11px] uppercase text-ink-mute">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Application / Student</th>
                    <th className="px-4 py-3 font-semibold">University &amp; Program</th>
                    <th className="px-4 py-3 font-semibold">Funding / Commercial</th>
                    <th className="px-4 py-3 font-semibold">Status &amp; Docs</th>
                    <th className="px-4 py-3 text-right font-semibold">Manage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-rule">
                  {apps.map((a) => (
                    <tr key={a.id} className="hover:bg-surface-subtle/50">
                      <td className="px-4 py-3.5">
                        <div className="font-mono text-[11px] font-bold text-brand-700">
                          {a.applicationNo}
                        </div>
                        <div className="font-bold text-ink">
                          {a.student.firstName} {a.student.lastName}
                        </div>
                        <div className="text-[11px] text-ink-mute">
                          {a.student.nationality}
                          {isAdmin ? ` · ${a.agency.code}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-bold text-ink">{a.university.name}</div>
                        <div className="text-[11px] text-ink-soft">
                          {a.levelSnapshot} · {a.programNameSnapshot}
                        </div>
                        <div className="text-[11px] text-ink-mute">
                          {a.destination.name} · {a.intake}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="text-[11px] font-medium text-ink-soft">
                          {a.fundingTrack.replace(/_/g, ' ')}
                        </div>
                        {a.commercialModelSnapshot === 'COMMISSIONABLE' ? (
                          <span className="mt-1 inline-flex items-center gap-1 rounded bg-jade-50 px-2 py-0.5 text-[11px] font-bold text-jade-700">
                            <HandCoins className="h-3 w-3" /> Comm: {formatUsd(a.commissionUsd || 0)}
                          </span>
                        ) : (
                          <span className="mt-1 inline-flex items-center gap-1 rounded bg-brand-50 px-2 py-0.5 text-[11px] font-semibold text-brand-800">
                            <ReceiptText className="h-3 w-3" /> Net Fee:{' '}
                            {formatUsd(a.b2bServiceFeeUsd || 0)}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="inline-block rounded-full bg-surface-muted px-2.5 py-1 text-[10px] font-bold uppercase text-ink">
                          {a.status.replace(/_/g, ' ')}
                        </span>
                        <div className="mt-1 text-[11px] text-ink-mute">
                          {a._count.documents} docs · {a._count.events} logs
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <Link
                          href={`/portal/applications/${a.id}`}
                          className="inline-flex items-center gap-1 rounded-md border border-brand-200 bg-brand-50 px-3 py-1.5 text-[11px] font-bold text-brand-800 hover:bg-brand-700 hover:text-white"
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

      {/* Submit Application Modal */}
      {showNew && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-brand-950/60 p-4">
          <div className="card max-h-[92vh] w-full max-w-2xl overflow-y-auto p-6">
            <div className="flex items-center justify-between border-b border-rule pb-3">
              <h2 className="font-display text-lg font-bold text-brand-950">
                Submit New Student Application
              </h2>
              <button
                type="button"
                onClick={() => setShowNew(false)}
                className="rounded-md p-1 text-ink-mute hover:bg-surface-subtle hover:text-ink"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {students.length === 0 ? (
              <div className="py-8 text-center text-sm text-ink-soft">
                You need at least one student profile before submitting an application.
                <div className="mt-4">
                  <Link href="/portal/students" className="btn-primary py-2 text-xs">
                    Go to Student Portfolio
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-4 space-y-4">
                {error && (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    {error}
                  </div>
                )}

                <div>
                  <label className="label-text">Select Student *</label>
                  <select
                    required
                    value={studentId}
                    onChange={(e) => setStudentId(e.target.value)}
                    className="input-field"
                  >
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.studentCode} — {s.firstName} {s.lastName} ({s.nationality})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="label-text">Filter Chinese University</label>
                  <input
                    type="text"
                    value={uniSearch}
                    onChange={(e) => setUniSearch(e.target.value)}
                    placeholder="Type university name or city to narrow list..."
                    className="input-field mb-2"
                  />
                  <select
                    required
                    value={universityId}
                    onChange={(e) => {
                      setUniversityId(e.target.value);
                      setProgramId('');
                    }}
                    className="input-field"
                  >
                    {filteredUnis.slice(0, 120).map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.city})
                        {u.commercialModel === 'COMMISSIONABLE' ? ' ★ Select Self-Funded Comm.' : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="label-text">Select Program</label>
                  <select
                    value={programId}
                    onChange={(e) => setProgramId(e.target.value)}
                    className="input-field"
                  >
                    <option value="">General / First Available Program</option>
                    {(selectedUni?.programs || []).map((p) => (
                      <option key={p.id} value={p.id}>
                        [{p.level}] {p.name}{' '}
                        {p.commercialModel === 'COMMISSIONABLE'
                          ? '— Commission Eligible (Self-Funded)'
                          : '— Net Service Fee'}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label-text">Target Intake *</label>
                    <select
                      value={intake}
                      onChange={(e) => setIntake(e.target.value)}
                      className="input-field"
                    >
                      <option value="March 2027">March 2027 (Spring)</option>
                      <option value="September 2027">September 2027 (Autumn)</option>
                      <option value="March 2028">March 2028</option>
                    </select>
                  </div>
                  <div>
                    <label className="label-text">Funding Track *</label>
                    <select
                      value={fundingTrack}
                      onChange={(e) => setFundingTrack(e.target.value)}
                      className="input-field"
                    >
                      {FUNDING_TRACKS.map((ft) => (
                        <option key={ft.code} value={ft.code}>
                          {ft.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Live Transparent Commercial Preview */}
                <div
                  className={`rounded-xl border p-3.5 text-xs ${
                    previewCommercialModel === 'COMMISSIONABLE'
                      ? 'border-jade-600/30 bg-jade-50/50 text-jade-700'
                      : 'border-brand-200 bg-brand-50/60 text-brand-900'
                  }`}
                >
                  <div className="font-bold">
                    {previewCommercialModel === 'COMMISSIONABLE'
                      ? (() => {
                          const commLabel = formatCommissionAmount(
                            selectedProgram?.b2bCommissionValue,
                            selectedProgram?.b2bCommissionType
                          );
                          return commLabel
                            ? `Commission-Eligible Track: Partner earns ${commLabel}`
                            : 'Commission-Eligible Track: $800–$1,800 USD/student';
                        })()
                      : `Standard China Net Service Fee Track: Wholesale Processing ${formatUsd(
                          selectedProgram?.b2bServiceFeeUsd ?? 350
                        )} + Univ. App Fee (CNY ${selectedProgram?.applicationFeeLocal ?? 400})`}
                  </div>
                  <p className="mt-1 text-[11px] opacity-90">
                    {previewCommercialModel === 'COMMISSIONABLE'
                      ? selectedProgram?.serviceFeeTrigger &&
                        selectedProgram.serviceFeeTrigger !== 'After Enrolment'
                        ? selectedProgram.serviceFeeTrigger
                        : 'Commission becomes approved upon verified student enrollment and full tuition settlement.'
                      : 'Most China public & scholarship applications operate on net application + wholesale processing charges; your agency sets its own retail student service fee.'}
                  </p>
                </div>

                <div>
                  <label className="label-text">Counselor Notes (Optional)</label>
                  <textarea
                    rows={2}
                    value={agencyNotes}
                    onChange={(e) => setAgencyNotes(e.target.value)}
                    placeholder="Scholarship preference, special academic notes, or urgency..."
                    className="input-field"
                  />
                </div>

                <div className="flex justify-end gap-2 border-t border-rule pt-4">
                  <button
                    type="button"
                    onClick={() => setShowNew(false)}
                    className="btn-outline py-2 text-xs"
                  >
                    Cancel
                  </button>
                  <button type="submit" disabled={submitting} className="btn-primary py-2 text-xs">
                    {submitting ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" /> Submitting...
                      </>
                    ) : (
                      'Submit Application & Open Dossier'
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </PortalShell>
  );
}
