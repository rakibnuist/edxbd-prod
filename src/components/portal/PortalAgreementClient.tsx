'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Award,
  CheckCircle2,
  Download,
  ExternalLink,
  FileSignature,
  Printer,
  ShieldCheck,
} from 'lucide-react';
import type { SessionUser } from '@/lib/b2b-portal/auth';
import { PortalShell } from '@/components/portal/PortalShell';
import { SignaturePad } from '@/components/b2b/SignaturePad';

interface AgreementRow {
  id: string;
  agreementNo: string;
  legalName: string;
  ownerName: string;
  contactName: string;
  address: string;
  recruitmentCountries: string;
  tradeLicenseNumber: string | null;
  bankSnapshot: string;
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
  agencyLegalName: string;
  country: string;
  validFrom: string;
  validUntil: string;
  status: string;
  issuedByName: string;
}

const CLAUSES = [
  '1. Strictly academic higher-education counseling & admissions coordination (zero job/work/tourist visas).',
  '2. Written Non-Poaching Covenant: every partner student file remains 100% attributed to your agency ID.',
  '3. Dual-Track Settlement & ClearCost™ separation of official university/EMGS/embassy fees vs. consultancy charges.',
  '4. 24–48h pre-submission audit, timestamped university portal proof, and honest outcome boundaries.',
];

export function PortalAgreementClient({ user }: { user: SessionUser }) {
  const isAdmin = user.role === 'SUPER_ADMIN' || user.role === 'OPS_ADMIN';
  const [loading, setLoading] = useState(true);
  const [agreements, setAgreements] = useState<AgreementRow[]>([]);
  const [certificates, setCertificates] = useState<CertRow[]>([]);
  const [feedback, setFeedback] = useState('');

  const [legalName, setLegalName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [contactName, setContactName] = useState(user.fullName);
  const [address, setAddress] = useState('');
  const [recruitmentCountries, setRecruitmentCountries] = useState('China, Malaysia, Global');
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

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/portal/agreement');
      if (!res.ok) return;
      const d = await res.json();
      setAgreements(d.agreements || []);
      setCertificates(d.certificates || []);
      if (d.agency) {
        setLegalName((prev) => prev || d.agency.name || '');
        setOwnerName((prev) => prev || d.agency.ownerName || '');
        setAddress((prev) => prev || d.agency.address || '');
        setTradeLicenseNumber((prev) => prev || d.agency.registrationNumber || '');
        setBankAccountName((prev) => prev || d.agency.bankAccountName || '');
        setBankAccountNumber((prev) => prev || d.agency.bankAccountNumber || '');
        setBankName((prev) => prev || d.agency.bankName || '');
        setSwiftCode((prev) => prev || d.agency.swiftCode || '');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/portal/agreement')
      .then((res) => (res.ok ? res.json() : null))
      .then((d) => {
        if (!active || !d) return;
        setAgreements(d.agreements || []);
        setCertificates(d.certificates || []);
        if (d.agency) {
          setLegalName((prev) => prev || d.agency.name || '');
          setOwnerName((prev) => prev || d.agency.ownerName || '');
          setAddress((prev) => prev || d.agency.address || '');
          setTradeLicenseNumber((prev) => prev || d.agency.registrationNumber || '');
          setBankAccountName((prev) => prev || d.agency.bankAccountName || '');
          setBankAccountNumber((prev) => prev || d.agency.bankAccountNumber || '');
          setBankName((prev) => prev || d.agency.bankName || '');
          setSwiftCode((prev) => prev || d.agency.swiftCode || '');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const submitAgreement = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback('');
    const res = await fetch('/api/portal/agreement', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        legalName,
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
      setFeedback(data.error || 'Could not submit agreement');
      return;
    }
    setFeedback(`Agreement ${data.agreement.agreementNo} e-signed & submitted for EduExpress HQ approval.`);
    await load();
  };

  const decideAgreement = async (id: string, status: 'APPROVED' | 'REVISION_REQUIRED') => {
    const res = await fetch(`/api/portal/admin/agreements/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      setFeedback(
        status === 'APPROVED'
          ? 'Agreement approved and Authorized Representative Certificate issued!'
          : 'Agreement marked for revision.',
      );
      await load();
    }
  };

  const activeCert = certificates.find((c) => c.status === 'ACTIVE');

  return (
    <PortalShell user={user}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-extrabold text-brand-950">
              Online Partner Agreement (MOU) &amp; Certificate
            </h1>
            <p className="mt-0.5 text-xs text-ink-soft">
              E-sign your digital B2B Recruitment Agreement with handwritten signature, download the stamped PDF, and unlock your verifiable Authorized Representative Certificate.
            </p>
          </div>
          {activeCert && (
            <button
              type="button"
              onClick={() => window.print()}
              className="btn-navy py-2 text-xs print:hidden"
            >
              <Printer className="h-3.5 w-3.5" /> Print Official Certificate
            </button>
          )}
        </div>

        {feedback && (
          <div className="rounded-xl border border-jade-600/30 bg-jade-50 px-4 py-3 text-xs font-semibold text-jade-700">
            {feedback}
          </div>
        )}

        {/* Verifiable Certificate Showcase */}
        {activeCert && (
          <div className="card border-2 border-brand-700 bg-gradient-to-br from-white via-brand-50/30 to-white p-8 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-brand-700 text-white">
              <Award className="h-6 w-6" />
            </div>
            <div className="mt-3 text-xs font-bold uppercase tracking-[0.2em] text-brand-700">
              EduExpress International · Official B2B Partner Network
            </div>
            <h2 className="mt-2 font-display text-2xl font-extrabold text-brand-950">
              Certificate of Authorized Representation
            </h2>
            <p className="mt-2 text-xs text-ink-soft">This certifies that</p>
            <div className="mt-1 font-display text-xl font-extrabold text-brand-800">
              {activeCert.agencyLegalName} ({activeCert.country})
            </div>
            <p className="mx-auto mt-2 max-w-xl text-xs leading-relaxed text-ink-soft">
              is an officially authorized recruitment partner of EduExpress International (eduexpressint.com) for higher-education student counseling and admissions coordination under written B2B terms.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-6 text-xs">
              <div>
                <span className="text-ink-mute">Certificate ID:</span>{' '}
                <strong className="font-mono text-brand-800">{activeCert.certificateCode}</strong>
              </div>
              <div>
                <span className="text-ink-mute">Valid Until:</span>{' '}
                <strong className="text-ink">
                  {new Date(activeCert.validUntil).toLocaleDateString()}
                </strong>
              </div>
              <div>
                <span className="text-ink-mute">Issued By:</span>{' '}
                <strong className="text-ink">{activeCert.issuedByName}</strong>
              </div>
            </div>
            <div className="mt-4 print:hidden">
              <Link
                href={`/verify/${activeCert.certificateCode}`}
                target="_blank"
                className="inline-flex items-center gap-1.5 rounded-full border border-jade-600/30 bg-jade-50 px-3.5 py-1.5 text-xs font-bold text-jade-700 hover:bg-jade-100"
              >
                <ShieldCheck className="h-3.5 w-3.5" /> Public Verification Page{' '}
                <ExternalLink className="h-3 w-3" />
              </Link>
            </div>
          </div>
        )}

        {/* Agreement History & Ops Approval */}
        {agreements.length > 0 && (
          <div className="card overflow-hidden print:hidden">
            <div className="border-b border-rule px-5 py-3.5">
              <h2 className="font-display text-sm font-bold text-ink">Signed &amp; Submitted Agreements</h2>
            </div>
            <div className="divide-y divide-rule">
              {agreements.map((ag) => (
                <div
                  key={ag.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-brand-700">{ag.agreementNo}</span>
                      <span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-[10px] font-bold uppercase">
                        {ag.status}
                      </span>
                      {ag.signedAt && (
                        <span className="text-[10.5px] text-ink-mute">
                          Signed {new Date(ag.signedAt).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                    <div className="mt-1 font-bold text-ink">
                      {ag.legalName} — Signed by {ag.signedByName}
                      {ag.signatoryTitle ? ` (${ag.signatoryTitle})` : ''}
                    </div>
                    <div className="text-[11px] text-ink-soft">
                      License: {ag.tradeLicenseNumber} · Markets: {ag.recruitmentCountries}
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
                      <Download className="h-3.5 w-3.5" /> Signed PDF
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

        {/* 3-Step Agreement Generator Form with Handwritten Signature Pad (for Agencies) */}
        {!isAdmin && !loading && (
          <form onSubmit={submitAgreement} className="card space-y-5 p-6 print:hidden">
            <div className="flex items-center gap-2">
              <FileSignature className="h-5 w-5 text-brand-700" />
              <h2 className="font-display text-lg font-bold text-brand-950">
                Execute B2B Partner Agreement (Version 2027.1)
              </h2>
            </div>

            <div className="rounded-xl border border-rule bg-surface-subtle p-4 text-xs text-ink-soft">
              <div className="mb-1.5 font-extrabold uppercase tracking-wider text-brand-700">
                Key Binding Clauses Included in Signed PDF
              </div>
              <ul className="space-y-1">
                {CLAUSES.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </div>

            <div className="space-y-3 border-t border-rule pt-4">
              <div className="text-xs font-extrabold uppercase tracking-wider text-brand-700">
                1. Registered Agency Legal Details
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label-text">Registered Legal Name *</label>
                  <input
                    required
                    value={legalName}
                    onChange={(e) => setLegalName(e.target.value)}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-text">Owner / Director Name *</label>
                  <input
                    required
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-text">Primary Point of Contact *</label>
                  <input
                    required
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-text">Trade License / Reg. Number *</label>
                  <input
                    required
                    value={tradeLicenseNumber}
                    onChange={(e) => setTradeLicenseNumber(e.target.value)}
                    className="input-field"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="label-text">Registered Office Address *</label>
                  <input
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="input-field"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-3 border-t border-rule pt-4">
              <div className="text-xs font-extrabold uppercase tracking-wider text-brand-700">
                2. Recruitment Markets &amp; Annual Target
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label-text">Target Destinations / Source Markets *</label>
                  <input
                    required
                    value={recruitmentCountries}
                    onChange={(e) => setRecruitmentCountries(e.target.value)}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-text">Annual Recruitment Goal (Students)</label>
                  <input
                    type="number"
                    value={annualGoal}
                    onChange={(e) => setAnnualGoal(e.target.value)}
                    className="input-field"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-3 border-t border-rule pt-4">
              <div className="text-xs font-extrabold uppercase tracking-wider text-brand-700">
                3. Payout Bank Account &amp; Handwritten E-Signature
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label-text">Payout Method *</label>
                  <select
                    value={payoutMethod}
                    onChange={(e) =>
                      setPayoutMethod(e.target.value as 'SEPA' | 'SWIFT' | 'WISE' | 'LOCAL_BANK')
                    }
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
                  <input
                    required
                    value={bankAccountName}
                    onChange={(e) => setBankAccountName(e.target.value)}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-text">Account Number / IBAN *</label>
                  <input
                    required
                    value={bankAccountNumber}
                    onChange={(e) => setBankAccountNumber(e.target.value)}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-text">Bank Name *</label>
                  <input
                    required
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-text">SWIFT / Routing Code *</label>
                  <input
                    required
                    value={swiftCode}
                    onChange={(e) => setSwiftCode(e.target.value)}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-text">Signatory Title / Designation *</label>
                  <input
                    required
                    value={signatoryTitle}
                    onChange={(e) => setSignatoryTitle(e.target.value)}
                    className="input-field"
                  />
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
            </div>

            <button type="submit" className="btn-navy py-3 text-xs">
              <FileSignature className="h-4 w-4" /> Sign &amp; Submit Partner Agreement
            </button>
          </form>
        )}
      </div>
    </PortalShell>
  );
}
