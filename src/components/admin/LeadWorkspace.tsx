'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDownUp,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Columns3,
  Download,
  ExternalLink,
  FileText,
  FilterX,
  FolderCheck,
  FolderKanban,
  FolderPlus,
  Globe2,
  GraduationCap,
  Inbox,
  LayoutList,
  Mail,
  MessageCircle,
  MoreHorizontal,
  Phone,
  PhoneCall,
  RefreshCw,
  Search,
  Settings2,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  TrendingUp,
  Upload,
  UserCheck,
  UserPlus,
  Users2,
  X,
} from 'lucide-react';
import FollowupScheduler from '@/components/admin/FollowupScheduler';
import LeadCopilotPanel from '@/components/admin/LeadCopilotPanel';
import LeadPortalDrawerSection, { type EmployeeOption } from '@/components/admin/LeadPortalDrawerSection';
import NewLeadModal from '@/components/admin/NewLeadModal';
import QuickInteractionLogger from '@/components/admin/QuickInteractionLogger';
import WaTemplateButton from '@/components/admin/WaTemplateButton';
import { categorizeLeadSource, formatFriendlySource, getSourceCategoryDef } from '@/lib/lead-sources';
import type { FitResponseLanguage } from '@/lib/fit-matcher';
import type { LeadCopilotResult } from '@/lib/lead-copilot';
import {
  filterLeads,
  formatFollowupDisplay,
  getFollowupClassification,
  leadContactLinks,
  leadCounts,
  leadStatusLabel,
  LEAD_STATUSES,
  type LeadQueue,
  type LeadQuickPreset,
  type LeadRecord,
} from '@/lib/lead-workflow';
import { portalProgressPct, resolvePortalMilestoneStep } from '@/lib/student-portal';
import { parseNumericGpa } from '@/lib/wa-templates';

type Props = {
  leads: LeadRecord[];
  employees?: EmployeeOption[];
  initialLeadId?: string | null;
  initialQueue?: string | null;
  initialSearch?: string | null;
  initialNewModal?: boolean;
  loading: boolean;
  importing?: boolean;
  syncingMeta?: boolean;
  error: string | null;
  notice: string | null;
  savingId: string | null;
  onRefresh: () => void;
  onLeadCreated?: (lead: LeadRecord) => void;
  onSyncMeta?: () => Promise<void>;
  onAutoAssign?: (scope: 'new' | 'untouched_pool' | 'untouched_rebalance' | 'all_active') => Promise<void>;
  onUpdate: (id: string, data: Record<string, unknown>) => Promise<boolean>;
  onLocalLeadPatch?: (id: string, patch: Partial<LeadRecord>) => void;
  onDelete?: (id: string) => Promise<boolean>;
  isCounselor?: boolean;
  onEnsureToken?: (id: string) => Promise<string | null>;
  onTokenChanged?: (id: string, token: string) => void;
  onCopilot?: (
    id: string,
    options: { language: FitResponseLanguage; focus?: string },
  ) => Promise<{ data?: LeadCopilotResult; error?: string }>;
  onImportCsv?: (file: File) => void;
};

const VALID_QUEUES = new Set<LeadQueue>(['all', 'new', 'follow_up', 'no_response', 'in_progress', 'closed']);
function normalizeInitialQueue(raw?: string | null): LeadQueue {
  if (raw && VALID_QUEUES.has(raw as LeadQueue)) return raw as LeadQueue;
  return 'all';
}

const formatShortDate = (value: string) =>
  new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Dhaka' }).format(
    new Date(value),
  );

function formatRelativeAge(isoString: string): string {
  const ms = Date.parse(isoString);
  if (Number.isNaN(ms)) return '';
  const diffMins = Math.floor((Date.now() - ms) / 60_000);
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays <= 6) return `${diffDays}d ago`;
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'Asia/Dhaka' }).format(
    new Date(ms),
  );
}

/** Filters out internal placeholder emails generated for phone-only / WhatsApp / Meta leads. */
function getRealEmail(email?: string | null): string | null {
  const trimmed = (email || '').trim();
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('no-email+') ||
    lower.endsWith('@leads.eduexpressint.com') ||
    lower.endsWith('@student.eduexpressint.com')
  ) {
    return null;
  }
  return trimmed;
}

function getInitials(name?: string | null): string {
  const parts = (name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'ST';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getStatusBadgeClasses(status: string): string {
  switch (status) {
    case 'new':
      return 'border-sky-200 bg-sky-50 text-sky-900';
    case 'contacted':
      return 'border-blue-200 bg-blue-50 text-blue-900';
    case 'consultation_scheduled':
    case 'consultation_completed':
      return 'border-indigo-200 bg-indigo-50 text-indigo-900';
    case 'qualified':
      return 'border-emerald-200 bg-emerald-50 text-emerald-900';
    case 'no_response':
      return 'border-amber-200 bg-amber-50 text-amber-900';
    case 'application_started':
    case 'application_submitted':
    case 'admission_received':
    case 'visa_applied':
      return 'border-violet-200 bg-violet-50 text-violet-900';
    case 'visa_approved':
    case 'enrolled':
    case 'converted':
      return 'border-emerald-300 bg-emerald-100/80 text-emerald-950';
    case 'not_interested':
    case 'closed':
      return 'border-slate-200 bg-slate-100 text-slate-600';
    default:
      return 'border-slate-200 bg-slate-50 text-slate-700';
  }
}

function getAvatarTone(lead: LeadRecord, nowMs: number): string {
  if (['qualified', 'consultation_scheduled', 'consultation_completed', 'enrolled', 'converted'].includes(lead.status)) {
    return 'bg-emerald-50 text-[#0b7a53] ring-1 ring-emerald-200';
  }
  if (lead.status === 'new') {
    const createdMs = Date.parse(lead.createdAt);
    const isSlaRisk = !Number.isNaN(createdMs) && nowMs - createdMs > 2 * 3600 * 1000;
    if (isSlaRisk) return 'bg-amber-50 text-amber-800 ring-1 ring-amber-300';
    return 'bg-sky-50 text-[#0f3a5c] ring-1 ring-sky-200';
  }
  if (lead.status === 'no_response') {
    return 'bg-amber-50/80 text-amber-900 ring-1 ring-amber-200';
  }
  if (['closed', 'not_interested'].includes(lead.status)) {
    return 'bg-slate-100 text-slate-500 ring-1 ring-slate-200';
  }
  return 'bg-[#0f3a5c]/8 text-[#0f3a5c] ring-1 ring-[#0f3a5c]/15';
}

const KANBAN_COLUMNS: Array<{
  id: string;
  targetStatus: string;
  label: string;
  subtitle: string;
  accent: string;
  statuses: string[];
}> = [
  { id: 'new', targetStatus: 'new', label: 'New Enquiries', subtitle: 'Awaiting first call', accent: 'border-t-sky-500', statuses: ['new'] },
  { id: 'contacted', targetStatus: 'contacted', label: 'Contacted', subtitle: 'Initial touch made', accent: 'border-t-blue-600', statuses: ['contacted'] },
  { id: 'no_response', targetStatus: 'no_response', label: 'No Response', subtitle: 'Needs re-contact', accent: 'border-t-amber-500', statuses: ['no_response'] },
  {
    id: 'consultation',
    targetStatus: 'consultation_scheduled',
    label: 'Consultation & Qualified',
    subtitle: 'Active counseling',
    accent: 'border-t-emerald-600',
    statuses: ['consultation_scheduled', 'consultation_completed', 'qualified'],
  },
  {
    id: 'application',
    targetStatus: 'application_started',
    label: 'Open Application File',
    subtitle: 'Drop to promote to Tracker',
    accent: 'border-t-[#0f3a5c]',
    statuses: ['application_started', 'application_submitted', 'admission_received', 'visa_applied', 'visa_approved'],
  },
  { id: 'closed', targetStatus: 'closed', label: 'Closed / Archived', subtitle: 'Not proceeding', accent: 'border-t-slate-400', statuses: ['closed', 'not_interested', 'enrolled', 'converted'] },
];

function AcademicBadges({ lead }: { lead: LeadRecord }) {
  const num = parseNumericGpa(lead.gpa, lead.assessAcademicResults);
  const raw = lead.assessAcademicResults?.trim();
  if (num == null && !raw && !lead.assessAcademicLevel && !lead.assessLanguage) return null;

  const gpaTone =
    num == null
      ? 'border-slate-200 bg-slate-50 text-slate-700'
      : num >= 4.0
        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
        : num >= 3.5
          ? 'border-sky-200 bg-sky-50 text-sky-900'
          : 'border-amber-200 bg-amber-50 text-amber-900';

  return (
    <div className="mt-1.5 flex flex-wrap gap-1 text-[10px]">
      {lead.assessAcademicLevel && (
        <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-semibold text-slate-700">
          <GraduationCap size={10} className="text-slate-500" />
          {lead.assessAcademicLevel}
        </span>
      )}
      {(num != null || raw) && (
        <span className={`inline-flex items-center rounded-md border px-1.5 py-0.5 font-bold tabular-nums ${gpaTone}`}>
          GPA {num != null ? num.toFixed(2) : raw}
        </span>
      )}
      {lead.assessLanguage && (
        <span className="inline-flex items-center rounded-md border border-indigo-200 bg-indigo-50 px-1.5 py-0.5 font-semibold text-indigo-800">
          {lead.assessLanguage}
        </span>
      )}
    </div>
  );
}

function StatusSelect({
  lead,
  saving,
  update,
  compact = true,
}: {
  lead: LeadRecord;
  saving: boolean;
  update: Props['onUpdate'];
  compact?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  return (
    <div>
      <div className="flex items-center gap-1.5">
        <select
          aria-label={`Status for ${lead.name}`}
          value={lead.status}
          disabled={saving}
          onChange={async (event) => {
            setFailed(false);
            setFailed(!(await update(lead.id, { status: event.target.value })));
          }}
          className={`rounded-lg border font-bold outline-none transition focus:border-[#0f3a5c] disabled:cursor-wait disabled:opacity-60 ${
            compact ? 'w-full max-w-[168px] px-2 py-1 text-[11px]' : 'w-full max-w-xs px-3 py-2 text-xs'
          } ${getStatusBadgeClasses(lead.status)}`}
        >
          {!LEAD_STATUSES.some(([status]) => status === lead.status) && (
            <option value={lead.status} className="bg-white text-slate-900">
              {leadStatusLabel(lead.status)}
            </option>
          )}
          {LEAD_STATUSES.map(([status, label]) => (
            <option value={status} key={status} className="bg-white text-slate-900">
              {label}
            </option>
          ))}
        </select>
        {saving && <RefreshCw size={12} className="shrink-0 animate-spin text-slate-500" aria-label="Saving" />}
      </div>
      {failed && (
        <p role="alert" className="mt-1 text-[11px] font-medium text-rose-700">
          Could not save status. Retry.
        </p>
      )}
    </div>
  );
}

type DrawerTab = 'overview' | 'calls' | 'portal' | 'copilot';

function LeadDetailDrawer({
  lead,
  employees,
  saving,
  onClose,
  onUpdate,
  onLocalLeadPatch,
  onDelete,
  onEnsureToken,
  onTokenChanged,
  onCopilot,
}: {
  lead: LeadRecord;
  employees: EmployeeOption[];
  saving: boolean;
  onClose: () => void;
  onUpdate: Props['onUpdate'];
  onLocalLeadPatch?: Props['onLocalLeadPatch'];
  onDelete?: Props['onDelete'];
  onEnsureToken?: Props['onEnsureToken'];
  onTokenChanged?: Props['onTokenChanged'];
  onCopilot?: Props['onCopilot'];
}) {
  const [tab, setTab] = useState<DrawerTab>('overview');
  const [notes, setNotes] = useState(lead.notes || '');
  const [prevLeadNotes, setPrevLeadNotes] = useState(lead.notes || '');
  if ((lead.notes || '') !== prevLeadNotes) {
    const incoming = lead.notes || '';
    setPrevLeadNotes(incoming);
    if (notes === prevLeadNotes) setNotes(incoming);
  }
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [noteError, setNoteError] = useState(false);
  const links = leadContactLinks(lead);
  const realEmail = getRealEmail(lead.email);
  const sourceCat = categorizeLeadSource(lead.source, lead.utm, lead.channelType);
  const sourceDef = getSourceCategoryDef(sourceCat);
  const followupInfo = getFollowupClassification(lead.nextFollowup);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const summaryFields = [
    ['Destination', lead.country || lead.destinationInterest],
    ['Program / Track', lead.program || lead.assessSubject],
    ['Target Intake', lead.assessIntake],
    ['Assigned Desk', lead.assignedTo || 'Unassigned'],
    ['Source Channel', `${formatFriendlySource(lead.source)} (${sourceDef.shortLabel})`],
    ['Received', formatShortDate(lead.createdAt)],
    ['Last Activity', formatShortDate(lead.updatedAt)],
    ['Team Queue', lead.assignedTeam?.replaceAll('_', ' ')],
  ];

  const academicProfile = [
    ['Education Level', lead.assessAcademicLevel || lead.degree],
    ['Academic Results / GPA', lead.gpa != null ? String(lead.gpa) : lead.assessAcademicResults],
    ['English / Test Score', lead.assessLanguage],
    ['Yearly Budget', lead.assessBudget],
    ['Preferred Subject', lead.assessSubject],
    ['Career Goal', lead.assessCareerGoal],
  ].filter(([, value]) => Boolean(value));

  const tabs: Array<{ id: DrawerTab; label: string; icon: typeof FileText }> = [
    { id: 'overview', label: 'Overview & Notes', icon: FileText },
    { id: 'calls', label: 'Calls & Follow-up', icon: PhoneCall },
    { id: 'portal', label: 'Portal & Docs', icon: Shield },
    ...(onCopilot ? [{ id: 'copilot' as const, label: 'AI Co-Pilot', icon: Sparkles }] : []),
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="lead-detail-title"
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl"
      >
        {/* Institutional Dark Header (matches ApplicationDetailDrawer) */}
        <div className="border-b border-slate-200 bg-[#071c2e] px-5 py-4 text-white">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-md bg-white/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-cyan-200">
                  {sourceDef.shortLabel}
                </span>
                <span className="rounded-md bg-amber-400/20 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                  {leadStatusLabel(lead.status)}
                </span>
                {lead.assignedTo && (
                  <span className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-slate-200">
                    Desk: {lead.assignedTo}
                  </span>
                )}
                {lead.medicalProgram && (
                  <span className="rounded-md bg-emerald-500/25 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
                    MBBS / Medical
                  </span>
                )}
                {lead.riskFlag && (
                  <span className="rounded-md bg-rose-500/25 px-2 py-0.5 text-[10px] font-bold text-rose-200">
                    Senior Review
                  </span>
                )}
              </div>

              <h2 id="lead-detail-title" className="mt-1.5 truncate font-heading text-lg font-bold tracking-tight">
                {lead.name}
              </h2>
              <p className="mt-0.5 text-xs text-slate-300">
                {lead.country || 'Destination TBD'}
                {lead.assessIntake ? ` · ${lead.assessIntake}` : ''}
                {lead.phone ? ` · ${lead.phone}` : ''}
                {realEmail ? ` · ${realEmail}` : ''}
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {!lead.isApplication ? (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void onUpdate(lead.id, { isApplication: true, status: 'application_started' })}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-emerald-500 disabled:opacity-50"
                >
                  <FolderPlus size={13} />
                  <span>Open File</span>
                </button>
              ) : (
                <Link
                  href={`/admin/applications?search=${encodeURIComponent(lead.leadRef || lead.name)}`}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-400 px-3 py-1.5 text-xs font-extrabold text-slate-950 transition hover:bg-sky-300"
                >
                  <FolderKanban size={13} />
                  <span>In Tracker</span>
                </Link>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close lead details"
                className="rounded-lg p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {/* Quick Contact Strip */}
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/10 pt-3">
            {links.call && (
              <a
                href={links.call}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-2.5 py-1.5 text-xs font-bold text-white transition hover:bg-white/20"
              >
                <Phone size={13} />
                Call {lead.phone}
              </a>
            )}
            <WaTemplateButton lead={lead} compact onEnsureToken={onEnsureToken} />
            {realEmail && links.email && (
              <a
                href={links.email}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-white/20"
              >
                <Mail size={13} />
                Email
              </a>
            )}
            {lead.nextFollowup && (
              <button
                type="button"
                onClick={() => setTab('calls')}
                className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-amber-400/30 bg-amber-400/15 px-2.5 py-1 text-[11px] font-bold text-amber-200 transition hover:bg-amber-400/25"
              >
                <CalendarClock size={12} />
                {followupInfo.label}
              </button>
            )}
          </div>
        </div>

        {/* Tab Bar */}
        <div className="flex items-center gap-1 overflow-x-auto border-b border-slate-200 bg-slate-50 px-5 pt-2.5">
          {tabs.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3.5 pb-2.5 text-xs font-bold transition ${
                  active
                    ? 'border-[#0f3a5c] text-[#071c2e]'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon size={13} />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {tab === 'overview' && (
            <>
              {/* Pipeline Status Card */}
              <section className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                      Pipeline Status
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Update stage as you progress counseling and document review.
                    </p>
                  </div>
                  <StatusSelect lead={lead} saving={saving} update={onUpdate} compact={false} />
                </div>
                {lead.status === 'no_response' && (
                  <p className="mt-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
                    Contact attempted — schedule a re-contact in the Calls &amp; Follow-up tab so this student is not missed.
                  </p>
                )}
              </section>

              {(lead.riskFlag || lead.medicalProgram) && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-950">
                  {lead.medicalProgram
                    ? 'Medical / MBBS track: verify BMDC & MOE recognition before issuing a shortlist.'
                    : 'Flagged for senior counselor review before next commitment.'}
                </div>
              )}

              {/* Enquiry Summary Grid */}
              <section className="rounded-xl border border-slate-200 bg-white p-4">
                <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                  Enquiry Profile
                </h3>
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3">
                  {summaryFields.map(([label, value]) => (
                    <div key={label} className="rounded-lg bg-slate-50/80 px-3 py-2">
                      <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</dt>
                      <dd className="mt-0.5 break-words text-xs font-semibold text-slate-900">{value || '—'}</dd>
                    </div>
                  ))}
                </dl>
              </section>

              {/* Academic Profile */}
              {academicProfile.length > 0 && (
                <section className="rounded-xl border border-slate-200 bg-white p-4">
                  <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                    Academic &amp; Assessment Details
                  </h3>
                  <dl className="mt-3 grid grid-cols-2 gap-3">
                    {academicProfile.map(([label, value]) => (
                      <div key={label} className="rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2">
                        <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</dt>
                        <dd className="mt-0.5 break-words text-xs font-semibold text-slate-900">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              )}

              {/* Original Message */}
              {lead.message && (
                <section className="rounded-xl border border-slate-200 bg-white p-4">
                  <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                    Initial Enquiry Details
                  </h3>
                  <p className="mt-2 whitespace-pre-wrap break-words rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-700">
                    {lead.message}
                  </p>
                </section>
              )}

              {/* Counselor Notes */}
              <section className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <label htmlFor="counselor-notes" className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                      Counselor Notes &amp; Record
                    </label>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Permanent log of counseling discussions, parent feedback, and commitments.
                    </p>
                  </div>
                  <span className="text-[11px] font-semibold text-slate-400">
                    {notes.trim() === (lead.notes || '') ? 'Saved' : 'Unsaved changes'}
                  </span>
                </div>
                <textarea
                  id="counselor-notes"
                  value={notes}
                  maxLength={12000}
                  onChange={(event) => setNotes(event.target.value)}
                  rows={5}
                  className="mt-3 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2.5 text-xs leading-relaxed text-slate-900 focus:border-[#0f3a5c] focus:bg-white focus:outline-none"
                  placeholder="Record discussion summary, preferred intake, scholarship target, and next action…"
                />
                <div className="mt-2.5 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={saving || notes.trim() === (lead.notes || '')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f3a5c] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#071c2e] disabled:bg-slate-200 disabled:text-slate-500"
                    onClick={async () => {
                      setNoteError(false);
                      setNoteError(!(await onUpdate(lead.id, { notes })));
                    }}
                  >
                    {saving ? 'Saving…' : 'Save Notes'}
                  </button>
                </div>
                {noteError && (
                  <p role="alert" className="mt-2 text-xs font-semibold text-rose-700">
                    Notes could not be saved. Your draft is preserved; please retry.
                  </p>
                )}
              </section>

              {/* Admin Danger Zone */}
              {onDelete && (
                <section className="rounded-xl border border-rose-200/80 bg-rose-50/40 p-4">
                  {!confirmDelete ? (
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-bold text-rose-950">Remove Lead Record</p>
                        <p className="text-[11px] text-rose-700">Permanently delete this enquiry and its notes.</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(true)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-50"
                      >
                        <Trash2 size={13} /> Delete
                      </button>
                    </div>
                  ) : (
                    <div>
                      <p className="text-xs font-bold text-rose-950">Permanently delete {lead.name}?</p>
                      <p className="mt-0.5 text-[11px] text-rose-800">
                        This action cannot be undone. All linked notes and activities will be removed.
                      </p>
                      <div className="mt-3 flex gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(false)}
                          disabled={deleting}
                          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={deleting}
                          className="rounded-lg bg-rose-700 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-rose-800 disabled:opacity-60"
                          onClick={async () => {
                            setDeleting(true);
                            if (await onDelete(lead.id)) onClose();
                            else setDeleting(false);
                          }}
                        >
                          {deleting ? 'Deleting…' : 'Confirm Delete'}
                        </button>
                      </div>
                    </div>
                  )}
                </section>
              )}
            </>
          )}

          {tab === 'calls' && (
            <div className="space-y-5">
              <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#071c2e]">
                    <CalendarClock size={15} className="text-[#0f3a5c]" />
                    Follow-up &amp; Re-contact Schedule
                  </h3>
                  <span className="text-[11px] font-medium text-slate-500">Dhaka GMT+6</span>
                </div>
                <FollowupScheduler lead={lead} saving={saving} onUpdate={onUpdate} />
              </section>

              <QuickInteractionLogger
                leadId={lead.id}
                leadName={lead.name}
                phone={lead.phone}
                currentStatus={lead.status}
                currentFollowup={lead.nextFollowup}
                isApplication={Boolean(lead.isApplication)}
                onLeadUpdated={(updated) => {
                  if (updated.notes !== undefined) setNotes(updated.notes || '');
                  onLocalLeadPatch?.(lead.id, updated);
                }}
              />
            </div>
          )}

          {tab === 'portal' && (
            <LeadPortalDrawerSection
              lead={lead}
              employees={employees}
              saving={saving}
              onUpdateLead={onUpdate}
              onTokenChanged={onTokenChanged}
            />
          )}

          {tab === 'copilot' && onCopilot && (
            <LeadCopilotPanel
              lead={lead}
              onGenerate={onCopilot}
              onAppendNotes={(snippet) => {
                setNotes((previous) => {
                  const trimmed = previous.trim();
                  const combined = trimmed ? `${trimmed}\n\n${snippet}` : snippet;
                  return combined.slice(0, 12000);
                });
                setTab('overview');
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}

function QuickFollowupDialog({
  lead,
  saving,
  onClose,
  onUpdate,
}: {
  lead: LeadRecord;
  saving: boolean;
  onClose: () => void;
  onUpdate: Props['onUpdate'];
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = dialogRef.current;
    if (node && !node.open) node.showModal();
    return () => {
      if (node?.open) node.close();
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      onCancel={onClose}
      aria-labelledby="quick-followup-modal-title"
      className="fixed inset-0 z-50 m-auto max-h-[92vh] w-[calc(100%-1.5rem)] max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl backdrop:bg-slate-950/50 sm:p-6"
    >
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-xl bg-[#0f3a5c]/10 text-[#0f3a5c]">
            <CalendarClock size={18} />
          </span>
          <div>
            <h3 id="quick-followup-modal-title" className="text-sm font-bold text-slate-900">
              Schedule Re-contact
            </h3>
            <p className="text-xs text-slate-500">
              {lead.name} · {lead.phone || lead.country}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close scheduling modal"
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
        >
          <X size={18} />
        </button>
      </div>
      <div className="mt-4">
        <FollowupScheduler lead={lead} saving={saving} onUpdate={onUpdate} onClose={onClose} />
      </div>
    </dialog>
  );
}

export default function LeadWorkspace({
  leads,
  employees = [],
  initialLeadId = null,
  initialQueue = null,
  initialSearch = null,
  initialNewModal = false,
  loading,
  importing,
  syncingMeta,
  error,
  notice,
  savingId,
  onRefresh,
  onLeadCreated,
  onSyncMeta,
  onAutoAssign,
  onUpdate,
  onLocalLeadPatch,
  onDelete,
  onEnsureToken,
  onTokenChanged,
  onCopilot,
  onImportCsv,
  isCounselor = false,
}: Props) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [newLeadOpen, setNewLeadOpen] = useState(Boolean(initialNewModal));
  const [toolsOpen, setToolsOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'table' | 'kanban'>('table');
  const [search, setSearch] = useState(initialSearch || '');
  const [queue, setQueue] = useState<LeadQueue>(() => normalizeInitialQueue(initialQueue));
  const [status, setStatus] = useState('all');
  const [country, setCountry] = useState('all');
  const [source, setSource] = useState('all');
  const [assignedTo, setAssignedTo] = useState('all');
  const [gpaMin, setGpaMin] = useState<string>('all');
  const [quickPreset, setQuickPreset] = useState<LeadQuickPreset>('all');
  const [sort, setSort] = useState('newest');
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [pageSize, setPageSize] = useState<number>(25);
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(initialLeadId);
  const [prevUrlParams, setPrevUrlParams] = useState({ initialLeadId, initialQueue, initialSearch, initialNewModal });
  if (
    prevUrlParams.initialLeadId !== initialLeadId ||
    prevUrlParams.initialQueue !== initialQueue ||
    prevUrlParams.initialSearch !== initialSearch ||
    prevUrlParams.initialNewModal !== initialNewModal
  ) {
    setPrevUrlParams({ initialLeadId, initialQueue, initialSearch, initialNewModal });
    if (initialLeadId !== prevUrlParams.initialLeadId) setSelectedId(initialLeadId);
    if (initialNewModal && !prevUrlParams.initialNewModal) setNewLeadOpen(true);
    if (initialQueue !== prevUrlParams.initialQueue) {
      setQueue(normalizeInitialQueue(initialQueue));
      setPage(1);
    }
    if (initialSearch !== prevUrlParams.initialSearch && initialSearch) {
      setSearch(initialSearch);
      setPage(1);
    }
  }
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [schedulingLead, setSchedulingLead] = useState<LeadRecord | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const counts = useMemo(() => leadCounts(leads), [leads]);

  // Live focus pill badges for actionable urgency awareness
  const focusCounters = useMemo(() => {
    const activeLeads = leads.filter((l) => !l.isApplication);
    let overdue = 0;
    let dueToday = 0;
    let slaUntouched = 0;
    let whatsapp = 0;
    const twoHoursAgo = nowMs - 2 * 3600 * 1000;
    for (const l of activeLeads) {
      if (l.status === 'new') {
        const created = Date.parse(l.createdAt);
        if (!Number.isNaN(created) && created < twoHoursAgo) slaUntouched++;
      }
      if (l.nextFollowup && !['closed', 'not_interested', 'enrolled', 'converted'].includes(l.status)) {
        const cls = getFollowupClassification(l.nextFollowup);
        if (cls.isOverdue) overdue++;
        else if (cls.isToday) dueToday++;
      }
      if (categorizeLeadSource(l.source, l.utm, l.channelType) === 'whatsapp') {
        whatsapp++;
      }
    }
    return { overdue, dueToday, slaUntouched, whatsapp };
  }, [leads, nowMs]);

  const numericGpaMin = gpaMin === 'all' ? null : Number(gpaMin);
  const filtered = useMemo(
    () =>
      filterLeads(leads, {
        search,
        queue,
        status,
        country,
        source,
        sort,
        assignedTo,
        gpaMin: Number.isFinite(numericGpaMin as number) ? numericGpaMin : null,
        quickPreset,
      }),
    [leads, search, queue, status, country, source, sort, assignedTo, numericGpaMin, quickPreset],
  );

  const countries = useMemo(
    () => [...new Set(leads.filter((l) => !l.isApplication).map((lead) => lead.country).filter(Boolean))].sort(),
    [leads],
  );
  const sources = useMemo(
    () => [...new Set(leads.filter((l) => !l.isApplication).map((lead) => lead.source).filter(Boolean))].sort(),
    [leads],
  );
  const counselors = useMemo(
    () =>
      [
        ...new Set([
          ...employees.map((e) => e.name),
          ...leads.filter((l) => !l.isApplication).map((l) => l.assignedTo).filter((v): v is string => Boolean(v)),
        ]),
      ].sort(),
    [employees, leads],
  );

  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pages);
  const rows = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const selected = leads.find((lead) => lead.id === selectedId);
  const currentSchedulingLead = schedulingLead
    ? leads.find((l) => l.id === schedulingLead.id) || schedulingLead
    : null;

  const advancedCount = [status, gpaMin].filter((v) => v !== 'all').length;
  const hasFilters = Boolean(
    search ||
      status !== 'all' ||
      country !== 'all' ||
      source !== 'all' ||
      assignedTo !== 'all' ||
      gpaMin !== 'all' ||
      queue !== 'all' ||
      quickPreset !== 'all',
  );

  const reset = () => {
    setSearch('');
    setQueue('all');
    setStatus('all');
    setCountry('all');
    setSource('all');
    setAssignedTo('all');
    setGpaMin('all');
    setQuickPreset('all');
    setPage(1);
  };

  const handleExportCsv = () => {
    const headers = [
      'Lead ID',
      'Received Date',
      'Student Name',
      'Phone',
      'Email',
      'Country / Destination',
      'Program / Track',
      'Intake',
      'Academic Level',
      'Result / GPA',
      'Budget',
      'Language',
      'Status',
      'Assigned Counselor',
      'Source',
      'Next Follow-up',
      'Tracking URL',
      'Counselor Notes',
    ];
    const escapeCsv = (val: string | number | null | undefined) => {
      if (val === null || val === undefined || val === '') return '""';
      const raw = String(val);
      const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const dhakaDay = (d: Date) =>
      new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(d);
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://eduexpressint.com';
    const csvRows = filtered.map((l) => [
      escapeCsv(l.id),
      escapeCsv(dhakaDay(new Date(l.createdAt))),
      escapeCsv(l.name),
      escapeCsv(l.phone),
      escapeCsv(getRealEmail(l.email) || ''),
      escapeCsv(l.country || l.destinationInterest),
      escapeCsv(l.program || l.assessSubject),
      escapeCsv(l.assessIntake),
      escapeCsv(l.assessAcademicLevel || l.degree),
      escapeCsv(l.gpa != null ? l.gpa : l.assessAcademicResults),
      escapeCsv(l.assessBudget),
      escapeCsv(l.assessLanguage),
      escapeCsv(leadStatusLabel(l.status)),
      escapeCsv(l.assignedTo),
      escapeCsv(formatFriendlySource(l.source)),
      escapeCsv(l.nextFollowup),
      escapeCsv(l.publicToken ? `${origin}/track/${l.publicToken}` : ''),
      escapeCsv(l.notes),
    ]);
    const csvContent = [headers.join(','), ...csvRows.map((r) => r.join(','))].join('\n');
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `eduexpress-leads-${queue}-${dhakaDay(new Date())}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const kpiCards: Array<{
    key: LeadQueue;
    label: string;
    value: number;
    sub: string;
    icon: typeof Users2;
    accent: string;
    ring: string;
    alertText?: string | null;
  }> = [
    {
      key: 'all',
      label: 'All Enquiries',
      value: counts.all,
      sub: 'Active intake pipeline',
      icon: Inbox,
      accent: 'text-[#071c2e]',
      ring: 'border-[#0f3a5c] bg-[#0f3a5c]/5',
    },
    {
      key: 'new',
      label: 'New Enquiries',
      value: counts.new,
      sub: focusCounters.slaUntouched > 0 ? `${focusCounters.slaUntouched} untouched > 2h` : 'Awaiting first outreach',
      icon: UserPlus,
      accent: 'text-sky-700',
      ring: 'border-sky-400 bg-sky-50/70',
      alertText: focusCounters.slaUntouched > 0 ? `${focusCounters.slaUntouched} SLA` : null,
    },
    {
      key: 'follow_up',
      label: 'Follow-ups',
      value: counts.follow_up,
      sub:
        focusCounters.overdue > 0
          ? `${focusCounters.overdue} overdue · ${focusCounters.dueToday} today`
          : focusCounters.dueToday > 0
            ? `${focusCounters.dueToday} due today`
            : 'Scheduled callbacks',
      icon: CalendarClock,
      accent: focusCounters.overdue > 0 ? 'text-rose-700' : 'text-amber-700',
      ring: focusCounters.overdue > 0 ? 'border-rose-400 bg-rose-50/70' : 'border-amber-400 bg-amber-50/70',
      alertText: focusCounters.overdue > 0 ? `${focusCounters.overdue} Overdue` : null,
    },
    {
      key: 'in_progress',
      label: 'In Progress',
      value: counts.in_progress,
      sub: 'Contacted & counseling',
      icon: TrendingUp,
      accent: 'text-[#0b7a53]',
      ring: 'border-emerald-400 bg-emerald-50/70',
    },
    {
      key: 'no_response',
      label: 'No Response',
      value: counts.no_response,
      sub: 'Needs re-contact attempt',
      icon: Clock,
      accent: 'text-amber-800',
      ring: 'border-amber-400 bg-amber-50/70',
    },
    {
      key: 'closed',
      label: 'Closed / Archived',
      value: counts.closed,
      sub: 'Not proceeding / completed',
      icon: CheckCircle2,
      accent: 'text-slate-600',
      ring: 'border-slate-400 bg-slate-100/80',
    },
  ];

  return (
    <div data-ui className="mx-auto max-w-[1440px] space-y-5 pb-12 text-slate-900">
      {/* Hidden CSV file input (Admin) */}
      {onImportCsv && (
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,.tsv,text/csv,text/tab-separated-values"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) onImportCsv(file);
            event.target.value = '';
          }}
        />
      )}

      {/* 1. Executive Institutional Command Header */}
      <section className="rounded-2xl border border-slate-200/90 bg-white px-5 py-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#0f3a5c]">
              <Users2 size={13} className="text-[#0b7a53]" />
              <span>EduExpress International · Admissions Intake Desk</span>
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold tracking-normal text-emerald-800">
                {isCounselor ? 'My Desk & Intake Queue' : `${counts.all} Active Enquiries`}
              </span>
            </div>
            <h1 className="font-heading text-2xl font-bold tracking-tight text-[#071c2e] sm:text-[26px]">
              Student Leads &amp; Enquiries
            </h1>
            <p className="text-xs text-slate-500">
              Qualify incoming enquiries from WhatsApp, Meta Ads, and the website, schedule follow-ups, and open ready files into the{' '}
              <Link href="/admin/applications" className="font-semibold text-[#0f3a5c] hover:underline">
                Application Tracker
              </Link>
              .
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Primary Action: Add New Lead */}
            <button
              type="button"
              onClick={() => setNewLeadOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f3a5c] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#071c2e]"
              title="Log a new student inquiry from WhatsApp, phone, office walk-in, or social DM"
            >
              <UserPlus size={14} />
              <span>Add Lead</span>
            </button>

            {/* View Switcher */}
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  viewMode === 'table'
                    ? 'bg-white text-[#071c2e] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <LayoutList size={13} />
                Register
              </button>
              <button
                type="button"
                onClick={() => setViewMode('kanban')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  viewMode === 'kanban'
                    ? 'bg-white text-[#071c2e] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Columns3 size={13} />
                Pipeline
              </button>
            </div>

            {/* Admin Primary Sync */}
            {onSyncMeta && (
              <button
                type="button"
                onClick={onSyncMeta}
                disabled={loading || syncingMeta || importing}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
                title="Fetch latest leads from Meta Graph API"
              >
                <RefreshCw size={13} className={syncingMeta ? 'animate-spin text-[#0f3a5c]' : 'text-[#0f3a5c]'} />
                <span>{syncingMeta ? 'Syncing…' : 'Sync Meta'}</span>
              </button>
            )}

            {/* Refresh */}
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading || importing}
              aria-label="Refresh leads"
              title="Refresh enquiries"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
            >
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            {/* Clean Overflow Tools Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setToolsOpen((v) => !v)}
                aria-expanded={toolsOpen}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
              >
                <MoreHorizontal size={14} />
                <span className="hidden sm:inline">Tools</span>
                <ChevronDown size={12} className="text-slate-400" />
              </button>

              {toolsOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setToolsOpen(false)} />
                  <div className="absolute right-0 z-40 mt-1.5 w-56 rounded-xl border border-slate-200 bg-white p-1.5 text-xs shadow-xl">
                    <button
                      type="button"
                      disabled={loading || !filtered.length}
                      onClick={() => {
                        setToolsOpen(false);
                        handleExportCsv();
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      <Download size={14} className="text-slate-500" />
                      Export Filtered CSV ({filtered.length})
                    </button>

                    {onAutoAssign && (
                      <button
                        type="button"
                        disabled={loading || syncingMeta || importing}
                        onClick={() => {
                          setToolsOpen(false);
                          void onAutoAssign('untouched_pool');
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                      >
                        <UserCheck size={14} className="text-[#0f3a5c]" />
                        Distribute Untouched Leads
                      </button>
                    )}

                    {onImportCsv && (
                      <button
                        type="button"
                        disabled={loading || importing}
                        onClick={() => {
                          setToolsOpen(false);
                          fileInputRef.current?.click();
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                      >
                        <Upload size={14} className="text-slate-500" />
                        {importing ? 'Importing CSV…' : 'Import Meta CSV'}
                      </button>
                    )}

                    {onAutoAssign && (
                      <Link
                        href="/admin/settings#lead-flow"
                        onClick={() => setToolsOpen(false)}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Settings2 size={14} className="text-slate-500" />
                        Lead Flow &amp; Routing Rules
                      </Link>
                    )}

                    <div className="my-1 border-t border-slate-100" />
                    <Link
                      href="/admin/applications"
                      onClick={() => setToolsOpen(false)}
                      className="flex w-full items-center justify-between rounded-lg px-3 py-2 font-bold text-[#0f3a5c] hover:bg-slate-50"
                    >
                      <span className="inline-flex items-center gap-2">
                        <FolderKanban size={14} />
                        Application Tracker
                      </span>
                      <ArrowRight size={12} />
                    </Link>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 2. Interactive 6-Card Pipeline Queue KPI Strip */}
      <section aria-label="Lead queues" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          const active = queue === card.key && quickPreset === 'all';
          return (
            <button
              key={card.key}
              type="button"
              aria-pressed={active}
              onClick={() => {
                setQueue(card.key);
                setStatus('all');
                setQuickPreset('all');
                setPage(1);
              }}
              className={`rounded-2xl border p-4 text-left transition ${
                active
                  ? `${card.ring} shadow-xs`
                  : 'border-slate-200 bg-white hover:border-slate-300 hover:shadow-xs'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                  {card.label}
                </span>
                <Icon size={15} className={card.accent} />
              </div>
              <div className="mt-2 flex items-baseline justify-between gap-2">
                <span className={`font-heading text-2xl font-bold tabular-nums ${card.accent}`}>
                  {loading && !leads.length ? '—' : card.value}
                </span>
                {card.alertText && (
                  <span className="rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                    {card.alertText}
                  </span>
                )}
              </div>
              <p className="mt-0.5 truncate text-[11px] text-slate-500">{card.sub}</p>
            </button>
          );
        })}
      </section>

      {/* 3. Unified Search, Dropdown Filters & Clean Focus Bar */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-12">
          {/* Search */}
          <div className="relative md:col-span-4">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              aria-label="Search leads"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Search student, phone, destination, GPA, program…"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-3 text-xs font-medium text-slate-900 focus:border-[#0f3a5c] focus:bg-white focus:outline-none"
            />
          </div>

          {/* Destination */}
          <div className="md:col-span-2">
            <select
              aria-label="Filter by destination"
              value={country}
              onChange={(e) => {
                setCountry(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-[#0f3a5c] focus:outline-none"
            >
              <option value="all">All Destinations</option>
              {countries.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </div>

          {/* Channel / Source (Clean, No Emojis) */}
          <div className="md:col-span-2">
            <select
              aria-label="Filter by source channel"
              value={source}
              onChange={(e) => {
                setSource(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-[#0f3a5c] focus:outline-none"
            >
              <option value="all">All Channels</option>
              <optgroup label="Channel Groups">
                <option value="cat:whatsapp">WhatsApp Inbound</option>
                <option value="cat:paid">Paid Ads (Meta / PPC)</option>
                <option value="cat:organic">Organic Website</option>
                <option value="cat:in_house">Office Walk-in / Call</option>
                {!isCounselor && <option value="cat:b2b">Partner Network (B2B)</option>}
              </optgroup>
              {sources.length > 0 && (
                <optgroup label="Specific Sources">
                  {sources.map((v) => (
                    <option key={v} value={v}>
                      {formatFriendlySource(v)}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>

          {/* Counselor / Desk Ownership */}
          <div className="md:col-span-2">
            <select
              aria-label="Filter by assigned counselor"
              value={assignedTo}
              onChange={(e) => {
                setAssignedTo(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-[#0f3a5c] focus:outline-none"
            >
              <option value="all">{isCounselor ? 'My Queue: All' : 'All Counselors'}</option>
              <option value="__unassigned__">Unassigned Queue</option>
              {counselors.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          {/* Sort + More Filters */}
          <div className="flex items-center gap-2 md:col-span-2">
            <div className="relative flex-1">
              <ArrowDownUp size={12} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <select
                aria-label="Sort leads"
                value={sort}
                onChange={(event) => {
                  setSort(event.target.value);
                  setPage(1);
                }}
                className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-7 pr-2 text-xs font-semibold text-slate-700 focus:border-[#0f3a5c] focus:outline-none"
              >
                <option value="newest">Newest</option>
                <option value="followup_soonest">Follow-up: Soonest</option>
                <option value="gpa_desc">Highest GPA</option>
                <option value="updated">Recently Updated</option>
                <option value="oldest">Oldest</option>
              </select>
            </div>
            <button
              type="button"
              aria-expanded={advancedOpen}
              onClick={() => setAdvancedOpen((v) => !v)}
              title="More filters (Status, GPA)"
              className={`inline-flex shrink-0 items-center gap-1 rounded-xl border px-2.5 py-2 text-xs font-bold transition ${
                advancedOpen || advancedCount > 0
                  ? 'border-[#0f3a5c] bg-[#0f3a5c]/8 text-[#071c2e]'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <SlidersHorizontal size={13} />
              {advancedCount > 0 && <span className="tabular-nums">{advancedCount}</span>}
            </button>
          </div>
        </div>

        {/* Collapsible Secondary Filters (Exact Status + Min GPA) */}
        {advancedOpen && (
          <div className="mt-3 grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2 md:grid-cols-4">
            <div>
              <label className="mb-1 block text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                Exact Status
              </label>
              <select
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setQueue('all');
                  setPage(1);
                }}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 focus:border-[#0f3a5c] focus:outline-none"
              >
                <option value="all">All Statuses</option>
                {LEAD_STATUSES.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                Minimum GPA
              </label>
              <select
                value={gpaMin}
                onChange={(e) => {
                  setGpaMin(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 focus:border-[#0f3a5c] focus:outline-none"
              >
                <option value="all">Any GPA</option>
                <option value="3.5">GPA ≥ 3.50</option>
                <option value="4.0">GPA ≥ 4.00</option>
                <option value="4.5">GPA ≥ 4.50</option>
              </select>
            </div>
          </div>
        )}

        {/* Clean Actionable Focus Strip (Zero Raw Emojis) */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
              Focus
            </span>
            {[
              { id: 'all' as LeadQuickPreset, label: 'All', icon: null, badge: null as number | null },
              { id: 'positive_clients' as LeadQuickPreset, label: 'Qualified', icon: CheckCircle2, badge: null },
              { id: 'followup_today' as LeadQuickPreset, label: 'Due Today', icon: CalendarClock, badge: focusCounters.dueToday || null },
              { id: 'followup_overdue' as LeadQuickPreset, label: 'Overdue', icon: AlertCircle, badge: focusCounters.overdue || null },
              { id: 'sla_risk' as LeadQuickPreset, label: 'SLA > 2h', icon: Clock, badge: focusCounters.slaUntouched || null },
              { id: 'china_hot' as LeadQuickPreset, label: 'China GPA ≥ 3.5', icon: GraduationCap, badge: null },
              { id: 'paid_leads' as LeadQuickPreset, label: 'Paid Ads', icon: TrendingUp, badge: null },
              { id: 'organic_leads' as LeadQuickPreset, label: 'Organic Web', icon: Globe2, badge: null },
            ].map((preset) => {
              const Icon = preset.icon;
              const active = quickPreset === preset.id && (preset.id !== 'all' || source !== 'cat:whatsapp');
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setQuickPreset(preset.id);
                    if (preset.id === 'all' && source === 'cat:whatsapp') setSource('all');
                    setPage(1);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
                    active
                      ? 'border-[#0f3a5c] bg-[#0f3a5c] text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-white'
                  }`}
                >
                  {Icon && <Icon size={11} />}
                  <span>{preset.label}</span>
                  {preset.badge !== null && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                        active
                          ? 'bg-white/20 text-white'
                          : preset.id === 'followup_overdue'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-amber-100 text-amber-900'
                      }`}
                    >
                      {preset.badge}
                    </span>
                  )}
                </button>
              );
            })}

            {/* Direct WhatsApp Inbound quick toggle */}
            <button
              type="button"
              onClick={() => {
                setSource(source === 'cat:whatsapp' ? 'all' : 'cat:whatsapp');
                setQuickPreset('all');
                setPage(1);
              }}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
                source === 'cat:whatsapp'
                  ? 'border-[#0b7a53] bg-[#0b7a53] text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-emerald-300 hover:bg-emerald-50/50'
              }`}
            >
              <MessageCircle size={11} />
              <span>WhatsApp</span>
              {focusCounters.whatsapp > 0 && (
                <span
                  className={`rounded-full px-1.5 text-[10px] tabular-nums ${
                    source === 'cat:whatsapp' ? 'bg-white/20 text-white' : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  {focusCounters.whatsapp}
                </span>
              )}
            </button>
          </div>

          <div className="flex items-center gap-3 text-xs">
            <span role="status" className="font-semibold text-slate-500">
              Showing <strong className="tabular-nums text-slate-900">{filtered.length}</strong> of{' '}
              <span className="tabular-nums">{counts.all}</span>
            </span>
            {hasFilters && (
              <button
                type="button"
                onClick={reset}
                className="inline-flex items-center gap-1 font-bold text-rose-700 hover:underline"
              >
                <FilterX size={13} /> Reset
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Error & Success Banners */}
      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-900"
        >
          <span>{error}</span>
          <button type="button" className="font-bold underline" onClick={onRefresh}>
            Retry
          </button>
        </div>
      )}
      {notice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-900"
        >
          <CheckCircle2 size={14} className="shrink-0 text-emerald-600" />
          <span>{notice}</span>
        </div>
      )}

      {/* 4. Main Content: Pipeline Board or Executive Register Table */}
      {viewMode === 'kanban' ? (
        <section className="flex gap-4 overflow-x-auto pb-4">
          {KANBAN_COLUMNS.map((col) => {
            const colLeads = filtered.filter((l) => col.statuses.includes(l.status));
            return (
              <div
                key={col.id}
                onDragOver={(e) => e.preventDefault()}
                onDrop={async (e) => {
                  e.preventDefault();
                  const droppedId = draggingId || e.dataTransfer.getData('text/plain');
                  setDraggingId(null);
                  if (droppedId) {
                    const targetLead = leads.find((x) => x.id === droppedId);
                    if (targetLead && !col.statuses.includes(targetLead.status)) {
                      const payload: Record<string, unknown> = { status: col.targetStatus };
                      if (col.id === 'application') payload.isApplication = true;
                      await onUpdate(droppedId, payload);
                    }
                  }
                }}
                className={`flex w-72 shrink-0 flex-col rounded-2xl border border-slate-200 border-t-4 ${col.accent} bg-slate-50/80`}
              >
                <div className="flex items-center justify-between rounded-t-xl border-b border-slate-200 bg-white px-3.5 py-3">
                  <div>
                    <h3 className="text-xs font-extrabold text-[#071c2e]">{col.label}</h3>
                    <p className="text-[10px] text-slate-500">{col.subtitle}</p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-extrabold tabular-nums text-slate-700">
                    {colLeads.length}
                  </span>
                </div>
                <div className="max-h-[68vh] flex-1 space-y-2.5 overflow-y-auto p-2.5">
                  {colLeads.slice(0, 60).map((lead) => {
                    const cat = categorizeLeadSource(lead.source, lead.utm, lead.channelType);
                    const def = getSourceCategoryDef(cat);
                    return (
                      <div
                        key={lead.id}
                        draggable
                        onDragStart={(e) => {
                          setDraggingId(lead.id);
                          e.dataTransfer.setData('text/plain', lead.id);
                        }}
                        className="cursor-grab rounded-xl border border-slate-200 bg-white p-3 shadow-2xs transition hover:border-[#0f3a5c]/40 hover:shadow-xs active:cursor-grabbing"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedId(lead.id)}
                            className="text-left text-xs font-bold text-slate-900 hover:text-[#0f3a5c] hover:underline"
                          >
                            {lead.name}
                          </button>
                          <span className="shrink-0 text-[10px] font-semibold tabular-nums text-slate-400">
                            {formatRelativeAge(lead.createdAt)}
                          </span>
                        </div>

                        <p className="mt-1 text-[11px] font-medium text-slate-600">
                          {lead.country || 'Destination TBD'}
                          {lead.assessIntake ? ` · ${lead.assessIntake}` : ''}
                        </p>
                        {(lead.program || lead.assessSubject) && (
                          <p className="truncate text-[11px] text-slate-500">{lead.program || lead.assessSubject}</p>
                        )}

                        <AcademicBadges lead={lead} />

                        <div className="mt-2 flex flex-wrap items-center gap-1">
                          <span
                            className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[9px] font-bold uppercase ${def.badgeClass}`}
                          >
                            <span className="size-1.5 rounded-full" style={{ backgroundColor: def.dotColor }} />
                            {def.shortLabel}
                          </span>
                          {lead.nextFollowup ? (
                            <button
                              type="button"
                              onClick={() => setSchedulingLead(lead)}
                              className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-bold ${getFollowupClassification(lead.nextFollowup).badgeClass}`}
                            >
                              <CalendarClock size={10} />
                              {formatFollowupDisplay(lead.nextFollowup)}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setSchedulingLead(lead)}
                              className="inline-flex items-center gap-1 rounded border border-dashed border-slate-300 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 hover:border-slate-400 hover:text-slate-800"
                            >
                              + Follow-up
                            </button>
                          )}
                        </div>

                        <div className="mt-2.5 flex items-center justify-between gap-1.5 border-t border-slate-100 pt-2">
                          <div className="flex items-center gap-1.5">
                            <WaTemplateButton lead={lead} compact onEnsureToken={onEnsureToken} />
                            {!lead.isApplication && (
                              <button
                                type="button"
                                onClick={() => onUpdate(lead.id, { isApplication: true, status: 'application_started' })}
                                className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800 hover:bg-emerald-100"
                                title="Open file in Application Tracker"
                              >
                                <FolderPlus size={10} /> File
                              </button>
                            )}
                          </div>
                          <span className="truncate text-[10px] font-semibold text-slate-500">
                            {lead.assignedTo || 'Unassigned'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                  {colLeads.length === 0 && (
                    <div className="rounded-xl border border-dashed border-slate-300 py-8 text-center text-[11px] font-medium text-slate-400">
                      Drop leads here
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </section>
      ) : (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          {/* Mobile Adaptive Cards (< 768px) */}
          <div className="divide-y divide-slate-100 md:hidden">
            {loading && !leads.length ? (
              <div className="space-y-3 p-4">
                {[0, 1, 2, 3].map((idx) => (
                  <div key={idx} className="h-24 animate-pulse rounded-xl bg-slate-100" />
                ))}
              </div>
            ) : rows.length === 0 ? (
              <div className="px-4 py-12 text-center text-slate-500">
                <p className="text-sm font-bold text-slate-700">
                  {leads.length ? 'No matching enquiries' : 'Your lead queue is clear'}
                </p>
                <p className="mt-1 text-xs">
                  {leads.length ? 'Adjust your search or clear active filters.' : 'Tap Add Lead to log a new student inquiry.'}
                </p>
                {hasFilters && (
                  <button
                    type="button"
                    onClick={reset}
                    className="mt-3 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-[#0f3a5c]"
                  >
                    Clear filters
                  </button>
                )}
              </div>
            ) : (
              rows.map((lead) => {
                const links = leadContactLinks(lead);
                const cat = categorizeLeadSource(lead.source, lead.utm, lead.channelType);
                const def = getSourceCategoryDef(cat);
                return (
                  <div key={`m-${lead.id}`} className="space-y-2.5 p-4 transition hover:bg-slate-50/70">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-start gap-2.5">
                        <span
                          className={`grid size-9 shrink-0 place-items-center rounded-xl text-xs font-extrabold ${getAvatarTone(lead, nowMs)}`}
                        >
                          {getInitials(lead.name)}
                        </span>
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => setSelectedId(lead.id)}
                            className="truncate text-left text-sm font-bold text-slate-900 hover:text-[#0f3a5c]"
                          >
                            {lead.name}
                          </button>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                            {links.call && (
                              <a href={links.call} className="inline-flex items-center gap-1 font-medium hover:text-[#0f3a5c]">
                                <Phone size={11} className="text-slate-400" />
                                {lead.phone}
                              </a>
                            )}
                            <span className="text-[11px] text-slate-400">· {formatRelativeAge(lead.createdAt)}</span>
                          </div>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${getStatusBadgeClasses(lead.status)}`}
                      >
                        {leadStatusLabel(lead.status)}
                      </span>
                    </div>

                    <div className="rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <span className="font-bold text-slate-900">
                          {lead.country || 'Destination TBD'}
                          {lead.assessIntake ? ` · ${lead.assessIntake}` : ''}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[9px] font-bold uppercase ${def.badgeClass}`}
                        >
                          <span className="size-1.5 rounded-full" style={{ backgroundColor: def.dotColor }} />
                          {def.shortLabel}
                        </span>
                      </div>
                      {(lead.program || lead.assessSubject) && (
                        <p className="mt-0.5 truncate text-[11px] text-slate-600">
                          {lead.program || lead.assessSubject}
                        </p>
                      )}
                      <AcademicBadges lead={lead} />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <WaTemplateButton lead={lead} compact onEnsureToken={onEnsureToken} />
                        <button
                          type="button"
                          onClick={() => setSchedulingLead(lead)}
                          className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-bold ${
                            lead.nextFollowup
                              ? getFollowupClassification(lead.nextFollowup).badgeClass
                              : 'border-slate-200 bg-white text-slate-600'
                          }`}
                        >
                          <CalendarClock size={11} />
                          {lead.nextFollowup ? formatFollowupDisplay(lead.nextFollowup) : 'Follow-up'}
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedId(lead.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#0f3a5c] px-3 py-1.5 text-xs font-bold text-white shadow-xs"
                      >
                        Open <ArrowRight size={11} />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Desktop Executive Register Table (>= 768px) */}
          <div aria-busy={loading} className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[980px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/90 text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                  <th className="w-[27%] px-4 py-3">Student &amp; Academics</th>
                  <th className="w-[21%] px-3 py-3">Study Target &amp; Notes</th>
                  <th className="w-[15%] px-3 py-3">Channel &amp; Desk</th>
                  <th className="w-[16%] px-3 py-3">Status &amp; File</th>
                  <th className="w-[12%] px-3 py-3">Received &amp; Follow-up</th>
                  <th className="w-[9%] px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading && !leads.length ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8">
                      <div className="space-y-3">
                        {[0, 1, 2, 3, 4].map((idx) => (
                          <div key={idx} className="h-12 animate-pulse rounded-xl bg-slate-100" />
                        ))}
                      </div>
                    </td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-14 text-center text-slate-500">
                      <p className="text-sm font-bold text-slate-800">
                        {leads.length ? 'No matching enquiries' : 'Your lead queue is clear'}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {leads.length
                          ? 'Try broadening your search or resetting active filters.'
                          : 'New student enquiries will appear here or click Add Lead to enter one manually.'}
                      </p>
                      {hasFilters && (
                        <button
                          type="button"
                          onClick={reset}
                          className="mt-4 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-[#0f3a5c] hover:bg-slate-50"
                        >
                          <FilterX size={13} /> Clear filters
                        </button>
                      )}
                    </td>
                  </tr>
                ) : (
                  rows.map((lead) => {
                    const links = leadContactLinks(lead);
                    const realEmail = getRealEmail(lead.email);
                    const step = resolvePortalMilestoneStep(lead.applicationStage, lead.status);
                    const pct = portalProgressPct(step);
                    const cat = categorizeLeadSource(lead.source, lead.utm, lead.channelType);
                    const def = getSourceCategoryDef(cat);
                    const isSlaRisk =
                      lead.status === 'new' &&
                      !Number.isNaN(Date.parse(lead.createdAt)) &&
                      nowMs - Date.parse(lead.createdAt) > 2 * 3600 * 1000;

                    return (
                      <tr key={lead.id} className="group transition hover:bg-slate-50/80">
                        {/* 1. Student & Academics */}
                        <td className="px-4 py-3.5 align-top">
                          <div className="flex items-start gap-2.5">
                            <span
                              className={`mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl text-[11px] font-extrabold ${getAvatarTone(lead, nowMs)}`}
                            >
                              {getInitials(lead.name)}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setSelectedId(lead.id)}
                                  className="truncate text-left text-[13px] font-bold text-slate-900 group-hover:text-[#0f3a5c] group-hover:underline"
                                >
                                  {lead.name}
                                </button>
                                {isSlaRisk && (
                                  <span
                                    title="Untouched for over 2 hours"
                                    className="size-2 shrink-0 rounded-full bg-amber-500"
                                  />
                                )}
                              </div>

                              <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-slate-600">
                                {links.call && (
                                  <a
                                    href={links.call}
                                    className="inline-flex items-center gap-1 font-medium tabular-nums hover:text-[#0f3a5c] hover:underline"
                                  >
                                    <Phone size={10} className="text-slate-400" />
                                    {lead.phone}
                                  </a>
                                )}
                                {realEmail && (
                                  <span className="truncate text-slate-400" title={realEmail}>
                                    {realEmail}
                                  </span>
                                )}
                              </div>

                              <AcademicBadges lead={lead} />
                            </div>
                          </div>
                        </td>

                        {/* 2. Study Target & Notes Preview */}
                        <td className="max-w-[230px] px-3 py-3.5 align-top">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-slate-900">
                              {lead.country || 'Destination TBD'}
                            </span>
                            {lead.assessIntake && (
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-700">
                                {lead.assessIntake}
                              </span>
                            )}
                          </div>
                          <p
                            className="mt-0.5 truncate text-[11px] font-medium text-slate-600"
                            title={lead.university || lead.program || lead.assessSubject || ''}
                          >
                            {lead.university || lead.program || lead.assessSubject || (
                              <span className="text-slate-400">Program to discuss</span>
                            )}
                          </p>
                          {lead.notes && (
                            <p
                              className="mt-1 truncate text-[10px] text-slate-400"
                              title={lead.notes}
                            >
                              {lead.notes.replace(/\s+/g, ' ').slice(0, 80)}
                            </p>
                          )}
                        </td>

                        {/* 3. Channel & Desk */}
                        <td className="px-3 py-3.5 align-top">
                          <span
                            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${def.badgeClass}`}
                            title={formatFriendlySource(lead.source)}
                          >
                            <span className="size-1.5 rounded-full" style={{ backgroundColor: def.dotColor }} />
                            {def.shortLabel}
                          </span>
                          <div className="mt-1.5">
                            {lead.assignedTo ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700">
                                <UserCheck size={11} className="text-[#0f3a5c]" />
                                <span className="truncate max-w-[125px]">{lead.assignedTo}</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                                Unassigned
                              </span>
                            )}
                          </div>
                        </td>

                        {/* 4. Status & File */}
                        <td className="px-3 py-3.5 align-top">
                          <StatusSelect lead={lead} saving={savingId === lead.id} update={onUpdate} />
                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                            {lead.isApplication ? (
                              <Link
                                href={`/admin/applications?search=${encodeURIComponent(lead.leadRef || lead.name)}`}
                                className="inline-flex items-center gap-1 rounded-md border border-sky-200 bg-sky-50 px-2 py-0.5 text-[10px] font-bold text-[#0f3a5c] hover:bg-sky-100"
                              >
                                <FolderCheck size={10} /> {lead.leadRef || 'Tracker'} →
                              </Link>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onUpdate(lead.id, { isApplication: true, status: 'application_started' })}
                                className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-[#0b7a53] transition hover:bg-emerald-100"
                                title="Open student file in Application Tracker"
                              >
                                <FolderPlus size={10} /> Open File
                              </button>
                            )}
                            {lead.publicToken && (
                              <a
                                href={`/track/${lead.publicToken}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-slate-500 hover:text-[#0f3a5c] hover:underline"
                                title="Open student live tracking portal"
                              >
                                <ExternalLink size={10} /> {pct}%
                              </a>
                            )}
                          </div>
                        </td>

                        {/* 5. Received & Follow-up */}
                        <td className="px-3 py-3.5 align-top">
                          <div
                            className="text-[11px] font-semibold tabular-nums text-slate-700"
                            title={formatShortDate(lead.createdAt)}
                          >
                            {formatRelativeAge(lead.createdAt)}
                          </div>
                          <div className="mt-1">
                            {lead.nextFollowup ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSchedulingLead(lead);
                                }}
                                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-bold transition hover:shadow-xs ${getFollowupClassification(lead.nextFollowup).badgeClass}`}
                                title="Click to update re-contact schedule"
                              >
                                <CalendarClock size={10} className="shrink-0" />
                                <span className="truncate max-w-[110px]">
                                  {formatFollowupDisplay(lead.nextFollowup)}
                                </span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSchedulingLead(lead);
                                }}
                                className="inline-flex items-center gap-1 rounded-md border border-dashed border-slate-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-500 transition hover:border-[#0f3a5c] hover:text-[#0f3a5c]"
                              >
                                <Clock size={10} /> Schedule
                              </button>
                            )}
                          </div>
                        </td>

                        {/* 6. Quick Actions */}
                        <td className="px-4 py-3.5 text-right align-top">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <WaTemplateButton lead={lead} compact onEnsureToken={onEnsureToken} />
                            <button
                              type="button"
                              aria-label={`Open details for ${lead.name}`}
                              onClick={() => setSelectedId(lead.id)}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#0f3a5c]/10 px-2.5 py-1.5 text-[11px] font-bold text-[#071c2e] transition hover:bg-[#0f3a5c] hover:text-white"
                            >
                              Open <ArrowRight size={11} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer (matches ApplicationTrackerClient) */}
          {filtered.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/70 px-4 py-3 text-xs">
              <div className="flex items-center gap-2 text-slate-600">
                <span>Rows per page:</span>
                <select
                  aria-label="Rows per page"
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setPage(1);
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1 font-bold text-slate-800 focus:outline-none"
                >
                  <option value={15}>15</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                </select>
                <span className="hidden sm:inline tabular-nums text-slate-500">
                  · {(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, filtered.length)} of{' '}
                  {filtered.length}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="tabular-nums text-slate-600">
                  Page <strong>{currentPage}</strong> of <strong>{pages}</strong>
                </span>
                <button
                  type="button"
                  aria-label="Previous page"
                  disabled={currentPage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                >
                  <ChevronLeft size={14} />
                </button>
                <button
                  type="button"
                  aria-label="Next page"
                  disabled={currentPage >= pages}
                  onClick={() => setPage((p) => Math.min(pages, p + 1))}
                  className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Executive Tabbed Slide-Over Lead Dossier */}
      {selected && (
        <LeadDetailDrawer
          key={selected.id}
          lead={selected}
          employees={employees}
          saving={savingId === selected.id}
          onClose={() => setSelectedId(null)}
          onUpdate={onUpdate}
          onLocalLeadPatch={onLocalLeadPatch}
          onDelete={onDelete}
          onEnsureToken={onEnsureToken}
          onTokenChanged={onTokenChanged}
          onCopilot={onCopilot}
        />
      )}

      {/* Quick Follow-up Dialog */}
      {currentSchedulingLead && (
        <QuickFollowupDialog
          key={currentSchedulingLead.id}
          lead={currentSchedulingLead}
          saving={savingId === currentSchedulingLead.id}
          onClose={() => setSchedulingLead(null)}
          onUpdate={onUpdate}
        />
      )}

      {/* Manual Lead Entry Modal */}
      <NewLeadModal
        key={newLeadOpen ? 'new-lead-open' : 'new-lead-closed'}
        open={newLeadOpen}
        isCounselor={Boolean(isCounselor)}
        employees={employees}
        onClose={() => setNewLeadOpen(false)}
        onCreated={(created, openDrawer) => {
          onLeadCreated?.(created);
          if (openDrawer) setSelectedId(created.id);
        }}
        onOpenExisting={(existingId) => setSelectedId(existingId)}
      />
    </div>
  );
}
