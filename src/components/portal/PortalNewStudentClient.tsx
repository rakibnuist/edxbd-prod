'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Loader2,
  MessageCircle,
  ScanLine,
  Upload,
} from 'lucide-react';
import type { SessionUser } from '@/lib/b2b-portal/auth';
import { PortalShell } from '@/components/portal/PortalShell';
import { SITE_CONFIG } from '@/lib/b2b-portal/constants';

const COMMON_NATIONALITIES = [
  'Bangladesh',
  'Pakistan',
  'India',
  'Nigeria',
  'Kenya',
  'Ghana',
  'Indonesia',
  'Malaysia',
  'Nepal',
  'Sri Lanka',
  'Egypt',
  'Morocco',
  'Ethiopia',
  'Kazakhstan',
  'Uzbekistan',
  'Russia',
  'Turkey',
  'United Kingdom',
  'Germany',
  'France',
  'South Africa',
  'Vietnam',
  'Thailand',
];

export function PortalNewStudentClient({
  user,
  preselectedCourse,
}: {
  user: SessionUser;
  preselectedCourse: {
    programId: string;
    universityId: string;
    programName: string;
    universityName: string;
    level: string;
  } | null;
}) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [passportNumber, setPassportNumber] = useState('');
  const [passportExpiry, setPassportExpiry] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [gender, setGender] = useState('');
  const [nationality, setNationality] = useState('');
  const [residenceCountry, setResidenceCountry] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [highestQualification, setHighestQualification] = useState('');
  const [gpaScore, setGpaScore] = useState('');
  const [englishProficiency, setEnglishProficiency] = useState('');
  const [notes, setNotes] = useState('');

  const [scanning, setScanning] = useState(false);
  const [scanMessage, setScanMessage] = useState('');
  const [scanSuccess, setScanSuccess] = useState(false);
  const [showMrzBox, setShowMrzBox] = useState(false);
  const [mrzText, setMrzText] = useState('');

  const [savingMode, setSavingMode] = useState<'course' | 'only' | null>(null);
  const [error, setError] = useState('');

  const applyScannedFields = (fields: Record<string, string> | null) => {
    if (!fields) return;
    if (fields.firstName) setFirstName(fields.firstName);
    if (fields.lastName) setLastName(fields.lastName);
    if (fields.passportNumber) setPassportNumber(fields.passportNumber);
    if (fields.passportExpiry) setPassportExpiry(fields.passportExpiry);
    if (fields.dateOfBirth) setDateOfBirth(fields.dateOfBirth);
    if (fields.gender) setGender(fields.gender);
    if (fields.nationality) setNationality(fields.nationality);
  };

  const handlePassportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setScanning(true);
    setScanMessage('');
    setScanSuccess(false);
    setError('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/portal/students/scan-passport', {
        method: 'POST',
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not read passport file.');
        return;
      }
      if (data.fields) {
        applyScannedFields(data.fields);
        setScanSuccess(true);
      }
      setScanMessage(data.message || `Scanned ${file.name}.`);
    } catch {
      setError('Failed to scan passport file.');
    } finally {
      setScanning(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleMrzParse = async () => {
    if (!mrzText.trim()) return;
    setScanning(true);
    setError('');
    setScanMessage('');
    try {
      const res = await fetch('/api/portal/students/scan-passport', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mrzText }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not parse MRZ lines.');
        return;
      }
      applyScannedFields(data.fields);
      setScanSuccess(true);
      setScanMessage('Passport MRZ decoded — verify all fields below.');
      setShowMrzBox(false);
    } finally {
      setScanning(false);
    }
  };

  const submitStudent = async (mode: 'course' | 'only') => {
    setError('');
    if (!firstName.trim() || !lastName.trim()) {
      setError('Enter both first name and surname as printed on the passport.');
      return;
    }
    if (!email.trim()) {
      setError('Enter a valid student email address.');
      return;
    }
    if (!nationality.trim()) {
      setError('Select or type the student’s nationality.');
      return;
    }

    setSavingMode(mode);
    try {
      const res = await fetch('/api/portal/students', {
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
          passportExpiry,
          dateOfBirth,
          gender,
          highestQualification,
          gpaScore,
          englishProficiency,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Unable to save student file.');
        return;
      }

      const newId = data.student.id as string;
      if (mode === 'course') {
        const sp = new URLSearchParams({ studentId: newId });
        if (preselectedCourse) {
          sp.set('university', preselectedCourse.universityId);
          sp.set('program', preselectedCourse.programId);
        }
        router.push(`/portal/apply?${sp.toString()}`);
      } else {
        router.push('/portal/students');
      }
      router.refresh();
    } catch {
      setError('Network error saving student file.');
    } finally {
      setSavingMode(null);
    }
  };

  return (
    <PortalShell user={user}>
      <div className="space-y-5">
        <div>
          <Link
            href="/portal/students"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-soft hover:text-brand-700"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to student list
          </Link>
          <h1 className="mt-2 font-display text-2xl font-extrabold text-ink">Add a student</h1>
          <p className="mt-0.5 text-sm text-ink-soft">
            Create the student&apos;s dossier first, then choose a Chinese university program.
          </p>
        </div>

        {preselectedCourse && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brand-200 bg-brand-50/70 px-4 py-3 text-xs">
            <div className="flex items-center gap-2 text-brand-900">
              <BookOpen className="h-4 w-4 shrink-0 text-brand-700" />
              <span>
                Selected course: <strong>{preselectedCourse.programName}</strong> (
                {preselectedCourse.level}) at <strong>{preselectedCourse.universityName}</strong>
              </span>
            </div>
            <span className="font-semibold text-brand-700">Pre-selected for Step 2</span>
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Form Column (8 cols) */}
          <div className="space-y-5 lg:col-span-8">
            {/* OCR Passport Scanner Card (GAConnt pattern) */}
            <div className="ap-card border-brand-200 bg-brand-50/35 p-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-700 text-white">
                    <ScanLine className="h-5 w-5" />
                  </span>
                  <div>
                    <h2 className="font-display text-sm font-bold text-ink">Scan the passport</h2>
                    <p className="mt-0.5 text-xs text-ink-soft">
                      Photo or PDF of the passport biodata page — even a slightly tilted phone photo
                      works.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    onChange={handlePassportFile}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={scanning}
                    onClick={() => fileInputRef.current?.click()}
                    className="btn-primary py-2 text-xs"
                  >
                    {scanning ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" /> Scanning...
                      </>
                    ) : (
                      <>
                        <Upload className="h-3.5 w-3.5" /> Scan passport
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowMrzBox((v) => !v)}
                    className="btn-outline py-2 text-xs"
                  >
                    Paste MRZ
                  </button>
                </div>
              </div>

              {showMrzBox && (
                <div className="mt-3 space-y-2 rounded-lg border border-rule bg-white p-3">
                  <label className="label-text" htmlFor="mrz-input">
                    Paste bottom 2 MRZ lines from passport (starts with P&lt;)
                  </label>
                  <textarea
                    id="mrz-input"
                    rows={2}
                    value={mrzText}
                    onChange={(e) => setMrzText(e.target.value)}
                    placeholder={`P<BGDSURNAME<<FIRSTNAME<<<<<<<<<<<<<<<<<<<<<\nA123456780BGD0205144M3205131<<<<<<<<<<<<<<04`}
                    className="input-field font-mono text-xs"
                  />
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => void handleMrzParse()}
                      disabled={scanning}
                      className="btn-primary py-1.5 text-xs"
                    >
                      Auto-fill from MRZ
                    </button>
                  </div>
                </div>
              )}

              {scanMessage && (
                <div
                  className={`mt-3 flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium ${
                    scanSuccess
                      ? 'border border-jade-600/25 bg-jade-50 text-jade-700'
                      : 'border border-rule bg-white text-ink-soft'
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  <span>{scanMessage}</span>
                </div>
              )}
            </div>

            {/* 10-Field Student Details Card */}
            <div className="ap-card space-y-5 p-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label-text" htmlFor="first-name">
                    Given / First name *
                  </label>
                  <input
                    id="first-name"
                    type="text"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="As printed on passport"
                    className="input-field"
                  />
                </div>

                <div>
                  <label className="label-text" htmlFor="last-name">
                    Surname / Family name *
                  </label>
                  <input
                    id="last-name"
                    type="text"
                    required
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="As printed on passport"
                    className="input-field"
                  />
                </div>

                <div>
                  <label className="label-text" htmlFor="passport-no">
                    Passport no
                  </label>
                  <input
                    id="passport-no"
                    type="text"
                    value={passportNumber}
                    onChange={(e) => setPassportNumber(e.target.value.toUpperCase())}
                    placeholder="e.g. A12345678"
                    className="input-field font-mono"
                  />
                </div>

                <div>
                  <label className="label-text" htmlFor="passport-exp">
                    Passport expiry
                  </label>
                  <input
                    id="passport-exp"
                    type="date"
                    value={passportExpiry}
                    onChange={(e) => setPassportExpiry(e.target.value)}
                    className="input-field"
                  />
                </div>

                <div>
                  <label className="label-text" htmlFor="dob">
                    Date of birth
                  </label>
                  <input
                    id="dob"
                    type="date"
                    value={dateOfBirth}
                    onChange={(e) => setDateOfBirth(e.target.value)}
                    className="input-field"
                  />
                </div>

                <div>
                  <label className="label-text" htmlFor="gender">
                    Gender
                  </label>
                  <select
                    id="gender"
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    className="input-field"
                  >
                    <option value="">Select...</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                  </select>
                </div>

                <div>
                  <label className="label-text" htmlFor="nationality">
                    Nationality *
                  </label>
                  <input
                    id="nationality"
                    list="nationality-list"
                    required
                    value={nationality}
                    onChange={(e) => setNationality(e.target.value)}
                    placeholder="e.g. Bangladesh, Nigeria, Pakistan..."
                    className="input-field"
                  />
                  <datalist id="nationality-list">
                    {COMMON_NATIONALITIES.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="label-text" htmlFor="residence">
                    Lives in
                  </label>
                  <input
                    id="residence"
                    list="nationality-list"
                    value={residenceCountry}
                    onChange={(e) => setResidenceCountry(e.target.value)}
                    placeholder="Current country of residence"
                    className="input-field"
                  />
                </div>

                <div>
                  <label className="label-text" htmlFor="phone">
                    Phone / WhatsApp
                  </label>
                  <input
                    id="phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+880 / +92 / +234..."
                    className="input-field"
                  />
                </div>

                <div>
                  <label className="label-text" htmlFor="email">
                    E-mail *
                  </label>
                  <input
                    id="email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="student@email.com"
                    className="input-field"
                  />
                </div>

                <div>
                  <label className="label-text" htmlFor="qual">
                    Latest qualification &amp; result
                  </label>
                  <input
                    id="qual"
                    type="text"
                    value={highestQualification}
                    onChange={(e) => setHighestQualification(e.target.value)}
                    placeholder="e.g. HSC 2025 (GPA 4.80) / BSc CS (3.4)"
                    className="input-field"
                  />
                </div>

                <div>
                  <label className="label-text" htmlFor="eng">
                    English / HSK status
                  </label>
                  <input
                    id="eng"
                    type="text"
                    value={englishProficiency}
                    onChange={(e) => setEnglishProficiency(e.target.value)}
                    placeholder="e.g. IELTS 6.5, MOI, or HSK 4"
                    className="input-field"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="label-text" htmlFor="gpa-extra">
                    GPA / Percentage (optional)
                  </label>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <input
                      id="gpa-extra"
                      type="text"
                      value={gpaScore}
                      onChange={(e) => setGpaScore(e.target.value)}
                      placeholder="e.g. 82% or 3.6/4.0"
                      className="input-field"
                    />
                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Brief counselor note (optional)"
                      className="input-field"
                    />
                  </div>
                </div>
              </div>

              {error && (
                <div className="rounded-lg border border-clay-600/30 bg-clay-50 px-3.5 py-2.5 text-xs font-medium text-clay-700">
                  {error}
                </div>
              )}

              {/* Dual Submit Actions (exact GAConnt flow) */}
              <div className="flex flex-wrap items-center gap-3 border-t border-rule pt-4">
                <button
                  type="button"
                  disabled={savingMode !== null}
                  onClick={() => void submitStudent('course')}
                  className="btn-primary"
                >
                  {savingMode === 'course' ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" /> Saving...
                    </>
                  ) : preselectedCourse ? (
                    'Save and apply to selected course'
                  ) : (
                    'Save and choose a course'
                  )}
                </button>
                <button
                  type="button"
                  disabled={savingMode !== null}
                  onClick={() => void submitStudent('only')}
                  className="btn-outline"
                >
                  {savingMode === 'only' ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" /> Saving...
                    </>
                  ) : (
                    'Save only'
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Right Guide Column (4 cols) */}
          <div className="space-y-5 lg:col-span-4">
            <div className="ap-card p-5">
              <h3 className="font-display text-[15px] font-bold text-ink">How it goes</h3>
              <ol className="mt-4 space-y-4 text-xs">
                {[
                  {
                    step: '1',
                    title: "The student's file",
                    body: 'Scan the passport or type biodata once. You can submit multiple Chinese universities from one file.',
                  },
                  {
                    step: '2',
                    title: 'Apply for a course',
                    body: 'Pick the university, major, and funding track. Official CNY fees and your USD service charge appear upfront.',
                  },
                  {
                    step: '3',
                    title: 'Offer & JW201/202',
                    body: 'Our China admissions desk audits documents in 24–48h and uploads Pre-Admission & digital JW201/202 forms.',
                  },
                  {
                    step: '4',
                    title: 'Pay and follow',
                    body: 'Settle CNY app fees fast from your USD Wallet and track X1 visa progress live in Updates.',
                  },
                ].map((s) => (
                  <li key={s.step} className="flex items-start gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-100 text-[11px] font-extrabold text-brand-800 ap-num">
                      {s.step}
                    </span>
                    <div>
                      <div className="font-semibold text-ink">{s.title}</div>
                      <p className="mt-0.5 leading-relaxed text-ink-soft">{s.body}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <div className="ap-card p-5">
              <h3 className="font-display text-sm font-bold text-ink">Need help with a dossier?</h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-soft">
                Ask our China admissions desk about passport validity, non-criminal record
                apostille, or CSCA exam requirements.
              </p>
              <a
                href={`https://wa.me/${SITE_CONFIG.whatsappDigits}?text=${encodeURIComponent(
                  `Hi EduExpress China Desk (${user.agencyCode || 'Partner'}), I have a question while adding a new student.`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-wa mt-3.5 w-full py-2 text-xs"
              >
                <MessageCircle className="h-4 w-4" /> WhatsApp {SITE_CONFIG.whatsappDisplay}
              </a>
            </div>
          </div>
        </div>
      </div>
    </PortalShell>
  );
}
