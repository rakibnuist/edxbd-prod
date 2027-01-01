'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Award,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileSignature,
  FolderKanban,
  Handshake,
  KeyRound,
  MessageCircle,
  RefreshCw,
  Send,
  ShieldAlert,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import AdminPartnershipsCrmTab from '@/components/admin/AdminPartnershipsCrmTab';

interface SummaryStats {
  pendingApplications: number;
  agreementsAwaitingReview: number;
  agreementsSentPendingSign: number;
  activeAgencies: number;
  partnerStudentFiles: number;
}

interface UnifiedApplication {
  key: string;
  partnershipId: string | null;
  portalApplicationId: string | null;
  companyName: string;
  contactName: string;
  email: string;
  phone: string;
  city: string;
  country: string;
  serviceTrack: string;
  targetCountries: string[];
  volumeLabel: string;
  registrationNumber: string | null;
  motivation: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  priority: string;
  source: string;
  createdAt: string;
  linkedAgency: {
    id: string;
    code: string;
    name: string;
    latestAgreementNo: string | null;
    latestAgreementStatus: string | null;
  } | null;
}

interface AgreementRow {
  id: string;
  agreementNo: string;
  legalName: string;
  ownerName: string;
  contactName: string;
  recruitmentCountries: string;
  tradeLicenseNumber: string | null;
  bankSnapshot: string;
  serviceTrack: string | null;
  reviewNote: string | null;
  signedByName: string | null;
  signatoryTitle: string | null;
  signedAt: string | null;
  approvedAt: string | null;
  createdAt: string;
  updatedAt: string;
  status: string;
  agency: {
    id: string;
    code: string;
    name: string;
    country: string;
    contactEmail: string;
    contactPhone: string;
  };
}

interface CertRow {
  id: string;
  certificateCode: string;
  agencyLegalName: string;
  country: string;
  validUntil: string;
  createdAt: string;
  status: string;
  agency: { code: string; name: string };
}

interface AgencyRow {
  id: string;
  code: string;
  name: string;
  city: string;
  country: string;
  contactEmail: string;
  contactPhone: string;
  tier: string;
  status: string;
  walletBalanceUsd: number;
  createdAt: string;
  users: Array<{ id: string; email: string; fullName: string; lastLoginAt: string | null }>;
  agreements: Array<{ id: string; agreementNo: string; status: string; signedAt: string | null }>;
  certificates: Array<{ certificateCode: string; validUntil: string }>;
  _count: { users: number; students: number; applications: number };
}

interface PartnerStudentApp {
  id: string;
  applicationNo: string;
  programNameSnapshot: string;
  levelSnapshot: string;
  intake: string;
  status: string;
  visaStatus: string;
  createdAt: string;
  updatedAt: string;
  agency: { code: string; name: string };
  student: { firstName: string; lastName: string; nationality: string };
  university: { name: string; city: string };
}

interface ProvisionedBanner {
  email: string;
  temporaryPassword: string | null;
  agencyCode: string;
  agreementNo: string | null;
  companyName: string;
  inviteMessage: string;
  whatsappInviteUrl: string | null;
}

function formatDateTimeParts(iso: string | null | undefined): { date: string; time: string; full: string } | null {
  if (!iso) return null;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return null;
  const date = parsed.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const time = parsed.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
  return { date, time, full: `${date}, ${time}` };
}

function statusPill(status: string) {
  switch (status.toUpperCase()) {
    case 'APPROVED':
    case 'ACTIVE':
    case 'VISA_APPROVED':
    case 'ENROLLED':
      return 'bg-emerald-100 text-emerald-800';
    case 'PENDING':
    case 'SENT':
    case 'DOCS_REQUIRED':
      return 'bg-amber-100 text-amber-800';
    case 'SUBMITTED':
    case 'CONDITIONAL_OFFER':
      return 'bg-sky-100 text-sky-900';
    case 'REJECTED':
    case 'SUSPENDED':
    case 'REVISION_REQUIRED':
      return 'bg-rose-100 text-rose-800';
    default:
      return 'bg-slate-100 text-slate-700';
  }
}

export default function AdminB2BWorkspaceClient() {
  const { authenticatedFetch } = useAuth();
  const [tab, setTab] = useState<'approvals' | 'agreements' | 'agencies' | 'files' | 'crm'>('approvals');
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [summary, setSummary] = useState<SummaryStats>({
    pendingApplications: 0,
    agreementsAwaitingReview: 0,
    agreementsSentPendingSign: 0,
    activeAgencies: 0,
    partnerStudentFiles: 0,
  });
  const [applications, setApplications] = useState<UnifiedApplication[]>([]);
  const [agreements, setAgreements] = useState<AgreementRow[]>([]);
  const [certificates, setCertificates] = useState<CertRow[]>([]);
  const [agencies, setAgencies] = useState<AgencyRow[]>([]);
  const [studentFiles, setStudentFiles] = useState<PartnerStudentApp[]>([]);

  const [banner, setBanner] = useState<ProvisionedBanner | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Send Agreement composer inside Agreements tab
  const [targetAgencyId, setTargetAgencyId] = useState('');
  const [sendTrack, setSendTrack] = useState('China & Malaysia Multi-Destination Desk');
  const [sendMarkets, setSendMarkets] = useState('China, Malaysia');
  const [sendNote, setSendNote] = useState('');
  const [sendingAgreement, setSendingAgreement] = useState(false);

  const hydrate = useCallback((data: {
    summary?: SummaryStats;
    applications?: UnifiedApplication[];
    agreements?: AgreementRow[];
    certificates?: CertRow[];
    agencies?: AgencyRow[];
    partnerStudentApps?: PartnerStudentApp[];
  }) => {
    if (data.summary) setSummary(data.summary);
    setApplications(data.applications || []);
    setAgreements(data.agreements || []);
    setCertificates(data.certificates || []);
    const agList = data.agencies || [];
    setAgencies(agList);
    if (agList.length > 0) {
      setTargetAgencyId((prev) => prev || agList[0].id);
    }
    setStudentFiles(data.partnerStudentApps || []);
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authenticatedFetch('/api/admin/b2b');
      if (!res.ok) return;
      hydrate(await res.json());
    } finally {
      setLoading(false);
    }
  }, [authenticatedFetch, hydrate]);

  useEffect(() => {
    let active = true;
    authenticatedFetch('/api/admin/b2b')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) hydrate(data);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authenticatedFetch, hydrate]);

  const handleDecision = async (app: UnifiedApplication, action: 'APPROVE' | 'REJECT') => {
    setBusyKey(app.key);
    setNotice(null);
    setBanner(null);
    setCopiedInvite(false);
    try {
      const res = await authenticatedFetch('/api/admin/b2b/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          partnershipId: app.partnershipId,
          portalApplicationId: app.portalApplicationId,
          action,
          sendAgreement: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ type: 'err', text: data.error || 'Action failed' });
        return;
      }
      if (action === 'APPROVE' && data.credentials) {
        setBanner(data.credentials);
        setNotice({
          type: 'ok',
          text: `Approved ${app.companyName} (${data.credentials.agencyCode}) and sent B2B Agreement ${data.credentials.agreementNo || ''} inside the Partner Portal.`,
        });
      } else {
        setNotice({ type: 'ok', text: `Application for ${app.companyName} marked as rejected.` });
      }
      await refresh();
    } finally {
      setBusyKey(null);
    }
  };

  const handleSendAgreement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetAgencyId) return;
    setSendingAgreement(true);
    setNotice(null);
    try {
      const res = await authenticatedFetch('/api/admin/b2b/agreements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          agencyId: targetAgencyId,
          serviceTrack: sendTrack,
          recruitmentCountries: sendMarkets,
          reviewNote: sendNote || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ type: 'err', text: data.error || 'Could not send agreement' });
        return;
      }
      setSendNote('');
      setNotice({
        type: 'ok',
        text: `Agreement ${data.agreement.agreementNo} dispatched to ${data.agreement.agency.name} (${data.agreement.agency.code}) inside /portal/agreement.`,
      });
      await refresh();
    } finally {
      setSendingAgreement(false);
    }
  };

  const handleQuickSendAgencyAgreement = async (agency: AgencyRow) => {
    setBusyKey(`send:${agency.id}`);
    setNotice(null);
    try {
      const res = await authenticatedFetch('/api/admin/b2b/agreements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agencyId: agency.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ type: 'err', text: data.error || 'Could not send agreement' });
        return;
      }
      setNotice({
        type: 'ok',
        text: `Agreement ${data.agreement.agreementNo} sent to ${agency.name} (${agency.code}) inside the B2B Portal.`,
      });
      await refresh();
    } finally {
      setBusyKey(null);
    }
  };

  const handleDecideAgreement = async (
    agr: AgreementRow,
    status: 'APPROVED' | 'REVISION_REQUIRED',
  ) => {
    setBusyKey(`agr:${agr.id}`);
    setNotice(null);
    try {
      const res = await authenticatedFetch(`/api/admin/b2b/agreements/${agr.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ type: 'err', text: data.error || 'Failed to update agreement' });
        return;
      }
      setNotice({
        type: 'ok',
        text:
          status === 'APPROVED'
            ? `Countersigned ${agr.agreementNo} & issued verifiable Certificate ${data.certificate?.certificateCode || ''}!`
            : `Returned ${agr.agreementNo} to partner for revision.`,
      });
      await refresh();
    } finally {
      setBusyKey(null);
    }
  };

  const handleAgencyAction = async (
    agency: AgencyRow,
    patch: { status?: 'ACTIVE' | 'SUSPENDED'; tier?: 'STANDARD' | 'SILVER' | 'GOLD'; resetPassword?: boolean },
  ) => {
    setBusyKey(`agency:${agency.id}`);
    setNotice(null);
    try {
      const res = await authenticatedFetch(`/api/admin/b2b/agencies/${agency.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ type: 'err', text: data.error || 'Update failed' });
        return;
      }
      if (data.resetCredentials) {
        const msg = [
          `Your EduExpress B2B Partner Portal password has been reset.`,
          `Login: https://eduexpressint.com/login`,
          `Agency Code: ${data.resetCredentials.agencyCode}`,
          `Email: ${data.resetCredentials.email}`,
          `New Temporary Password: ${data.resetCredentials.temporaryPassword}`,
        ].join('\n');
        const waDigits = agency.contactPhone.replace(/\D/g, '');
        setBanner({
          email: data.resetCredentials.email,
          temporaryPassword: data.resetCredentials.temporaryPassword,
          agencyCode: data.resetCredentials.agencyCode,
          agreementNo: agency.agreements[0]?.agreementNo ?? null,
          companyName: agency.name,
          inviteMessage: msg,
          whatsappInviteUrl: waDigits ? `https://wa.me/${waDigits}?text=${encodeURIComponent(msg)}` : null,
        });
      } else {
        setNotice({ type: 'ok', text: `Updated ${agency.name} (${agency.code}).` });
      }
      await refresh();
    } finally {
      setBusyKey(null);
    }
  };

  const copyInvite = async () => {
    if (!banner?.inviteMessage) return;
    await navigator.clipboard.writeText(banner.inviteMessage);
    setCopiedInvite(true);
    setTimeout(() => setCopiedInvite(false), 3000);
  };

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-100 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-petrol-800">
            Unified Inside /admin · Zero Second Login
          </span>
          <h2 className="mt-2 font-display text-2xl font-black text-slate-900">
            B2B Partner Approvals, Online Agreements &amp; Portal Desk
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Approve agencies from the <span className="font-semibold">/b2b</span> form, dispatch tailored online B2B Agreements to their portal, countersign returned MOUs, and issue verifiable partner certificates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/portal"
            target="_blank"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f3a5c] px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#0b2b45]"
          >
            Open Partner Portal View <ExternalLink className="h-3.5 w-3.5" />
          </Link>
          <button
            type="button"
            onClick={() => void refresh()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Pending Approvals</p>
          <p className="mt-1 font-display text-2xl font-black text-amber-700">
            {summary.pendingApplications}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">Submitted via /b2b form</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Signed MOUs to Review</p>
          <p className="mt-1 font-display text-2xl font-black text-[#0f3a5c]">
            {summary.agreementsAwaitingReview}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {summary.agreementsSentPendingSign} awaiting partner signature
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Active Agencies</p>
          <p className="mt-1 font-display text-2xl font-black text-emerald-700">
            {summary.activeAgencies}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">{certificates.length} active certificates</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Partner Student Files</p>
          <p className="mt-1 font-display text-2xl font-black text-slate-900">
            {summary.partnerStudentFiles}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">Live portal dossiers</p>
        </div>
      </div>

      {/* Notifications & Provisioned Credentials Banner */}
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

      {banner && (
        <div className="rounded-2xl border-2 border-emerald-300 bg-emerald-50/70 p-5 text-xs shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 font-display text-sm font-black text-emerald-900">
              <KeyRound className="h-4 w-4 text-emerald-700" />
              Partner Portal Access &amp; Agreement Ready — Share With {banner.companyName}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void copyInvite()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-[11px] font-bold text-emerald-800 hover:bg-emerald-50"
              >
                <Copy className="h-3.5 w-3.5" /> {copiedInvite ? 'Copied Invite!' : 'Copy Invite Message'}
              </button>
              {banner.whatsappInviteUrl && (
                <a
                  href={banner.whatsappInviteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0b7a53] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#096845]"
                >
                  <MessageCircle className="h-3.5 w-3.5" /> Send Login &amp; MOU via WhatsApp
                </a>
              )}
            </div>
          </div>

          <div className="mt-3 grid gap-2 rounded-xl border border-emerald-200/80 bg-white/80 p-3 sm:grid-cols-4">
            <div>
              <span className="text-slate-500">Agency Code:</span>{' '}
              <strong className="font-mono text-slate-900">{banner.agencyCode}</strong>
            </div>
            <div>
              <span className="text-slate-500">Login Email:</span>{' '}
              <strong className="font-mono text-slate-900">{banner.email}</strong>
            </div>
            <div>
              <span className="text-slate-500">Temp Password:</span>{' '}
              <strong className="font-mono text-slate-900">
                {banner.temporaryPassword || '(Unchanged)'}
              </strong>
            </div>
            <div>
              <span className="text-slate-500">Sent MOU Ref:</span>{' '}
              <strong className="font-mono text-[#0f3a5c]">{banner.agreementNo || '—'}</strong>
            </div>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5">
        <button
          type="button"
          onClick={() => setTab('approvals')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
            tab === 'approvals' ? 'bg-[#0f3a5c] text-white' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <UserCheck className="h-3.5 w-3.5" />
          Partner Applications ({summary.pendingApplications} pending)
        </button>
        <button
          type="button"
          onClick={() => setTab('agreements')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
            tab === 'agreements' ? 'bg-[#0f3a5c] text-white' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <FileSignature className="h-3.5 w-3.5" />
          Online Agreements &amp; Certificates ({agreements.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('agencies')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
            tab === 'agencies' ? 'bg-[#0f3a5c] text-white' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Building2 className="h-3.5 w-3.5" />
          Approved Agencies ({agencies.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('files')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
            tab === 'files' ? 'bg-[#0f3a5c] text-white' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <FolderKanban className="h-3.5 w-3.5" />
          Partner Student Files ({studentFiles.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('crm')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
            tab === 'crm' ? 'bg-[#0f3a5c] text-white' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Handshake className="h-3.5 w-3.5" />
          CRM Directory (Add / Edit)
        </button>
      </div>

      {/* TAB 1: APPLICATIONS & ONE-CLICK APPROVAL */}
      {tab === 'approvals' && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
          {loading ? (
            <div className="p-8 text-center text-xs text-slate-500">Loading B2B applications…</div>
          ) : applications.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No B2B partner form submissions yet. Agencies apply via{' '}
              <Link href="/b2b#b2b-inquiry" className="font-bold text-[#0f3a5c] underline">
                /b2b#b2b-inquiry
              </Link>
              .
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Agency &amp; Contact</th>
                    <th className="px-4 py-3 font-semibold">Location &amp; Track</th>
                    <th className="px-4 py-3 font-semibold">Destinations &amp; Volume</th>
                    <th className="px-4 py-3 font-semibold">Submitted</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 text-right font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {applications.map((app) => {
                    const submitted = formatDateTimeParts(app.createdAt);
                    return (
                    <tr key={app.key} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3.5">
                        <div className="font-bold text-slate-900">{app.companyName}</div>
                        <div className="text-[11px] text-slate-600">
                          {app.contactName} · {app.email}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {app.phone}
                          {app.registrationNumber ? ` · Reg: ${app.registrationNumber}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-slate-800">
                          {app.city}, {app.country}
                        </div>
                        <div className="text-[11px] text-slate-500">{app.serviceTrack}</div>
                      </td>
                      <td className="px-4 py-3.5 text-slate-600">
                        <div className="font-semibold text-slate-800">
                          {app.targetCountries.join(', ')}
                        </div>
                        <div className="text-[11px] text-slate-500">{app.volumeLabel}</div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap" title={app.createdAt}>
                        {submitted ? (
                          <div>
                            <div className="inline-flex items-center gap-1 font-semibold text-slate-800 tabular-nums">
                              <Calendar className="h-3 w-3 text-slate-400" />
                              {submitted.date}
                            </div>
                            <div className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500 tabular-nums">
                              <Clock className="h-3 w-3 text-slate-400" />
                              {submitted.time}
                            </div>
                            <div className="mt-0.5 text-[10px] text-slate-400">
                              {app.source.replace(/_/g, ' ')}
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${statusPill(app.status)}`}>
                          {app.status}
                        </span>
                        {app.linkedAgency && (
                          <div className="mt-1 font-mono text-[10.5px] font-bold text-emerald-700">
                            {app.linkedAgency.code}
                            {app.linkedAgency.latestAgreementNo
                              ? ` · ${app.linkedAgency.latestAgreementNo} (${app.linkedAgency.latestAgreementStatus})`
                              : ''}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        {app.status === 'PENDING' ? (
                          <div className="inline-flex flex-wrap justify-end gap-1.5">
                            <button
                              type="button"
                              disabled={busyKey === app.key}
                              onClick={() => void handleDecision(app, 'APPROVE')}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#0b7a53] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#096845] disabled:opacity-50"
                            >
                              <FileSignature className="h-3.5 w-3.5" />
                              {busyKey === app.key ? 'Approving…' : 'Approve & Send Agreement'}
                            </button>
                            <button
                              type="button"
                              disabled={busyKey === app.key}
                              onClick={() => void handleDecision(app, 'REJECT')}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                            >
                              <XCircle className="h-3.5 w-3.5" /> Reject
                            </button>
                          </div>
                        ) : app.status === 'APPROVED' && !app.linkedAgency ? (
                          <button
                            type="button"
                            disabled={busyKey === app.key}
                            onClick={() => void handleDecision(app, 'APPROVE')}
                            className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1.5 text-[11px] font-bold text-[#0f3a5c] hover:bg-sky-100"
                          >
                            <Send className="h-3 w-3" /> Provision &amp; Send MOU
                          </button>
                        ) : (
                          <span className="text-[11px] font-medium text-slate-400">Processed</span>
                        )}
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: AGREEMENTS & CERTIFICATES */}
      {tab === 'agreements' && (
        <div className="space-y-5">
          {agencies.length > 0 && (
            <form
              onSubmit={handleSendAgreement}
              className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs"
            >
              <div className="flex items-center gap-2">
                <Send className="h-4 w-4 text-[#0f3a5c]" />
                <h3 className="font-display text-sm font-black text-slate-900">
                  Send New B2B Agreement Through Portal to an Approved Agency
                </h3>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-600">
                    Approved Agency *
                  </label>
                  <select
                    required
                    value={targetAgencyId}
                    onChange={(e) => setTargetAgencyId(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
                  >
                    {agencies.map((ag) => (
                      <option key={ag.id} value={ag.id}>
                        {ag.name} ({ag.code})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-600">
                    Commercial Track *
                  </label>
                  <input
                    required
                    value={sendTrack}
                    onChange={(e) => setSendTrack(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-600">
                    Authorized Destinations *
                  </label>
                  <input
                    required
                    value={sendMarkets}
                    onChange={(e) => setSendMarkets(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="mb-1 block text-[11px] font-bold text-slate-600">
                    Custom Commercial Schedule / Note for Partner (Optional)
                  </label>
                  <input
                    value={sendNote}
                    onChange={(e) => setSendNote(e.target.value)}
                    placeholder="e.g., China wholesale net-fee terms + Malaysia MYR commission schedule."
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={sendingAgreement}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f3a5c] px-4 py-2 text-xs font-bold text-white hover:bg-[#0b2b45] disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                {sendingAgreement ? 'Sending…' : 'Send Agreement to Partner Portal'}
              </button>
            </form>
          )}

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
            <div className="border-b border-slate-200 px-5 py-3.5">
              <h3 className="font-display text-sm font-black text-slate-900">
                Issued &amp; Signed Partner Agreements
              </h3>
            </div>
            {agreements.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">No agreements issued yet.</div>
            ) : (
              <div className="divide-y divide-slate-100">
                {agreements.map((ag) => {
                  const createdDt = formatDateTimeParts(ag.createdAt);
                  const signedDt = formatDateTimeParts(ag.signedAt);
                  const approvedDt = formatDateTimeParts(ag.approvedAt);
                  return (
                  <div
                    key={ag.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-xs"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-[#0f3a5c]">{ag.agreementNo}</span>
                        <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${statusPill(ag.status)}`}>
                          {ag.status === 'SENT' ? 'Sent · Waiting for Partner Sign' : ag.status}
                        </span>
                        {createdDt && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 tabular-nums" title={ag.createdAt}>
                            <Clock className="h-3 w-3 text-slate-400" />
                            Sent {createdDt.full}
                          </span>
                        )}
                        {signedDt && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-800 tabular-nums" title={ag.signedAt || undefined}>
                            · Signed {signedDt.full}
                          </span>
                        )}
                        {approvedDt && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 tabular-nums" title={ag.approvedAt || undefined}>
                            · Countersigned {approvedDt.full}
                          </span>
                        )}
                      </div>
                      <div className="mt-1 font-bold text-slate-900">
                        {ag.legalName} ({ag.agency.code})
                        {ag.signedByName ? ` — E-signed by ${ag.signedByName}` : ''}
                      </div>
                      <div className="text-[11px] text-slate-600">
                        {ag.serviceTrack || 'Multi-Destination'} · Markets: {ag.recruitmentCountries}
                        {ag.tradeLicenseNumber ? ` · License: ${ag.tradeLicenseNumber}` : ''}
                      </div>
                      <div className="text-[11px] text-slate-500">{ag.bankSnapshot}</div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={`/api/portal/agreement/${ag.id}/pdf`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
                      >
                        <Download className="h-3.5 w-3.5" /> {ag.signedAt ? 'Signed PDF' : 'Draft PDF'}
                      </a>
                      {ag.status === 'SUBMITTED' && (
                        <>
                          <button
                            type="button"
                            disabled={busyKey === `agr:${ag.id}`}
                            onClick={() => void handleDecideAgreement(ag, 'APPROVED')}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#0b7a53] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#096845] disabled:opacity-50"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Countersign &amp; Issue Certificate
                          </button>
                          <button
                            type="button"
                            disabled={busyKey === `agr:${ag.id}`}
                            onClick={() => void handleDecideAgreement(ag, 'REVISION_REQUIRED')}
                            className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] font-bold text-amber-800 hover:bg-amber-100"
                          >
                            Request Revision
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                  );
                })}
              </div>
            )}
          </div>

          {certificates.length > 0 && (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
              <div className="border-b border-slate-200 px-5 py-3.5">
                <h3 className="flex items-center gap-2 font-display text-sm font-black text-slate-900">
                  <Award className="h-4 w-4 text-emerald-700" /> Issued Verifiable Certificates
                </h3>
              </div>
              <div className="divide-y divide-slate-100">
                {certificates.map((c) => {
                  const issuedDt = formatDateTimeParts(c.createdAt);
                  const validUntilDt = formatDateTimeParts(c.validUntil);
                  return (
                  <div
                    key={c.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-xs"
                  >
                    <div>
                      <span className="font-mono font-bold text-emerald-800">{c.certificateCode}</span>{' '}
                      <span className="font-bold text-slate-900">· {c.agencyLegalName}</span> ({c.agency.code})
                      <div className="text-[11px] text-slate-500 tabular-nums">
                        {issuedDt ? `Issued ${issuedDt.full} · ` : ''}
                        Valid until {validUntilDt ? validUntilDt.date : new Date(c.validUntil).toLocaleDateString()} · Status: {c.status}
                      </div>
                    </div>
                    <Link
                      href={`/verify/${c.certificateCode}`}
                      target="_blank"
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100"
                    >
                      Verify Public Page <ExternalLink className="h-3 w-3" />
                    </Link>
                  </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: APPROVED AGENCIES */}
      {tab === 'agencies' && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Agency &amp; Login</th>
                  <th className="px-4 py-3 font-semibold">Tier &amp; Activity</th>
                  <th className="px-4 py-3 font-semibold">Latest MOU / Cert</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 text-right font-semibold">Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {agencies.map((a) => {
                  const joinedDt = formatDateTimeParts(a.createdAt);
                  const lastLoginDt = formatDateTimeParts(a.users[0]?.lastLoginAt);
                  const mouSignedDt = formatDateTimeParts(a.agreements[0]?.signedAt);
                  return (
                  <tr key={a.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3.5">
                      <div className="font-mono text-[11px] font-bold text-[#0f3a5c]">{a.code}</div>
                      <div className="font-bold text-slate-900">{a.name}</div>
                      <div className="text-[11px] text-slate-500">
                        {a.users[0]?.email || a.contactEmail} · {a.city}, {a.country}
                      </div>
                      {joinedDt && (
                        <div className="mt-0.5 text-[10.5px] text-slate-400 tabular-nums">
                          Joined {joinedDt.full}
                          {lastLoginDt ? ` · Last login ${lastLoginDt.full}` : ''}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-slate-600">
                      <div className="font-bold text-slate-800">{a.tier}</div>
                      <div className="text-[11px]">
                        {a._count.students} students · {a._count.applications} files · Wallet ${a.walletBalanceUsd}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-[11px]">
                      {a.agreements[0] ? (
                        <div>
                          <span className="font-mono font-bold text-slate-800">
                            {a.agreements[0].agreementNo}
                          </span>{' '}
                          <span className={`rounded-full px-2 py-0.5 text-[9.5px] font-bold uppercase ${statusPill(a.agreements[0].status)}`}>
                            {a.agreements[0].status}
                          </span>
                          {mouSignedDt && (
                            <div className="mt-0.5 text-[10px] text-slate-500 tabular-nums">
                              Signed {mouSignedDt.full}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-400">No MOU sent yet</span>
                      )}
                      {a.certificates[0] && (
                        <div className="mt-1 font-mono text-[10.5px] text-emerald-700">
                          Cert: {a.certificates[0].certificateCode}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${statusPill(a.status)}`}>
                        {a.status}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex flex-wrap justify-end gap-1.5">
                        <button
                          type="button"
                          disabled={busyKey === `send:${a.id}`}
                          onClick={() => void handleQuickSendAgencyAgreement(a)}
                          className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 text-[11px] font-bold text-[#0f3a5c] hover:bg-sky-100"
                        >
                          <Send className="h-3 w-3" /> Send MOU
                        </button>
                        <button
                          type="button"
                          disabled={busyKey === `agency:${a.id}`}
                          onClick={() => void handleAgencyAction(a, { resetPassword: true })}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <KeyRound className="h-3 w-3" /> Reset PW
                        </button>
                        <button
                          type="button"
                          disabled={busyKey === `agency:${a.id}`}
                          onClick={() =>
                            void handleAgencyAction(a, {
                              status: a.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE',
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <ShieldAlert className="h-3 w-3" />
                          {a.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
                        </button>
                      </div>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: PARTNER STUDENT FILES */}
      {tab === 'files' && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
          {studentFiles.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No student dossiers submitted by B2B partner agencies yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-semibold">File &amp; Student</th>
                    <th className="px-4 py-3 font-semibold">Partner Agency</th>
                    <th className="px-4 py-3 font-semibold">University &amp; Program</th>
                    <th className="px-4 py-3 font-semibold">Submitted</th>
                    <th className="px-4 py-3 font-semibold">Stage / Visa</th>
                    <th className="px-4 py-3 text-right font-semibold">Inspect</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {studentFiles.map((f) => {
                    const submittedDt = formatDateTimeParts(f.createdAt);
                    const updatedDt = formatDateTimeParts(f.updatedAt);
                    return (
                    <tr key={f.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3.5">
                        <div className="font-mono text-[11px] font-bold text-[#0f3a5c]">
                          {f.applicationNo}
                        </div>
                        <div className="font-bold text-slate-900">
                          {f.student.firstName} {f.student.lastName}
                        </div>
                        <div className="text-[11px] text-slate-500">{f.student.nationality}</div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-bold text-slate-800">{f.agency.name}</div>
                        <div className="font-mono text-[11px] text-slate-500">{f.agency.code}</div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-slate-900">{f.university.name}</div>
                        <div className="text-[11px] text-slate-600">
                          {f.levelSnapshot} · {f.programNameSnapshot} ({f.intake})
                        </div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap" title={f.createdAt}>
                        {submittedDt ? (
                          <div>
                            <div className="inline-flex items-center gap-1 font-semibold text-slate-800 tabular-nums">
                              <Calendar className="h-3 w-3 text-slate-400" />
                              {submittedDt.date}
                            </div>
                            <div className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500 tabular-nums">
                              <Clock className="h-3 w-3 text-slate-400" />
                              {submittedDt.time}
                            </div>
                            {updatedDt && updatedDt.full !== submittedDt.full && (
                              <div className="mt-0.5 text-[10px] text-slate-400 tabular-nums">
                                Upd: {updatedDt.date}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${statusPill(f.status)}`}>
                          {f.status.replace(/_/g, ' ')}
                        </span>
                        <div className="mt-1 text-[10.5px] text-slate-500">
                          Visa: {f.visaStatus.replace(/_/g, ' ')}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <Link
                          href={`/portal/applications/${f.id}`}
                          target="_blank"
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-[#0f3a5c] hover:bg-slate-50"
                        >
                          Open Dossier <ExternalLink className="h-3 w-3" />
                        </Link>
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: FULL CRM PARTNERSHIPS DIRECTORY (SEARCH / FILTER / ADD / EDIT / DELETE) */}
      {tab === 'crm' && (
        <AdminPartnershipsCrmTab
          onApproved={(creds) => {
            if (creds) {
              setBanner(creds);
              setCopiedInvite(false);
            }
            void refresh();
          }}
          onOpenAgreementsTab={() => setTab('agreements')}
        />
      )}
    </div>
  );
}
