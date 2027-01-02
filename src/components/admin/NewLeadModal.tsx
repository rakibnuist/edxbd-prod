'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  Building2,
  Globe2,
  Handshake,
  Instagram,
  Loader2,
  MessageCircle,
  Phone,
  Send,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { DESTINATION_OPTIONS } from '@/lib/application-tracker';
import type { EmployeeOption } from '@/components/admin/LeadPortalDrawerSection';
import type { LeadRecord } from '@/lib/lead-workflow';

interface NewLeadModalProps {
  open: boolean;
  isCounselor: boolean;
  employees: EmployeeOption[];
  onClose: () => void;
  onCreated: (lead: LeadRecord, openDrawer?: boolean) => void;
  onOpenExisting?: (leadId: string) => void;
}

const CHANNEL_CHIPS = [
  { key: 'whatsapp_direct', label: 'WhatsApp', icon: MessageCircle, tone: 'emerald' as const, adminOnly: false },
  { key: 'phone_call', label: 'Phone Call', icon: Phone, tone: 'blue' as const, adminOnly: false },
  { key: 'office_walkin', label: 'Office Walk-in', icon: Building2, tone: 'slate' as const, adminOnly: false },
  { key: 'facebook_dm', label: 'Messenger / FB', icon: Send, tone: 'indigo' as const, adminOnly: false },
  { key: 'instagram_dm', label: 'Instagram DM', icon: Instagram, tone: 'violet' as const, adminOnly: false },
  { key: 'referral', label: 'Referral', icon: Users, tone: 'amber' as const, adminOnly: false },
  { key: 'website_organic', label: 'Website / Other', icon: Globe2, tone: 'teal' as const, adminOnly: false },
  { key: 'b2b_agent', label: 'B2B Partner', icon: Handshake, tone: 'indigo' as const, adminOnly: true },
] as const;

const INTAKE_QUICK_OPTIONS = [
  'March 2027',
  'September 2027',
  'September 2026',
  'January 2027',
  'Undecided',
] as const;

const EDUCATION_LEVEL_OPTIONS = [
  'HSC / Alim',
  'SSC / Dakhil',
  'O-Level / A-Level',
  'Diploma',
  "Bachelor's",
  "Master's",
] as const;

const INITIAL_STATUS_OPTIONS = [
  { value: 'new', label: 'New Enquiry' },
  { value: 'contacted', label: 'Contacted (Chatted on WA / Call)' },
  { value: 'consultation_scheduled', label: 'Consultation Scheduled' },
  { value: 'qualified', label: 'Qualified' },
] as const;

export default function NewLeadModal({
  open,
  isCounselor,
  employees,
  onClose,
  onCreated,
  onOpenExisting,
}: NewLeadModalProps) {
  const { authenticatedFetch } = useAuth();
  const [source, setSource] = useState<string>('whatsapp_direct');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [country, setCountry] = useState('China');
  const [assessIntake, setAssessIntake] = useState('March 2027');
  const [status, setStatus] = useState('new');
  const [program, setProgram] = useState('');
  const [assessAcademicLevel, setAssessAcademicLevel] = useState('');
  const [assessAcademicResults, setAssessAcademicResults] = useState('');
  const [assessLanguage, setAssessLanguage] = useState('');
  const [assessBudget, setAssessBudget] = useState('');
  const [email, setEmail] = useState('');
  const [nextFollowup, setNextFollowup] = useState('');
  const [notes, setNotes] = useState('');
  const [assignedEmployeeId, setAssignedEmployeeId] = useState('');
  const [referrer, setReferrer] = useState('');
  const [b2bAgentOptions, setB2bAgentOptions] = useState<Array<{ value: string; label: string }>>([]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [duplicateLead, setDuplicateLead] = useState<{ id: string; isApplication: boolean } | null>(null);

  useEffect(() => {
    if (!open || isCounselor) return;
    let active = true;
    authenticatedFetch('/api/admin/b2b')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active || !d) return;
        const opts: Array<{ value: string; label: string }> = [];
        const seen = new Set<string>();
        for (const ag of d.agencies || []) {
          if (ag.isDemo || !ag.name) continue;
          const key = String(ag.name).trim().toLowerCase();
          if (seen.has(key)) continue;
          seen.add(key);
          opts.push({ value: ag.name, label: `${ag.name} (${ag.code} · Portal)` });
        }
        for (const ta of d.trackerAgents || []) {
          if (ta.isGeneric || !ta.name) continue;
          const key = String(ta.name).trim().toLowerCase();
          if (seen.has(key)) continue;
          seen.add(key);
          opts.push({ value: ta.name, label: `${ta.name} (${ta.totalFiles} files)` });
        }
        for (const app of d.applications || []) {
          if (!app.companyName || app.status === 'REJECTED') continue;
          const key = String(app.companyName).trim().toLowerCase();
          if (seen.has(key)) continue;
          seen.add(key);
          opts.push({ value: app.companyName, label: `${app.companyName} (CRM · ${app.status})` });
        }
        setB2bAgentOptions(opts);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [open, isCounselor, authenticatedFetch]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const visibleChips = CHANNEL_CHIPS.filter((c) => !c.adminOnly || !isCounselor);

  const handleSubmit = async (e: React.FormEvent, openAfter = false) => {
    e.preventDefault();
    setError(null);
    setDuplicateLead(null);

    const trimmedName = name.trim();
    const trimmedPhone = phone.trim();
    if (!trimmedName) {
      setError('Student full name is required.');
      return;
    }
    if (!trimmedPhone) {
      setError('Phone / WhatsApp number is required.');
      return;
    }

    const isB2B = !isCounselor && source === 'b2b_agent';

    try {
      setSubmitting(true);
      const payload: Record<string, unknown> = {
        name: trimmedName,
        phone: trimmedPhone,
        country: country || 'China',
        source,
        channelType: isB2B ? 'B2B' : 'B2C',
        status,
        leadType: 'manual',
        assignedTeam: country.toLowerCase() === 'china' ? 'china' : 'general',
        ...(email.trim() ? { email: email.trim() } : {}),
        ...(program.trim() ? { program: program.trim() } : {}),
        ...(assessIntake && assessIntake !== 'Undecided' ? { assessIntake } : {}),
        ...(assessAcademicLevel ? { assessAcademicLevel } : {}),
        ...(assessAcademicResults.trim() ? { assessAcademicResults: assessAcademicResults.trim() } : {}),
        ...(assessLanguage.trim() ? { assessLanguage: assessLanguage.trim() } : {}),
        ...(assessBudget.trim() ? { assessBudget: assessBudget.trim() } : {}),
        ...(nextFollowup ? { nextFollowup } : {}),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
        ...(!isCounselor && assignedEmployeeId ? { assignedEmployeeId } : {}),
        ...(!isCounselor && isB2B && referrer.trim() ? { referrer: referrer.trim() } : {}),
      };

      const res = await authenticatedFetch('/api/admin/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || json.message || 'Could not add student lead.');
        if (res.status === 409 && typeof json.existingLeadId === 'string') {
          setDuplicateLead({
            id: json.existingLeadId,
            isApplication: Boolean(json.existingIsApplication),
          });
        }
        return;
      }

      onCreated(json as LeadRecord, openAfter);
      onClose();
    } catch {
      setError('Network error while adding lead. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-3 sm:p-4 backdrop-blur-xs"
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-lead-modal-title"
        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-[#071c2e] px-5 py-4 text-white sm:px-6">
          <div className="flex items-center gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-emerald-500/20 text-emerald-300">
              <UserPlus size={18} />
            </span>
            <div>
              <h2 id="new-lead-modal-title" className="font-heading text-base font-bold tracking-tight">
                Add New Student Lead
              </h2>
              <p className="text-[11px] text-slate-300">
                Log incoming WhatsApp, phone, walk-in, or social inquiries directly into your leads list
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white disabled:opacity-50"
            aria-label="Close Add Lead modal"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={(e) => handleSubmit(e, false)} className="flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
          {/* Error / Duplicate Banner */}
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-900">
              <p>{error}</p>
              {duplicateLead && (
                <div className="mt-2">
                  {duplicateLead.isApplication ? (
                    <Link
                      href={`/admin/applications?search=${encodeURIComponent(phone.trim())}`}
                      onClick={onClose}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#0f3a5c] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#071c2e]"
                    >
                      View in Application Tracker →
                    </Link>
                  ) : onOpenExisting ? (
                    <button
                      type="button"
                      onClick={() => {
                        onOpenExisting(duplicateLead.id);
                        onClose();
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#0f3a5c] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#071c2e]"
                    >
                      Open Existing Lead →
                    </button>
                  ) : null}
                </div>
              )}
            </div>
          )}

          {/* 1. Quick Channel Pills */}
          <div>
            <label className="mb-2 block text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
              Inquiry Channel *
            </label>
            <div className="flex flex-wrap gap-1.5">
              {visibleChips.map((chip) => {
                const Icon = chip.icon;
                const active = source === chip.key;
                return (
                  <button
                    key={chip.key}
                    type="button"
                    onClick={() => setSource(chip.key)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                      active
                        ? chip.key === 'whatsapp_direct'
                          ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
                          : 'border-[#0f3a5c] bg-[#0f3a5c] text-white shadow-xs'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-white'
                    }`}
                  >
                    <Icon size={13} />
                    {chip.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Core Essential Fields */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label htmlFor="new-lead-name" className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-600">
                Student Full Name *
              </label>
              <input
                id="new-lead-name"
                type="text"
                required
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Md. Rafiqul Islam"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-medium text-slate-900 focus:border-[#0f3a5c] focus:outline-none focus:ring-2 focus:ring-[#0f3a5c]/15"
              />
            </div>

            <div>
              <label htmlFor="new-lead-phone" className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-600">
                Phone / WhatsApp Number *
              </label>
              <input
                id="new-lead-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="017XXXXXXXX or +8801..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-medium text-slate-900 focus:border-[#0f3a5c] focus:outline-none focus:ring-2 focus:ring-[#0f3a5c]/15"
              />
            </div>

            <div>
              <label htmlFor="new-lead-country" className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-600">
                Preferred Destination *
              </label>
              <select
                id="new-lead-country"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900 focus:border-[#0f3a5c] focus:outline-none"
              >
                {DESTINATION_OPTIONS.map((dest) => (
                  <option key={dest} value={dest}>{dest}</option>
                ))}
                <option value="Undecided">Undecided / Multiple Countries</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="new-lead-intake" className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-600">
                  Target Intake
                </label>
                <select
                  id="new-lead-intake"
                  value={assessIntake}
                  onChange={(e) => setAssessIntake(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-slate-900 focus:border-[#0f3a5c] focus:outline-none"
                >
                  {INTAKE_QUICK_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="new-lead-status" className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-600">
                  Status
                </label>
                <select
                  id="new-lead-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-slate-900 focus:border-[#0f3a5c] focus:outline-none"
                >
                  {INITIAL_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* B2B Partner Agency Selector (Admin Only, when B2B Partner chip is selected) */}
          {!isCounselor && source === 'b2b_agent' && (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-3.5">
              <label htmlFor="new-lead-referrer" className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-indigo-900">
                B2B Partner Agency / Agent (Aligned With B2B Portal)
              </label>
              <input
                id="new-lead-referrer"
                type="text"
                list="new-lead-b2b-agents"
                value={referrer}
                onChange={(e) => setReferrer(e.target.value)}
                placeholder="Select Portal agency or type partner agent name (e.g. Higher Study Guideline, BheUni)"
                className="w-full rounded-lg border border-indigo-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-[#0f3a5c] focus:outline-none"
              />
              <datalist id="new-lead-b2b-agents">
                {b2bAgentOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </datalist>
            </div>
          )}

          {/* 3. Academic & Follow-Up Details (Optional) */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <p className="mb-3 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
              Academic Profile &amp; Follow-up (Optional)
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="new-lead-edu" className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Latest Education
                </label>
                <select
                  id="new-lead-edu"
                  value={assessAcademicLevel}
                  onChange={(e) => setAssessAcademicLevel(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-[#0f3a5c] focus:outline-none"
                >
                  <option value="">Select level…</option>
                  {EDUCATION_LEVEL_OPTIONS.map((lvl) => (
                    <option key={lvl} value={lvl}>{lvl}</option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="new-lead-gpa" className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Result / GPA
                </label>
                <input
                  id="new-lead-gpa"
                  type="text"
                  value={assessAcademicResults}
                  onChange={(e) => setAssessAcademicResults(e.target.value)}
                  placeholder="e.g. HSC 4.75 / SSC 5.00"
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-[#0f3a5c] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="new-lead-lang" className="mb-1 block text-[11px] font-semibold text-slate-600">
                  English / IELTS
                </label>
                <input
                  id="new-lead-lang"
                  type="text"
                  value={assessLanguage}
                  onChange={(e) => setAssessLanguage(e.target.value)}
                  placeholder="IELTS 6.0 / MOI / None"
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-[#0f3a5c] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="new-lead-program" className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Subject / Program
                </label>
                <input
                  id="new-lead-program"
                  type="text"
                  value={program}
                  onChange={(e) => setProgram(e.target.value)}
                  placeholder="CSE, MBBS, BBA, Engineering…"
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-[#0f3a5c] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="new-lead-budget" className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Yearly Budget
                </label>
                <input
                  id="new-lead-budget"
                  type="text"
                  value={assessBudget}
                  onChange={(e) => setAssessBudget(e.target.value)}
                  placeholder="e.g. 3–5 Lakh BDT/yr"
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-[#0f3a5c] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="new-lead-email" className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Email (Optional)
                </label>
                <input
                  id="new-lead-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@email.com"
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-[#0f3a5c] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="new-lead-followup" className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Next Follow-up Reminder (Optional)
                </label>
                <input
                  id="new-lead-followup"
                  type="datetime-local"
                  value={nextFollowup}
                  onChange={(e) => setNextFollowup(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-[#0f3a5c] focus:outline-none"
                />
              </div>

              {!isCounselor && (
                <div>
                  <label htmlFor="new-lead-owner" className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Assign Counselor
                  </label>
                  <select
                    id="new-lead-owner"
                    value={assignedEmployeeId}
                    onChange={(e) => setAssignedEmployeeId(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-[#0f3a5c] focus:outline-none"
                  >
                    <option value="">Auto-Assign (Flow Rules)</option>
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name} ({emp.empId})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="sm:col-span-3">
                <label htmlFor="new-lead-notes" className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Counselor Notes / WhatsApp Summary
                </label>
                <textarea
                  id="new-lead-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Key details from WhatsApp chat or phone call (scholarship goal, parent preference, office visit time)…"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#0f3a5c] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Ownership notice for counselor */}
          {isCounselor && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2 text-xs font-semibold text-emerald-900">
              <UserCheck size={14} className="shrink-0 text-emerald-700" />
              <span>This lead will be automatically assigned to your counselor desk.</span>
            </div>
          )}

          {/* Footer Actions */}
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={(e) => handleSubmit(e, true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#0f3a5c]/30 bg-[#0f3a5c]/10 px-4 py-2 text-xs font-bold text-[#071c2e] transition hover:bg-[#0f3a5c]/15 disabled:opacity-50"
            >
              Save &amp; Open Dossier
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-60"
            >
              {submitting ? <Loader2 size={14} className="animate-spin" /> : <UserPlus size={14} />}
              {submitting ? 'Adding Lead…' : 'Add Lead'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
