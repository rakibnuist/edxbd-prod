'use client';

import React, { useState } from 'react';
import { CheckCircle2, Loader2, ShieldCheck } from 'lucide-react';
import { SITE_CONFIG } from '@/lib/b2b-portal/constants';

export function AgencySelfRegisterForm({
  agencyCode,
  agencyName,
  isWhiteLabel = false,
  supportEmail,
  supportPhone,
}: {
  agencyCode: string;
  agencyName: string;
  isWhiteLabel?: boolean;
  supportEmail?: string | null;
  supportPhone?: string | null;
}) {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [nationality, setNationality] = useState('');
  const [residenceCountry, setResidenceCountry] = useState('');
  const [passportNumber, setPassportNumber] = useState('');
  const [highestQualification, setHighestQualification] = useState('');
  const [academicPercent, setAcademicPercent] = useState('');
  const [englishProficiency, setEnglishProficiency] = useState('');
  const [notes, setNotes] = useState('');
  const [companyWebsite, setCompanyWebsite] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [studentCode, setStudentCode] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch(`/api/portal/public-register/${encodeURIComponent(agencyCode)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firstName,
          lastName,
          email,
          phone,
          nationality,
          residenceCountry,
          passportNumber,
          highestQualification,
          academicPercent: academicPercent === '' ? null : Number(academicPercent),
          englishProficiency,
          notes,
          companyWebsite,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Please check required fields');
        return;
      }
      setStudentCode(data.studentCode);
    } finally {
      setSubmitting(false);
    }
  };

  if (studentCode) {
    return (
      <div className="card border-jade-600/30 bg-jade-50/50 p-7 text-center">
        <CheckCircle2 className="mx-auto h-10 w-10 text-jade-600" />
        <h2 className="mt-3 font-display text-xl font-bold text-ink">
          Student Profile Registered
        </h2>
        <p className="mt-1 text-sm text-ink-soft">
          Your academic profile has been linked directly to{' '}
          <strong className="text-ink">{agencyName}</strong>.
        </p>
        <p className="mt-2 font-mono text-xs font-bold text-brand-700">
          Student Reference: {studentCode}
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="card space-y-4 p-6 sm:p-8">
      <input
        type="text"
        value={companyWebsite}
        onChange={(e) => setCompanyWebsite(e.target.value)}
        className="hidden"
        tabIndex={-1}
        autoComplete="off"
      />
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label-text">First Name *</label>
          <input required value={firstName} onChange={(e) => setFirstName(e.target.value)} className="input-field" />
        </div>
        <div>
          <label className="label-text">Last Name *</label>
          <input required value={lastName} onChange={(e) => setLastName(e.target.value)} className="input-field" />
        </div>
        <div>
          <label className="label-text">Email *</label>
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="input-field" />
        </div>
        <div>
          <label className="label-text">Phone / WhatsApp *</label>
          <input required value={phone} onChange={(e) => setPhone(e.target.value)} className="input-field" />
        </div>
        <div>
          <label className="label-text">Nationality *</label>
          <input required value={nationality} onChange={(e) => setNationality(e.target.value)} className="input-field" />
        </div>
        <div>
          <label className="label-text">Current Country</label>
          <input value={residenceCountry} onChange={(e) => setResidenceCountry(e.target.value)} className="input-field" />
        </div>
        <div>
          <label className="label-text">Passport No. (Optional)</label>
          <input value={passportNumber} onChange={(e) => setPassportNumber(e.target.value)} className="input-field" />
        </div>
        <div>
          <label className="label-text">Highest Qualification</label>
          <input
            value={highestQualification}
            onChange={(e) => setHighestQualification(e.target.value)}
            placeholder="e.g. High School / IB / Bachelor's"
            className="input-field"
          />
        </div>
        <div>
          <label className="label-text">Academic Score (%)</label>
          <input
            type="number"
            min={0}
            max={100}
            value={academicPercent}
            onChange={(e) => setAcademicPercent(e.target.value)}
            placeholder="e.g. 82"
            className="input-field"
          />
        </div>
        <div>
          <label className="label-text">English / HSK Score</label>
          <input
            value={englishProficiency}
            onChange={(e) => setEnglishProficiency(e.target.value)}
            placeholder="e.g. IELTS 6.5 / MOI"
            className="input-field"
          />
        </div>
      </div>
      <div>
        <label className="label-text">Target Major, Intake &amp; Notes</label>
        <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="input-field" />
      </div>
      <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
        {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Complete Student Registration'}
      </button>
      <p className="flex items-start gap-1.5 text-[11px] text-ink-mute">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--ap-brand)]" />
        <span>
          {isWhiteLabel
            ? `${agencyName} provides academic admission and student visa application guidance under written service terms. Final admission, scholarship award, and visa issuance decisions rest solely with the respective universities and embassy authorities.`
            : SITE_CONFIG.mandatoryDisclaimer}
          {(supportPhone || supportEmail) && isWhiteLabel && (
            <span className="mt-1 block text-slate-500">
              Need help? Contact {[supportPhone, supportEmail].filter(Boolean).join(' · ')}
            </span>
          )}
        </span>
      </p>
    </form>
  );
}
