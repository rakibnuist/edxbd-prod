'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Building2,
  Check,
  CheckCircle2,
  FileSpreadsheet,
  GraduationCap,
  Loader2,
  LockKeyhole,
  MessageCircle,
  Phone,
  ShieldCheck,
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
  emptyMalaysiaEnquiry,
  malaysiaAcademicLevels,
  malaysiaCounselingModes,
  malaysiaEnglishReadiness,
  malaysiaEnquiryPayload,
  malaysiaTargetDegrees,
  validateMalaysiaEnquiry,
  validateMalaysiaStep1,
  type MalaysiaEnquiryErrors,
  type MalaysiaEnquiryFields,
} from '@/lib/malaysia-campaign-enquiry';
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
};

const ACADEMIC_CHIPS: { value: (typeof malaysiaAcademicLevels)[number]; short: string }[] = [
  { value: 'HSC / A-Level completed (2025 / 2026)', short: 'HSC / A-Level ’25/’26' },
  { value: 'HSC / A-Level completed (2024 or earlier)', short: 'HSC ’24 or earlier' },
  { value: 'O-Level / SSC completed (Foundation / Diploma)', short: 'O-Level / SSC' },
  { value: 'Bachelor’s completed (for Master’s / MBA)', short: 'Bachelor’s (Master/MBA)' },
  { value: 'Parent / Guardian applying for child', short: 'Parent / Guardian' },
];

const DEGREE_CHIPS: { value: (typeof malaysiaTargetDegrees)[number]; short: string }[] = [
  { value: 'Bachelor’s Degree (3–4 Yrs)', short: 'Bachelor’s' },
  { value: 'UK / Australian Dual Degree', short: 'UK / AU Dual Degree' },
  { value: 'Foundation / Diploma (After O-Level / SSC)', short: 'Foundation / Diploma' },
  { value: 'Master’s / MBA (1–2 Yrs)', short: 'Master’s / MBA' },
  { value: 'MBBS / Pharmacy / Healthcare', short: 'MBBS / Health' },
];

const inputClass =
  'mt-1.5 h-11 min-h-[44px] w-full scroll-mt-36 rounded-xl border border-slate-300 bg-slate-50/80 px-3.5 text-[14.5px] font-medium text-[#061c2e] outline-none transition placeholder:font-normal placeholder:text-slate-400 focus:border-[#0d7377] focus:bg-white focus:ring-2 focus:ring-[#0d7377]/15';

const trackingContext = () => ({
  destination: 'malaysia',
  label: 'malaysia_2027_landing',
  program: 'Study in Malaysia 2027',
  page_location: window.location.origin + window.location.pathname,
});

export default function Malaysia2027LeadForm({
  whatsappNumber,
  budgetTier,
  selection,
  onClearSelection,
}: Props) {
  const [step, setStep] = useState<1 | 2>(1);
  const [fields, setFields] = useState<MalaysiaEnquiryFields>(emptyMalaysiaEnquiry);
  const [errors, setErrors] = useState<MalaysiaEnquiryErrors>({});
  const [status, setStatus] = useState<'idle' | 'pending' | 'done'>('idle');
  const [requestError, setRequestError] = useState('');
  const formRef = useRef<HTMLFormElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const busy = useRef(false);
  const started = useRef(false);

  const currentFields: MalaysiaEnquiryFields = {
    ...fields,
    budgetTier: budgetTier || fields.budgetTier,
  };

  useEffect(() => {
    captureLandingFbclid();
    captureUtmParameters();
  }, []);

  useEffect(() => {
    if (status === 'done') headingRef.current?.focus();
  }, [status]);

  // Lightweight instant match feedback (zero heavy DB list payload sent to browser)
  const liveMatchHint = useMemo(() => {
    if (!fields.targetDegree && !fields.academicLevel) return null;
    if (
      fields.targetDegree === 'Foundation / Diploma (After O-Level / SSC)' ||
      fields.academicLevel === 'O-Level / SSC completed (Foundation / Diploma)'
    ) {
      return {
        text: '45 Foundation & 41 Diploma options across our 60 active MQA universities accept O-Level / SSC entry (from MYR 13,500).',
      };
    }
    if (fields.targetDegree === 'UK / Australian Dual Degree') {
      return {
        text: 'UK Dual-Degree & Australian Branch campuses (Taylor’s, Sunway, APU, UOW Malaysia, INTI, UCSI) match — up to 65% less cost.',
      };
    }
    if (fields.targetDegree === 'MBBS / Pharmacy / Healthcare') {
      return {
        text: '24 MQA-accredited Health Sciences, Pharmacy & Allied Health campuses match in our 60-university Malaysia catalog.',
      };
    }
    if (fields.targetDegree === 'Master’s / MBA (1–2 Yrs)') {
      return {
        text: '49 active MQA public & private universities offer 1–2 year English Master’s & MBA tracks (starting from MYR 2,830 entry).',
      };
    }
    return {
      text: '57 of our 60 active MQA universities offer English Bachelor’s tracks — from QS #58 UM public tuition to UK dual awards.',
    };
  }, [fields.academicLevel, fields.targetDegree]);

  const markStart = () => {
    if (!started.current) {
      started.current = true;
      trackAssessmentStart(trackingContext());
    }
  };

  const update = <K extends keyof MalaysiaEnquiryFields>(key: K, value: MalaysiaEnquiryFields[K]) => {
    markStart();
    setFields(old => {
      const next = { ...old, [key]: value };
      // Smart auto-helper: if student taps O-Level / SSC and hasn't chosen degree yet, suggest Foundation / Diploma
      if (key === 'academicLevel' && value === 'O-Level / SSC completed (Foundation / Diploma)' && !old.targetDegree) {
        next.targetDegree = 'Foundation / Diploma (After O-Level / SSC)';
      } else if (key === 'academicLevel' && value === 'Bachelor’s completed (for Master’s / MBA)' && !old.targetDegree) {
        next.targetDegree = 'Master’s / MBA (1–2 Yrs)';
      }
      return next;
    });
    setErrors(old => ({ ...old, [key]: undefined }));
    setRequestError('');
  };

  const focusFirstError = (nextErrors: MalaysiaEnquiryErrors) => {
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
    const step1Errors = validateMalaysiaStep1(currentFields);
    setErrors(step1Errors);
    setRequestError('');
    if (Object.keys(step1Errors).length > 0) {
      focusFirstError(step1Errors);
      return;
    }
    trackConversion('assessment_step_completed', {
      ...trackingContext(),
      step: 'malaysia_profile_screening',
    });
    setStep(2);
    requestAnimationFrame(() => {
      formRef.current?.closest('#malaysia-2027-assessment')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy.current) return;
    if (step === 1) {
      continueToStep2();
      return;
    }

    const allErrors = validateMalaysiaEnquiry(currentFields, { allowEmptyEmail: true });
    setErrors(allErrors);
    setRequestError('');
    if (Object.keys(allErrors).length > 0) {
      if (allErrors.academicLevel || allErrors.targetDegree || allErrors.gpaResult || allErrors.englishStatus) {
        setStep(1);
      }
      requestAnimationFrame(() => focusFirstError(allErrors));
      return;
    }

    busy.current = true;
    setStatus('pending');
    const eventId = createConversionEventId('malaysia_2027_lead');

    try {
      const allowTracking = analyticsAllowed();
      const metaParams = await getConsentedSubmissionMetaParams().catch(() => ({}));
      const response = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          malaysiaEnquiryPayload(currentFields, {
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
        program: currentFields.targetDegree || 'Study in Malaysia 2027',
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
    setFields(emptyMalaysiaEnquiry);
    setErrors({});
    setRequestError('');
    setStep(1);
    setStatus('idle');
  };

  const errorFor = (key: keyof MalaysiaEnquiryFields) =>
    errors[key] ? (
      <p id={`my-${key}-error`} className="mt-1.5 text-xs font-semibold leading-5 text-red-700">
        {errors[key]}
      </p>
    ) : null;

  const ariaFor = (key: keyof MalaysiaEnquiryFields) => ({
    'aria-invalid': Boolean(errors[key]),
    'aria-describedby': errors[key] ? `my-${key}-error` : undefined,
  });

  const cleanWaDigits = whatsappNumber.replace(/\D/g, '');
  const whatsappText = [
    'Hello EduExpress International, I just submitted the Study in Malaysia (2027 Intake) assessment form.',
    fields.name.trim() && `Name: ${fields.name.trim()}`,
    fields.targetDegree && `Target: ${fields.targetDegree}`,
    fields.gpaResult.trim() && `Results: ${fields.gpaResult.trim()}`,
    selection?.name && `Shortlisted university: ${selection.name}`,
    'Please share my MQA university shortlist and RM + BDT ClearCost Sheet (BDT 0 consultancy).',
  ]
    .filter(Boolean)
    .join('\n');
  const whatsappHref = `https://wa.me/${cleanWaDigits}?text=${encodeURIComponent(whatsappText)}`;

  return (
    <section
      id="malaysia-2027-assessment"
      aria-labelledby="malaysia-form-title"
      className="scroll-mt-28 overflow-hidden rounded-3xl border border-white/25 bg-white text-[#061c2e] shadow-[0_28px_72px_rgba(4,17,31,0.48)] ring-1 ring-[#0d7377]/25"
    >
      {/* Top Malaysia Sapphire-Gold Accent Hairline */}
      <div className="h-1.5 w-full bg-gradient-to-r from-[#0b7a53] via-[#9fe870] to-[#fbbf24]" />

      {/* Form Header */}
      <div className="relative overflow-hidden border-b border-slate-200/80 bg-gradient-to-br from-[#061c2e] via-[#0b314a] to-[#0d5e66] px-5 py-5 text-white sm:px-6">
        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#fbbf24]/45 bg-[#fbbf24]/15 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#fde68a]">
            <GraduationCap size={13} aria-hidden="true" />
            BDT 0 Malaysia Consultancy Check
          </span>
          {status !== 'done' && (
            <span className="rounded-full bg-white/15 px-2.5 py-1 text-xs font-bold text-white">
              Step {step} / 2
            </span>
          )}
        </div>
        <h2
          id="malaysia-form-title"
          className="mt-2.5 font-display text-[1.45rem] font-black leading-tight text-white sm:text-[1.6rem]"
        >
          Get your MQA shortlist &amp; RM + BDT ClearCost
        </h2>
        <p className="mt-1 text-[13px] leading-5 text-white/80">
          3 best-fit MQA universities, scholarship eligibility &amp; official EMGS visa budget — delivered free within 1 working day.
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
          className="h-full bg-[#0d7377] transition-all duration-300 ease-out"
          style={{ width: status === 'done' ? '100%' : step === 1 ? '50%' : '88%' }}
        />
      </div>

      {status === 'done' ? (
        <div className="px-5 py-7 sm:px-6" role="status">
          <div className="inline-flex size-12 items-center justify-center rounded-2xl bg-emerald-100 text-[#0b7a53]">
            <CheckCircle2 size={28} aria-hidden="true" />
          </div>
          <h3 ref={headingRef} tabIndex={-1} className="mt-4 text-xl font-black text-[#061c2e] outline-none">
            Assessment received — your Malaysia ClearCost Sheet is next.
          </h3>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Our Malaysia admissions desk will verify your profile and send your written MQA shortlist, scholarship check, and itemized RM + BDT ClearCost Sheet within <strong>1 working day</strong> (Sat–Thu, 11:30 AM – 6:00 PM) at <strong>BDT 0 consultancy fee</strong>.
            {selection ? ` Shortlisted focus: ${selection.name}.` : ''}
          </p>

          <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#061c2e]">
              Keep ready for your free counseling call
            </h4>
            <ul className="mt-2.5 space-y-2 text-xs leading-5 text-slate-600">
              {[
                'SSC / O-Level, HSC / A-Level, or Bachelor’s transcripts (scan or photo)',
                'Passport status & English proof (IELTS / MOI / or confirm if ELP needed)',
                'Your target 2027 intake (Feb/Mar, May/Jun, or Sep/Oct) and budget comfort range',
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
              onClick={() => trackWhatsAppClick({ ...trackingContext(), label: 'malaysia_2027_form_success_wa' })}
              className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#0b7a53] px-4 text-sm font-bold text-white shadow-sm transition hover:bg-[#096845]"
            >
              <MessageCircle size={17} aria-hidden="true" />
              Get Instant Reply on WhatsApp
            </a>
            <a
              href={`tel:+${cleanWaDigits}`}
              onClick={() => trackPhoneClick({ ...trackingContext(), label: 'malaysia_2027_form_success_phone' })}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-[#061c2e] transition hover:bg-slate-50"
            >
              <Phone size={16} aria-hidden="true" />
              Call Desk
            </a>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4 text-xs text-slate-500">
            <Link href="/study-in-malaysia-from-bangladesh" className="font-semibold text-[#0d5e66] underline underline-offset-4">
              Read full Malaysia guide
            </Link>
            <button
              type="button"
              onClick={resetForm}
              className="font-semibold text-slate-600 underline underline-offset-4 hover:text-[#061c2e]"
            >
              Submit another profile
            </button>
          </div>
        </div>
      ) : (
        <form ref={formRef} onSubmit={handleSubmit} noValidate className="px-5 py-5 sm:px-6">
          {/* Hidden Honeypot */}
          <div className="hidden" aria-hidden="true">
            <label htmlFor="my-company-website">Company Website</label>
            <input
              id="my-company-website"
              name="companyWebsite"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={fields.companyWebsite}
              onChange={e => setFields(old => ({ ...old, companyWebsite: e.target.value }))}
            />
          </div>

          {selection && (
            <div className="mb-4 flex items-center justify-between gap-2 rounded-xl border border-teal-300 bg-teal-50 px-3.5 py-2.5 text-xs">
              <div className="flex min-w-0 items-center gap-2">
                <Building2 size={15} className="shrink-0 text-[#0d7377]" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="font-bold text-teal-950">Shortlist Focus: {selection.name}</p>
                  <p className="truncate text-teal-800">{selection.note}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClearSelection}
                aria-label={`Remove ${selection.name}`}
                className="grid size-7 shrink-0 place-items-center rounded-lg text-teal-800 hover:bg-teal-100"
              >
                <X size={15} />
              </button>
            </div>
          )}

          {step === 1 ? (
            <div className="space-y-4">
              {/* 1. Academic Background Chips */}
              <div data-field="academicLevel">
                <span className="block text-[12.5px] font-extrabold uppercase tracking-wide text-[#061c2e]">
                  1. Current Qualification <span className="text-red-600">*</span>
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
                            ? 'border-[#0d7377] bg-[#0d7377] text-white shadow-sm'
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

              {/* 2. Target Degree Chips */}
              <div data-field="targetDegree">
                <span className="block text-[12.5px] font-extrabold uppercase tracking-wide text-[#061c2e]">
                  2. Target Program in Malaysia <span className="text-red-600">*</span>
                </span>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {DEGREE_CHIPS.map(chip => {
                    const active = fields.targetDegree === chip.value;
                    return (
                      <button
                        key={chip.value}
                        type="button"
                        onClick={() => update('targetDegree', chip.value)}
                        className={`min-h-[38px] rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                          active
                            ? 'border-[#061c2e] bg-[#061c2e] text-white shadow-sm'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-white'
                        }`}
                      >
                        {chip.short}
                      </button>
                    );
                  })}
                </div>
                {errorFor('targetDegree')}
              </div>

              {/* Dynamic Instant MQA Match Banner */}
              {liveMatchHint && (
                <div className="flex items-start gap-2.5 rounded-xl border border-green-300 bg-green-50 px-3.5 py-2.5 text-xs leading-5 text-green-900">
                  <BadgeCheck size={17} className="mt-0.5 shrink-0 text-[#0b7a53]" aria-hidden="true" />
                  <p>
                    <strong>Instant MQA Match:</strong> {liveMatchHint.text}
                  </p>
                </div>
              )}

              {/* 3. GPA / Results + 4. English / MOI */}
              <div className="grid gap-3.5 sm:grid-cols-2">
                <div>
                  <label htmlFor="my-gpaResult" className="block text-[12.5px] font-extrabold uppercase tracking-wide text-[#061c2e]">
                    3. GPA / O-A Level / CGPA <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="my-gpaResult"
                    name="gpaResult"
                    type="text"
                    placeholder="e.g. HSC 4.50 or 5 O-Levels"
                    value={fields.gpaResult}
                    onChange={e => update('gpaResult', e.target.value)}
                    className={inputClass}
                    {...ariaFor('gpaResult')}
                  />
                  {errorFor('gpaResult')}
                </div>

                <div>
                  <label htmlFor="my-englishStatus" className="block text-[12.5px] font-extrabold uppercase tracking-wide text-[#061c2e]">
                    4. IELTS / English Status <span className="text-red-600">*</span>
                  </label>
                  <select
                    id="my-englishStatus"
                    name="englishStatus"
                    value={fields.englishStatus}
                    onChange={e => update('englishStatus', e.target.value)}
                    className={inputClass}
                    {...ariaFor('englishStatus')}
                  >
                    <option value="">Select English status...</option>
                    {malaysiaEnglishReadiness.map(item => (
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
                Continue to Step 2 — Unlock RM + BDT ClearCost
                <ArrowRight size={18} aria-hidden="true" />
              </button>

              <div className="space-y-1 text-center">
                <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11.5px] font-semibold text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <ShieldCheck size={13} className="text-[#0b7a53]" aria-hidden="true" />
                    BDT 0 File Opening
                  </span>
                  <span aria-hidden="true">•</span>
                  <span className="font-bold text-[#0b7a53]">BDT 0 EduExpress Service Fee</span>
                </div>
                <p className="text-[11px] font-medium text-slate-400">
                  Academic higher-education admissions only — no work or job visas.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Step 1 Summary + Deliverables Preview */}
              <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-3">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate font-bold text-teal-950">
                    {fields.targetDegree} · {fields.gpaResult}
                  </span>
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="inline-flex shrink-0 items-center gap-1 font-bold text-[#0d5e66] hover:underline"
                  >
                    <ArrowLeft size={12} aria-hidden="true" />
                    Edit
                  </button>
                </div>
                <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 border-t border-teal-200/80 pt-2 text-[11.5px] font-semibold text-teal-900">
                  <span className="inline-flex items-center gap-1">
                    <FileSpreadsheet size={13} className="text-[#0d7377]" aria-hidden="true" />
                    RM + BDT ClearCost
                  </span>
                  <span>✓ 3 Best-Fit MQA Unis</span>
                  <span>✓ EMGS Visa Checklist</span>
                </div>
              </div>

              <div>
                <label htmlFor="my-name" className="block text-[12.5px] font-extrabold uppercase tracking-wide text-[#061c2e]">
                  Student or Guardian Full Name <span className="text-red-600">*</span>
                </label>
                <input
                  id="my-name"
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
                  <label htmlFor="my-phone" className="block text-[12.5px] font-extrabold uppercase tracking-wide text-[#061c2e]">
                    Phone / WhatsApp <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="my-phone"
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
                  <label htmlFor="my-email" className="block text-[12.5px] font-extrabold uppercase tracking-wide text-[#061c2e]">
                    Email <span className="font-normal normal-case text-slate-500">(optional)</span>
                  </label>
                  <input
                    id="my-email"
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
                <span className="block text-[12.5px] font-extrabold uppercase tracking-wide text-[#061c2e]">
                  How should we share your ClearCost Sheet?
                </span>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {malaysiaCounselingModes.map(mode => {
                    const active = fields.counselingMode === mode;
                    return (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => update('counselingMode', mode)}
                        className={`min-h-[42px] rounded-xl border px-3 py-2 text-left text-xs font-bold transition ${
                          active
                            ? 'border-[#0d7377] bg-teal-50 text-teal-950 ring-1 ring-[#0d7377]/30'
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
                    id="my-consent"
                    name="consent"
                    type="checkbox"
                    checked={fields.consent}
                    onChange={e => update('consent', e.target.checked)}
                    className="mt-0.5 size-4 shrink-0 rounded border-slate-300 accent-[#0d7377]"
                    {...ariaFor('consent')}
                  />
                  <span>
                    I agree to EduExpress International’s{' '}
                    <Link
                      href="/student-data-privacy"
                      target="_blank"
                      className="font-semibold text-[#0d5e66] underline underline-offset-2"
                    >
                      Student Data Privacy Policy
                    </Link>{' '}
                    so a Malaysia admissions counselor can contact me by phone or WhatsApp with my MQA shortlist &amp; ClearCost Sheet.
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
                BDT 0 consultancy fee · Academic admissions only (no work/job visas)
              </p>
            </div>
          )}
        </form>
      )}
    </section>
  );
}
