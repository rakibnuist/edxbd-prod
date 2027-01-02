'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Award,
  CheckCircle2,
  Clock3,
  Download,
  ExternalLink,
  FileSignature,
  MessageCircle,
  Send,
  ShieldCheck,
} from 'lucide-react';
import type { SessionUser } from '@/lib/b2b-portal/auth';
import { PortalShell } from '@/components/portal/PortalShell';
import { SignaturePad } from '@/components/b2b/SignaturePad';
import { B2B_WHATSAPP_DIGITS, B2B_WHATSAPP_DISPLAY } from '@/lib/b2b-portal/constants';
import { B2BDestinationCheckboxPicker } from '@/components/admin/B2BDestinationCheckboxPicker';
import {
  DEFAULT_ALL_DESTINATIONS_LABEL,
  formatBdt,
  parseAgencyCommercialSchedule,
  type SelectedChinaPackage,
} from '@/lib/b2b-portal/commercial-schedule';

interface AgreementRow {
  id: string;
  agreementNo: string;
  legalName: string;
  partnerDescription?: string | null;
  ownerName: string;
  contactName: string;
  address: string;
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
  signatureDataUrl: string | null;
  signedAt: string | null;
  status: string;
  agency: { code: string; name: string; country: string };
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
  validFrom: string;
  validUntil: string;
  status: string;
  issuedByName: string;
}

interface ActiveAgencyOption {
  id: string;
  code: string;
  name: string;
  country: string;
  city: string;
}

const CLAUSES = [
  '1. Strictly academic higher-education counseling & admissions coordination (zero job, work, or tourist visas).',
  '2. Written Non-Poaching Covenant & 2-year Confidentiality: every partner student file remains 100% attributed to your agency ID.',
  '3. Master MOU + Live Schedule A Governance: country-wise service charges & commission splits in your Partner Portal govern future intakes without re-signing the Master MOU.',
  '4. ClearCost™ separation of third-party university/embassy fees, 15-day settlement window, transparent refund rules & voluntary cancellation penalties (20,000 / 30,000 / 50,000 BDT).',
  '5. Honest outcome boundaries (final admission/visa decisions rest with universities/embassies), Force Majeure protection, and Bangladesh governing law (Dhaka arbitration).',
];

function statusTone(status: string) {
  if (status === 'APPROVED') return 'bg-jade-100 text-jade-700';
  if (status === 'SENT') return 'bg-amberx-100 text-amberx-600';
  if (status === 'SUBMITTED') return 'bg-brand-100 text-brand-800';
  if (status === 'REVISION_REQUIRED') return 'bg-clay-100 text-clay-700';
  return 'bg-surface-muted text-ink-soft';
}

export function PortalAgreementClient({ user }: { user: SessionUser }) {
  const isAdmin = user.role === 'SUPER_ADMIN' || user.role === 'OPS_ADMIN';
  const [loading, setLoading] = useState(true);
  const [agreements, setAgreements] = useState<AgreementRow[]>([]);
  const [certificates, setCertificates] = useState<CertRow[]>([]);
  const [agencies, setAgencies] = useState<ActiveAgencyOption[]>([]);
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Admin: Send Agreement to Approved Agency state
  const [targetAgencyId, setTargetAgencyId] = useState('');
  const [sendTrack, setSendTrack] = useState('Bangladesh Partner Desk (Live Portal Schedule A)');
  const [sendMarkets, setSendMarkets] = useState(DEFAULT_ALL_DESTINATIONS_LABEL);
  const [sendNote, setSendNote] = useState('');
  const [sendingAgreement, setSendingAgreement] = useState(false);

  // Agency: Sign Assigned Agreement state
  const [legalName, setLegalName] = useState('');
  const [partnerDescription, setPartnerDescription] = useState('');
  const [selectedPackage, setSelectedPackage] = useState<SelectedChinaPackage>('LIVE_PORTAL_ANNEX');
  const [ownerName, setOwnerName] = useState('');
  const [contactName, setContactName] = useState(user.fullName);
  const [address, setAddress] = useState('');
  const [recruitmentCountries, setRecruitmentCountries] = useState('China, Malaysia');
  const [annualGoal, setAnnualGoal] = useState('25');
  const [tradeLicenseNumber, setTradeLicenseNumber] = useState('');
  const [payoutMethod, setPayoutMethod] = useState<'SEPA' | 'SWIFT' | 'WISE' | 'LOCAL_BANK'>('SWIFT');
  const [bankAccountName, setBankAccountName] = useState('');
  const [bankAccountNumber, setBankAccountNumber] = useState('');
  const [bankName, setBankName] = useState('');
  const [swiftCode, setSwiftCode] = useState('');
  const [signedByName, setSignedByName] = useState('');
  const [signatoryTitle, setSignatoryTitle] = useState('Managing Director / Authorized Signatory');
  const [signatureDataUrl, setSignatureDataUrl] = useState<string | null>(null);
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const hydrateFromResponse = useCallback(
    (d: {
      agency?: Record<string, string | null>;
      agreements?: AgreementRow[];
      certificates?: CertRow[];
      agencies?: ActiveAgencyOption[];
    }) => {
      const list = d.agreements || [];
      setAgreements(list);
      setCertificates(d.certificates || []);
      setAgencies(d.agencies || []);
      if (d.agencies && d.agencies.length > 0) {
        setTargetAgencyId((prev) => prev || d.agencies![0].id);
      }
      const openAgr = list.find((a) => a.status === 'SENT' || a.status === 'REVISION_REQUIRED');
      if (openAgr) {
        setLegalName((prev) => prev || openAgr.legalName || '');
        setPartnerDescription((prev) => prev || openAgr.partnerDescription || '');
        if (openAgr.selectedPackage) {
          setSelectedPackage(openAgr.selectedPackage as SelectedChinaPackage);
        }
        setOwnerName((prev) => prev || openAgr.ownerName || '');
        setContactName((prev) => prev || openAgr.contactName || user.fullName);
        setAddress((prev) => prev || openAgr.address || '');
        setRecruitmentCountries((prev) => prev || openAgr.recruitmentCountries || 'China, Malaysia');
        setTradeLicenseNumber((prev) => prev || openAgr.tradeLicenseNumber || '');
      }
      if (d.agency) {
        setLegalName((prev) => prev || d.agency?.name || '');
        setOwnerName((prev) => prev || d.agency?.ownerName || '');
        setAddress((prev) => prev || d.agency?.address || '');
        setTradeLicenseNumber((prev) => prev || d.agency?.registrationNumber || '');
        setBankAccountName((prev) => prev || d.agency?.bankAccountName || '');
        setBankAccountNumber((prev) => prev || d.agency?.bankAccountNumber || '');
        setBankName((prev) => prev || d.agency?.bankName || '');
        setSwiftCode((prev) => prev || d.agency?.swiftCode || '');
      }
    },
    [user.fullName],
  );

  const reload = useCallback(async () => {
    try {
      const res = await fetch('/api/portal/agreement');
      if (!res.ok) return;
      const d = await res.json();
      hydrateFromResponse(d);
    } finally {
      setLoading(false);
    }
  }, [hydrateFromResponse]);

  useEffect(() => {
    let active = true;
    fetch('/api/portal/agreement')
      .then((res) => (res.ok ? res.json() : null))
      .then((d) => {
        if (active && d) hydrateFromResponse(d);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [hydrateFromResponse]);

  const openAgreementToSign = agreements.find(
    (a) => a.status === 'SENT' || a.status === 'REVISION_REQUIRED',
  );

  const handleAdminSendAgreement = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback('');
    setErrorMsg('');
    if (!targetAgencyId) return;
    setSendingAgreement(true);
    try {
      const res = await fetch('/api/portal/admin/agreements', {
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
        setErrorMsg(data.error || 'Could not send agreement');
        return;
      }
      setFeedback(
        `Agreement ${data.agreement.agreementNo} sent to ${data.agreement.agency.name} (${data.agreement.agency.code}). They can now e-sign inside their B2B Portal.`,
      );
      setSendNote('');
      await reload();
    } finally {
      setSendingAgreement(false);
    }
  };

  const submitSignedAgreement = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback('');
    setErrorMsg('');
    if (!openAgreementToSign) return;
    if (!acceptedTerms) {
      setErrorMsg('Please confirm your authority and accept the agreement terms before signing.');
      return;
    }

    const res = await fetch('/api/portal/agreement', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        agreementId: openAgreementToSign.id,
        legalName,
        partnerDescription: partnerDescription || undefined,
        selectedPackage,
        ownerName,
        contactName,
        address,
        recruitmentCountries,
        annualGoal: Number(annualGoal || 25),
        tradeLicenseNumber,
        payoutMethod,
        bankAccountName,
        bankAccountNumber,
        bankName,
        swiftCode,
        signedByName,
        signatoryTitle,
        signatureDataUrl,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || 'Could not sign agreement');
      return;
    }
    setFeedback(
      `Agreement ${data.agreement.agreementNo} e-signed & returned to EduExpress HQ for countersignature and Certificate issuance.`,
    );
    await reload();
  };

  const decideAgreement = async (id: string, status: 'APPROVED' | 'REVISION_REQUIRED') => {
    setFeedback('');
    setErrorMsg('');
    const res = await fetch(`/api/portal/admin/agreements/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      setFeedback(
        status === 'APPROVED'
          ? 'Agreement countersigned, approved, and Authorized Representative Certificate issued!'
          : 'Agreement returned to partner for revision.',
      );
      await reload();
    }
  };

  const activeCert = certificates.find((c) => c.status === 'ACTIVE');

  return (
    <PortalShell user={user}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-extrabold text-brand-950">
              B2B Partner Agreement (MOU) &amp; Certificate
            </h1>
            <p className="mt-0.5 text-xs text-ink-soft">
              {isAdmin
                ? 'Issue tailored B2B Agreements to approved partner agencies, review e-signed returns, and issue verifiable Authorized Representative Certificates.'
                : 'Review and e-sign the B2B Agreement issued by EduExpress HQ, download your stamped PDF copy, and access your verifiable Certificate.'}
            </p>
          </div>
          {activeCert && (
            <a
              href={`/api/b2b/certificate/${activeCert.certificateCode}/pdf`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-navy py-2 text-xs print:hidden"
            >
              <Download className="h-3.5 w-3.5" /> Download Framed Certificate PDF
            </a>
          )}
        </div>

        {feedback && (
          <div className="rounded-xl border border-jade-600/30 bg-jade-50 px-4 py-3 text-xs font-semibold text-jade-700">
            {feedback}
          </div>
        )}
        {errorMsg && (
          <div className="rounded-xl border border-clay-600/30 bg-clay-50 px-4 py-3 text-xs font-semibold text-clay-700">
            {errorMsg}
          </div>
        )}

        {/* Admin Only: Send Agreement Through B2B Portal to Any Approved Agency */}
        {isAdmin && agencies.length > 0 && (
          <form onSubmit={handleAdminSendAgreement} className="card space-y-4 p-5 print:hidden">
            <div className="flex items-center gap-2">
              <Send className="h-4 w-4 text-brand-700" />
              <h2 className="font-display text-sm font-extrabold text-brand-950">
                Send B2B Agreement Through Portal (Approved Agencies Only)
              </h2>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label-text">Select Approved Agency *</label>
                <select
                  required
                  value={targetAgencyId}
                  onChange={(e) => setTargetAgencyId(e.target.value)}
                  className="input-field"
                >
                  {agencies.map((ag) => (
                    <option key={ag.id} value={ag.id}>
                      {ag.name} ({ag.code})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label-text">Commercial Track *</label>
                <input
                  required
                  value={sendTrack}
                  onChange={(e) => setSendTrack(e.target.value)}
                  className="input-field"
                />
              </div>
            </div>
            <B2BDestinationCheckboxPicker
              label="Authorized Destinations for MOU *"
              value={sendMarkets}
              onChange={setSendMarkets}
            />
            <div>
              <label className="label-text">Commercial Schedule / Note for Partner (Optional)</label>
              <input
                value={sendNote}
                onChange={(e) => setSendNote(e.target.value)}
                placeholder="e.g., Master MOU issued with Live Portal Schedule A active."
                className="input-field"
              />
            </div>
            <button type="submit" disabled={sendingAgreement} className="btn-primary py-2 text-xs">
              <Send className="h-3.5 w-3.5" />{' '}
              {sendingAgreement ? 'Sending Agreement…' : 'Send Agreement to Agency Portal'}
            </button>
          </form>
        )}

        {/* Verifiable Certificate of Agentship Showcase */}
        {activeCert && (
          <div className="relative overflow-hidden rounded-2xl border-4 border-[#0f3a5c] bg-[#fcfbf6] p-8 text-center shadow-sm">
            <div className="pointer-events-none absolute inset-2 rounded-xl border border-[#c59b27]/70" />
            <div className="relative">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#c59b27] bg-[#0f3a5c] text-[#f4e4b8]">
                <Award className="h-6 w-6" />
              </div>
              <div className="mt-3 text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#9b7714]">
                EduExpress International · Official B2B Partner Credential
              </div>
              <h2 className="mt-2 font-display text-2xl font-black text-[#071d32] sm:text-3xl">
                {activeCert.certificateTitle || 'Certificate of Agentship'}
              </h2>
              <p className="mt-2 text-xs italic text-ink-soft">This is to proudly certify that</p>
              <div className="mt-1 font-display text-xl font-extrabold text-[#0f3a5c] sm:text-2xl">
                {activeCert.agencyLegalName}
              </div>
              <div className="mt-1 text-xs font-semibold text-ink-soft">
                {[activeCert.city, activeCert.country].filter(Boolean).join(', ')}
              </div>
              <p className="mx-auto mt-3 max-w-2xl text-xs leading-relaxed text-ink-soft">
                is an officially authorized recruitment agent of EduExpress International (eduexpressint.com) for higher-education student counseling, accredited admissions, and student visa coordination across{' '}
                <strong className="text-ink">
                  {activeCert.authorizedDestinations || 'China, Malaysia & Global Destinations'}
                </strong>
                .
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-6 text-xs">
                <div>
                  <span className="text-ink-mute">Certificate ID:</span>{' '}
                  <strong className="font-mono text-[#0f3a5c]">{activeCert.certificateCode}</strong>
                </div>
                <div>
                  <span className="text-ink-mute">Valid Until:</span>{' '}
                  <strong className="text-ink">
                    {new Date(activeCert.validUntil).toLocaleDateString('en-GB', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </strong>
                </div>
                <div>
                  <span className="text-ink-mute">Authorized By:</span>{' '}
                  <strong className="text-ink">Abdullah Al Rakib &amp; Sakib Al Jubaer</strong>
                </div>
              </div>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5 print:hidden">
                <a
                  href={`/api/b2b/certificate/${activeCert.certificateCode}/pdf`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#0f3a5c] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#0a2a44]"
                >
                  <Download className="h-3.5 w-3.5 text-[#f4e4b8]" /> Download Framed PDF (A4 Landscape)
                </a>
                <Link
                  href={`/verify/${activeCert.certificateCode}`}
                  target="_blank"
                  className="inline-flex items-center gap-1.5 rounded-full border border-jade-600/30 bg-jade-50 px-4 py-2 text-xs font-bold text-jade-700 hover:bg-jade-100"
                >
                  <ShieldCheck className="h-3.5 w-3.5" /> Public Verification Page{' '}
                  <ExternalLink className="h-3 w-3" />
                </Link>
              </div>
            </div>
          </div>
        )}

        {/* Agency Signing Form — ONLY shown when EduExpress HQ has sent an agreement (SENT / REVISION_REQUIRED) */}
        {!isAdmin && !loading && openAgreementToSign && (
          <form onSubmit={submitSignedAgreement} className="card space-y-5 border-2 border-brand-600/40 p-6 print:hidden">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileSignature className="h-5 w-5 text-brand-700" />
                <div>
                  <h2 className="font-display text-lg font-bold text-brand-950">
                    Sign Your Issued B2B Agreement ({openAgreementToSign.agreementNo})
                  </h2>
                  <p className="text-xs text-ink-soft">
                    Issued by EduExpress HQ · Track: {openAgreementToSign.serviceTrack || 'Multi-Destination B2B Desk'}
                  </p>
                </div>
              </div>
              <span className={`rounded-full px-3 py-1 text-[10.5px] font-extrabold uppercase ${statusTone(openAgreementToSign.status)}`}>
                {openAgreementToSign.status === 'SENT' ? 'Awaiting Your E-Signature' : 'Revision Requested'}
              </span>
            </div>

            {openAgreementToSign.reviewNote && (
              <div className="rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-xs text-brand-900">
                <strong>Note from EduExpress HQ:</strong> {openAgreementToSign.reviewNote}
              </div>
            )}

            <div className="rounded-xl border border-rule bg-surface-subtle p-4 text-xs text-ink-soft">
              <div className="mb-1.5 font-extrabold uppercase tracking-wider text-brand-700">
                17-Section Institutional MOU Coverage (Included in Signed PDF)
              </div>
              <ul className="space-y-1">
                {CLAUSES.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </div>

            {(() => {
              const sched = parseAgencyCommercialSchedule(
                openAgreementToSign.commercialTermsJson,
                openAgreementToSign.agency.country,
              );
              const embedded = openAgreementToSign.includeCommercialSchedule !== false;
              return (
                <div className="rounded-xl border border-brand-200 bg-white p-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-extrabold uppercase tracking-wider text-brand-800">
                      Schedule A · Commercial Terms ({embedded ? 'Embedded in MOU PDF' : 'Live Portal Schedule A Annex'})
                    </div>
                    <Link href="/portal/pricing" target="_blank" className="font-bold text-brand-700 hover:underline">
                      View Live Portal Pricing →
                    </Link>
                  </div>
                  {embedded && sched.profile === 'BANGLADESH_BDT' ? (
                    <div className="mt-3 grid gap-3 sm:grid-cols-3">
                      <div className="rounded-lg border border-rule bg-surface-subtle p-3">
                        <div className="font-bold text-ink">China JW202 Package</div>
                        <div className="mt-1 font-display text-base font-extrabold text-brand-800">
                          {formatBdt(sched.chinaJw202Bdt)}
                        </div>
                        <div className="mt-1 text-[11px] text-ink-soft">
                          Includes {sched.chinaIncludesAppFeesCount} university app fee, Admission Notice, Scholarship assistance &amp; JW202 Form. Due on JW202 issuance.
                        </div>
                      </div>
                      <div className="rounded-lg border border-brand-200 bg-brand-50/50 p-3">
                        <div className="font-bold text-ink">China Full Package</div>
                        <div className="mt-1 font-display text-base font-extrabold text-brand-800">
                          {formatBdt(sched.chinaFullPackageBdt)}
                        </div>
                        <div className="mt-1 text-[11px] text-ink-soft">
                          Includes {sched.chinaIncludesAppFeesCount} uni app fee, JW202, Visa filing &amp; Embassy fee, BD Medical, Air Ticket &amp; China Airport Pickup. Due after Visa before air ticket.
                        </div>
                      </div>
                      <div className="rounded-lg border border-jade-600/25 bg-jade-50/50 p-3">
                        <div className="font-bold text-ink">Commission &amp; Other Countries</div>
                        <div className="mt-1 text-xs font-extrabold text-jade-700">
                          {sched.commissionShareMinPct}%–{sched.commissionShareMaxPct}% Commission Share
                        </div>
                        <div className="mt-1 text-[11px] text-ink-soft">
                          On commission-based countries (or discussed). Other {formatBdt(sched.otherCountriesB2cBdt)} B2C countries offered to partners at <strong>{formatBdt(sched.otherCountriesPartnerBdt)}</strong>.
                        </div>
                      </div>
                    </div>
                  ) : (
                    <p className="mt-2 text-ink-soft">
                      Country-by-country service charges, commission splits ({sched.commissionShareMinPct}%–{sched.commissionShareMaxPct}%), and negotiated rates are governed dynamically via your authenticated Partner Portal Schedule A (<span className="font-mono">/portal/pricing</span>) without needing to re-sign the Master MOU.
                    </p>
                  )}
                  <p className="mt-2.5 text-[11px] text-ink-mute">
                    Voluntary cancellation penalties (Section 7.4): {formatBdt(sched.cancellationPreAdmissionBdt)} after Pre-Admission · {formatBdt(sched.cancellationJw202Bdt)} after JW202 · {formatBdt(sched.cancellationVisaBdt)} after Visa (waived on Force Majeure).
                  </p>
                </div>
              );
            })()}

            <div className="space-y-3 border-t border-rule pt-4">
              <div className="text-xs font-extrabold uppercase tracking-wider text-brand-700">
                1. Confirm Registered Agency Legal Details
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label-text">Registered Legal Name *</label>
                  <input required value={legalName} onChange={(e) => setLegalName(e.target.value)} className="input-field" />
                </div>
                <div>
                  <label className="label-text">Parent Group / Organization Description (Optional)</label>
                  <input
                    value={partnerDescription}
                    onChange={(e) => setPartnerDescription(e.target.value)}
                    placeholder="e.g., A Sister Concern of ... / Study Abroad Division"
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-text">Owner / Director Name *</label>
                  <input required value={ownerName} onChange={(e) => setOwnerName(e.target.value)} className="input-field" />
                </div>
                <div>
                  <label className="label-text">Primary Point of Contact *</label>
                  <input required value={contactName} onChange={(e) => setContactName(e.target.value)} className="input-field" />
                </div>
                <div>
                  <label className="label-text">Trade License / Reg. Number *</label>
                  <input required value={tradeLicenseNumber} onChange={(e) => setTradeLicenseNumber(e.target.value)} className="input-field" />
                </div>
                <div className="sm:col-span-2">
                  <label className="label-text">Registered Office Address *</label>
                  <input required value={address} onChange={(e) => setAddress(e.target.value)} className="input-field" />
                </div>
              </div>
            </div>

            <div className="space-y-3 border-t border-rule pt-4">
              <div className="text-xs font-extrabold uppercase tracking-wider text-brand-700">
                2. Target Destinations &amp; Annual Recruitment Goal
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label-text">Target Destinations / Source Markets *</label>
                  <input required value={recruitmentCountries} onChange={(e) => setRecruitmentCountries(e.target.value)} className="input-field" />
                </div>
                <div>
                  <label className="label-text">Annual Recruitment Goal (Students)</label>
                  <input type="number" value={annualGoal} onChange={(e) => setAnnualGoal(e.target.value)} className="input-field" />
                </div>
                <div className="sm:col-span-2">
                  <label className="label-text">Preferred China Package Selection</label>
                  <select
                    value={selectedPackage}
                    onChange={(e) => setSelectedPackage(e.target.value as SelectedChinaPackage)}
                    className="input-field"
                  >
                    <option value="FLEXIBLE_PER_STUDENT">
                      Flexible Per-Student Selection (Choose JW202 50,000 BDT or Full 1,00,000 BDT per file)
                    </option>
                    <option value="JW202_PACKAGE">China JW202 Package — 50,000 BDT (incl. 1 uni app fee)</option>
                    <option value="FULL_PACKAGE">China Full Package — 1,00,000 BDT (incl. 1 uni app fee)</option>
                    <option value="LIVE_PORTAL_ANNEX">Governed by Live Portal Schedule A</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="space-y-3 border-t border-rule pt-4">
              <div className="text-xs font-extrabold uppercase tracking-wider text-brand-700">
                3. Settlement Bank Account &amp; Handwritten E-Signature
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label-text">Payout Method *</label>
                  <select
                    value={payoutMethod}
                    onChange={(e) => setPayoutMethod(e.target.value as 'SEPA' | 'SWIFT' | 'WISE' | 'LOCAL_BANK')}
                    className="input-field"
                  >
                    <option value="SWIFT">SWIFT</option>
                    <option value="LOCAL_BANK">Local Bank Transfer</option>
                    <option value="WISE">Wise</option>
                    <option value="SEPA">SEPA</option>
                  </select>
                </div>
                <div>
                  <label className="label-text">Account Holder Name *</label>
                  <input required value={bankAccountName} onChange={(e) => setBankAccountName(e.target.value)} className="input-field" />
                </div>
                <div>
                  <label className="label-text">Account Number / IBAN *</label>
                  <input required value={bankAccountNumber} onChange={(e) => setBankAccountNumber(e.target.value)} className="input-field" />
                </div>
                <div>
                  <label className="label-text">Bank Name *</label>
                  <input required value={bankName} onChange={(e) => setBankName(e.target.value)} className="input-field" />
                </div>
                <div>
                  <label className="label-text">SWIFT / Routing Code *</label>
                  <input required value={swiftCode} onChange={(e) => setSwiftCode(e.target.value)} className="input-field" />
                </div>
                <div>
                  <label className="label-text">Signatory Title / Designation *</label>
                  <input required value={signatoryTitle} onChange={(e) => setSignatoryTitle(e.target.value)} className="input-field" />
                </div>
                <div className="sm:col-span-2">
                  <label className="label-text">Type Full Legal Name to E-Sign *</label>
                  <input
                    required
                    value={signedByName}
                    onChange={(e) => setSignedByName(e.target.value)}
                    placeholder="Authorized signatory full name"
                    className="input-field"
                  />
                </div>
              </div>

              <SignaturePad signerName={signedByName} onChange={setSignatureDataUrl} />

              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-rule bg-surface-subtle p-3.5 text-xs text-ink-soft">
                <input
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={(e) => setAcceptedTerms(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 rounded accent-brand-800"
                />
                <span>
                  I confirm I am legally authorized to sign on behalf of <strong>{legalName || 'our agency'}</strong> and agree to EduExpress International&apos;s written non-poaching, ClearCost™ fee separation, and academic-only terms.
                </span>
              </label>
            </div>

            <button type="submit" className="btn-navy py-3 text-xs">
              <FileSignature className="h-4 w-4" /> Sign &amp; Return Agreement ({openAgreementToSign.agreementNo})
            </button>
          </form>
        )}

        {/* Waiting state if HQ has not yet dispatched an agreement to this agency */}
        {!isAdmin && !loading && !openAgreementToSign && agreements.length === 0 && (
          <div className="card p-6 text-center print:hidden">
            <Clock3 className="mx-auto h-9 w-9 text-brand-700" />
            <h2 className="mt-3 font-display text-base font-extrabold text-brand-950">
              Agreement Pending Dispatch from EduExpress HQ
            </h2>
            <p className="mx-auto mt-1.5 max-w-lg text-xs leading-relaxed text-ink-soft">
              EduExpress International issues your tailored B2B Cooperation Agreement &amp; commercial schedule directly into this section once your agency scope is finalized. You will be notified as soon as it is ready to e-sign.
            </p>
            <div className="mt-4">
              <a
                href={`https://wa.me/${B2B_WHATSAPP_DIGITS}?text=${encodeURIComponent(
                  `Hello EduExpress B2B Desk, please send our B2B Agreement inside our Partner Portal (${user.agencyCode || user.email}).`,
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-wa py-2 text-xs"
              >
                <MessageCircle className="h-3.5 w-3.5" /> Request Agreement Dispatch on WhatsApp ({B2B_WHATSAPP_DISPLAY})
              </a>
            </div>
          </div>
        )}

        {/* Agreement History & Ops Approval */}
        {agreements.length > 0 && (
          <div className="card overflow-hidden print:hidden">
            <div className="border-b border-rule px-5 py-3.5">
              <h2 className="font-display text-sm font-bold text-ink">
                {isAdmin ? 'All Partner Agreements' : 'Your Agreement History'}
              </h2>
            </div>
            <div className="divide-y divide-rule">
              {agreements.map((ag) => (
                <div
                  key={ag.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-xs"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-brand-700">{ag.agreementNo}</span>
                      <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${statusTone(ag.status)}`}>
                        {ag.status === 'SENT' ? 'Sent · Awaiting Partner Sign' : ag.status}
                      </span>
                      {ag.signedAt && (
                        <span className="text-[10.5px] text-ink-mute">
                          Signed {new Date(ag.signedAt).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                    <div className="mt-1 font-bold text-ink">
                      {ag.legalName} ({ag.agency.code})
                      {ag.signedByName ? ` — Signed by ${ag.signedByName}` : ' — Awaiting partner signature'}
                    </div>
                    <div className="text-[11px] text-ink-soft">
                      Track: {ag.serviceTrack || 'Multi-Destination'} · Markets: {ag.recruitmentCountries}
                      {ag.tradeLicenseNumber ? ` · License: ${ag.tradeLicenseNumber}` : ''}
                    </div>
                    <div className="text-[11px] text-ink-mute">{ag.bankSnapshot}</div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={`/api/portal/agreement/${ag.id}/pdf`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-outline py-1.5 text-xs"
                    >
                      <Download className="h-3.5 w-3.5" /> {ag.signedAt ? 'Signed PDF' : 'Draft PDF'}
                    </a>
                    {isAdmin && ag.status === 'SUBMITTED' && (
                      <>
                        <button
                          type="button"
                          onClick={() => void decideAgreement(ag.id, 'APPROVED')}
                          className="btn-primary py-1.5 text-xs"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Approve &amp; Issue Certificate
                        </button>
                        <button
                          type="button"
                          onClick={() => void decideAgreement(ag.id, 'REVISION_REQUIRED')}
                          className="btn-outline py-1.5 text-xs"
                        >
                          Request Revision
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </PortalShell>
  );
}
