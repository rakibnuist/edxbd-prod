'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Building2,
  Check,
  CheckCircle2,
  FileSpreadsheet,
  Loader2,
  LockKeyhole,
  MessageCircle,
  Phone,
  ShieldCheck,
  Stethoscope,
  X,
} from 'lucide-react';
import {
  analyticsAllowed,
  captureUtmParameters,
  createConversionEventId,
  getUtmParameters,
  trackAssessmentStart,
  trackAssessmentSubmit,
  trackConversion,
  trackPhoneClick,
  trackWhatsAppClick,
} from '@/lib/conversion-events';
import {
  emptyMbbsEnquiry,
  hasBmdcBiologyCaution,
  mbbsAcademicLevels,
  mbbsBiologyGrades,
  mbbsCounselingModes,
  mbbsEnglishReadiness,
  mbbsEnquiryPayload,
  validateMbbsEnquiry,
  validateMbbsStep1,
  type MbbsEnquiryErrors,
  type MbbsEnquiryFields,
} from '@/lib/mbbs-campaign-enquiry';
import { getConsentedSubmissionMetaParams } from '@/lib/meta-param-builder-client';
import { captureLandingFbclid, persistTrackingLeadId } from '@/lib/tracking-consent';

type UniversitySelection = {
  name: string;
  note: string;
} | null;

type Props = {
  whatsappNumber: string;
  budgetTier: string;
  selection: UniversitySelection;
  onClearSelection: () => void;
  biologyOverride?: string;
  onClearBiologyOverride?: () => void;
};

const ACADEMIC_CHIPS: { value: (typeof mbbsAcademicLevels)[number]; short: string }[] = [
  { value: 'HSC Science completed (2025 / 2026)', short: 'HSC Science ’25/’26' },
  { value: 'HSC Science completed (2024 or earlier)', short: 'HSC ’24 or earlier' },
  { value: 'A-Level Science (Biology, Chemistry, Physics)', short: 'A-Level Science' },
  { value: 'HSC / A-Level Science Candidate', short: 'HSC Candidate' },
  { value: 'Parent / Guardian applying for child', short: 'Parent / Guardian' },
];

const BIOLOGY_CHIPS: { value: (typeof mbbsBiologyGrades)[number]; short: string }[] = [
  { value: 'A+ (GP 5.00)', short: 'A+ (5.00)' },
  { value: 'A (GP 4.00)', short: 'A (4.00)' },
  { value: 'A- (GP 3.50)', short: 'A- (3.50)' },
  { value: 'A-Level Biology (A* / A / B / C)', short: 'A-Level Bio' },
  { value: 'Below 3.50 / Not sure yet', short: 'Below 3.50 / Unsure' },
];

const inputClass =
  'mt-1.5 h-11 min-h-[44px] w-full scroll-mt-36 rounded-xl border border-slate-300 bg-slate-50/80 px-3.5 text-[14.5px] font-medium text-[#0b2b45] outline-none transition placeholder:font-normal placeholder:text-slate-400 focus:border-[#0b7a53] focus:bg-white focus:ring-2 focus:ring-[#0b7a53]/15';

const trackingContext = () => ({
  destination: 'china',
  label: 'china_mbbs_2027_landing',
  program: 'Clinical Medicine (MBBS)',
  page_location: window.location.origin + window.location.pathname,
});

export default function Mbbs2027LeadForm({
  whatsappNumber,
  budgetTier,
  selection,
  onClearSelection,
  biologyOverride,
  onClearBiologyOverride,
}: Props) {
  const [step, setStep] = useState<1 | 2>(1);
  const [fields, setFields] = useState<MbbsEnquiryFields>(emptyMbbsEnquiry);
  const [errors, setErrors] = useState<MbbsEnquiryErrors>({});
  const [status, setStatus] = useState<'idle' | 'pending' | 'done'>('idle');
  const [requestError, setRequestError] = useState('');
  const formRef = useRef<HTMLFormElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const busy = useRef(false);
  const started = useRef(false);

  const effectiveBiology = fields.biologyGrade || biologyOverride || '';
  const currentFields: MbbsEnquiryFields = {
    ...fields,
    biologyGrade: effectiveBiology,
    budgetTier: budgetTier || fields.budgetTier,
  };

  useEffect(() => {
    captureLandingFbclid();
    captureUtmParameters();
  }, []);

  useEffect(() => {
    if (status === 'done') headingRef.current?.focus();
  }, [status]);

  const markStart = () => {
    if (!started.current) {
      started.current = true;
      trackAssessmentStart(trackingContext());
    }
  };

  const update = <K extends keyof MbbsEnquiryFields>(key: K, value: MbbsEnquiryFields[K]) => {
    markStart();
    if (key === 'biologyGrade' && onClearBiologyOverride) {
      onClearBiologyOverride();
    }
    setFields(old => ({ ...old, [key]: value }));
    setErrors(old => ({ ...old, [key]: undefined }));
    setRequestError('');
  };

  const focusFirstError = (nextErrors: MbbsEnquiryErrors) => {
    const firstKey = Object.keys(nextErrors)[0];
    if (!firstKey) return;
    const named = formRef.current?.elements.namedItem(firstKey) as HTMLElement | null;
    if (named && typeof named.focus === 'function') {
      named.focus();
      return;
    }
    formRef.current?.querySelector<HTMLElement>(`[data-field="${firstKey}"]`)?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    });
  };

  const continueToStep2 = () => {
    if (busy.current) return;
    markStart();
    const step1Errors = validateMbbsStep1(currentFields);
    setErrors(step1Errors);
    setRequestError('');
    if (Object.keys(step1Errors).length > 0) {
      focusFirstError(step1Errors);
      return;
    }
    trackConversion('assessment_step_completed', {
      ...trackingContext(),
      step: 'mbbs_academic_screening',
    });
    setStep(2);
    requestAnimationFrame(() => {
      formRef.current?.closest('#mbbs-2027-assessment')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy.current) return;
    if (step === 1) {
      continueToStep2();
      return;
    }

    const allErrors = validateMbbsEnquiry(currentFields, { allowEmptyEmail: true });
    setErrors(allErrors);
    setRequestError('');
    if (Object.keys(allErrors).length > 0) {
      if (allErrors.academicLevel || allErrors.gpaResult || allErrors.biologyGrade || allErrors.englishStatus) {
        setStep(1);
      }
      requestAnimationFrame(() => focusFirstError(allErrors));
      return;
    }

    busy.current = true;
    setStatus('pending');
    const eventId = createConversionEventId('mbbs_2027_lead');

    try {
      const allowTracking = analyticsAllowed();
      const metaParams = await getConsentedSubmissionMetaParams().catch(() => ({}));
      const response = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          mbbsEnquiryPayload(currentFields, {
            university: selection?.name,
            programNote: selection?.note,
            consentTimestamp: new Date().toISOString(),
            utm: getUtmParameters(),
            trackingConsent: allowTracking,
            eventId,
            ...metaParams,
          }),
        ),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(
          typeof data?.error === 'string' && data.error.trim()
            ? data.error
            : 'We could not send your request right now. Your entries are still here — please try again or message us on WhatsApp.',
        );
      }
      if (typeof data?.leadId === 'string') {
        persistTrackingLeadId(data.leadId);
      }
      trackAssessmentSubmit({
        ...trackingContext(),
        eventId,
        university: selection?.name,
      });
      setStatus('done');
    } catch (error) {
      setRequestError(
        error instanceof Error ? error.message : 'We could not submit your request. Please try again.',
      );
      setStatus('idle');
    } finally {
      busy.current = false;
    }
  };

  const resetForm = () => {
    setFields(emptyMbbsEnquiry);
    if (onClearBiologyOverride) onClearBiologyOverride();
    setErrors({});
    setRequestError('');
    setStep(1);
    setStatus('idle');
  };

  const errorFor = (key: keyof MbbsEnquiryFields) =>
    errors[key] ? (
      <p id={`mbbs-${key}-error`} className="mt-1.5 text-xs font-semibold leading-5 text-red-700">
        {errors[key]}
      </p>
    ) : null;

  const ariaFor = (key: keyof MbbsEnquiryFields) => ({
    'aria-invalid': Boolean(errors[key]),
    'aria-describedby': errors[key] ? `mbbs-${key}-error` : undefined,
  });

  const cleanWaDigits = whatsappNumber.replace(/\D/g, '');
  const whatsappText = [
    'Hello EduExpress International, I just submitted the MBBS in China (September 2027) assessment form.',
    fields.name.trim() && `Name: ${fields.name.trim()}`,
    fields.gpaResult.trim() && `Results: ${fields.gpaResult.trim()} (Biology: ${effectiveBiology || 'N/A'})`,
    selection?.name && `University of interest: ${selection.name}`,
    'Please share my MOE-45 shortlist and written ClearCost Sheet.',
  ]
    .filter(Boolean)
    .join('\n');
  const whatsappHref = `https://wa.me/${cleanWaDigits}?text=${encodeURIComponent(whatsappText)}`;

  const showBiologyCaution = hasBmdcBiologyCaution(effectiveBiology);
  const bmdcBiologyEligible = Boolean(effectiveBiology) && !showBiologyCaution;

  return (
    <section
      id="mbbs-2027-assessment"
      aria-labelledby="mbbs-form-title"
      className="scroll-mt-28 overflow-hidden rounded-3xl border border-white/25 bg-white text-[#0b2b45] shadow-[0_28px_72px_rgba(4,17,31,0.45)] ring-1 ring-[#0b7a53]/20"
    >
      {/* Top Emerald Accent Hairline */}
      <div className="h-1.5 w-full bg-gradient-to-r from-[#0b7a53] via-emerald-400 to-[#66b5e0]" />

      {/* Form Header */}
      <div className="relative overflow-hidden border-b border-slate-200/80 bg-gradient-to-br from-[#071f33] via-[#0b2b45] to-[#12436b] px-5 py-5 text-white sm:px-6 sm:py-5">
        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-400/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-200">
            <Stethoscope size={13} aria-hidden="true" />
            Free 60-Second Eligibility Check
          </span>
          {status !== 'done' && (
            <span className="rounded-full bg-white/15 px-2.5 py-1 text-xs font-bold text-white">
              Step {step} / 2
            </span>
          )}
        </div>
        <h2
          id="mbbs-form-title"
          className="mt-2.5 font-display text-[1.45rem] font-black leading-tight text-white sm:text-[1.6rem]"
        >
          Get your MOE-45 shortlist &amp; ClearCost Sheet
        </h2>
        <p className="mt-1 text-[13px] leading-5 text-white/80">
          Verified universities, BMDC RQE screening &amp; itemized 6-year budget in CNY + BDT — delivered within 1 working day.
        </p>
      </div>

      {/* Progress Track */}
      <div
        className="h-1 w-full bg-slate-100"
        role="progressbar"
        aria-valuenow={status === 'done' ? 100 : step === 1 ? 50 : 88}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="h-full bg-[#0b7a53] transition-all duration-300 ease-out"
          style={{ width: status === 'done' ? '100%' : step === 1 ? '50%' : '88%' }}
        />
      </div>

      {status === 'done' ? (
        <div className="px-5 py-7 sm:px-6" role="status">
          <div className="inline-flex size-12 items-center justify-center rounded-2xl bg-green-100 text-[#0b7a53]">
            <CheckCircle2 size={28} aria-hidden="true" />
          </div>
          <h3 ref={headingRef} tabIndex={-1} className="mt-4 text-xl font-black text-[#0b2b45] outline-none">
            Assessment received — your ClearCost Sheet is next.
          </h3>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Our China medical admissions desk will review your Science results and send your verified MOE-45 shortlist and itemized ClearCost Sheet within <strong>1 working day</strong> (Sat–Thu, 11:30 AM – 6:00 PM).
            {selection ? ` Shortlisted focus: ${selection.name}.` : ''}
          </p>

          <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#0b2b45]">
              Keep ready for your counseling call
            </h4>
            <ul className="mt-2.5 space-y-2 text-xs leading-5 text-slate-600">
              {[
                'SSC & HSC (or O/A-Level) marksheets showing Biology, Chemistry & Physics grades',
                'Passport status & English proof (IELTS / Duolingo / English-medium certificate)',
                'Whether a parent/guardian would like to join by WhatsApp or at our Dhanmondi office',
              ].map(item => (
                <li key={item} className="flex gap-2">
                  <Check size={15} className="mt-0.5 shrink-0 text-[#0b7a53]" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackWhatsAppClick({ ...trackingContext(), label: 'mbbs_2027_form_success_wa' })}
              className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#0b7a53] px-4 text-sm font-bold text-white shadow-sm transition hover:bg-[#096845]"
            >
              <MessageCircle size={17} aria-hidden="true" />
              Get Instant Reply on WhatsApp
            </a>
            <a
              href={`tel:+${cleanWaDigits}`}
              onClick={() => trackPhoneClick({ ...trackingContext(), label: 'mbbs_2027_form_success_phone' })}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-[#0b2b45] transition hover:bg-slate-50"
            >
              <Phone size={16} aria-hidden="true" />
              Call Desk
            </a>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4 text-xs text-slate-500">
            <Link href="/mbbs-in-china-bangladesh" className="font-semibold text-[#12436b] underline underline-offset-4">
              Read full MBBS guide
            </Link>
            <button
              type="button"
              onClick={resetForm}
              className="font-semibold text-slate-600 underline underline-offset-4 hover:text-[#0b2b45]"
            >
              Submit another profile
            </button>
          </div>
        </div>
      ) : (
        <form ref={formRef} onSubmit={handleSubmit} noValidate className="px-5 py-5 sm:px-6 sm:py-5">
          {/* Hidden Honeypot */}
          <div className="hidden" aria-hidden="true">
            <label htmlFor="mbbs-company-website">Company Website</label>
            <input
              id="mbbs-company-website"
              name="companyWebsite"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={fields.companyWebsite}
              onChange={e => setFields(old => ({ ...old, companyWebsite: e.target.value }))}
            />
          </div>

          {selection && (
            <div className="mb-4 flex items-center justify-between gap-2 rounded-xl border border-green-300 bg-green-50 px-3.5 py-2.5 text-xs">
              <div className="flex min-w-0 items-center gap-2">
                <Building2 size={15} className="shrink-0 text-[#0b7a53]" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="font-bold text-green-900">ClearCost Focus: {selection.name}</p>
                  <p className="truncate text-green-800">{selection.note}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClearSelection}
                aria-label={`Remove ${selection.name}`}
                className="grid size-7 shrink-0 place-items-center rounded-lg text-green-800 hover:bg-green-100"
              >
                <X size={15} />
              </button>
            </div>
          )}

          {step === 1 ? (
            <div className="space-y-4">
              {/* 1. Academic Background Chips */}
              <div data-field="academicLevel">
                <span className="block text-[12.5px] font-extrabold uppercase tracking-wide text-[#0b2b45]">
                  1. Academic Background <span className="text-red-600">*</span>
                </span>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {ACADEMIC_CHIPS.map(chip => {
                    const active = fields.academicLevel === chip.value;
                    return (
                      <button
                        key={chip.value}
                        type="button"
                        onClick={() => update('academicLevel', chip.value)}
                        className={`min-h-[38px] rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                          active
                            ? 'border-[#0b7a53] bg-[#0b7a53] text-white shadow-sm'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-white'
                        }`}
                      >
                        {chip.short}
                      </button>
                    );
                  })}
                </div>
                {errorFor('academicLevel')}
              </div>

              {/* 2. Biology Grade Chips */}
              <div data-field="biologyGrade">
                <span className="block text-[12.5px] font-extrabold uppercase tracking-wide text-[#0b2b45]">
                  2. HSC / A-Level Biology Grade <span className="text-red-600">*</span>
                </span>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {BIOLOGY_CHIPS.map(chip => {
                    const active = effectiveBiology === chip.value;
                    return (
                      <button
                        key={chip.value}
                        type="button"
                        onClick={() => update('biologyGrade', chip.value)}
                        className={`min-h-[38px] rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                          active
                            ? chip.value === 'Below 3.50 / Not sure yet'
                              ? 'border-amber-600 bg-amber-600 text-white shadow-sm'
                              : 'border-[#0b7a53] bg-[#0b7a53] text-white shadow-sm'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-white'
                        }`}
                      >
                        {chip.short}
                      </button>
                    );
                  })}
                </div>
                {errorFor('biologyGrade')}
              </div>

              {/* Instant Dynamic BMDC Match Meter */}
              {bmdcBiologyEligible && (
                <div className="flex items-start gap-2.5 rounded-xl border border-green-200 bg-green-50/90 px-3.5 py-2.5 text-xs leading-5 text-green-900">
                  <BadgeCheck size={17} className="mt-0.5 shrink-0 text-[#0b7a53]" aria-hidden="true" />
                  <p>
                    <strong>BMDC Biology baseline met:</strong> Eligible to shortlist across all 8 verified MOE-45 English MBBS universities (CNY 24,000–35,000/yr tuition).
                  </p>
                </div>
              )}

              {showBiologyCaution && (
                <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs leading-5 text-amber-900">
                  <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-700" aria-hidden="true" />
                  <p>
                    <strong>BMDC Note:</strong> Practice licensing in Bangladesh (RQE) normally requires HSC Biology GP ≥ 3.50. Submit anyway — our senior counselor will confirm rules or share high-scholarship Pharmacy &amp; Biotechnology tracks in China.
                  </p>
                </div>
              )}

              {/* 3. GPA + 4. English/CSCA */}
              <div className="grid gap-3.5 sm:grid-cols-2">
                <div>
                  <label htmlFor="mbbs-gpaResult" className="block text-[12.5px] font-extrabold uppercase tracking-wide text-[#0b2b45]">
                    3. SSC &amp; HSC GPA <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="mbbs-gpaResult"
                    name="gpaResult"
                    type="text"
                    placeholder="e.g. SSC 5.00, HSC 4.83"
                    value={fields.gpaResult}
                    onChange={e => update('gpaResult', e.target.value)}
                    className={inputClass}
                    {...ariaFor('gpaResult')}
                  />
                  {errorFor('gpaResult')}
                </div>

                <div>
                  <label htmlFor="mbbs-englishStatus" className="block text-[12.5px] font-extrabold uppercase tracking-wide text-[#0b2b45]">
                    4. English &amp; CSCA <span className="text-red-600">*</span>
                  </label>
                  <select
                    id="mbbs-englishStatus"
                    name="englishStatus"
                    value={fields.englishStatus}
                    onChange={e => update('englishStatus', e.target.value)}
                    className={inputClass}
                    {...ariaFor('englishStatus')}
                  >
                    <option value="">Select readiness...</option>
                    {mbbsEnglishReadiness.map(item => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                  {errorFor('englishStatus')}
                </div>
              </div>

              <button
                type="submit"
                className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[#0b7a53] px-5 text-[15px] font-extrabold text-white shadow-[0_10px_24px_-8px_rgba(11,122,83,0.65)] transition hover:-translate-y-0.5 hover:bg-[#096845] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b7a53] focus-visible:ring-offset-2"
              >
                Continue to Step 2 — Unlock ClearCost Sheet
                <ArrowRight size={18} aria-hidden="true" />
              </button>

              <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11.5px] font-semibold text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck size={13} className="text-[#0b7a53]" aria-hidden="true" />
                  BDT 0 file opening
                </span>
                <span aria-hidden="true">•</span>
                <span>No service fee before China visa</span>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Step 1 Summary + Deliverables Preview */}
              <div className="rounded-xl border border-green-200 bg-green-50/70 p-3">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate font-bold text-green-950">
                    {fields.gpaResult} · Biology: {effectiveBiology}
                  </span>
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="inline-flex shrink-0 items-center gap-1 font-bold text-[#12436b] hover:underline"
                  >
                    <ArrowLeft size={12} aria-hidden="true" />
                    Edit
                  </button>
                </div>
                <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 border-t border-green-200/80 pt-2 text-[11.5px] font-semibold text-green-900">
                  <span className="inline-flex items-center gap-1">
                    <FileSpreadsheet size={13} className="text-[#0b7a53]" aria-hidden="true" />
                    1-Page ClearCost Sheet
                  </span>
                  <span>✓ 3 Best-Fit MOE-45 Unis</span>
                  <span>✓ BMDC &amp; CSCA Check</span>
                </div>
              </div>

              <div>
                <label htmlFor="mbbs-name" className="block text-[12.5px] font-extrabold uppercase tracking-wide text-[#0b2b45]">
                  Student or Guardian Full Name <span className="text-red-600">*</span>
                </label>
                <input
                  id="mbbs-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  placeholder="Enter full name"
                  value={fields.name}
                  onChange={e => update('name', e.target.value)}
                  className={inputClass}
                  {...ariaFor('name')}
                />
                {errorFor('name')}
              </div>

              <div className="grid gap-3.5 sm:grid-cols-2">
                <div>
                  <label htmlFor="mbbs-phone" className="block text-[12.5px] font-extrabold uppercase tracking-wide text-[#0b2b45]">
                    Phone / WhatsApp <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="mbbs-phone"
                    name="phone"
                    type="tel"
                    autoComplete="tel"
                    placeholder="017XX-XXXXXX"
                    value={fields.phone}
                    onChange={e => update('phone', e.target.value)}
                    className={inputClass}
                    {...ariaFor('phone')}
                  />
                  {errorFor('phone')}
                </div>

                <div>
                  <label htmlFor="mbbs-email" className="block text-[12.5px] font-extrabold uppercase tracking-wide text-[#0b2b45]">
                    Email <span className="font-normal normal-case text-slate-500">(optional)</span>
                  </label>
                  <input
                    id="mbbs-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="name@example.com"
                    value={fields.email}
                    onChange={e => update('email', e.target.value)}
                    className={inputClass}
                    {...ariaFor('email')}
                  />
                  {errorFor('email')}
                </div>
              </div>

              <div>
                <span className="block text-[12.5px] font-extrabold uppercase tracking-wide text-[#0b2b45]">
                  How should we share your ClearCost Sheet?
                </span>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {mbbsCounselingModes.map(mode => {
                    const active = fields.counselingMode === mode;
                    return (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => update('counselingMode', mode)}
                        className={`min-h-[42px] rounded-xl border px-3 py-2 text-left text-xs font-bold transition ${
                          active
                            ? 'border-[#0b7a53] bg-green-50 text-green-950 ring-1 ring-[#0b7a53]/30'
                            : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                        }`}
                      >
                        {mode}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/90 p-3">
                <label className="flex cursor-pointer items-start gap-2.5 text-xs leading-5 text-slate-600">
                  <input
                    id="mbbs-consent"
                    name="consent"
                    type="checkbox"
                    checked={fields.consent}
                    onChange={e => update('consent', e.target.checked)}
                    className="mt-0.5 size-4 shrink-0 rounded border-slate-300 accent-[#0b7a53]"
                    {...ariaFor('consent')}
                  />
                  <span>
                    I agree to EduExpress International’s{' '}
                    <Link
                      href="/student-data-privacy"
                      target="_blank"
                      className="font-semibold text-[#12436b] underline underline-offset-2"
                    >
                      Student Data Privacy Policy
                    </Link>{' '}
                    so a China medical counselor can contact me by phone or WhatsApp with my shortlist &amp; ClearCost Sheet.
                  </span>
                </label>
                {errorFor('consent')}
              </div>

              {requestError && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-800"
                >
                  {requestError}
                </div>
              )}

              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  aria-label="Back to Step 1"
                  className="inline-flex min-h-[52px] items-center justify-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
                >
                  <ArrowLeft size={16} aria-hidden="true" />
                </button>
                <button
                  type="submit"
                  disabled={status === 'pending'}
                  className="inline-flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#0b7a53] px-5 text-[15px] font-extrabold text-white shadow-[0_10px_24px_-8px_rgba(11,122,83,0.65)] transition hover:-translate-y-0.5 hover:bg-[#096845] disabled:opacity-65"
                >
                  {status === 'pending' ? (
                    <>
                      <Loader2 size={18} className="animate-spin" aria-hidden="true" />
                      Sending assessment...
                    </>
                  ) : (
                    <>
                      Unlock My Free ClearCost Sheet
                      <ArrowRight size={18} aria-hidden="true" />
                    </>
                  )}
                </button>
              </div>

              <p className="flex items-center justify-center gap-1.5 text-center text-[11.5px] text-slate-500">
                <LockKeyhole size={13} className="shrink-0 text-slate-400" aria-hidden="true" />
                Confidential family assessment · Zero spam · Response within 1 working day
              </p>
            </div>
          )}
        </form>
      )}
    </section>
  );
}
