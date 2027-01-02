'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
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
  Globe,
  Handshake,
  KeyRound,
  Link2,
  MessageCircle,
  RefreshCw,
  Save,
  Search,
  Send,
  ShieldAlert,
  SlidersHorizontal,
  UserCheck,
  UserPlus,
  X,
  XCircle,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import AdminPartnershipsCrmTab from '@/components/admin/AdminPartnershipsCrmTab';
import AdminB2BCatalogTab from '@/components/admin/AdminB2BCatalogTab';
import { B2BDestinationCheckboxPicker } from '@/components/admin/B2BDestinationCheckboxPicker';
import {
  alignmentStateMeta,
  type B2BPortalAlignmentState,
  type UnifiedPartnerStatus,
} from '@/lib/b2b-alignment-shared';
import {
  DEFAULT_ALL_DESTINATIONS_LABEL,
  formatBdt,
  getDefaultCommercialScheduleForCountry,
  parseAgencyCommercialSchedule,
  type AgencyCommercialSchedule,
  type SelectedChinaPackage,
} from '@/lib/b2b-portal/commercial-schedule';

interface SummaryStats {
  pendingApplications: number;
  agreementsAwaitingReview: number;
  agreementsSentPendingSign: number;
  activeAgencies: number;
  totalPortalAgencies?: number;
  unalignedApprovedPartners?: number;
  trackerOnlyAgents?: number;
  partnerStudentFiles: number;
  crmB2BStudentFiles?: number;
  totalPartnerStudentFiles?: number;
}

interface AlignmentHealth {
  isFullyAligned: boolean;
  unmirroredCrmCount: number;
  unprovisionedApprovedCount: number;
  statusDriftCount: number;
  unlinkedPortalAgencyCount: number;
  trackerOnlyAgentCount: number;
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
  status: UnifiedPartnerStatus;
  crmStatus?: string | null;
  portalStatus?: string | null;
  alignmentState?: B2BPortalAlignmentState;
  trackerFileCount?: number;
  priority: string;
  source: string;
  createdAt: string;
  linkedAgency: {
    id: string;
    code: string;
    name: string;
    status?: string;
    tier?: string;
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
  selectedPackage?: string | null;
  includeCommercialSchedule?: boolean;
  commercialTermsJson?: string | null;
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
  certificateTitle?: string | null;
  agencyLegalName: string;
  city?: string | null;
  country: string;
  authorizedDestinations?: string | null;
  partnerTier?: string | null;
  validFrom?: string;
  validUntil: string;
  createdAt: string;
  status: string;
  agency: {
    code: string;
    name: string;
    contactPhone?: string | null;
    whatsapp?: string | null;
    contactEmail?: string | null;
  };
}

interface IssuedCertBanner {
  certificateCode: string;
  certificateTitle: string;
  agencyLegalName: string;
  pdfUrl: string;
  verifyUrl: string;
  shareMessage: string;
  whatsappUrl: string | null;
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
  commercialTermsJson?: string | null;
  createdAt: string;
  isDemo?: boolean;
  crmPartnershipId?: string | null;
  crmStatus?: string | null;
  trackerFileCount?: number;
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

interface TrackerAgentRow {
  key: string;
  name: string;
  totalFiles: number;
  activeFiles: number;
  withdrawnFiles: number;
  countries: string[];
  intakes: string[];
  latestFileAt: string;
  isGeneric: boolean;
  matchedAgency: {
    id: string;
    code: string;
    name: string;
    status: string;
    tier: string;
  } | null;
  matchedPartnership: {
    id: string;
    companyName: string;
    email: string;
    status: string;
  } | null;
}

interface CrmB2BFileRow {
  id: string;
  leadRef: string | null;
  name: string;
  phone: string;
  country: string;
  university: string | null;
  program: string | null;
  assessIntake: string | null;
  applicationStage: string;
  referrer: string | null;
  isApplication: boolean;
  createdAt: string;
  updatedAt: string;
  matchedAgencyCode: string | null;
  matchedAgencyName: string | null;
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
    case 'FLY':
    case 'ADMITTED':
      return 'bg-emerald-100 text-emerald-800';
    case 'PENDING':
    case 'SENT':
    case 'DOCS_REQUIRED':
    case 'DOCUMENTS':
    case 'UNDER_REVIEW':
      return 'bg-amber-100 text-amber-800';
    case 'SUBMITTED':
    case 'CONDITIONAL_OFFER':
    case 'READY':
    case 'AIR_TICKET':
    case 'PARTIAL_PAYMENT':
      return 'bg-sky-100 text-sky-900';
    case 'REJECTED':
    case 'SUSPENDED':
    case 'REVISION_REQUIRED':
    case 'APPLICATION_WITHDRAW':
    case 'DOCUMENTS_WITHDRAW':
      return 'bg-rose-100 text-rose-800';
    default:
      return 'bg-slate-100 text-slate-700';
  }
}

export default function AdminB2BWorkspaceClient() {
  const { authenticatedFetch } = useAuth();
  const [tab, setTab] = useState<'approvals' | 'agreements' | 'agencies' | 'catalog' | 'files' | 'crm'>('approvals');
  const [loading, setLoading] = useState(true);
  const [syncingPortal, setSyncingPortal] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [summary, setSummary] = useState<SummaryStats>({
    pendingApplications: 0,
    agreementsAwaitingReview: 0,
    agreementsSentPendingSign: 0,
    activeAgencies: 0,
    totalPortalAgencies: 0,
    unalignedApprovedPartners: 0,
    trackerOnlyAgents: 0,
    partnerStudentFiles: 0,
    crmB2BStudentFiles: 0,
    totalPartnerStudentFiles: 0,
  });
  const [alignmentHealth, setAlignmentHealth] = useState<AlignmentHealth | null>(null);
  const [applications, setApplications] = useState<UnifiedApplication[]>([]);
  const [agreements, setAgreements] = useState<AgreementRow[]>([]);
  const [certificates, setCertificates] = useState<CertRow[]>([]);
  const [agencies, setAgencies] = useState<AgencyRow[]>([]);
  const [studentFiles, setStudentFiles] = useState<PartnerStudentApp[]>([]);
  const [trackerAgents, setTrackerAgents] = useState<TrackerAgentRow[]>([]);
  const [crmB2BFiles, setCrmB2BFiles] = useState<CrmB2BFileRow[]>([]);

  const [appSearch, setAppSearch] = useState('');
  const [appStatusFilter, setAppStatusFilter] = useState<'ALL' | 'PENDING' | 'NEEDS_PORTAL' | 'APPROVED' | 'SUSPENDED' | 'REJECTED'>('ALL');
  const [filesSourceFilter, setFilesSourceFilter] = useState<'all' | 'portal' | 'tracker'>('all');

  const [banner, setBanner] = useState<ProvisionedBanner | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Send Agreement composer inside Agreements tab (defaults to Master MOU + Live Portal Schedule A)
  const [targetAgencyId, setTargetAgencyId] = useState('');
  const [sendTrack, setSendTrack] = useState('Bangladesh Partner Desk (China BDT + Commission & Global)');
  const [sendMarkets, setSendMarkets] = useState(DEFAULT_ALL_DESTINATIONS_LABEL);
  const [sendNote, setSendNote] = useState('');
  const [sendIncludeSchedule, setSendIncludeSchedule] = useState(false);
  const [sendSelectedPackage, setSendSelectedPackage] = useState<SelectedChinaPackage>('LIVE_PORTAL_ANNEX');
  const [sendSaveTermsToAgency, setSendSaveTermsToAgency] = useState(true);
  const [sendSchedule, setSendSchedule] = useState<AgencyCommercialSchedule>(() =>
    getDefaultCommercialScheduleForCountry('Bangladesh'),
  );
  const [sendingAgreement, setSendingAgreement] = useState(false);

  // Issue & Send Certificate of Agentship composer inside Agreements tab
  const [certAgencyId, setCertAgencyId] = useState('');
  const [certTitle, setCertTitle] = useState('Certificate of Agentship');
  const [certDestinations, setCertDestinations] = useState(DEFAULT_ALL_DESTINATIONS_LABEL);
  const [certValidityMonths, setCertValidityMonths] = useState('12');
  const [certNote, setCertNote] = useState('');
  const [issuingCert, setIssuingCert] = useState(false);
  const [certBanner, setCertBanner] = useState<IssuedCertBanner | null>(null);
  const [copiedCertMsg, setCopiedCertMsg] = useState(false);

  // Per-agency Live Schedule A Modal (negotiable rates without re-signing MOU)
  const [editingTermsAgency, setEditingTermsAgency] = useState<AgencyRow | null>(null);
  const [agencyTermsForm, setAgencyTermsForm] = useState<AgencyCommercialSchedule | null>(null);
  const [savingAgencyTerms, setSavingAgencyTerms] = useState(false);

  // Onboard Tracker-Only B2B Agent to Portal Modal
  const [onboardAgent, setOnboardAgent] = useState<TrackerAgentRow | null>(null);
  const [onboardForm, setOnboardForm] = useState({
    companyName: '',
    contactName: '',
    email: '',
    phone: '',
    city: 'Dhaka',
    country: 'Bangladesh',
    destinations: 'China, Malaysia',
    serviceTrack: 'China & Malaysia Multi-Destination Desk',
    tier: 'STANDARD' as 'STANDARD' | 'SILVER' | 'GOLD',
  });
  const [onboardingBusy, setOnboardingBusy] = useState(false);

  const hydrate = useCallback((data: {
    summary?: SummaryStats;
    alignmentHealth?: AlignmentHealth;
    applications?: UnifiedApplication[];
    agreements?: AgreementRow[];
    certificates?: CertRow[];
    agencies?: AgencyRow[];
    partnerStudentApps?: PartnerStudentApp[];
    trackerAgents?: TrackerAgentRow[];
    crmB2BFiles?: CrmB2BFileRow[];
  }) => {
    if (data.summary) setSummary(data.summary);
    if (data.alignmentHealth) setAlignmentHealth(data.alignmentHealth);
    setApplications(data.applications || []);
    setAgreements(data.agreements || []);
    setCertificates(data.certificates || []);
    const agList = data.agencies || [];
    setAgencies(agList);
    if (agList.length > 0) {
      const preferred = agList.find((a) => !a.isDemo && a.status === 'ACTIVE') ?? agList[0];
      setTargetAgencyId((prev) => prev || preferred.id);
      setCertAgencyId((prev) => prev || preferred.id);
    }
    setStudentFiles(data.partnerStudentApps || []);
    setTrackerAgents(data.trackerAgents || []);
    setCrmB2BFiles(data.crmB2BFiles || []);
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

  const filteredApplications = useMemo(() => {
    const q = appSearch.trim().toLowerCase();
    return applications.filter((app) => {
      if (appStatusFilter === 'NEEDS_PORTAL') {
        if (app.alignmentState !== 'NEEDS_PORTAL_PROVISIONING') return false;
      } else if (appStatusFilter !== 'ALL' && app.status !== appStatusFilter) {
        return false;
      }
      if (!q) return true;
      return [
        app.companyName,
        app.contactName,
        app.email,
        app.phone,
        app.city,
        app.country,
        app.linkedAgency?.code,
      ].some((v) => v && v.toLowerCase().includes(q));
    });
  }, [applications, appSearch, appStatusFilter]);

  const handleSyncPortalAlignment = async () => {
    setSyncingPortal(true);
    setNotice(null);
    setBanner(null);
    try {
      const res = await authenticatedFetch('/api/admin/b2b/sync', { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice({ type: 'err', text: data.error || 'Alignment sync failed.' });
        return;
      }
      const parts: string[] = [];
      if (data.mirroredApplications > 0) parts.push(`${data.mirroredApplications} mirrored to Portal`);
      if (data.provisionedAgencies > 0) parts.push(`${data.provisionedAgencies} approved agencies provisioned`);
      if (data.syncedAgencyStatuses > 0) parts.push(`${data.syncedAgencyStatuses} statuses synced`);
      if (data.mirroredAgenciesToCrm > 0) parts.push(`${data.mirroredAgenciesToCrm} portal agencies mirrored to CRM`);
      setNotice({
        type: 'ok',
        text:
          parts.length > 0
            ? `B2B Agent List aligned with B2B Portal: ${parts.join(', ')}.`
            : 'All CRM partner records and B2B Portal accounts are already aligned.',
      });
      if (Array.isArray(data.provisionedCredentials) && data.provisionedCredentials.length > 0) {
        setBanner(data.provisionedCredentials[0]);
        setCopiedInvite(false);
      }
      await refresh();
    } finally {
      setSyncingPortal(false);
    }
  };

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
        setNotice({ type: 'ok', text: `Application for ${app.companyName} marked as rejected across CRM & Portal.` });
      }
      await refresh();
    } finally {
      setBusyKey(null);
    }
  };

  const openOnboardTrackerAgent = (agent: TrackerAgentRow) => {
    const cleanName = agent.name.replace(/\s*\(agent\)\s*$/i, '').trim() || agent.name;
    setOnboardAgent(agent);
    setOnboardForm({
      companyName: agent.name,
      contactName: cleanName,
      email: agent.matchedPartnership?.email || '',
      phone: '',
      city: 'Dhaka',
      country: 'Bangladesh',
      destinations: agent.countries.length > 0 ? agent.countries.join(', ') : 'China, Malaysia',
      serviceTrack: 'China & Malaysia Multi-Destination Desk',
      tier: agent.totalFiles >= 5 ? 'SILVER' : 'STANDARD',
    });
  };

  const handleSubmitOnboardTrackerAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onboardAgent) return;
    setOnboardingBusy(true);
    setNotice(null);
    setBanner(null);
    try {
      const destinations = onboardForm.destinations
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await authenticatedFetch('/api/admin/b2b/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          partnershipId: onboardAgent.matchedPartnership?.id ?? null,
          action: 'APPROVE',
          tier: onboardForm.tier,
          sendAgreement: true,
          directOnboard: {
            companyName: onboardForm.companyName.trim(),
            contactName: onboardForm.contactName.trim(),
            email: onboardForm.email.trim().toLowerCase(),
            phone: onboardForm.phone.trim(),
            city: onboardForm.city.trim() || 'Dhaka',
            country: onboardForm.country.trim() || 'Bangladesh',
            destinations: destinations.length > 0 ? destinations : ['China'],
            serviceTrack: onboardForm.serviceTrack.trim(),
          },
          reviewNotes: `Onboarded active B2B Tracker Agent (${onboardAgent.name} · ${onboardAgent.totalFiles} files) into B2B Partner Portal.`,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice({ type: 'err', text: data.error || 'Could not onboard B2B agent.' });
        return;
      }
      if (data.credentials) {
        setBanner(data.credentials);
        setCopiedInvite(false);
      }
      setNotice({
        type: 'ok',
        text: `Onboarded ${onboardForm.companyName} (${data.credentials?.agencyCode || ''}) to B2B Portal & dispatched online MOU.`,
      });
      setOnboardAgent(null);
      await refresh();
    } finally {
      setOnboardingBusy(false);
    }
  };

  const handleSelectTargetAgency = (agencyId: string) => {
    setTargetAgencyId(agencyId);
    const ag = agencies.find((a) => a.id === agencyId);
    if (ag) {
      const parsed = parseAgencyCommercialSchedule(ag.commercialTermsJson, ag.country);
      setSendSchedule(parsed);
      setSendTrack(
        parsed.profile === 'BANGLADESH_BDT'
          ? 'Bangladesh Partner Desk (China BDT + Commission & Global)'
          : 'International Multi-Destination B2B Desk',
      );
    }
  };

  const openAgencyTermsModal = (ag: AgencyRow) => {
    setEditingTermsAgency(ag);
    setAgencyTermsForm(parseAgencyCommercialSchedule(ag.commercialTermsJson, ag.country));
  };

  const handleSaveAgencyTerms = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTermsAgency || !agencyTermsForm) return;
    setSavingAgencyTerms(true);
    setNotice(null);
    try {
      const res = await authenticatedFetch(`/api/admin/b2b/agencies/${editingTermsAgency.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ commercialTerms: agencyTermsForm }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice({ type: 'err', text: data.error || 'Could not save custom agency commercial terms.' });
        return;
      }
      setNotice({
        type: 'ok',
        text: `Updated Live Portal Schedule A terms for ${editingTermsAgency.name} (${editingTermsAgency.code}). Active immediately without re-signing the Master MOU.`,
      });
      setEditingTermsAgency(null);
      setAgencyTermsForm(null);
      await refresh();
    } finally {
      setSavingAgencyTerms(false);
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
          includeCommercialSchedule: sendIncludeSchedule,
          selectedPackage: sendIncludeSchedule ? sendSelectedPackage : 'LIVE_PORTAL_ANNEX',
          commercialTerms: sendSchedule,
          saveCommercialTermsToAgency: sendSaveTermsToAgency,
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
        text: `Agreement ${data.agreement.agreementNo} (${sendIncludeSchedule ? 'Schedule A embedded' : 'Live Portal Schedule A annex'}) dispatched to ${data.agreement.agency.name} (${data.agreement.agency.code}) inside /portal/agreement.`,
      });
      await refresh();
    } finally {
      setSendingAgreement(false);
    }
  };

  const handleIssueCertificate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!certAgencyId) return;
    setIssuingCert(true);
    setNotice(null);
    setCertBanner(null);
    setCopiedCertMsg(false);
    try {
      const res = await authenticatedFetch('/api/admin/b2b/certificates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          agencyId: certAgencyId,
          certificateTitle: certTitle,
          authorizedDestinations: certDestinations,
          validityMonths: Number(certValidityMonths || 12),
          customNote: certNote || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice({ type: 'err', text: data.error || 'Could not issue certificate' });
        return;
      }
      setCertBanner({
        certificateCode: data.certificate.certificateCode,
        certificateTitle: data.certificate.certificateTitle || certTitle,
        agencyLegalName: data.certificate.agencyLegalName,
        pdfUrl: data.pdfUrl,
        verifyUrl: data.verifyUrl,
        shareMessage: data.shareMessage,
        whatsappUrl: data.whatsappUrl,
      });
      setCertNote('');
      setNotice({
        type: 'ok',
        text: `Issued ${data.certificate.certificateTitle} (${data.certificate.certificateCode}) for ${data.certificate.agencyLegalName}. Ready to download PDF or send on WhatsApp!`,
      });
      await refresh();
    } finally {
      setIssuingCert(false);
    }
  };

  const handleUpdateCertificate = async (
    cert: CertRow,
    patch: { status?: 'ACTIVE' | 'REVOKED'; extendMonths?: number },
  ) => {
    setBusyKey(`cert:${cert.id}`);
    setNotice(null);
    try {
      const res = await authenticatedFetch(`/api/admin/b2b/certificates/${cert.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice({ type: 'err', text: data.error || 'Could not update certificate' });
        return;
      }
      setNotice({
        type: 'ok',
        text: patch.extendMonths
          ? `Extended ${cert.certificateCode} validity by +${patch.extendMonths} months.`
          : `Updated ${cert.certificateCode} status to ${patch.status}.`,
      });
      await refresh();
    } finally {
      setBusyKey(null);
    }
  };

  const buildCertShareUrl = (c: CertRow) => {
    const digits = (c.agency.whatsapp || c.agency.contactPhone || '').replace(/\D/g, '');
    if (!digits) return null;
    const base = 'https://eduexpressint.com';
    const msg = [
      `Congratulations ${c.agencyLegalName}!`,
      `Your official EduExpress International ${c.certificateTitle || 'Certificate of Agentship'} is live.`,
      `Certificate ID: ${c.certificateCode}`,
      `Download Framed PDF: ${base}/api/b2b/certificate/${c.certificateCode}/pdf`,
      `Verify Online: ${base}/verify/${c.certificateCode}`,
    ].join('\n');
    return `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`;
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
          `Login: https://portal.eduexpressint.com/login`,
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
        setNotice({ type: 'ok', text: `Updated ${agency.name} (${agency.code}) across Portal & CRM.` });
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

  const needsAlignmentAttention =
    alignmentHealth &&
    (!alignmentHealth.isFullyAligned || alignmentHealth.trackerOnlyAgentCount > 0);

  const nonGenericTrackerAgents = trackerAgents.filter((a) => !a.isGeneric);

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-100 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-petrol-800">
            Unified Inside /admin · Synced With B2B Portal
          </span>
          <h2 className="mt-2 font-display text-2xl font-black text-slate-900">
            B2B Partner Approvals, Online Agreements &amp; Portal Desk
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Approve agencies from <span className="font-semibold">/b2b</span>, keep CRM &amp; Tracker B2B agents aligned with <span className="font-semibold">portal.eduexpressint.com</span>, dispatch tailored MOUs, and issue verifiable certificates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleSyncPortalAlignment()}
            disabled={syncingPortal || loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
          >
            <Link2 className={`h-3.5 w-3.5 ${syncingPortal ? 'animate-spin' : ''}`} />
            {syncingPortal ? 'Syncing Portal…' : 'Sync & Align Portal'}
          </button>
          <a
            href="https://portal.eduexpressint.com"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f3a5c] px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#0b2b45]"
          >
            Open Partner Portal View <ExternalLink className="h-3.5 w-3.5" />
          </a>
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

      {/* Alignment Health Banner */}
      {needsAlignmentAttention && alignmentHealth && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-xs text-amber-950">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <div>
              <p className="font-bold">B2B Agent List ↔ B2B Portal Alignment Check</p>
              <p className="mt-0.5 text-[11.5px] text-amber-900">
                {[
                  alignmentHealth.unprovisionedApprovedCount > 0
                    ? `${alignmentHealth.unprovisionedApprovedCount} approved CRM partner(s) missing Portal login`
                    : null,
                  alignmentHealth.unmirroredCrmCount > 0
                    ? `${alignmentHealth.unmirroredCrmCount} CRM partnership(s) not mirrored into Portal queue`
                    : null,
                  alignmentHealth.statusDriftCount > 0
                    ? `${alignmentHealth.statusDriftCount} status mismatch(es) between CRM & Portal`
                    : null,
                  alignmentHealth.unlinkedPortalAgencyCount > 0
                    ? `${alignmentHealth.unlinkedPortalAgencyCount} Portal agency(ies) missing in CRM Directory`
                    : null,
                  alignmentHealth.trackerOnlyAgentCount > 0
                    ? `${alignmentHealth.trackerOnlyAgentCount} active Tracker B2B agent(s) not onboarded to Portal yet`
                    : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!alignmentHealth.isFullyAligned && (
              <button
                type="button"
                onClick={() => void handleSyncPortalAlignment()}
                disabled={syncingPortal}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0b7a53] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#096845] disabled:opacity-50"
              >
                <Link2 className="h-3.5 w-3.5" />
                {syncingPortal ? 'Aligning…' : 'Auto-Align CRM ↔ Portal Now'}
              </button>
            )}
            {alignmentHealth.trackerOnlyAgentCount > 0 && (
              <button
                type="button"
                onClick={() => setTab('agencies')}
                className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-[11px] font-bold text-amber-900 hover:bg-amber-100"
              >
                Review Tracker Agents ({alignmentHealth.trackerOnlyAgentCount})
              </button>
            )}
          </div>
        </div>
      )}

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Pending Approvals</p>
          <p className="mt-1 font-display text-2xl font-black text-amber-700">
            {summary.pendingApplications}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {summary.unalignedApprovedPartners
              ? `${summary.unalignedApprovedPartners} approved missing Portal`
              : 'Submitted via /b2b & /partnership'}
          </p>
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
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Active Portal Agencies</p>
          <p className="mt-1 font-display text-2xl font-black text-emerald-700">
            {summary.activeAgencies}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {certificates.length} certs · {summary.trackerOnlyAgents ?? 0} tracker-only agents
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">B2B Student Files</p>
          <p className="mt-1 font-display text-2xl font-black text-slate-900">
            {summary.totalPartnerStudentFiles ?? summary.partnerStudentFiles}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {summary.partnerStudentFiles} portal · {summary.crmB2BStudentFiles ?? 0} CRM tracker
          </p>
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
          Portal Agencies &amp; B2B Agents ({agencies.length} / {nonGenericTrackerAgents.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('catalog')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
            tab === 'catalog' ? 'bg-[#0f3a5c] text-white' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Globe className="h-3.5 w-3.5" />
          Portal Catalog &amp; Country Pricing
        </button>
        <button
          type="button"
          onClick={() => setTab('files')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
            tab === 'files' ? 'bg-[#0f3a5c] text-white' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <FolderKanban className="h-3.5 w-3.5" />
          Partner Student Files ({summary.totalPartnerStudentFiles ?? studentFiles.length})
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
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-4 py-3">
            <div className="relative min-w-[220px] flex-1 max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={appSearch}
                onChange={(e) => setAppSearch(e.target.value)}
                placeholder="Search agency, contact, email, or code…"
                className="w-full rounded-xl border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900 focus:border-[#0f3a5c] focus:outline-none"
              />
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'ALL', label: `All (${applications.length})` },
                  { id: 'PENDING', label: `Pending (${applications.filter((a) => a.status === 'PENDING').length})` },
                  {
                    id: 'NEEDS_PORTAL',
                    label: `Needs Portal (${applications.filter((a) => a.alignmentState === 'NEEDS_PORTAL_PROVISIONING').length})`,
                  },
                  { id: 'APPROVED', label: `Approved (${applications.filter((a) => a.status === 'APPROVED').length})` },
                  { id: 'REJECTED', label: `Rejected (${applications.filter((a) => a.status === 'REJECTED').length})` },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setAppStatusFilter(f.id)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                    appStatusFilter === f.id
                      ? 'bg-[#0f3a5c] text-white'
                      : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="p-8 text-center text-xs text-slate-500">Loading B2B applications…</div>
          ) : filteredApplications.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No matching B2B partner submissions. Agencies apply via{' '}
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
                    <th className="px-4 py-3 font-semibold">CRM &amp; Portal Alignment</th>
                    <th className="px-4 py-3 text-right font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredApplications.map((app) => {
                    const submitted = formatDateTimeParts(app.createdAt);
                    const alignBadge = app.alignmentState ? alignmentStateMeta(app.alignmentState) : null;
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
                          <div className="text-[11px] text-slate-500">
                            {app.volumeLabel}
                            {app.trackerFileCount ? ` · ${app.trackerFileCount} tracker files` : ''}
                          </div>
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
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${statusPill(app.status)}`}>
                              {app.status}
                            </span>
                            {alignBadge && (
                              <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${alignBadge.badgeClass}`}>
                                {alignBadge.label}
                              </span>
                            )}
                          </div>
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
                          ) : (app.status === 'APPROVED' && !app.linkedAgency) ||
                            app.alignmentState === 'NEEDS_PORTAL_PROVISIONING' ? (
                            <button
                              type="button"
                              disabled={busyKey === app.key}
                              onClick={() => void handleDecision(app, 'APPROVE')}
                              className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] font-bold text-amber-900 hover:bg-amber-100"
                            >
                              <Send className="h-3 w-3" /> Provision Portal &amp; MOU
                            </button>
                          ) : (
                            <span className="text-[11px] font-medium text-slate-400">Aligned</span>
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
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-600">
                    Approved Agency *
                  </label>
                  <select
                    required
                    value={targetAgencyId}
                    onChange={(e) => handleSelectTargetAgency(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
                  >
                    {agencies.map((ag) => (
                      <option key={ag.id} value={ag.id}>
                        {ag.name} ({ag.code}) · {ag.country}{ag.isDemo ? ' [Demo]' : ''}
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
              </div>

              <B2BDestinationCheckboxPicker
                label="Authorized Destinations for MOU (Section 1 & Section 2) *"
                value={sendMarkets}
                onChange={setSendMarkets}
                helperText="Selected country names are printed explicitly inside Party B Authorized Scope & Section 2 of the Master MOU PDF."
              />

              {/* Master MOU + Live Schedule A Governance Controls */}
              <div className="space-y-3 rounded-xl border border-sky-200 bg-sky-50/50 p-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-display text-xs font-black text-[#0f3a5c]">
                      Schedule A — Commercial Terms &amp; Negotiable Pricing Governance
                    </div>
                    <p className="text-[11px] text-slate-600">
                      Section 6.1 always keeps future intake rates governable via the live Partner Portal without re-signing the Master MOU. Choose whether to also snapshot current negotiated fees inside this MOU PDF:
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSendIncludeSchedule(false)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                        !sendIncludeSchedule
                          ? 'bg-[#0f3a5c] text-white'
                          : 'border border-slate-300 bg-white text-slate-600'
                      }`}
                    >
                      Master MOU Only — Live Portal Schedule A (Recommended)
                    </button>
                    <button
                      type="button"
                      onClick={() => setSendIncludeSchedule(true)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                        sendIncludeSchedule
                          ? 'bg-[#0f3a5c] text-white'
                          : 'border border-slate-300 bg-white text-slate-600'
                      }`}
                    >
                      Embed Schedule A Fees in MOU PDF (Corporate Request)
                    </button>
                  </div>
                </div>

                {sendIncludeSchedule && (
                  <div className="grid gap-3 pt-1 sm:grid-cols-3 lg:grid-cols-6">
                    <div>
                      <label className="mb-1 block text-[10.5px] font-bold text-slate-600">
                        Pricing Profile
                      </label>
                      <select
                        value={sendSchedule.profile}
                        onChange={(e) =>
                          setSendSchedule({
                            ...sendSchedule,
                            profile: e.target.value as 'BANGLADESH_BDT' | 'INTERNATIONAL_USD',
                          })
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
                      >
                        <option value="BANGLADESH_BDT">Bangladesh (BDT)</option>
                        <option value="INTERNATIONAL_USD">International (USD)</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-[10.5px] font-bold text-slate-600">
                        China JW202 (BDT)
                      </label>
                      <input
                        type="number"
                        value={sendSchedule.chinaJw202Bdt}
                        onChange={(e) =>
                          setSendSchedule({ ...sendSchedule, chinaJw202Bdt: Number(e.target.value || 0) })
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[10.5px] font-bold text-slate-600">
                        China Full Pkg (BDT)
                      </label>
                      <input
                        type="number"
                        value={sendSchedule.chinaFullPackageBdt}
                        onChange={(e) =>
                          setSendSchedule({
                            ...sendSchedule,
                            chinaFullPackageBdt: Number(e.target.value || 0),
                          })
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[10.5px] font-bold text-slate-600">
                        Incl. Uni App Fees
                      </label>
                      <input
                        type="number"
                        value={sendSchedule.chinaIncludesAppFeesCount}
                        onChange={(e) =>
                          setSendSchedule({
                            ...sendSchedule,
                            chinaIncludesAppFeesCount: Number(e.target.value || 0),
                          })
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[10.5px] font-bold text-slate-600">
                        Commission Split %
                      </label>
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={sendSchedule.commissionShareMinPct}
                          onChange={(e) =>
                            setSendSchedule({
                              ...sendSchedule,
                              commissionShareMinPct: Number(e.target.value || 0),
                            })
                          }
                          className="w-1/2 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                        />
                        <span className="text-slate-400">–</span>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={sendSchedule.commissionShareMaxPct}
                          onChange={(e) =>
                            setSendSchedule({
                              ...sendSchedule,
                              commissionShareMaxPct: Number(e.target.value || 0),
                            })
                          }
                          className="w-1/2 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="mb-1 block text-[10.5px] font-bold text-slate-600">
                        Other Countries (BDT)
                      </label>
                      <input
                        type="number"
                        value={sendSchedule.otherCountriesPartnerBdt}
                        onChange={(e) =>
                          setSendSchedule({
                            ...sendSchedule,
                            otherCountriesPartnerBdt: Number(e.target.value || 0),
                          })
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="mb-1 block text-[10.5px] font-bold text-slate-600">
                        Default Package Track on MOU
                      </label>
                      <select
                        value={sendSelectedPackage}
                        onChange={(e) =>
                          setSendSelectedPackage(e.target.value as SelectedChinaPackage)
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      >
                        <option value="FLEXIBLE_PER_STUDENT">
                          Flexible Per-Student (JW202 {formatBdt(sendSchedule.chinaJw202Bdt)} or Full {formatBdt(sendSchedule.chinaFullPackageBdt)})
                        </option>
                        <option value="JW202_PACKAGE">China JW202 Package Only</option>
                        <option value="FULL_PACKAGE">China Full Package Only</option>
                      </select>
                    </div>
                    <div className="sm:col-span-3">
                      <label className="mb-1 block text-[10.5px] font-bold text-slate-600">
                        Custom Addendum Note (Printed inside Schedule A)
                      </label>
                      <input
                        value={sendSchedule.customNote}
                        onChange={(e) =>
                          setSendSchedule({ ...sendSchedule, customNote: e.target.value })
                        }
                        placeholder="Optional negotiated discount, payment term, or country clause…"
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  </div>
                )}

                <label className="inline-flex cursor-pointer items-center gap-2 text-[11px] font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={sendSaveTermsToAgency}
                    onChange={(e) => setSendSaveTermsToAgency(e.target.checked)}
                    className="h-3.5 w-3.5 rounded accent-[#0f3a5c]"
                  />
                  Save these commercial terms to the agency&apos;s Live Portal Schedule A as well
                </label>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-600">
                  Cover Note Shown to Partner Inside Portal (Optional)
                </label>
                <input
                  value={sendNote}
                  onChange={(e) => setSendNote(e.target.value)}
                  placeholder="e.g., Welcome to EduExpress B2B — please review Schedule A and e-sign online."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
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

          {/* Issue & Send Executive Certificate of Agentship */}
          {agencies.length > 0 && (
            <form
              onSubmit={handleIssueCertificate}
              className="space-y-4 rounded-2xl border-2 border-amber-300/70 bg-gradient-to-br from-white via-amber-50/30 to-white p-5 shadow-2xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Award className="h-4 w-4 text-amber-600" />
                  <h3 className="font-display text-sm font-black text-slate-900">
                    Issue &amp; Send Official Certificate of Agentship (Framed A4 Landscape PDF + Live QR)
                  </h3>
                </div>
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10.5px] font-bold text-amber-900">
                  Navy &amp; Gold Executive Credential
                </span>
              </div>

              {certBanner && (
                <div className="rounded-xl border border-emerald-300 bg-emerald-50/90 p-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="font-display text-sm font-black text-emerald-900">
                        {certBanner.certificateTitle} Ready — {certBanner.agencyLegalName}
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] font-bold text-emerald-800">
                        {certBanner.certificateCode} · Live QR Verification Active
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={certBanner.pdfUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f3a5c] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#0b2b45]"
                      >
                        <Download className="h-3.5 w-3.5" /> Download Framed PDF
                      </a>
                      {certBanner.whatsappUrl && (
                        <a
                          href={certBanner.whatsappUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0b7a53] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#096845]"
                        >
                          <MessageCircle className="h-3.5 w-3.5" /> Send via WhatsApp
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={async () => {
                          await navigator.clipboard.writeText(certBanner.shareMessage);
                          setCopiedCertMsg(true);
                          setTimeout(() => setCopiedCertMsg(false), 3000);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-emerald-900 hover:bg-emerald-50"
                      >
                        <Copy className="h-3.5 w-3.5" /> {copiedCertMsg ? 'Copied!' : 'Copy Message'}
                      </button>
                      <Link
                        href={`/verify/${certBanner.certificateCode}`}
                        target="_blank"
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
                      >
                        Verify Page <ExternalLink className="h-3 w-3" />
                      </Link>
                    </div>
                  </div>
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-600">
                    Partner Agency *
                  </label>
                  <select
                    required
                    value={certAgencyId}
                    onChange={(e) => setCertAgencyId(e.target.value)}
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
                    Certificate Title *
                  </label>
                  <select
                    value={certTitle}
                    onChange={(e) => setCertTitle(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
                  >
                    <option value="Certificate of Agentship">Certificate of Agentship</option>
                    <option value="Certificate of Authorized Representation">
                      Certificate of Authorized Representation
                    </option>
                    <option value="Official B2B Partner Certificate">
                      Official B2B Partner Certificate
                    </option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-600">
                    Validity Period
                  </label>
                  <select
                    value={certValidityMonths}
                    onChange={(e) => setCertValidityMonths(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
                  >
                    <option value="12">1 Year (12 Months)</option>
                    <option value="24">2 Years (24 Months)</option>
                    <option value="36">3 Years (36 Months)</option>
                  </select>
                </div>
              </div>

              <B2BDestinationCheckboxPicker
                label="Authorized Destinations on Certificate *"
                value={certDestinations}
                onChange={setCertDestinations}
                helperText="Pick All 12 Countries, All 13 (+ North Cyprus), or specific countries authorized for this partner's framed certificate."
              />

              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-600">
                  Optional Endorsement / Citation Note (Printed in italics on Certificate)
                </label>
                <input
                  value={certNote}
                  onChange={(e) => setCertNote(e.target.value)}
                  placeholder="e.g., Recognized for ethical student counseling & high-integrity documentation across Bangladesh."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
              </div>

              <button
                type="submit"
                disabled={issuingCert}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f3a5c] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#0b2b45] disabled:opacity-50"
              >
                <Award className="h-3.5 w-3.5 text-amber-300" />
                {issuingCert ? 'Generating Certificate…' : 'Issue Certificate of Agentship & Generate PDF'}
              </button>
            </form>
          )}

          {certificates.length > 0 && (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
              <div className="border-b border-slate-200 px-5 py-3.5">
                <h3 className="flex items-center gap-2 font-display text-sm font-black text-slate-900">
                  <Award className="h-4 w-4 text-emerald-700" /> Issued Verifiable Certificates of Agentship ({certificates.length})
                </h3>
              </div>
              <div className="divide-y divide-slate-100">
                {certificates.map((c) => {
                  const issuedDt = formatDateTimeParts(c.createdAt);
                  const validUntilDt = formatDateTimeParts(c.validUntil);
                  const waUrl = buildCertShareUrl(c);
                  return (
                    <div
                      key={c.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-xs"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-bold text-emerald-800">{c.certificateCode}</span>
                          <span className={`rounded-full px-2 py-0.5 text-[9.5px] font-bold uppercase ${statusPill(c.status)}`}>
                            {c.status}
                          </span>
                          <span className="font-bold text-slate-900">
                            {c.agencyLegalName} ({c.agency.code})
                          </span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-600">
                          {c.certificateTitle || 'Certificate of Agentship'}
                          {c.authorizedDestinations ? ` · ${c.authorizedDestinations}` : ''}
                        </div>
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          {issuedDt ? `Issued ${issuedDt.date} · ` : ''}
                          Valid until {validUntilDt ? validUntilDt.date : new Date(c.validUntil).toLocaleDateString()}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <a
                          href={`/api/b2b/certificate/${c.certificateCode}/pdf`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg bg-[#0f3a5c] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#0b2b45]"
                        >
                          <Download className="h-3 w-3" /> Framed PDF
                        </a>
                        {waUrl && (
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg bg-[#0b7a53] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#096845]"
                          >
                            <MessageCircle className="h-3 w-3" /> WhatsApp
                          </a>
                        )}
                        <Link
                          href={`/verify/${c.certificateCode}`}
                          target="_blank"
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100"
                        >
                          Verify <ExternalLink className="h-3 w-3" />
                        </Link>
                        <button
                          type="button"
                          disabled={busyKey === `cert:${c.id}`}
                          onClick={() => void handleUpdateCertificate(c, { extendMonths: 12 })}
                          className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          +1 Yr
                        </button>
                        <button
                          type="button"
                          disabled={busyKey === `cert:${c.id}`}
                          onClick={() =>
                            void handleUpdateCertificate(c, {
                              status: c.status === 'ACTIVE' ? 'REVOKED' : 'ACTIVE',
                            })
                          }
                          className="rounded-lg border border-rose-200 bg-white px-2 py-1.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-50"
                        >
                          {c.status === 'ACTIVE' ? 'Revoke' : 'Restore'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: PORTAL AGENCIES & ACTIVE B2B TRACKER AGENTS */}
      {tab === 'agencies' && (
        <div className="space-y-6">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
              <div>
                <h3 className="font-display text-sm font-black text-slate-900">
                  Registered B2B Partner Portal Agencies ({agencies.length})
                </h3>
                <p className="text-[11px] text-slate-500">
                  Agencies with live <span className="font-mono">/portal/login</span> → <span className="font-mono">/portal</span> access, synced with CRM Partnerships &amp; Application Tracker.
                </p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Agency &amp; Login</th>
                    <th className="px-4 py-3 font-semibold">Tier &amp; Files (Portal + CRM)</th>
                    <th className="px-4 py-3 font-semibold">Latest MOU / Cert</th>
                    <th className="px-4 py-3 font-semibold">Status &amp; Sync</th>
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
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-[11px] font-bold text-[#0f3a5c]">{a.code}</span>
                            {a.isDemo && (
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[9.5px] font-bold uppercase text-slate-600">
                                Demo Seed
                              </span>
                            )}
                          </div>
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
                            Portal: {a._count.students} students · {a._count.applications} files · Wallet ${a.walletBalanceUsd}
                          </div>
                          {Boolean(a.trackerFileCount) && (
                            <div className="mt-0.5 text-[11px] font-semibold text-indigo-700">
                              CRM Tracker: {a.trackerFileCount} B2B student file(s)
                            </div>
                          )}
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
                          <div className="mt-1 text-[10.5px] text-slate-500">
                            {a.isDemo
                              ? 'Sandbox demo record'
                              : a.crmPartnershipId
                                ? `CRM synced (${a.crmStatus})`
                                : 'Missing CRM link'}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <div className="inline-flex flex-wrap justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => openAgencyTermsModal(a)}
                              className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100"
                            >
                              <SlidersHorizontal className="h-3 w-3" /> Schedule A
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setCertAgencyId(a.id);
                                setTab('agreements');
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-900 hover:bg-amber-100"
                            >
                              <Award className="h-3 w-3" /> Issue Cert
                            </button>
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

          {/* Active B2B Tracker Agents Panel */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
              <div>
                <h3 className="font-display text-sm font-black text-slate-900">
                  Active B2B Partner Agents in Application Tracker ({nonGenericTrackerAgents.length})
                </h3>
                <p className="text-[11px] text-slate-500">
                  Agents currently submitting B2B student files in <span className="font-semibold">/admin/applications</span>. Onboard any unlinked agent directly into the B2B Portal with login credentials &amp; online MOU.
                </p>
              </div>
              <Link
                href="/admin/applications"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-bold text-[#0f3a5c] hover:bg-slate-50"
              >
                Open Application Tracker <ExternalLink className="h-3 w-3" />
              </Link>
            </div>
            {nonGenericTrackerAgents.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No named B2B partner agents found in Application Tracker yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3 font-semibold">B2B Agent / Agency Name</th>
                      <th className="px-4 py-3 font-semibold">Tracker Files</th>
                      <th className="px-4 py-3 font-semibold">Destinations &amp; Intakes</th>
                      <th className="px-4 py-3 font-semibold">B2B Portal Alignment</th>
                      <th className="px-4 py-3 text-right font-semibold">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {nonGenericTrackerAgents.map((agent) => {
                      const latestDt = formatDateTimeParts(agent.latestFileAt);
                      return (
                        <tr key={agent.key} className="hover:bg-slate-50/60">
                          <td className="px-4 py-3.5">
                            <div className="font-bold text-slate-900">{agent.name}</div>
                            {latestDt && (
                              <div className="mt-0.5 text-[10.5px] text-slate-400 tabular-nums">
                                Latest file activity: {latestDt.date}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3.5 tabular-nums">
                            <div className="font-bold text-slate-900">{agent.totalFiles} total</div>
                            <div className="text-[11px] text-slate-500">
                              {agent.activeFiles} active
                              {agent.withdrawnFiles > 0 ? ` · ${agent.withdrawnFiles} withdrawn` : ''}
                            </div>
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="font-semibold text-slate-800">
                              {agent.countries.join(', ') || 'China'}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {agent.intakes.slice(0, 3).join(', ') || '—'}
                            </div>
                          </td>
                          <td className="px-4 py-3.5">
                            {agent.matchedAgency ? (
                              <div>
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                                  <CheckCircle2 className="h-3 w-3" /> Portal Linked · {agent.matchedAgency.code}
                                </span>
                                <div className="mt-0.5 text-[10.5px] text-slate-500">
                                  {agent.matchedAgency.name} ({agent.matchedAgency.status})
                                </div>
                              </div>
                            ) : agent.matchedPartnership ? (
                              <div>
                                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-900">
                                  In CRM ({agent.matchedPartnership.status}) · No Portal Login
                                </span>
                                <div className="mt-0.5 text-[10.5px] text-slate-500">
                                  {agent.matchedPartnership.email}
                                </div>
                              </div>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-700">
                                Tracker Only · Not in B2B Portal
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-right">
                            <div className="inline-flex flex-wrap justify-end gap-1.5">
                              <Link
                                href={`/admin/applications?search=${encodeURIComponent(agent.name)}`}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                              >
                                View Files <ExternalLink className="h-3 w-3" />
                              </Link>
                              {!agent.matchedAgency && (
                                <button
                                  type="button"
                                  onClick={() => openOnboardTrackerAgent(agent)}
                                  className="inline-flex items-center gap-1 rounded-lg bg-[#0b7a53] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#096845]"
                                >
                                  <UserPlus className="h-3 w-3" /> Onboard to Portal
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: PARTNER STUDENT FILES (UNIFIED PORTAL + CRM TRACKER B2B) */}
      {tab === 'files' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: `All B2B Files (${studentFiles.length + crmB2BFiles.length})` },
                  { id: 'portal', label: `B2B Portal Dossiers (${studentFiles.length})` },
                  { id: 'tracker', label: `CRM Tracker B2B Files (${crmB2BFiles.length})` },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFilesSourceFilter(opt.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    filesSourceFilter === opt.id
                      ? 'bg-[#0f3a5c] text-white'
                      : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <Link
              href="/admin/applications"
              className="inline-flex items-center gap-1 text-xs font-bold text-[#0f3a5c] hover:underline"
            >
              Manage in Application Tracker <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </div>

          {(filesSourceFilter === 'all' || filesSourceFilter === 'portal') && (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
              <div className="border-b border-slate-200 bg-slate-50/60 px-4 py-3">
                <h3 className="font-display text-xs font-black uppercase tracking-wider text-slate-700">
                  B2B Partner Portal Dossiers ({studentFiles.length})
                </h3>
              </div>
              {studentFiles.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  No student dossiers submitted directly inside /portal yet.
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

          {(filesSourceFilter === 'all' || filesSourceFilter === 'tracker') && (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
              <div className="border-b border-slate-200 bg-slate-50/60 px-4 py-3">
                <h3 className="font-display text-xs font-black uppercase tracking-wider text-slate-700">
                  CRM Application Tracker · B2B Partner Agent Files ({crmB2BFiles.length})
                </h3>
              </div>
              {crmB2BFiles.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  No B2B partner agent files logged in CRM Application Tracker yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Ref &amp; Student</th>
                        <th className="px-4 py-3 font-semibold">B2B Agent &amp; Portal Link</th>
                        <th className="px-4 py-3 font-semibold">Destination &amp; Program</th>
                        <th className="px-4 py-3 font-semibold">Logged</th>
                        <th className="px-4 py-3 font-semibold">Tracker Stage</th>
                        <th className="px-4 py-3 text-right font-semibold">Inspect</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {crmB2BFiles.map((row) => {
                        const createdDt = formatDateTimeParts(row.createdAt);
                        return (
                          <tr key={row.id} className="hover:bg-slate-50/60">
                            <td className="px-4 py-3.5">
                              {row.leadRef && (
                                <div className="font-mono text-[11px] font-bold text-[#0f3a5c]">
                                  {row.leadRef}
                                </div>
                              )}
                              <div className="font-bold text-slate-900">{row.name}</div>
                              <div className="text-[11px] text-slate-500">{row.phone}</div>
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="font-bold text-indigo-800">
                                {row.referrer || 'Partner Agent'}
                              </div>
                              {row.matchedAgencyCode ? (
                                <span className="mt-0.5 inline-block rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-800">
                                  Portal · {row.matchedAgencyCode}
                                </span>
                              ) : (
                                <span className="text-[10.5px] text-slate-400">Not linked to Portal yet</span>
                              )}
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="font-semibold text-slate-900">
                                {row.country}
                                {row.assessIntake ? ` · ${row.assessIntake}` : ''}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {[row.university, row.program].filter(Boolean).join(' · ') || 'University TBD'}
                              </div>
                            </td>
                            <td className="px-4 py-3.5 whitespace-nowrap" title={row.createdAt}>
                              {createdDt ? (
                                <div>
                                  <div className="font-semibold text-slate-800 tabular-nums">{createdDt.date}</div>
                                  <div className="text-[11px] text-slate-500 tabular-nums">{createdDt.time}</div>
                                </div>
                              ) : (
                                '—'
                              )}
                            </td>
                            <td className="px-4 py-3.5">
                              <span className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${statusPill(row.applicationStage)}`}>
                                {row.applicationStage.replace(/_/g, ' ')}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 text-right">
                              <Link
                                href={`/admin/applications?search=${encodeURIComponent(row.leadRef || row.name)}`}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-[#0f3a5c] hover:bg-slate-50"
                              >
                                Open Tracker <ExternalLink className="h-3 w-3" />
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
        </div>
      )}

      {/* TAB 4: PORTAL CATALOG & COUNTRY-WISE PRICING */}
      {tab === 'catalog' && <AdminB2BCatalogTab />}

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
          onSynced={() => void refresh()}
          onOpenAgreementsTab={() => setTab('agreements')}
        />
      )}

      {/* MODAL: EDIT AGENCY LIVE SCHEDULE A COMMERCIAL TERMS */}
      {editingTermsAgency && agencyTermsForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-[#071c2e] px-5 py-4 text-white">
              <div>
                <h3 className="font-display text-base font-black">
                  Live Schedule A Commercial Terms — {editingTermsAgency.name}
                </h3>
                <p className="text-[11px] text-sky-200">
                  {editingTermsAgency.code} · {editingTermsAgency.country} · Updates apply to future files without re-signing the Master MOU
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingTermsAgency(null);
                  setAgencyTermsForm(null);
                }}
                className="rounded-lg p-1 text-slate-300 hover:bg-white/10 hover:text-white"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveAgencyTerms} className="space-y-4 p-5 text-xs">
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-600">Profile</label>
                  <select
                    value={agencyTermsForm.profile}
                    onChange={(e) =>
                      setAgencyTermsForm({
                        ...agencyTermsForm,
                        profile: e.target.value as 'BANGLADESH_BDT' | 'INTERNATIONAL_USD',
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
                  >
                    <option value="BANGLADESH_BDT">Bangladesh Agency (BDT)</option>
                    <option value="INTERNATIONAL_USD">International Agency (USD)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-600">
                    China JW202 Package (BDT)
                  </label>
                  <input
                    type="number"
                    value={agencyTermsForm.chinaJw202Bdt}
                    onChange={(e) =>
                      setAgencyTermsForm({
                        ...agencyTermsForm,
                        chinaJw202Bdt: Number(e.target.value || 0),
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-600">
                    China Full Package (BDT)
                  </label>
                  <input
                    type="number"
                    value={agencyTermsForm.chinaFullPackageBdt}
                    onChange={(e) =>
                      setAgencyTermsForm({
                        ...agencyTermsForm,
                        chinaFullPackageBdt: Number(e.target.value || 0),
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-600">
                    Included China Uni App Fees
                  </label>
                  <input
                    type="number"
                    value={agencyTermsForm.chinaIncludesAppFeesCount}
                    onChange={(e) =>
                      setAgencyTermsForm({
                        ...agencyTermsForm,
                        chinaIncludesAppFeesCount: Number(e.target.value || 0),
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-600">
                    Commission Share Min (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={agencyTermsForm.commissionShareMinPct}
                    onChange={(e) =>
                      setAgencyTermsForm({
                        ...agencyTermsForm,
                        commissionShareMinPct: Number(e.target.value || 0),
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-600">
                    Commission Share Max (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={agencyTermsForm.commissionShareMaxPct}
                    onChange={(e) =>
                      setAgencyTermsForm({
                        ...agencyTermsForm,
                        commissionShareMaxPct: Number(e.target.value || 0),
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-600">
                    Other Countries Partner Fee (BDT)
                  </label>
                  <input
                    type="number"
                    value={agencyTermsForm.otherCountriesPartnerBdt}
                    onChange={(e) =>
                      setAgencyTermsForm({
                        ...agencyTermsForm,
                        otherCountriesPartnerBdt: Number(e.target.value || 0),
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-600">
                    Cancel Penalty: Pre-Admission (BDT)
                  </label>
                  <input
                    type="number"
                    value={agencyTermsForm.cancellationPreAdmissionBdt}
                    onChange={(e) =>
                      setAgencyTermsForm({
                        ...agencyTermsForm,
                        cancellationPreAdmissionBdt: Number(e.target.value || 0),
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-600">
                    Cancel Penalty: JW202 / Visa (BDT)
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      value={agencyTermsForm.cancellationJw202Bdt}
                      onChange={(e) =>
                        setAgencyTermsForm({
                          ...agencyTermsForm,
                          cancellationJw202Bdt: Number(e.target.value || 0),
                        })
                      }
                      className="w-1/2 rounded-xl border border-slate-300 px-2.5 py-2 text-xs"
                      title="After JW202"
                    />
                    <input
                      type="number"
                      value={agencyTermsForm.cancellationVisaBdt}
                      onChange={(e) =>
                        setAgencyTermsForm({
                          ...agencyTermsForm,
                          cancellationVisaBdt: Number(e.target.value || 0),
                        })
                      }
                      className="w-1/2 rounded-xl border border-slate-300 px-2.5 py-2 text-xs"
                      title="After Visa"
                    />
                  </div>
                </div>
                <div className="sm:col-span-3">
                  <label className="mb-1 block text-[11px] font-bold text-slate-600">
                    Negotiated Partner Note (Visible in Partner Portal Schedule A)
                  </label>
                  <input
                    value={agencyTermsForm.customNote}
                    onChange={(e) =>
                      setAgencyTermsForm({ ...agencyTermsForm, customNote: e.target.value })
                    }
                    placeholder="e.g., Agreed 50% commission split for Malaysia & special volume rate after 10 China visas."
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                <a
                  href={`/api/portal/pricing/pdf?agencyId=${editingTermsAgency.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-[#0f3a5c] hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5" /> Preview Rate Card PDF
                </a>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTermsAgency(null);
                      setAgencyTermsForm(null);
                    }}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingAgencyTerms}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#0b7a53] px-4 py-2 text-xs font-bold text-white hover:bg-[#096845] disabled:opacity-50"
                  >
                    <Save className="h-3.5 w-3.5" />
                    {savingAgencyTerms ? 'Saving…' : 'Save Live Schedule A'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ONBOARD TRACKER B2B AGENT TO B2B PORTAL */}
      {onboardAgent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-[#071c2e] px-5 py-4 text-white">
              <div>
                <h3 className="font-display text-base font-black">
                  Onboard B2B Agent to Partner Portal
                </h3>
                <p className="text-[11px] text-sky-200">
                  {onboardAgent.name} · {onboardAgent.totalFiles} existing tracker file(s)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOnboardAgent(null)}
                className="rounded-lg p-1 text-slate-300 hover:bg-white/10 hover:text-white"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSubmitOnboardTrackerAgent} className="space-y-3.5 p-5 text-xs">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-600">
                    Agency / Agent Display Name *
                  </label>
                  <input
                    required
                    value={onboardForm.companyName}
                    onChange={(e) => setOnboardForm({ ...onboardForm, companyName: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-600">
                    Primary Contact Name *
                  </label>
                  <input
                    required
                    value={onboardForm.contactName}
                    onChange={(e) => setOnboardForm({ ...onboardForm, contactName: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-600">
                    Portal Login Email *
                  </label>
                  <input
                    required
                    type="email"
                    placeholder="partner@agency.com"
                    value={onboardForm.email}
                    onChange={(e) => setOnboardForm({ ...onboardForm, email: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-600">
                    Phone / WhatsApp *
                  </label>
                  <input
                    required
                    type="tel"
                    placeholder="+8801XXXXXXXXX"
                    value={onboardForm.phone}
                    onChange={(e) => setOnboardForm({ ...onboardForm, phone: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-600">City</label>
                  <input
                    value={onboardForm.city}
                    onChange={(e) => setOnboardForm({ ...onboardForm, city: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-600">Country</label>
                  <input
                    value={onboardForm.country}
                    onChange={(e) => setOnboardForm({ ...onboardForm, country: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-600">
                    Authorized Destinations
                  </label>
                  <input
                    value={onboardForm.destinations}
                    onChange={(e) => setOnboardForm({ ...onboardForm, destinations: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-600">Partner Tier</label>
                  <select
                    value={onboardForm.tier}
                    onChange={(e) =>
                      setOnboardForm({ ...onboardForm, tier: e.target.value as 'STANDARD' | 'SILVER' | 'GOLD' })
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
                  >
                    <option value="STANDARD">STANDARD</option>
                    <option value="SILVER">SILVER</option>
                    <option value="GOLD">GOLD</option>
                  </select>
                </div>
              </div>
              <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] text-emerald-900">
                Creates their CRM Partnership record, provisions their <span className="font-mono">/portal</span> agency code &amp; temporary login password, and dispatches their online B2B MOU.
              </p>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setOnboardAgent(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={onboardingBusy}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0b7a53] px-4 py-2 text-xs font-bold text-white hover:bg-[#096845] disabled:opacity-50"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  {onboardingBusy ? 'Provisioning…' : 'Create Portal Login & Send MOU'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
