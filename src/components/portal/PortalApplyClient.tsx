'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  CheckCircle2,
  Loader2,
  ReceiptText,
  Search,
  UserPlus,
} from 'lucide-react';
import type { SessionUser } from '@/lib/b2b-portal/auth';
import { PortalShell } from '@/components/portal/PortalShell';
import { FUNDING_TRACKS } from '@/lib/b2b-portal/constants';
import {
  formatCommissionAmount,
  formatUniversityFee,
  formatUsd,
  type CurrencyConfig,
} from '@/lib/b2b-portal/currency';

interface StudentOption {
  id: string;
  studentCode: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  passportNumber: string | null;
  nationality: string;
}

interface DestinationOption {
  slug: string;
  name: string;
  currencyCode: string;
  currencySymbol: string;
  localPerUsd: number;
}

interface UniOption {
  id: string;
  name: string;
  city: string;
  applicationFeeLocal: number | null;
  destination: DestinationOption;
}

interface ProgramOption {
  id: string;
  universityId: string;
  name: string;
  level: string;
  tuitionMinLocal: number | null;
  tuitionText: string;
  applicationFeeLocal: number | null;
  commercialModel: string;
  b2bServiceFeeUsd: number | null;
  serviceFeeTrigger: string | null;
  b2bCommissionType?: string | null;
  b2bCommissionValue: number | null;
}

const INTAKES = [
  'September 2027',
  'February / March 2027',
  'September 2026',
  'Not sure yet',
];

export function PortalApplyClient({
  user,
  students,
  destinations,
  universities,
  initialStudentId,
  initialUniversityId,
  initialProgramId,
}: {
  user: SessionUser;
  students: StudentOption[];
  destinations: DestinationOption[];
  universities: UniOption[];
  initialStudentId?: string;
  initialUniversityId?: string;
  initialProgramId?: string;
}) {
  const router = useRouter();

  const initialUniObj = initialUniversityId
    ? universities.find((u) => u.id === initialUniversityId)
    : null;

  const [studentQuery, setStudentQuery] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState(initialStudentId || '');

  const [destinationSlug, setDestinationSlug] = useState(
    initialUniObj?.destination.slug || destinations[0]?.slug || 'china'
  );
  const [uniQuery, setUniQuery] = useState('');
  const [universityId, setUniversityId] = useState(initialUniversityId || '');
  const [levelFilter, setLevelFilter] = useState('');
  const [programs, setPrograms] = useState<ProgramOption[]>([]);
  const [loadingPrograms, setLoadingPrograms] = useState(false);
  const [programId, setProgramId] = useState(initialProgramId || '');
  const [intake, setIntake] = useState('September 2027');
  const [fundingTrack, setFundingTrack] = useState<
    'SELF_FUNDED' | 'UNIVERSITY_SCHOLARSHIP' | 'PROVINCIAL_SCHOLARSHIP' | 'CSC_SCHOLARSHIP'
  >('SELF_FUNDED');
  const [agencyNotes, setAgencyNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const filteredStudents = useMemo(() => {
    const q = studentQuery.trim().toLowerCase();
    if (!q) return students.slice(0, 12);
    return students
      .filter((s) =>
        `${s.firstName} ${s.lastName} ${s.email} ${s.phone || ''} ${s.passportNumber || ''} ${s.studentCode}`
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 12);
  }, [students, studentQuery]);

  const filteredUniversities = useMemo(() => {
    const q = uniQuery.trim().toLowerCase();
    return universities.filter((u) => {
      if (destinationSlug && u.destination.slug !== destinationSlug) return false;
      if (!q) return true;
      return `${u.name} ${u.city}`.toLowerCase().includes(q);
    });
  }, [universities, destinationSlug, uniQuery]);

  useEffect(() => {
    if (!universityId) {
      setPrograms([]);
      return;
    }
    let cancelled = false;
    setLoadingPrograms(true);
    fetch(`/api/catalog?view=programs&destination=all&universityId=${universityId}&limit=60`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        const list: ProgramOption[] = (data.items || []).map((p: Record<string, unknown>) => ({
          id: String(p.id),
          universityId,
          name: String(p.name),
          level: String(p.level),
          tuitionMinLocal: (p.tuitionMinLocal as number | null) ?? null,
          tuitionText: String(p.tuitionText || ''),
          applicationFeeLocal: (p.applicationFeeLocal as number | null) ?? null,
          commercialModel: String(p.commercialModel || 'NET_SERVICE_FEE'),
          b2bServiceFeeUsd: (p.b2bServiceFeeUsd as number | null) ?? null,
          serviceFeeTrigger: (p.serviceFeeTrigger as string | null) ?? 'Due on JW201/202',
          b2bCommissionType: (p.b2bCommissionType as string | null) ?? null,
          b2bCommissionValue: (p.b2bCommissionValue as number | null) ?? null,
        }));
        setPrograms(list);
        if (initialProgramId && list.some((p) => p.id === initialProgramId)) {
          setProgramId(initialProgramId);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingPrograms(false);
      });
    return () => {
      cancelled = true;
    };
  }, [universityId, initialProgramId]);

  const visiblePrograms = useMemo(() => {
    if (!levelFilter) return programs;
    return programs.filter((p) => p.level === levelFilter);
  }, [programs, levelFilter]);

  const selectedProgram = programs.find((p) => p.id === programId) || null;
  const selectedUni = universities.find((u) => u.id === universityId) || null;
  const selectedStudent = students.find((s) => s.id === selectedStudentId) || null;

  const isChina = (selectedUni?.destination.slug || destinationSlug) === 'china';
  const cur: CurrencyConfig = selectedUni
    ? {
        currencyCode: selectedUni.destination.currencyCode,
        currencySymbol: selectedUni.destination.currencySymbol,
        localPerUsd: selectedUni.destination.localPerUsd,
      }
    : { currencyCode: 'CNY', currencySymbol: '¥', localPerUsd: 7.25 };

  const isCommissionTrack = isChina
    ? selectedProgram?.commercialModel === 'COMMISSIONABLE' && fundingTrack === 'SELF_FUNDED'
    : (selectedProgram?.commercialModel || 'COMMISSIONABLE') === 'COMMISSIONABLE';

  const previewAppFee =
    selectedProgram?.applicationFeeLocal ?? selectedUni?.applicationFeeLocal ?? (isChina ? 400 : 0);
  const previewServiceFee = isCommissionTrack ? 0 : selectedProgram?.b2bServiceFeeUsd ?? 350;
  const previewCommissionLabel = formatCommissionAmount(
    selectedProgram?.b2bCommissionValue,
    selectedProgram?.b2bCommissionType
  );
  const previewTrigger = selectedProgram?.serviceFeeTrigger || 'Due on JW201/202';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!selectedStudentId) {
      setError('Please select a student first.');
      return;
    }
    if (!universityId) {
      setError('Please choose a university.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/portal/applications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId: selectedStudentId,
          universityId,
          programId: programId || undefined,
          programNameFallback: selectedProgram?.name || 'General Degree Program',
          levelFallback: selectedProgram?.level || levelFilter || 'Bachelor',
          intake,
          fundingTrack,
          agencyNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not submit application.');
        return;
      }
      router.push(`/portal/applications/${data.application.id}`);
      router.refresh();
    } catch {
      setError('Network error submitting application.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PortalShell user={user}>
      <div className="mx-auto max-w-4xl space-y-6">
        <div>
          <Link
            href="/portal/applications"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-soft hover:text-brand-700"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to applications
          </Link>
          <h1 className="mt-2 font-display text-2xl font-extrabold text-ink">New application</h1>
          <p className="mt-0.5 text-sm text-ink-soft">
            Pick the student, select China, Cyprus (EU), or North Cyprus, and confirm the written
            university fees and B2B terms.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Step 1: The Student */}
          <div className="ap-card p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-ink">1. The student</h2>
                <p className="text-xs text-ink-soft">
                  Search by name, phone, email, or passport number.
                </p>
              </div>
              <Link
                href={
                  programId && universityId
                    ? `/portal/students/new?program=${programId}&university=${universityId}`
                    : '/portal/students/new'
                }
                className="btn-outline py-1.5 text-xs"
              >
                <UserPlus className="h-3.5 w-3.5" /> + New student
              </Link>
            </div>

            <div className="relative mt-4">
              <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-ink-mute" />
              <input
                type="text"
                value={studentQuery}
                onChange={(e) => setStudentQuery(e.target.value)}
                placeholder="Name, phone, or passport no..."
                className="input-field pl-10"
              />
            </div>

            {selectedStudent ? (
              <div className="mt-3 flex items-center justify-between rounded-lg border border-brand-300 bg-brand-50/70 px-3.5 py-2.5 text-xs">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-brand-700" />
                  <span className="font-bold text-ink">
                    {selectedStudent.firstName} {selectedStudent.lastName}
                  </span>
                  <span className="text-ink-soft">
                    ({selectedStudent.nationality}
                    {selectedStudent.passportNumber ? ` · ${selectedStudent.passportNumber}` : ''})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedStudentId('')}
                  className="font-semibold text-brand-700 hover:underline"
                >
                  Change
                </button>
              </div>
            ) : (
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {filteredStudents.length === 0 ? (
                  <div className="col-span-2 rounded-lg border border-dashed border-rule py-6 text-center text-xs text-ink-mute">
                    No students yet.{' '}
                    <Link
                      href="/portal/students/new"
                      className="font-semibold text-brand-700 hover:underline"
                    >
                      Add a student first →
                    </Link>
                  </div>
                ) : (
                  filteredStudents.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSelectedStudentId(s.id)}
                      className="flex items-center justify-between rounded-lg border border-rule bg-white px-3.5 py-2.5 text-left transition hover:border-brand-400 hover:bg-brand-50/40"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold text-ink">
                          {s.firstName} {s.lastName}
                        </div>
                        <div className="truncate text-[11px] text-ink-mute">
                          {s.nationality} · {s.passportNumber || s.studentCode}
                        </div>
                      </div>
                      <span className="text-[11px] font-semibold text-brand-700">Select</span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Step 2: Destination & Course */}
          <div className="ap-card space-y-4 p-6">
            <div>
              <h2 className="font-display text-base font-bold text-ink">
                2. Destination &amp; course
              </h2>
              <p className="text-xs text-ink-soft">
                Choose the launch market, university, major, and intake.
              </p>
            </div>

            {/* Destination Selector Pills */}
            <div className="flex flex-wrap gap-2">
              {destinations.map((d) => {
                const active = destinationSlug === d.slug;
                return (
                  <button
                    key={d.slug}
                    type="button"
                    onClick={() => {
                      setDestinationSlug(d.slug);
                      setUniversityId('');
                      setProgramId('');
                      setUniQuery('');
                    }}
                    className={`rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                      active
                        ? 'border-brand-700 bg-brand-700 text-white'
                        : 'border-rule bg-surface-subtle text-ink hover:border-brand-300'
                    }`}
                  >
                    {d.name} ({d.currencyCode})
                  </button>
                );
              })}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="label-text" htmlFor="uni-search">
                  University *
                </label>
                <input
                  id="uni-search"
                  type="text"
                  value={uniQuery}
                  onChange={(e) => setUniQuery(e.target.value)}
                  placeholder={`Filter ${filteredUniversities.length} universities by name or city...`}
                  className="input-field mb-2 text-xs"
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
                  <option value="">Select a university...</option>
                  {filteredUniversities.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.city})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="label-text" htmlFor="level-select">
                  Study level
                </label>
                <select
                  id="level-select"
                  value={levelFilter}
                  onChange={(e) => setLevelFilter(e.target.value)}
                  className="input-field"
                >
                  <option value="">All levels</option>
                  <option value="Bachelor">Bachelor</option>
                  <option value="Master">Master</option>
                  <option value="PhD">PhD</option>
                  <option value="MBBS">Medicine / MBBS</option>
                  <option value="Language">Language</option>
                  <option value="Foundation">Foundation</option>
                  <option value="Diploma">Diploma</option>
                </select>
              </div>

              <div>
                <label className="label-text" htmlFor="intake-select">
                  Intake *
                </label>
                <select
                  id="intake-select"
                  value={intake}
                  onChange={(e) => setIntake(e.target.value)}
                  className="input-field"
                >
                  {INTAKES.map((i) => (
                    <option key={i} value={i}>
                      {i}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="label-text" htmlFor="program-select">
                  Course / Program *
                </label>
                {loadingPrograms ? (
                  <div className="flex items-center gap-2 rounded-lg border border-rule bg-surface-subtle px-3.5 py-2.5 text-xs text-ink-mute">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading programs...
                  </div>
                ) : (
                  <select
                    id="program-select"
                    value={programId}
                    onChange={(e) => setProgramId(e.target.value)}
                    disabled={!universityId}
                    className="input-field"
                  >
                    <option value="">
                      {universityId
                        ? visiblePrograms.length > 0
                          ? `Select from ${visiblePrograms.length} verified programs...`
                          : 'General Degree Program (desk will confirm exact major)'
                        : 'Choose a university first'}
                    </option>
                    {visiblePrograms.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.level}) —{' '}
                        {p.tuitionMinLocal
                          ? `${cur.currencyCode} ${p.tuitionMinLocal.toLocaleString()}/yr`
                          : p.tuitionText}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="sm:col-span-2">
                <label className="label-text" htmlFor="funding-select">
                  Funding / Scholarship track *
                </label>
                <select
                  id="funding-select"
                  value={fundingTrack}
                  onChange={(e) =>
                    setFundingTrack(
                      e.target.value as
                        | 'SELF_FUNDED'
                        | 'UNIVERSITY_SCHOLARSHIP'
                        | 'PROVINCIAL_SCHOLARSHIP'
                        | 'CSC_SCHOLARSHIP'
                    )
                  }
                  className="input-field"
                >
                  {FUNDING_TRACKS.filter((f) =>
                    isChina ? true : f.code === 'SELF_FUNDED' || f.code === 'UNIVERSITY_SCHOLARSHIP'
                  ).map((f) => (
                    <option key={f.code} value={f.code}>
                      {!isChina && f.code === 'UNIVERSITY_SCHOLARSHIP'
                        ? 'University Merit / Automatic 50%–75% Scholarship'
                        : f.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Live Written 2-Bucket Billing Preview */}
            {selectedUni && (
              <div className="rounded-xl border border-brand-200 bg-brand-50/50 p-4">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-brand-800">
                  <ReceiptText className="h-3.5 w-3.5" /> Written B2B billing preview (
                  {selectedUni.destination.name})
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-lg border border-rule bg-white p-3">
                    <div className="text-[11px] font-semibold text-ink-mute">
                      Bucket 1 · Official university fees ({cur.currencyCode})
                    </div>
                    <div className="mt-1 text-sm font-extrabold text-ink ap-num">
                      App fee:{' '}
                      {previewAppFee === 0
                        ? `${cur.currencyCode} 0 (Free)`
                        : `${cur.currencyCode} ${previewAppFee.toLocaleString()}`}
                    </div>
                    <div className="text-xs text-ink-soft ap-num">
                      Tuition:{' '}
                      {
                        formatUniversityFee(selectedProgram?.tuitionMinLocal, {
                          currency: cur,
                          showUsdEstimate: user.showUsdEstimate,
                          suffix: '/yr',
                          fallback: selectedProgram?.tuitionText || 'Per official schedule',
                        }).primary
                      }
                    </div>
                  </div>

                  <div className="rounded-lg border border-rule bg-white p-3">
                    <div className="text-[11px] font-semibold text-ink-mute">
                      Bucket 2 · Partner B2B term
                    </div>
                    {isCommissionTrack ? (
                      <>
                        <div className="mt-1 text-sm font-extrabold text-jade-700 ap-num">
                          {previewCommissionLabel
                            ? `Commission: You earn ${previewCommissionLabel}`
                            : 'Commission: $800–$1,800 USD/student'}
                        </div>
                        <div className="text-xs text-ink-soft">
                          {selectedProgram?.serviceFeeTrigger &&
                          selectedProgram.serviceFeeTrigger !== 'After Enrolment'
                            ? selectedProgram.serviceFeeTrigger
                            : 'Credited after verified student enrolment & tuition settlement'}
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="mt-1 text-sm font-extrabold text-brand-800 ap-num">
                          B2B Service Charge: {formatUsd(previewServiceFee)}
                        </div>
                        <div className="text-xs text-amberx-600">
                          Trigger: {previewTrigger} · You keep 100% of your retail margin
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>
            )}

            <div>
              <label className="label-text" htmlFor="agency-notes">
                Anything we should know (optional)
              </label>
              <textarea
                id="agency-notes"
                rows={3}
                value={agencyNotes}
                onChange={(e) => setAgencyNotes(e.target.value)}
                placeholder="Scholarship preference, study gap explanation, MOI/IELTS status, or jurisdiction confirmation..."
                className="input-field"
              />
            </div>

            {error && (
              <div className="rounded-lg border border-clay-600/30 bg-clay-50 px-3.5 py-2.5 text-xs font-medium text-clay-700">
                {error}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              <Link href="/portal/applications" className="btn-outline">
                Cancel
              </Link>
              <button type="submit" disabled={submitting} className="btn-primary">
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Submitting...
                  </>
                ) : (
                  'Submit application'
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </PortalShell>
  );
}
