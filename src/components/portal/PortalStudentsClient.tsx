'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Archive,
  FilePlus2,
  Loader2,
  RotateCcw,
  Search,
  UserPlus,
  Users,
} from 'lucide-react';
import type { SessionUser } from '@/lib/b2b-portal/auth';
import { PortalShell } from '@/components/portal/PortalShell';

interface CounselorOption {
  id: string;
  fullName: string;
  role: string;
}

interface StudentRecord {
  id: string;
  studentCode: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  nationality: string;
  residenceCountry: string | null;
  passportNumber: string | null;
  highestQualification: string | null;
  gpaScore: string | null;
  englishProficiency: string | null;
  isArchived: boolean;
  selfRegistered: boolean;
  assignedCounselorId: string | null;
  agency: { name: string; code: string };
  _count: { applications: number };
}

export function PortalStudentsClient({ user }: { user: SessionUser }) {
  const isAdmin = user.role === 'SUPER_ADMIN' || user.role === 'OPS_ADMIN';
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [counselors, setCounselors] = useState<CounselorOption[]>([]);
  const [q, setQ] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (q.trim()) sp.set('q', q.trim());
      if (showArchived) sp.set('archived', 'true');
      const res = await fetch(`/api/portal/students?${sp.toString()}`);
      if (!res.ok) return;
      const data = await res.json();
      setStudents(data.students || []);
      setCounselors(data.counselors || []);
    } finally {
      setLoading(false);
    }
  }, [q, showArchived]);

  useEffect(() => {
    const t = setTimeout(() => void load(), 150);
    return () => clearTimeout(t);
  }, [load]);

  const assignCounselor = async (studentId: string, assignedCounselorId: string) => {
    await fetch(`/api/portal/students/${studentId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ assignedCounselorId: assignedCounselorId || null }),
    });
    await load();
  };

  const toggleArchive = async (studentId: string, isArchived: boolean) => {
    await fetch(`/api/portal/students/${studentId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isArchived }),
    });
    await load();
  };

  return (
    <PortalShell user={user}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-extrabold text-ink">Student list</h1>
            <p className="mt-0.5 text-sm text-ink-soft">
              Create each student&apos;s file once, then submit one or more China university
              applications.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowArchived((v) => !v)}
              className="btn-outline py-2 text-xs"
            >
              {showArchived ? 'Active files' : 'Archived'}
            </button>
            <Link href="/portal/students/new" className="btn-primary py-2 text-xs sm:text-sm">
              <UserPlus className="h-4 w-4" /> Add a student
            </Link>
          </div>
        </div>

        {/* Search bar */}
        <div className="ap-card p-3.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-ink-mute" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search student name, passport, nationality, email, or code..."
              className="input-field pl-10"
            />
          </div>
        </div>

        {/* Student List */}
        <div className="ap-card overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-14 text-sm text-ink-mute">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading students...
            </div>
          ) : students.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                <Users className="h-5 w-5" />
              </div>
              <p className="mt-3 font-display text-sm font-bold text-ink">
                {showArchived ? 'No archived student files' : "Make the student's file first."}
              </p>
              <p className="mx-auto mt-1 max-w-sm text-xs text-ink-soft">
                {showArchived
                  ? 'Archived student records appear here.'
                  : 'Scan their passport photo or fill in basic details, then choose any Chinese university course.'}
              </p>
              {!showArchived && (
                <Link href="/portal/students/new" className="btn-primary mt-4 py-2 text-xs">
                  <UserPlus className="h-3.5 w-3.5" /> Add a student
                </Link>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-rule bg-surface-subtle text-[11px] font-bold uppercase tracking-wider text-ink-mute">
                  <tr>
                    <th className="px-5 py-3">Student</th>
                    <th className="px-4 py-3">Passport &amp; nationality</th>
                    <th className="px-4 py-3">Academic profile</th>
                    {counselors.length > 1 && <th className="px-4 py-3">Counselor</th>}
                    {isAdmin && <th className="px-4 py-3">Agency</th>}
                    <th className="px-4 py-3 text-center">Apps</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-rule">
                  {students.map((s) => (
                    <tr key={s.id} className="transition hover:bg-surface-subtle/60">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-ink">
                            {s.firstName} {s.lastName}
                          </span>
                          {s.selfRegistered && (
                            <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-semibold text-brand-700">
                              Intake link
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 text-[11px] text-ink-mute">
                          {s.studentCode} · {s.email}
                          {s.phone ? ` · ${s.phone}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-medium text-ink">{s.nationality}</div>
                        <div className="font-mono text-[11px] text-ink-mute">
                          {s.passportNumber || 'No passport yet'}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-ink-soft">
                        <div>{s.highestQualification || '—'}</div>
                        <div className="text-[11px] text-ink-mute">
                          {[s.gpaScore, s.englishProficiency].filter(Boolean).join(' · ') || '—'}
                        </div>
                      </td>
                      {counselors.length > 1 && (
                        <td className="px-4 py-3.5">
                          <select
                            value={s.assignedCounselorId || ''}
                            onChange={(e) => void assignCounselor(s.id, e.target.value)}
                            className="rounded-md border border-rule bg-white px-2 py-1 text-xs"
                          >
                            <option value="">Unassigned</option>
                            {counselors.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.fullName}
                              </option>
                            ))}
                          </select>
                        </td>
                      )}
                      {isAdmin && (
                        <td className="px-4 py-3.5 text-ink-soft">
                          <div className="font-medium text-ink">{s.agency.name}</div>
                          <div className="font-mono text-[10px] text-ink-mute">{s.agency.code}</div>
                        </td>
                      )}
                      <td className="px-4 py-3.5 text-center font-bold text-ink ap-num">
                        {s._count.applications}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Link
                            href={`/portal/apply?studentId=${s.id}`}
                            className="btn-primary px-3 py-1.5 text-xs"
                          >
                            <FilePlus2 className="h-3.5 w-3.5" /> Apply
                          </Link>
                          <button
                            type="button"
                            onClick={() => void toggleArchive(s.id, !s.isArchived)}
                            title={s.isArchived ? 'Restore student' : 'Archive student'}
                            className="rounded-lg border border-rule bg-white p-1.5 text-ink-mute hover:border-brand-300 hover:text-ink"
                          >
                            {s.isArchived ? (
                              <RotateCcw className="h-3.5 w-3.5" />
                            ) : (
                              <Archive className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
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
