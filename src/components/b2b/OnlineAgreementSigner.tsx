'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSignature,
  Loader2,
  Lock,
  MessageCircle,
  ShieldCheck,
} from 'lucide-react';
import { SignaturePad } from '@/components/b2b/SignaturePad';
import { B2B_WHATSAPP_DISPLAY } from '@/lib/b2b-portal/constants';

const MOU_CLAUSES_PREVIEW = [
  {
    title: '1. Academic Higher-Education Scope Only',
    body: 'Covers Language, Foundation, Diploma, Bachelor, Master, PhD, and MBBS admissions & student visa readiness across EduExpress destinations. Strictly NO work permits, job visas, tourist visas, or employment placement.',
  },
  {
    title: '2. Strict Non-Poaching & Exclusive Student Attribution',
    body: 'Every student file submitted under your agency code stays 100% attributed to your agency. EduExpress covenants never to independently solicit, contact, or reassign partner-referred students without written director consent.',
  },
  {
    title: '3. Dual-Track Settlement & ClearCost™ Fee Separation',
    body: 'China tracks operate on transparent CNY official fees + bilateral wholesale B2B desk charges; Malaysia & multi-destination commissionable tracks pay written per-enrollment commissions upon verified enrollment. Official university/EMGS/embassy charges stay strictly separated from consultancy charges.',
  },
  {
    title: '4. 24–48h Pre-Audit & Timestamped Portal Tracking',
    body: 'EduExpress audits complete files within 24–48 business hours and posts submission proofs, offer letters, JW201/JW202, and EMGS eVAL updates in eduexpressint.com/portal. Partner warrants all submitted student documents are authentic.',
  },
  {
    title: '5. Confidentiality & Honest Outcome Boundaries',
    body: 'Student passports, transcripts, and solvency records remain strictly confidential. Both parties confirm that final admission, scholarship, and visa decisions rest solely with universities and official embassies.',
  },
];

const SERVICE_TRACK_OPTIONS = [
  'China & Malaysia Multi-Destination Desk',
  'China Admissions & Scholarship Desk (CNY)',
  'Malaysia EMGS & Campus Processing (MYR)',
  'UK & Europe Co-Placement Desk',
  'Institutional / School Cooperation',
];

export default function OnlineAgreementSigner() {
  const [legalName, setLegalName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [contactName, setContactName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [country, setCountry] = useState('Bangladesh');
  const [address, setAddress] = useState('');
  const [tradeLicenseNumber, setTradeLicenseNumber] = useState('');
  const [website, setWebsite] = useState('');
  const [serviceTrack, setServiceTrack] = useState(SERVICE_TRACK_OPTIONS[0]);
  const [recruitmentCountries, setRecruitmentCountries] = useState('China, Malaysia');
  const [annualGoal, setAnnualGoal] = useState('25');

  const [payoutMethod, setPayoutMethod] = useState<'DEFER' | 'SWIFT' | 'WISE' | 'SEPA' | 'LOCAL_BANK'>('DEFER');
  const [bankAccountName, setBankAccountName] = useState('');
  const [bankAccountNumber, setBankAccountNumber] = useState('');
  const [bankName, setBankName] = useState('');
  const [swiftCode, setSwiftCode] = useState('');

  const [signedByName, setSignedByName] = useState('');
  const [signatoryTitle, setSignatoryTitle] = useState('Managing Director / Authorized Signatory');
  const [signatureDataUrl, setSignatureDataUrl] = useState<string | null>(null);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [companyWebsite, setCompanyWebsite] = useState(''); // honeypot

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{
    agreementNo: string;
    agencyCode: string;
    signedAt: string;
    pdfUrl: string;
    whatsappConfirmUrl: string;
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!acceptedTerms) {
      setError('Please check the confirmation box to accept the B2B Agreement terms.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/b2b/agreement', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyWebsite,
          legalName,
          ownerName,
          contactName: contactName || ownerName,
          email,
          phone,
          city,
          country,
          address,
          tradeLicenseNumber,
          website,
          serviceTrack,
          recruitmentCountries,
          annualGoal: Number(annualGoal || 25),
          payoutMethod,
          bankAccountName,
          bankAccountNumber,
          bankName,
          swiftCode,
          signedByName,
          signatoryTitle,
          signatureDataUrl,
          acceptedTerms,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not sign agreement. Please check all required fields.');
        return;
      }
      setResult(data);
    } catch {
      setError('Network error while executing agreement. Please retry or message our B2B WhatsApp desk.');
    } finally {
      setSubmitting(false);
    }
  };

  if (result) {
    return (
      <div className="mx-auto max-w-2xl rounded-[26px] border border-emerald-200 bg-white p-7 shadow-[0_24px_60px_-28px_rgba(7,28,46,0.22)] sm:p-10">
        <div className="flex items-center gap-3">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-emerald-100 text-emerald-700">
            <CheckCircle2 size={26} aria-hidden="true" />
          </span>
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-700">
              Agreement Electronically Signed &amp; Logged
            </p>
            <h2 className="font-display text-2xl font-black text-petrol-900">
              MOU Reference: <span className="font-mono">{result.agreementNo}</span>
            </h2>
          </div>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-slate-600">
          Thank you, <strong className="text-petrol-900">{signedByName}</strong>. Your signed B2B Cooperation &amp; Non-Poaching Agreement for{' '}
          <strong className="text-petrol-900">{legalName}</strong> (Agency Code{' '}
          <span className="font-mono font-bold text-petrol-800">{result.agencyCode}</span>) has been timestamped on{' '}
          <strong>{new Date(result.signedAt).toUTCString()}</strong> and routed to EduExpress HQ for countersignature &amp; Partner Portal activation (SLA: 1–2 working days).
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          <a
            href={result.pdfUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-petrol-800 px-5 text-sm font-extrabold text-white shadow-sm transition hover:bg-petrol-700"
          >
            <Download size={16} aria-hidden="true" /> Download Signed MOU (PDF)
          </a>

          <a
            href={result.whatsappConfirmUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-[#0b7a53] px-5 text-sm font-bold text-white shadow-sm transition hover:bg-[#096845]"
          >
            <MessageCircle size={16} aria-hidden="true" /> Fast-Track on WhatsApp ({B2B_WHATSAPP_DISPLAY})
          </a>

          <Link
            href="/portal/login"
            className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-petrol-900 transition hover:border-petrol-700"
          >
            Partner Portal Login
          </Link>
        </div>

        <p className="mt-5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
          Once EduExpress HQ approves your agreement inside the Partner Desk, your official{' '}
          <strong>Certificate of Authorized Representation</strong> becomes publicly verifiable at{' '}
          <span className="font-mono text-petrol-800">eduexpressint.com/verify/&lt;cert-code&gt;</span> and your Partner Portal account is activated.
        </p>
      </div>
    );
  }

  return (
    <div className="grid items-start gap-7 lg:grid-cols-[0.95fr_1.05fr]">
      {/* LEFT: Live Auto-Populating Legal MOU Preview */}
      <div className="rounded-[24px] border border-slate-200 bg-white p-6 shadow-sm lg:sticky lg:top-[124px]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-2">
            <span className="grid size-9 place-items-center rounded-xl bg-petrol-800 text-lime">
              <FileSignature size={17} aria-hidden="true" />
            </span>
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-petrol-600">
                Live Contract Preview · Version 2027.1
              </p>
              <h2 className="font-display text-base font-black text-petrol-900">
                B2B Cooperation &amp; Non-Poaching MOU
              </h2>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800">
            <Lock size={11} aria-hidden="true" /> Legally Audited
          </span>
        </div>

        {/* Live Parties Snapshot */}
        <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 text-xs">
          <p className="font-extrabold uppercase tracking-wider text-petrol-700">Parties to this Agreement</p>
          <div className="mt-2 space-y-1.5 text-slate-700">
            <p>
              <strong>Party A:</strong> EduExpress International, Evergreen Latif, House 12/1, Road 4/A, Dhanmondi, Dhaka 1209 (B2B WhatsApp {B2B_WHATSAPP_DISPLAY}).
            </p>
            <p>
              <strong>Party B (Partner):</strong>{' '}
              <span className="font-bold text-petrol-900">{legalName || '[Your Registered Agency Name]'}</span>
              {tradeLicenseNumber ? ` · Reg/License: ${tradeLicenseNumber}` : ''}
              {city || country ? ` · ${[city, country].filter(Boolean).join(', ')}` : ''}
            </p>
            <p>
              <strong>Director / Signatory:</strong>{' '}
              <span className="font-semibold text-petrol-900">{signedByName || ownerName || '[Authorized Signatory]'}</span>
              {signatoryTitle ? ` (${signatoryTitle})` : ''}
            </p>
            <p>
              <strong>Track &amp; Markets:</strong> {serviceTrack} · {recruitmentCountries || 'Global'}
            </p>
          </div>
        </div>

        {/* Scrollable Clauses */}
        <div className="mt-4 max-h-[380px] space-y-3.5 overflow-y-auto pr-1 text-xs leading-relaxed text-slate-600">
          {MOU_CLAUSES_PREVIEW.map((clause) => (
            <div key={clause.title} className="rounded-xl border border-slate-100 bg-slate-50/50 p-3.5">
              <p className="font-bold text-petrol-900">{clause.title}</p>
              <p className="mt-1">{clause.body}</p>
            </div>
          ))}
        </div>

        <div className="mt-4 flex items-center gap-2 rounded-xl border border-petrol-600/15 bg-[#eef5fb] px-3.5 py-2.5 text-[11.5px] font-semibold text-petrol-800">
          <ShieldCheck size={15} className="shrink-0 text-emerald-700" aria-hidden="true" />
          <span>
            Upon signing, an itemized PDF copy embedding your signature, UTC timestamp, and IP audit trail is generated immediately.
          </span>
        </div>
      </div>

      {/* RIGHT: Interactive Signing Form + Canvas Pad */}
      <form
        onSubmit={handleSubmit}
        className="space-y-6 rounded-[24px] border border-slate-200 bg-white p-6 shadow-[0_24px_60px_-30px_rgba(7,28,46,0.2)] sm:p-7"
      >
        {/* Honeypot */}
        <input
          type="text"
          name="companyWebsite"
          value={companyWebsite}
          onChange={(e) => setCompanyWebsite(e.target.value)}
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          className="hidden"
        />

        {/* Step 1: Agency Legal Profile */}
        <div className="space-y-3.5">
          <div className="flex items-center gap-2">
            <span className="grid size-6 place-items-center rounded-full bg-petrol-800 text-xs font-extrabold text-lime">
              1
            </span>
            <h3 className="font-display text-sm font-black uppercase tracking-wider text-petrol-900">
              Agency Legal &amp; Contact Details
            </h3>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Registered Agency Legal Name *</label>
              <input
                required
                value={legalName}
                onChange={(e) => setLegalName(e.target.value)}
                placeholder="e.g., Horizon Study Abroad Ltd."
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-petrol-900 outline-none focus:border-petrol-700 focus:ring-2 focus:ring-petrol-700/15"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Trade License / Reg. Number *</label>
              <input
                required
                value={tradeLicenseNumber}
                onChange={(e) => setTradeLicenseNumber(e.target.value)}
                placeholder="e.g., TRAD/DSCC/2026-8841"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-petrol-900 outline-none focus:border-petrol-700 focus:ring-2 focus:ring-petrol-700/15"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Owner / Managing Director *</label>
              <input
                required
                value={ownerName}
                onChange={(e) => {
                  setOwnerName(e.target.value);
                  if (!signedByName) setSignedByName(e.target.value);
                  if (!contactName) setContactName(e.target.value);
                }}
                placeholder="Full legal name"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-petrol-900 outline-none focus:border-petrol-700 focus:ring-2 focus:ring-petrol-700/15"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Primary Coordinator Name *</label>
              <input
                required
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder="Day-to-day B2B contact"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-petrol-900 outline-none focus:border-petrol-700 focus:ring-2 focus:ring-petrol-700/15"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Official Work Email *</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="director@youragency.com"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-petrol-900 outline-none focus:border-petrol-700 focus:ring-2 focus:ring-petrol-700/15"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">WhatsApp / Phone Number *</label>
              <input
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+880 1XXX-XXXXXX or +86 ..."
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-petrol-900 outline-none focus:border-petrol-700 focus:ring-2 focus:ring-petrol-700/15"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">City *</label>
              <input
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="e.g., Dhaka / Chattogram / Kuala Lumpur"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-petrol-900 outline-none focus:border-petrol-700 focus:ring-2 focus:ring-petrol-700/15"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Country *</label>
              <input
                required
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-petrol-900 outline-none focus:border-petrol-700 focus:ring-2 focus:ring-petrol-700/15"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-bold text-slate-700">Registered Office Address *</label>
              <input
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Street, building, floor, postal code"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-petrol-900 outline-none focus:border-petrol-700 focus:ring-2 focus:ring-petrol-700/15"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Website (Optional)</label>
              <input
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://youragency.com"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-petrol-900 outline-none focus:border-petrol-700 focus:ring-2 focus:ring-petrol-700/15"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Annual Student Goal</label>
              <input
                type="number"
                min={1}
                max={10000}
                value={annualGoal}
                onChange={(e) => setAnnualGoal(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-petrol-900 outline-none focus:border-petrol-700 focus:ring-2 focus:ring-petrol-700/15"
              />
            </div>
          </div>
        </div>

        {/* Step 2: Cooperation Track & Optional Bank Details */}
        <div className="space-y-3.5 border-t border-slate-200 pt-5">
          <div className="flex items-center gap-2">
            <span className="grid size-6 place-items-center rounded-full bg-petrol-800 text-xs font-extrabold text-lime">
              2
            </span>
            <h3 className="font-display text-sm font-black uppercase tracking-wider text-petrol-900">
              Destination Scope &amp; Settlement Profile
            </h3>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Primary B2B Service Track *</label>
              <select
                value={serviceTrack}
                onChange={(e) => setServiceTrack(e.target.value)}
                className="ed-select w-full rounded-xl border border-slate-300 bg-white py-[11px] pl-3.5 pr-9 text-sm font-medium leading-[20px] text-petrol-900 outline-none focus:border-petrol-700"
              >
                {SERVICE_TRACK_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Target Destinations *</label>
              <input
                required
                value={recruitmentCountries}
                onChange={(e) => setRecruitmentCountries(e.target.value)}
                placeholder="e.g., China, Malaysia, UK, Hungary"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-petrol-900 outline-none focus:border-petrol-700 focus:ring-2 focus:ring-petrol-700/15"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Commission / Settlement Payout Method
              </label>
              <select
                value={payoutMethod}
                onChange={(e) =>
                  setPayoutMethod(e.target.value as 'DEFER' | 'SWIFT' | 'WISE' | 'SEPA' | 'LOCAL_BANK')
                }
                className="ed-select w-full rounded-xl border border-slate-300 bg-white py-[11px] pl-3.5 pr-9 text-sm font-medium leading-[20px] text-petrol-900 outline-none focus:border-petrol-700"
              >
                <option value="DEFER">Add bank details later inside the Partner Portal</option>
                <option value="LOCAL_BANK">Local Bank Transfer (Bangladesh / China / Malaysia)</option>
                <option value="SWIFT">International SWIFT Wire</option>
                <option value="WISE">Wise Business</option>
                <option value="SEPA">SEPA (Europe)</option>
              </select>
            </div>

            {payoutMethod !== 'DEFER' && (
              <>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Account Holder Name</label>
                  <input
                    value={bankAccountName}
                    onChange={(e) => setBankAccountName(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-petrol-900 outline-none focus:border-petrol-700"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Bank Name</label>
                  <input
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-petrol-900 outline-none focus:border-petrol-700"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Account Number / IBAN</label>
                  <input
                    value={bankAccountNumber}
                    onChange={(e) => setBankAccountNumber(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-petrol-900 outline-none focus:border-petrol-700"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">SWIFT / Routing Code</label>
                  <input
                    value={swiftCode}
                    onChange={(e) => setSwiftCode(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-petrol-900 outline-none focus:border-petrol-700"
                  />
                </div>
              </>
            )}
          </div>
        </div>

        {/* Step 3: Electronic Signature Execution */}
        <div className="space-y-3.5 border-t border-slate-200 pt-5">
          <div className="flex items-center gap-2">
            <span className="grid size-6 place-items-center rounded-full bg-petrol-800 text-xs font-extrabold text-lime">
              3
            </span>
            <h3 className="font-display text-sm font-black uppercase tracking-wider text-petrol-900">
              Sign Online &amp; Execute Agreement
            </h3>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Authorized Signatory Full Name *</label>
              <input
                required
                value={signedByName}
                onChange={(e) => setSignedByName(e.target.value)}
                placeholder="Type your full legal name"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-petrol-900 outline-none focus:border-petrol-700 focus:ring-2 focus:ring-petrol-700/15"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Title / Designation *</label>
              <input
                required
                value={signatoryTitle}
                onChange={(e) => setSignatoryTitle(e.target.value)}
                placeholder="e.g., Founder / Managing Director"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-petrol-900 outline-none focus:border-petrol-700 focus:ring-2 focus:ring-petrol-700/15"
              />
            </div>
          </div>

          <SignaturePad signerName={signedByName} onChange={setSignatureDataUrl} />

          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs leading-relaxed text-slate-700">
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
              className="mt-0.5 size-4 shrink-0 rounded border-slate-300 accent-petrol-800"
            />
            <span>
              I confirm that I am legally authorized to sign on behalf of{' '}
              <strong>{legalName || 'this agency'}</strong>, agree to EduExpress International&apos;s written non-poaching, ClearCost™ fee separation, and academic-only boundaries, and accept electronic execution with timestamp &amp; IP logging.
            </span>
          </label>
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
            <AlertCircle size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0b2b45] to-[#175180] px-6 text-sm font-extrabold text-white shadow-lg shadow-petrol-900/20 transition hover:from-[#0f3a5c] hover:to-[#1d6399] disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 size={16} className="animate-spin" aria-hidden="true" /> Executing Agreement…
              </>
            ) : (
              <>
                <FileSignature size={16} aria-hidden="true" /> Sign &amp; Execute B2B MOU Online
              </>
            )}
          </button>

          <p className="text-[11.5px] text-slate-500">
            Questions before signing?{' '}
            <a
              href="https://wa.me/8618550629808?text=Hello%20EduExpress%20B2B%20Desk%2C%20I%20have%20a%20question%20about%20the%20online%20B2B%20Partner%20MOU."
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-emerald-700 hover:underline"
            >
              WhatsApp {B2B_WHATSAPP_DISPLAY}
            </a>
          </p>
        </div>
      </form>
    </div>
  );
}
