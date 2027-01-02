'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  Loader2,
  Plus,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type { SessionUser } from '@/lib/b2b-portal/auth';
import { PortalShell } from '@/components/portal/PortalShell';

interface AppointmentRow {
  id: string;
  requestNo: string;
  applicationId: string | null;
  studentName: string;
  passportNumber: string | null;
  studentEmail: string | null;
  studentPhone: string | null;
  universityName: string;
  programName: string | null;
  intake: string | null;
  appointmentType: string;
  preferredDate: string | null;
  preferredSlot: string | null;
  status: string;
  regionalManager: string | null;
  notes: string | null;
  opsReply: string | null;
  createdAt: string;
  agency: { code: string; name: string };
}

interface AppQuickFill {
  id: string;
  applicationNo: string;
  studentName: string;
  passportNumber: string;
  studentEmail: string;
  studentPhone: string;
  universityName: string;
  programName: string;
  intake: string;
}

const APPOINTMENT_TYPES = [
  { code: 'ADMISSIONS_INTERVIEW', label: 'University Admissions Interview' },
  { code: 'VISA_EMBASSY', label: 'Embassy / VFS Visa Appointment' },
  { code: 'PRE_DEPARTURE', label: 'Pre-Departure & Arrival Briefing' },
  { code: 'UNIVERSITY_REP', label: 'University Rep 1-on-1 Session' },
] as const;

export function PortalAppointmentsClient({ user }: { user: SessionUser }) {
  const isAdmin = user.role === 'SUPER_ADMIN' || user.role === 'OPS_ADMIN';

  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<AppointmentRow[]>([]);
  const [apps, setApps] = useState<AppQuickFill[]>([]);

  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  // Create modal
  const [showNew, setShowNew] = useState(false);
  const [applicationId, setApplicationId] = useState('');
  const [studentName, setStudentName] = useState('');
  const [passportNumber, setPassportNumber] = useState('');
  const [studentEmail, setStudentEmail] = useState('');
  const [studentPhone, setStudentPhone] = useState('');
  const [universityName, setUniversityName] = useState('');
  const [programName, setProgramName] = useState('');
  const [intake, setIntake] = useState('September 2027');
  const [appointmentType, setAppointmentType] = useState<
    'ADMISSIONS_INTERVIEW' | 'VISA_EMBASSY' | 'PRE_DEPARTURE' | 'UNIVERSITY_REP'
  >('ADMISSIONS_INTERVIEW');
  const [preferredDate, setPreferredDate] = useState('');
  const [preferredSlot, setPreferredSlot] = useState('11:30 AM – 1:00 PM');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (q.trim()) sp.set('q', q.trim());
      if (statusFilter) sp.set('status', statusFilter);
      if (typeFilter) sp.set('type', typeFilter);
      const res = await fetch(`/api/portal/appointments?${sp.toString()}`, { cache: 'no-store' });
      if (!res.ok) return;
      const d = await res.json();
      setRows(d.appointments || []);
      setApps(d.applications || []);
    } finally {
      setLoading(false);
    }
  }, [q, statusFilter, typeFilter]);

  useEffect(() => {
    const t = setTimeout(() => void load(), 140);
    return () => clearTimeout(t);
  }, [load]);

  const handleSelectApp = (appId: string) => {
    setApplicationId(appId);
    const found = apps.find((a) => a.id === appId);
    if (!found) return;
    setStudentName(found.studentName);
    setPassportNumber(found.passportNumber);
    setStudentEmail(found.studentEmail);
    setStudentPhone(found.studentPhone);
    setUniversityName(found.universityName);
    setProgramName(found.programName);
    setIntake(found.intake);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback('');
    try {
      const res = await fetch('/api/portal/appointments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          applicationId: applicationId || undefined,
          studentName,
          passportNumber,
          studentEmail,
          studentPhone,
          universityName,
          programName,
          intake,
          appointmentType,
          preferredDate,
          preferredSlot,
          notes,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setFeedback(d.error || 'Could not submit appointment request.');
        return;
      }
      setShowNew(false);
      setApplicationId('');
      setStudentName('');
      setPassportNumber('');
      setStudentEmail('');
      setStudentPhone('');
      setUniversityName('');
      setProgramName('');
      setPreferredDate('');
      setNotes('');
      setFeedback(`Appointment request ${d.appointment.requestNo} submitted.`);
      await load();
    } finally {
      setSubmitting(false);
    }
  };

  const updateStatus = async (id: string, status: 'CONFIRMED' | 'COMPLETED' | 'CANCELLED') => {
    await fetch('/api/portal/appointments', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status }),
    });
    await load();
  };

  return (
    <PortalShell user={user}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-xl font-extrabold uppercase tracking-wide text-slate-900 sm:text-2xl">
              Request for Appointment
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              Schedule university admission interviews, embassy/VFS visa slots, and 1-on-1 counselor
              assessments for your students.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              className="btn-outline py-2 text-xs"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" /> Filter data
            </button>
            <button
              type="button"
              onClick={() => setShowNew(true)}
              className="btn-primary py-2 text-xs"
            >
              <Plus className="h-3.5 w-3.5" /> Request Appointment
            </button>
          </div>
        </div>

        {feedback && (
          <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4" /> {feedback}
            </span>
            <button type="button" onClick={() => setFeedback('')}>
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {showFilters && (
          <div className="ap-card grid gap-3 p-4 sm:grid-cols-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search student, passport, university…"
                className="input-field pl-9"
              />
            </div>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="input-field"
            >
              <option value="">All Appointment Types</option>
              {APPOINTMENT_TYPES.map((t) => (
                <option key={t.code} value={t.code}>
                  {t.label}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="input-field"
            >
              <option value="">All Statuses</option>
              <option value="REQUESTED">Requested</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>
        )}

        {/* QE-Style Comprehensive Appointment Table */}
        <div className="ap-card overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-14 text-xs text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading appointment requests…
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-100 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-3.5 py-3">#</th>
                      <th className="px-3.5 py-3">Request / Type</th>
                      <th className="px-3.5 py-3">Student &amp; Passport</th>
                      <th className="px-3.5 py-3">University &amp; Program</th>
                      <th className="px-3.5 py-3">Intake &amp; Date</th>
                      <th className="px-3.5 py-3">Reg. Manager</th>
                      <th className="px-3.5 py-3">Contact</th>
                      <th className="px-3.5 py-3">Status</th>
                      <th className="px-3.5 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rows.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="px-6 py-14 text-center text-slate-500">
                          <CalendarClock className="mx-auto mb-2 h-8 w-8 text-slate-300" />
                          <div className="font-semibold text-slate-700">No data found</div>
                          <p className="mt-1 text-xs text-slate-400">
                            Click &ldquo;Request Appointment&rdquo; above to book a university
                            interview or visa appointment slot.
                          </p>
                        </td>
                      </tr>
                    ) : (
                      rows.map((r, idx) => (
                        <tr key={r.id} className="hover:bg-slate-50/70">
                          <td className="px-3.5 py-3 font-mono text-[11px] text-slate-400">
                            {idx + 1}
                          </td>
                          <td className="px-3.5 py-3">
                            <div className="font-mono text-[11px] font-bold text-[var(--ap-brand)]">
                              {r.requestNo}
                            </div>
                            <div className="text-[11px] font-medium text-slate-600">
                              {r.appointmentType.replace(/_/g, ' ')}
                            </div>
                          </td>
                          <td className="px-3.5 py-3">
                            <div className="font-bold text-slate-900">{r.studentName}</div>
                            <div className="font-mono text-[11px] text-slate-500">
                              {r.passportNumber || '—'}
                            </div>
                          </td>
                          <td className="px-3.5 py-3">
                            <div className="font-semibold text-slate-900">{r.universityName}</div>
                            <div className="text-[11px] text-slate-500">
                              {r.programName || 'General Admission'}
                            </div>
                          </td>
                          <td className="px-3.5 py-3">
                            <div className="font-medium text-slate-800">{r.intake || '—'}</div>
                            <div className="text-[11px] text-slate-500">
                              {r.preferredDate || 'Flexible'}{' '}
                              {r.preferredSlot ? `· ${r.preferredSlot}` : ''}
                            </div>
                          </td>
                          <td className="px-3.5 py-3 text-slate-600">
                            {r.regionalManager || 'Admissions Desk'}
                            {isAdmin && (
                              <div className="text-[10px] font-mono text-slate-400">
                                {r.agency.code}
                              </div>
                            )}
                          </td>
                          <td className="px-3.5 py-3 text-[11px] text-slate-600">
                            <div>{r.studentEmail || '—'}</div>
                            <div>{r.studentPhone || ''}</div>
                          </td>
                          <td className="px-3.5 py-3">
                            <span
                              className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                                r.status === 'CONFIRMED' || r.status === 'COMPLETED'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : r.status === 'CANCELLED'
                                    ? 'bg-rose-50 text-rose-700'
                                    : 'bg-amber-50 text-amber-800'
                              }`}
                            >
                              {r.status}
                            </span>
                          </td>
                          <td className="px-3.5 py-3 text-right">
                            <div className="inline-flex items-center gap-1">
                              {isAdmin && r.status === 'REQUESTED' && (
                                <button
                                  type="button"
                                  onClick={() => void updateStatus(r.id, 'CONFIRMED')}
                                  className="rounded bg-emerald-600 px-2 py-1 text-[10.5px] font-bold text-white hover:bg-emerald-700"
                                >
                                  Confirm
                                </button>
                              )}
                              {isAdmin && r.status === 'CONFIRMED' && (
                                <button
                                  type="button"
                                  onClick={() => void updateStatus(r.id, 'COMPLETED')}
                                  className="rounded bg-[var(--ap-brand)] px-2 py-1 text-[10.5px] font-bold text-white"
                                >
                                  Complete
                                </button>
                              )}
                              {r.status === 'REQUESTED' && (
                                <button
                                  type="button"
                                  onClick={() => void updateStatus(r.id, 'CANCELLED')}
                                  className="rounded border border-slate-200 px-2 py-1 text-[10.5px] font-semibold text-slate-600 hover:bg-slate-100"
                                >
                                  Cancel
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              <div className="border-t border-slate-100 bg-slate-50/70 px-4 py-2.5 text-xs font-semibold text-slate-500 ap-num">
                Total: {rows.length}
              </div>
            </>
          )}
        </div>
      </div>

      {/* New Appointment Request Modal */}
      {showNew && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={handleCreate}
            className="max-h-[92vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="font-display text-base font-bold text-slate-900">
                New Appointment Request
              </h2>
              <button
                type="button"
                onClick={() => setShowNew(false)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {apps.length > 0 && (
              <div>
                <label className="label-text">Auto-Fill from Existing Application (Optional)</label>
                <select
                  value={applicationId}
                  onChange={(e) => handleSelectApp(e.target.value)}
                  className="input-field"
                >
                  <option value="">— Enter student manually —</option>
                  {apps.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.applicationNo} — {a.studentName} · {a.universityName}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label-text">Student Full Name *</label>
                <input
                  required
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Passport Number</label>
                <input
                  value={passportNumber}
                  onChange={(e) => setPassportNumber(e.target.value)}
                  className="input-field font-mono"
                />
              </div>
              <div>
                <label className="label-text">Student Email</label>
                <input
                  type="email"
                  value={studentEmail}
                  onChange={(e) => setStudentEmail(e.target.value)}
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Student Phone / WhatsApp</label>
                <input
                  value={studentPhone}
                  onChange={(e) => setStudentPhone(e.target.value)}
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">University *</label>
                <input
                  required
                  value={universityName}
                  onChange={(e) => setUniversityName(e.target.value)}
                  placeholder="e.g., University of Limassol"
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Program</label>
                <input
                  value={programName}
                  onChange={(e) => setProgramName(e.target.value)}
                  placeholder="e.g., BSc Computer Science"
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Appointment Type</label>
                <select
                  value={appointmentType}
                  onChange={(e) => setAppointmentType(e.target.value as typeof appointmentType)}
                  className="input-field"
                >
                  {APPOINTMENT_TYPES.map((t) => (
                    <option key={t.code} value={t.code}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label-text">Target Intake</label>
                <input
                  value={intake}
                  onChange={(e) => setIntake(e.target.value)}
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Preferred Date</label>
                <input
                  type="date"
                  value={preferredDate}
                  onChange={(e) => setPreferredDate(e.target.value)}
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Preferred Time Slot</label>
                <input
                  value={preferredSlot}
                  onChange={(e) => setPreferredSlot(e.target.value)}
                  placeholder="11:30 AM – 1:00 PM"
                  className="input-field"
                />
              </div>
            </div>

            <div>
              <label className="label-text">Notes / Embassy or Interview Instructions</label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="input-field"
              />
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setShowNew(false)}
                className="btn-outline py-2 text-xs"
              >
                Cancel
              </button>
              <button type="submit" disabled={submitting} className="btn-primary py-2 text-xs">
                {submitting ? 'Submitting…' : 'Submit Appointment Request'}
              </button>
            </div>
          </form>
        </div>
      )}
    </PortalShell>
  );
}
