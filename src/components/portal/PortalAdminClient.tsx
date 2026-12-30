'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Building2,
  Copy,
  FileSignature,
  Globe,
  KeyRound,
  MessageCircle,
  Send,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';
import type { SessionUser } from '@/lib/b2b-portal/auth';
import { PortalShell } from '@/components/portal/PortalShell';

interface PartnerAppRow {
  id: string;
  companyName: string;
  contactName: string;
  email: string;
  phone: string;
  country: string;
  city: string;
  businessType: string;
  annualStudentVolume: string | null;
  studentNationalities: string | null;
  status: string;
  createdAt: string;
  agency: { code: string; name: string } | null;
}

interface StudentLeadRow {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  nationality: string;
  currentCountry: string;
  destinationSlug: string;
  degreeLevel: string;
  preferredIntake: string;
  programInterest: string | null;
  fundingPreference: string;
  status: string;
  createdAt: string;
}

interface AgencyRow {
  id: string;
  code: string;
  name: string;
  country: string;
  city: string;
  contactEmail: string;
  tier: string;
  status: string;
  _count: { users: number; students: number; applications: number };
}

interface DestinationRow {
  id: string;
  slug: string;
  name: string;
  region: string;
  status: string;
  currencyCode: string;
  currencySymbol: string;
  localPerUsd: number;
  defaultCommercialModel: string;
  _count: { universities: number };
}

export function PortalAdminClient({ user }: { user: SessionUser }) {
  const [tab, setTab] = useState<'partners' | 'leads' | 'agencies' | 'destinations'>('partners');
  const [loading, setLoading] = useState(true);
  const [partnerApps, setPartnerApps] = useState<PartnerAppRow[]>([]);
  const [leads, setLeads] = useState<StudentLeadRow[]>([]);
  const [agencies, setAgencies] = useState<AgencyRow[]>([]);
  const [destinations, setDestinations] = useState<DestinationRow[]>([]);

  const [provisionedCreds, setProvisionedCreds] = useState<{
    email: string;
    temporaryPassword: string;
    agencyCode: string;
    agreementNo?: string | null;
    portalLoginUrl?: string;
    agreementUrl?: string;
    phone?: string;
    companyName?: string;
  } | null>(null);
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');
  const [copiedInvite, setCopiedInvite] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/portal/admin/overview');
      if (!res.ok) return;
      const data = await res.json();
      setPartnerApps(data.partnerApplications || []);
      setLeads(data.studentLeads || []);
      setAgencies(data.agencies || []);
      setDestinations(data.destinations || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/portal/admin/overview')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setPartnerApps(data.partnerApplications || []);
        setLeads(data.studentLeads || []);
        setAgencies(data.agencies || []);
        setDestinations(data.destinations || []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handlePartnerDecision = async (
    partnerApp: PartnerAppRow,
    action: 'APPROVE' | 'REJECT',
  ) => {
    setActionError('');
    setActionSuccess('');
    setProvisionedCreds(null);
    setCopiedInvite(false);
    const res = await fetch(`/api/portal/admin/partners/${partnerApp.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, sendAgreement: true }),
    });
    const data = await res.json();
    if (!res.ok) {
      setActionError(data.error || 'Action failed');
      return;
    }
    if (data.credentials) {
      setProvisionedCreds({
        ...data.credentials,
        phone: partnerApp.phone,
        companyName: partnerApp.companyName,
      });
    } else if (action === 'REJECT') {
      setActionSuccess(`Application for ${partnerApp.companyName} marked as rejected.`);
    }
    await load();
  };

  const handleSendAgreementToAgency = async (agency: AgencyRow) => {
    setActionError('');
    setActionSuccess('');
    const res = await fetch('/api/portal/admin/agreements', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ agencyId: agency.id }),
    });
    const data = await res.json();
    if (!res.ok) {
      setActionError(data.error || 'Could not send agreement');
      return;
    }
    setActionSuccess(
      `Agreement ${data.agreement.agreementNo} sent to ${agency.name} (${agency.code}) inside the B2B Portal.`,
    );
  };

  const buildInviteText = () => {
    if (!provisionedCreds) return '';
    return [
      `Congratulations! Your agency (${provisionedCreds.companyName || provisionedCreds.agencyCode}) has been approved as an EduExpress International B2B Partner.`,
      '',
      `Partner Portal Login: ${provisionedCreds.portalLoginUrl || 'https://eduexpressint.com/portal/login'}`,
      `Agency Code: ${provisionedCreds.agencyCode}`,
      `Email: ${provisionedCreds.email}`,
      `Temporary Password: ${provisionedCreds.temporaryPassword}`,
      provisionedCreds.agreementNo
        ? `Your B2B Partner Agreement (${provisionedCreds.agreementNo}) has been sent inside your portal. Please log in and e-sign online at: ${provisionedCreds.agreementUrl || 'https://eduexpressint.com/portal/agreement'}`
        : '',
    ]
      .filter(Boolean)
      .join('\n');
  };

  const copyInvite = async () => {
    const text = buildInviteText();
    if (!text) return;
    await navigator.clipboard.writeText(text);
    setCopiedInvite(true);
    setTimeout(() => setCopiedInvite(false), 3000);
  };

  const handleLeadStatus = async (id: string, status: string) => {
    const res = await fetch(`/api/portal/admin/leads/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (res.ok) await load();
  };

  const toggleDestinationStatus = async (d: DestinationRow) => {
    const next = d.status === 'ACTIVE' ? 'COMING_SOON' : 'ACTIVE';
    const res = await fetch(`/api/portal/admin/destinations/${d.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: next }),
    });
    if (res.ok) await load();
  };

  const pendingPartnersCount = partnerApps.filter((p) => p.status === 'PENDING').length;

  return (
    <PortalShell user={user}>
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-brand-950">
            EduExpress Global Operations Admin
          </h1>
          <p className="mt-0.5 text-xs text-ink-soft">
            Approve incoming international B2B partner agencies, triage student assessments, and
            control multi-destination rollout &amp; FX rates.
          </p>
        </div>

        {actionError && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
            {actionError}
          </div>
        )}

        {actionSuccess && (
          <div className="rounded-xl border border-jade-600/30 bg-jade-50 px-4 py-3 text-xs font-semibold text-jade-700">
            {actionSuccess}
          </div>
        )}

        {provisionedCreds && (
          <div className="card border-jade-600/40 bg-jade-50/70 p-5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 font-display text-sm font-bold text-jade-700">
                <KeyRound className="h-4 w-4" /> Partner Approved &amp; Agreement Sent Through Portal
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void copyInvite()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-jade-600/30 bg-white px-3 py-1.5 text-[11px] font-bold text-jade-700 hover:bg-jade-50"
                >
                  <Copy className="h-3.5 w-3.5" /> {copiedInvite ? 'Copied Invite!' : 'Copy Login + MOU Invite'}
                </button>
                {provisionedCreds.phone && (
                  <a
                    href={`https://wa.me/${provisionedCreds.phone.replace(/\D/g, '')}?text=${encodeURIComponent(buildInviteText())}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-jade-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-jade-700"
                  >
                    <MessageCircle className="h-3.5 w-3.5" /> Send via WhatsApp
                  </a>
                )}
              </div>
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-4">
              <div>
                <span className="text-ink-mute">Agency Code:</span>{' '}
                <strong className="font-mono text-ink">{provisionedCreds.agencyCode}</strong>
              </div>
              <div>
                <span className="text-ink-mute">Login Email:</span>{' '}
                <strong className="font-mono text-ink">{provisionedCreds.email}</strong>
              </div>
              <div>
                <span className="text-ink-mute">Temp Password:</span>{' '}
                <strong className="font-mono text-ink">{provisionedCreds.temporaryPassword}</strong>
              </div>
              <div>
                <span className="text-ink-mute">Sent MOU Ref:</span>{' '}
                <strong className="font-mono text-brand-700">
                  {provisionedCreds.agreementNo || 'Ready in portal'}
                </strong>
              </div>
            </div>
          </div>
        )}

        {/* Tabs */}
        <div className="flex flex-wrap gap-1.5 rounded-xl border border-rule bg-white p-1.5">
          <button
            type="button"
            onClick={() => setTab('partners')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold ${
              tab === 'partners' ? 'bg-brand-700 text-white' : 'text-ink-soft hover:bg-surface-subtle'
            }`}
          >
            <UserCheck className="h-3.5 w-3.5" />
            B2B Partner Requests ({pendingPartnersCount} pending)
          </button>
          <button
            type="button"
            onClick={() => setTab('leads')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold ${
              tab === 'leads' ? 'bg-brand-700 text-white' : 'text-ink-soft hover:bg-surface-subtle'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            B2C Student Assessments ({leads.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('agencies')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold ${
              tab === 'agencies' ? 'bg-brand-700 text-white' : 'text-ink-soft hover:bg-surface-subtle'
            }`}
          >
            <Building2 className="h-3.5 w-3.5" />
            Active Agencies ({agencies.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('destinations')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold ${
              tab === 'destinations'
                ? 'bg-brand-700 text-white'
                : 'text-ink-soft hover:bg-surface-subtle'
            }`}
          >
            <Globe className="h-3.5 w-3.5" />
            Destinations &amp; FX ({destinations.length})
          </button>
        </div>

        {/* Content */}
        <div className="card overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-xs text-ink-mute">Loading admin data...</div>
          ) : tab === 'partners' ? (
            partnerApps.length === 0 ? (
              <div className="p-10 text-center text-sm text-ink-soft">
                No B2B partner onboarding requests submitted yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-surface-subtle text-[11px] uppercase text-ink-mute">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Agency &amp; Contact</th>
                      <th className="px-4 py-3 font-semibold">Location &amp; Type</th>
                      <th className="px-4 py-3 font-semibold">Volume / Markets</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 text-right font-semibold">Decision</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-rule">
                    {partnerApps.map((p) => (
                      <tr key={p.id}>
                        <td className="px-4 py-3.5">
                          <div className="font-bold text-ink">{p.companyName}</div>
                          <div className="text-[11px] text-ink-soft">
                            {p.contactName} · {p.email}
                          </div>
                          <div className="text-[11px] text-ink-mute">{p.phone}</div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="font-semibold text-ink">
                            {p.city}, {p.country}
                          </div>
                          <div className="text-[11px] text-ink-mute">{p.businessType}</div>
                        </td>
                        <td className="px-4 py-3.5 text-ink-soft">
                          <div>{p.annualStudentVolume || '—'}</div>
                          <div className="text-[11px] text-ink-mute">
                            {p.studentNationalities || 'International'}
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="rounded-full bg-surface-muted px-2.5 py-1 text-[10px] font-bold uppercase text-ink">
                            {p.status}
                          </span>
                          {p.agency && (
                            <div className="mt-1 font-mono text-[10px] text-jade-700">
                              {p.agency.code}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          {p.status === 'PENDING' ? (
                            <div className="inline-flex gap-1.5">
                              <button
                                type="button"
                                onClick={() => void handlePartnerDecision(p, 'APPROVE')}
                                className="inline-flex items-center gap-1 rounded-md bg-jade-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-jade-700"
                              >
                                <FileSignature className="h-3.5 w-3.5" /> Approve &amp; Send Agreement
                              </button>
                              <button
                                type="button"
                                onClick={() => void handlePartnerDecision(p, 'REJECT')}
                                className="inline-flex items-center gap-1 rounded-md border border-red-200 px-2.5 py-1.5 text-[11px] font-semibold text-red-700 hover:bg-red-50"
                              >
                                <XCircle className="h-3.5 w-3.5" /> Reject
                              </button>
                            </div>
                          ) : (
                            <span className="text-[11px] text-ink-mute">Processed</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : tab === 'leads' ? (
            leads.length === 0 ? (
              <div className="p-10 text-center text-sm text-ink-soft">
                No international student leads received yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-surface-subtle text-[11px] uppercase text-ink-mute">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Student</th>
                      <th className="px-4 py-3 font-semibold">Nationality / Residence</th>
                      <th className="px-4 py-3 font-semibold">Target Track</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-rule">
                    {leads.map((l) => (
                      <tr key={l.id}>
                        <td className="px-4 py-3.5">
                          <div className="font-bold text-ink">{l.fullName}</div>
                          <div className="text-[11px] text-ink-soft">{l.email}</div>
                          <div className="text-[11px] text-ink-mute">{l.phone}</div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="font-semibold text-ink">{l.nationality}</div>
                          <div className="text-[11px] text-ink-mute">In {l.currentCountry}</div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="font-semibold uppercase text-brand-700">
                            {l.destinationSlug} · {l.degreeLevel}
                          </div>
                          <div className="text-[11px] text-ink-soft">
                            {l.programInterest || 'General'} · {l.preferredIntake}
                          </div>
                          <div className="text-[11px] text-ink-mute">{l.fundingPreference}</div>
                        </td>
                        <td className="px-4 py-3.5">
                          <select
                            value={l.status}
                            onChange={(e) => void handleLeadStatus(l.id, e.target.value)}
                            className="rounded-md border border-rule bg-white px-2 py-1 text-[11px] font-semibold"
                          >
                            <option value="NEW">NEW</option>
                            <option value="CONTACTED">CONTACTED</option>
                            <option value="QUALIFIED">QUALIFIED</option>
                            <option value="CONVERTED">CONVERTED</option>
                            <option value="ARCHIVED">ARCHIVED</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : tab === 'agencies' ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-surface-subtle text-[11px] uppercase text-ink-mute">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Code / Agency</th>
                    <th className="px-4 py-3 font-semibold">Location</th>
                    <th className="px-4 py-3 font-semibold">Tier</th>
                    <th className="px-4 py-3 font-semibold">Activity</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 text-right font-semibold">Agreement</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-rule">
                  {agencies.map((a) => (
                    <tr key={a.id}>
                      <td className="px-4 py-3.5">
                        <div className="font-mono text-[11px] font-bold text-brand-700">
                          {a.code}
                        </div>
                        <div className="font-bold text-ink">{a.name}</div>
                        <div className="text-[11px] text-ink-mute">{a.contactEmail}</div>
                      </td>
                      <td className="px-4 py-3.5 text-ink-soft">
                        {a.city}, {a.country}
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-ink">{a.tier}</td>
                      <td className="px-4 py-3.5 text-ink-soft">
                        {a._count.students} students · {a._count.applications} applications
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="rounded-full bg-jade-50 px-2.5 py-0.5 text-[10px] font-bold uppercase text-jade-700">
                          {a.status}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => void handleSendAgreementToAgency(a)}
                          className="inline-flex items-center gap-1 rounded-md border border-brand-200 bg-brand-50 px-2.5 py-1.5 text-[11px] font-bold text-brand-800 hover:bg-brand-700 hover:text-white"
                        >
                          <Send className="h-3 w-3" /> Send Agreement
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-surface-subtle text-[11px] uppercase text-ink-mute">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Destination</th>
                    <th className="px-4 py-3 font-semibold">Local Currency / USD FX</th>
                    <th className="px-4 py-3 font-semibold">Default B2B Model</th>
                    <th className="px-4 py-3 font-semibold">Universities</th>
                    <th className="px-4 py-3 text-right font-semibold">Rollout Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-rule">
                  {destinations.map((d) => (
                    <tr key={d.id}>
                      <td className="px-4 py-3.5">
                        <div className="font-bold text-ink">{d.name}</div>
                        <div className="text-[11px] text-ink-mute">{d.region}</div>
                      </td>
                      <td className="px-4 py-3.5 text-ink-soft">
                        1 USD = {d.localPerUsd} {d.currencyCode} ({d.currencySymbol})
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-brand-800">
                        {d.defaultCommercialModel.replace(/_/g, ' ')}
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-ink">
                        {d._count.universities}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => void toggleDestinationStatus(d)}
                          className={`rounded-full px-3 py-1 text-[11px] font-bold uppercase transition ${
                            d.status === 'ACTIVE'
                              ? 'bg-jade-600 text-white hover:bg-jade-700'
                              : 'border border-rule bg-surface-subtle text-ink-soft hover:border-brand-300'
                          }`}
                        >
                          {d.status === 'ACTIVE' ? 'ACTIVE' : 'COMING SOON (Click to Activate)'}
                        </button>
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
