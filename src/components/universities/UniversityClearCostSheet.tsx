'use client';

import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  Award,
  BedDouble,
  Building2,
  CheckCircle2,
  ClipboardList,
  Download,
  FileCheck2,
  GraduationCap,
  Loader2,
  Lock,
  MapPin,
  MessageCircle,
  Phone,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Unlock,
} from 'lucide-react';
import {
  DUE_STAGE_LABELS,
  REFUND_STATUS_LABELS,
  calculateSheetTotals,
  formatCurrencyMap,
  formatMoney,
  type ClearCostLineItem,
} from '@/lib/clear-cost-policy';
import { buildAlignedProgramClearCostData } from '@/lib/clear-cost-program-builder';
import { CSCA_MASTER_OFFER, type ClearCostBlueprintData } from '@/lib/clear-cost-blueprint-shared';
import {
  analyticsAllowed,
  captureUtmParameters,
  createConversionEventId,
  getUtmParameters,
  trackAssessmentStart,
  trackAssessmentSubmit,
  trackCostSheetDownloaded,
  trackWhatsAppClick,
} from '@/lib/conversion-events';
import { getConsentedSubmissionMetaParams } from '@/lib/meta-param-builder-client';
import { UNIVERSITY_ENQUIRY_PRIVACY_VERSION } from '@/lib/university-enquiry';
import { config } from '@/lib/config';
import type { UniversityProgramDetail } from '@/types/university-profile';
import type { UniversityScholarshipOption } from '@/types/university-scholarship';

type ClearCostTab = 'fees' | 'scholarships' | 'requirements' | 'services';

interface UnlockedLeadState {
  name: string;
  phone: string;
  intake: string;
  unlockedAt: string;
}

type Props = {
  university: {
    name: string;
    slug: string;
    city: string;
    country: string;
    recognitionAuthority?: string;
  };
  programs: UniversityProgramDetail[];
  fallbackDocuments?: string[];
  selectedProgramId: string;
  onSelectProgramId: (id: string) => void;
  scholarshipOptions: UniversityScholarshipOption[];
  clearCostBlueprints?: ClearCostBlueprintData[];
  selectedScholarship: UniversityScholarshipOption | null;
  onSelectScholarship: (option: UniversityScholarshipOption | null) => void;
  intakeLabel?: string;
  assessmentHref?: string;
};

const INTAKE_CHOICES = ['September 2027', 'March 2027', 'Next Available Intake'];

const EDUEXPRESS_SERVICES = [
  {
    title: '1. Free Profile & Education Fit Assessment',
    detail:
      'GPA, study-gap, and eligibility audit across Diploma, Language, Bachelor’s, Master’s, and PhD tracks with a 1-working-day turnaround.',
  },
  {
    title: '2. Accredited University & Major Shortlisting',
    detail:
      'Every institution is verified against official recognition registers (MOE, MQA, UKVI, and European ministries) under The Better Education Standard.',
  },
  {
    title: '3. Scholarship Strategy & Filing',
    detail:
      'Guided applications for CSC, Provincial, University Merit, and Yenching tracks — plus complimentary CSCA Master Pro (cscamaster.com) prep for China undergraduate files.',
  },
  {
    title: '4. Admission Notice, JW201/JW202 & Student Visa Processing',
    detail:
      'Document verification, official university portal submission, offer & JW201/JW202 or EMGS/eVAL coordination, and complete student visa file preparation.',
  },
  {
    title: '5. Pre-Departure Briefing, Travel & Airport Pickup',
    detail:
      'Pre-departure orientation in Dhaka, arrival checklists, travel coordination, and airport pickup support for admitted students.',
  },
];

function sanitizeUniversityOnlyLineItems(
  items: ClearCostLineItem[],
  universityName: string,
  studyCurrency: ClearCostLineItem['currency'],
): ClearCostLineItem[] {
  return items
    .filter(
      (it) =>
        it.bucket !== 'eduexpress_service' &&
        !(it.isDeduction && (it.id === 'schol-waiver-deduction' || /scholarship/i.test(it.item))),
    )
    .map((it) => {
      if (
        it.id === 'bp-china-first-app' ||
        it.id === 'china-first-app-included' ||
        /included in china package/i.test(it.recipient)
      ) {
        const feeMatch = (it.notes || '').match(/\b(CNY|RMB|USD|EUR|GBP|MYR)\s*([\d,]+)/i);
        const parsedAmt = feeMatch ? Number(feeMatch[2].replaceAll(',', '')) : null;
        const parsedCur = (
          feeMatch ? feeMatch[1].toUpperCase().replace('RMB', 'CNY') : studyCurrency
        ) as ClearCostLineItem['currency'];
        return {
          ...it,
          item: 'University Application Fee (One-Time)',
          amount: parsedAmt && Number.isFinite(parsedAmt) ? parsedAmt : null,
          currency: parsedCur,
          displayAmount: parsedAmt ? undefined : 'Per university portal',
          recipient: universityName,
          refundStatus: 'non_refundable' as const,
          notes: 'Official university application fee (confirm any waiver options with an EduExpress counselor).',
        };
      }
      return it;
    });
}

export default function UniversityClearCostSheet({
  university,
  programs,
  fallbackDocuments = [],
  selectedProgramId,
  onSelectProgramId,
  scholarshipOptions,
  clearCostBlueprints = [],
  intakeLabel = 'September 2027',
  assessmentHref = '#university-enquiry',
}: Props) {
  const formId = useId();
  const storageKey = `edx_clearcost_unlock_${university.slug}`;

  const selectedProgram = useMemo(
    () => programs.find((p) => p.id === selectedProgramId) || programs[0],
    [programs, selectedProgramId],
  );

  const aligned = useMemo(
    () =>
      buildAlignedProgramClearCostData({
        universityName: university.name,
        country: university.country,
        program: selectedProgram,
        scholarshipOptions,
        fallbackDocuments,
        blueprints: clearCostBlueprints,
      }),
    [university.name, university.country, selectedProgram, scholarshipOptions, fallbackDocuments, clearCostBlueprints],
  );

  const {
    studyCurrency,
    lineItems: rawAlignedItems,
    dormitoryOptions,
    scholarshipTiers,
    requiredDocuments,
    programRequirements,
    cscaRequirement,
  } = aligned;

  // Strictly University & Official Host-Country costs ONLY (zero EduExpress service fee lines in public instant view!)
  const universityBaseItems = useMemo(
    () => sanitizeUniversityOnlyLineItems(rawAlignedItems, university.name, studyCurrency),
    [rawAlignedItems, university.name, studyCurrency],
  );

  // Unlock gate state
  const [unlockedLead, setUnlockedLead] = useState<UnlockedLeadState | null>(null);
  const [activeTab, setActiveTab] = useState<ClearCostTab>('fees');
  const [checkedDocs, setCheckedDocs] = useState<Record<number, boolean>>({});

  // Lead capture form state
  const [leadName, setLeadName] = useState('');
  const [leadPhone, setLeadPhone] = useState('');
  const [leadIntake, setLeadIntake] = useState(
    INTAKE_CHOICES.includes(intakeLabel) ? intakeLabel : 'September 2027',
  );
  const [leadConsent, setLeadConsent] = useState(true);
  const [formErrors, setFormErrors] = useState<{ name?: string; phone?: string; consent?: string }>({});
  const [unlocking, setUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const startedRef = useRef(false);

  // Interactive university cost planning state (after unlock)
  const [fxRateInput, setFxRateInput] = useState<string>('');
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [downloadedOnce, setDownloadedOnce] = useState(false);

  useEffect(() => {
    captureUtmParameters();
    let active = true;
    const rafId = window.requestAnimationFrame(() => {
      if (!active) return;
      try {
        const saved = window.sessionStorage.getItem(storageKey);
        if (saved) {
          const parsed = JSON.parse(saved) as UnlockedLeadState;
          if (parsed?.name && parsed?.phone) {
            setUnlockedLead(parsed);
          }
        }
      } catch {
        // ignore storage errors
      }
    });
    return () => {
      active = false;
      window.cancelAnimationFrame(rafId);
    };
  }, [storageKey]);

  const fxRateToBdt = useMemo(() => {
    const parsed = Number(fxRateInput.trim());
    return fxRateInput.trim() && Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }, [fxRateInput]);

  const editableUniversityItems = useMemo(
    () =>
      universityBaseItems.map((item) => {
        if (!(item.id in overrides)) return item;
        const raw = overrides[item.id].trim();
        if (!raw) return { ...item, amount: null, displayAmount: 'To be confirmed' };
        const n = Number(raw);
        if (!Number.isFinite(n) || n < 0) return item;
        return { ...item, amount: n, displayAmount: undefined };
      }),
    [universityBaseItems, overrides],
  );

  const universityTotals = useMemo(
    () => calculateSheetTotals(editableUniversityItems, studyCurrency, fxRateToBdt),
    [editableUniversityItems, studyCurrency, fxRateToBdt],
  );

  const tuitionItem = useMemo(
    () => universityBaseItems.find((it) => !it.isDeduction && /tuition/i.test(it.item)),
    [universityBaseItems],
  );

  const tuitionHeadline = useMemo(() => {
    if (tuitionItem?.amount !== null && tuitionItem?.amount !== undefined) {
      return `${formatMoney(tuitionItem.amount, tuitionItem.currency)} / Year`;
    }
    return tuitionItem?.displayAmount || 'See itemized guide';
  }, [tuitionItem]);

  const hasStipendScholarship = useMemo(
    () => scholarshipTiers.some((t) => Boolean(t.stipend && !/^none$|^no$|^n\/a$|^0$/i.test(t.stipend.trim()))),
    [scholarshipTiers],
  );

  const downloadInstantGuidePdf = async (studentNameOverride?: string) => {
    if (!selectedProgram) return;
    setDownloading(true);
    setDownloadError(null);
    try {
      const res = await fetch('/api/clear-cost/preview-pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'university',
          studentName: studentNameOverride || unlockedLead?.name || undefined,
          universityName: university.name,
          universitySlug: university.slug,
          city: university.city,
          country: university.country,
          programName: selectedProgram.name,
          degreeLevel: selectedProgram.level,
          intake: unlockedLead?.intake || leadIntake || selectedProgram.intake || intakeLabel,
          studyCurrency,
          fxRateToBdt,
          lineItems: editableUniversityItems,
          dormitoryOptions,
          scholarshipTiers,
          requiredDocuments,
          programRequirements,
          cscaRequirement,
        }),
      });
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || 'Could not generate ClearCost University Guide PDF.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `EduExpress-ClearCost-${university.slug}-${selectedProgram.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .slice(0, 42)}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setDownloadedOnce(true);

      trackCostSheetDownloaded({
        destination: university.country.toLowerCase(),
        university: university.slug,
        label: selectedProgram.name,
      });
    } catch (err) {
      setDownloadError(err instanceof Error ? err.message : 'Could not download ClearCost PDF.');
    } finally {
      setDownloading(false);
    }
  };

  const handleFormFocus = () => {
    if (startedRef.current) return;
    startedRef.current = true;
    trackAssessmentStart({
      destination: university.country,
      label: 'clearcost_sheet_unlock',
      university_slug: university.slug,
    });
  };

  const handleUnlockSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const errs: { name?: string; phone?: string; consent?: string } = {};
    const cleanName = leadName.trim();
    const cleanPhone = leadPhone.trim();
    const phoneDigits = cleanPhone.replace(/\D/g, '');
    if (cleanName.length < 2) errs.name = 'Enter your full name.';
    if (!/^\+?[\d\s().-]+$/.test(cleanPhone) || phoneDigits.length < 7 || phoneDigits.length > 15) {
      errs.phone = 'Enter a valid WhatsApp number (e.g. +880 17XX-XXXXXX).';
    }
    if (!leadConsent) errs.consent = 'Please confirm consent so our counselor can reach you on WhatsApp.';
    setFormErrors(errs);
    setUnlockError(null);
    if (Object.keys(errs).length > 0) return;

    setUnlocking(true);
    const metaEventId = createConversionEventId('lead');
    const destinationSlug =
      university.country === 'United Kingdom'
        ? 'uk'
        : university.country.toLowerCase().replace(/\s+/g, '-');

    try {
      const metaParams = await getConsentedSubmissionMetaParams();
      const response = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: cleanName,
          phone: cleanPhone,
          country: university.country,
          university: university.name,
          program: selectedProgram ? `${selectedProgram.level} - ${selectedProgram.name}` : 'Selected University Program',
          source: 'clearcost_sheet_unlock',
          leadType: 'clearcost_unlock',
          destinationInterest: destinationSlug,
          message: [
            `ClearCost Sheet Unlock Request: ${university.name}`,
            selectedProgram ? `Program: ${selectedProgram.level} · ${selectedProgram.name}` : null,
            `Target Intake: ${leadIntake}`,
            'Requested: Instant 1-page University Cost Guide unlocked; follow up with Official 2-Page Counselor ClearCost Dossier & scholarship GPA review.',
          ]
            .filter(Boolean)
            .join('\n'),
          notes: `University: ${university.name} | Source: ClearCost Sheet Unlock (${leadIntake})`,
          assessment: {
            academicLevel: selectedProgram?.level || '',
            subject: selectedProgram?.name || '',
            intake: leadIntake,
            preferredCountries: [destinationSlug],
          },
          consent: true,
          consentTimestamp: new Date().toISOString(),
          consentPolicyVersion: UNIVERSITY_ENQUIRY_PRIVACY_VERSION,
          landingPage: typeof window !== 'undefined' ? window.location.pathname : `/universities/${university.slug}`,
          utm: getUtmParameters(),
          trackingConsent: analyticsAllowed(),
          metaEventId,
          ...metaParams,
        }),
      });

      if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        throw new Error(errJson.error || 'Could not save your details. Please check your WhatsApp number and retry.');
      }

      trackAssessmentSubmit({
        destination: university.country,
        label: 'clearcost_sheet_unlock',
        university_slug: university.slug,
        eventId: metaEventId,
      });

      const savedState: UnlockedLeadState = {
        name: cleanName,
        phone: cleanPhone,
        intake: leadIntake,
        unlockedAt: new Date().toISOString(),
      };
      setUnlockedLead(savedState);
      try {
        window.sessionStorage.setItem(storageKey, JSON.stringify(savedState));
      } catch {
        // ignore storage errors
      }

      // Auto-download the personalized 1-Page Instant University Cost Guide PDF right upon unlock!
      await downloadInstantGuidePdf(cleanName);
    } catch (err) {
      setUnlockError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setUnlocking(false);
    }
  };

  const whatsappText = encodeURIComponent(
    [
      `Assalamu alaikum EduExpress International.`,
      unlockedLead?.name ? `My name is ${unlockedLead.name}.` : null,
      `I unlocked the ClearCost University Cost Guide for ${university.name}${
        selectedProgram ? ` (${selectedProgram.level} - ${selectedProgram.name})` : ''
      } for ${unlockedLead?.intake || leadIntake}.`,
      `Please share the Official 2-Page Counselor-Issued ClearCost Dossier with my GPA-matched scholarship net payable, Year 2+ renewal conditions, and admission guidance.`,
    ]
      .filter(Boolean)
      .join(' '),
  );
  const whatsappDigits = config.contact.whatsapp.replace(/\D/g, '');
  const whatsappUrl = `https://wa.me/${whatsappDigits}?text=${whatsappText}`;

  const tabs: Array<{ id: ClearCostTab; label: string; badge?: string; highlight?: boolean }> = [
    { id: 'fees', label: 'University Fees & Dorms' },
    {
      id: 'scholarships',
      label: 'Scholarships & Official Dossier',
      badge: scholarshipTiers.length > 0 ? `${scholarshipTiers.length} Tiers` : undefined,
      highlight: scholarshipTiers.length > 0,
    },
    {
      id: 'requirements',
      label: 'Requirements, CSCA & Docs',
      badge: cscaRequirement ? 'CSCA' : requiredDocuments.length > 0 ? `${requiredDocuments.length} Docs` : undefined,
    },
    { id: 'services', label: 'EduExpress Services & Contact' },
  ];

  const uniSections: Array<{ key: 'pre_departure_third_party' | 'host_country_university'; code: string; title: string }> = [
    { key: 'pre_departure_third_party', code: 'SECTION A', title: 'Pre-Departure University & Official Fees' },
    { key: 'host_country_university', code: 'SECTION B', title: 'Annual Tuition, Campus Dormitory & Arrival Statutory Fees' },
  ];

  return (
    <div className="space-y-6">
      {/* Executive Header */}
      <div className="flex flex-col gap-4 border-b border-[#e4e4dc] pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#eef7f3] px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#0c3733]">
            <ShieldCheck size={13} className="text-[#1b7a57]" aria-hidden="true" />
            {aligned.sourceMode === 'verified_blueprint'
              ? 'Admin-Verified University Cost Data · Prepared by EduExpress International'
              : 'ClearCost™ University Cost Breakdown · Prepared by EduExpress International'}
          </span>
          <h2 className="mt-2.5 font-display text-2xl font-black tracking-tight text-[#101f1b] sm:text-3xl">
            {university.name} — ClearCost™ University Cost Guide
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm leading-6 text-[#48564f]">
            Transparent, program-specific university tuition, dormitory room tiers, documented scholarships, and entry requirements — compiled by EduExpress International.
          </p>
        </div>

        {unlockedLead && (
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void downloadInstantGuidePdf()}
              disabled={downloading || !selectedProgram}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#0c3733] px-5 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#0f4a42] disabled:opacity-60"
            >
              {downloading ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}
              {downloading ? 'Generating 1-Page PDF…' : 'Download 1-Page University Guide (PDF)'}
            </button>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() =>
                trackWhatsAppClick({ destination: university.country.toLowerCase(), label: 'clearcost_upgrade_official' })
              }
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#e9a21b] px-4 py-2.5 text-xs font-extrabold text-[#101f1b] shadow-sm transition hover:bg-[#d89312]"
            >
              <MessageCircle size={15} /> Get Official 2-Page Counselor Dossier
            </a>
          </div>
        )}
      </div>

      {/* High-Level Public Snapshot Strip (SEO-friendly & clear even before unlocking) */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-[#e4e4dc] bg-[#fbfbf8] p-4">
          <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#6b7770]">Selected Program</p>
          <p className="mt-1 text-sm font-black text-[#0c3733] line-clamp-1">
            {selectedProgram ? `${selectedProgram.level} · ${selectedProgram.name}` : university.name}
          </p>
          <p className="mt-0.5 text-[11px] text-[#48564f]">
            {university.city}, {university.country}
          </p>
        </div>

        <div className="rounded-xl border border-[#e4e4dc] bg-[#fbfbf8] p-4">
          <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#6b7770]">Published Tuition</p>
          <p className="mt-1 font-display text-lg font-black tabular-nums text-[#101f1b]">{tuitionHeadline}</p>
          <p className="mt-0.5 text-[11px] text-[#48564f]">Gross university tuition before scholarship</p>
        </div>

        <div className="rounded-xl border border-[#e9a21b]/60 bg-[#fef6e0] p-4">
          <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#0c3733]">Scholarships Documented</p>
          <p className="mt-1 text-sm font-black text-[#0c3733]">
            {scholarshipTiers.length > 0
              ? `${scholarshipTiers.length} Track${scholarshipTiers.length > 1 ? 's' : ''} · Up to ${scholarshipTiers[0].tuitionCoverage}`
              : 'Merit & Quota Waivers Available'}
          </p>
          <p className="mt-0.5 text-[11px] font-semibold text-[#48564f]">
            {hasStipendScholarship
              ? '★ Includes monthly stipend option (subject to GPA & award letter)'
              : 'Unlock below to view itemized university costs & scholarship overview'}
          </p>
        </div>
      </div>

      {/* STATE 1: LEAD-GATED UNLOCK EXPERIENCE */}
      {!unlockedLead ? (
        <div className="overflow-hidden rounded-2xl border-2 border-[#0c3733]/20 bg-white shadow-sm">
          {/* Preview Bar of the 4 Locked Tabs */}
          <div className="flex flex-wrap items-center gap-2 border-b border-[#e4e4dc] bg-[#fbfbf8] px-4 py-3 text-[11.5px] font-bold text-[#6b7770]">
            {tabs.map((t) => (
              <span
                key={t.id}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#e4e4dc] bg-white px-3 py-1.5"
              >
                <Lock size={12} className="text-[#0c3733]" aria-hidden="true" />
                <span>{t.label}</span>
                {t.badge && (
                  <span className="rounded bg-[#fef6e0] px-1.5 py-0.5 text-[10px] font-extrabold text-[#0c3733]">
                    {t.badge}
                  </span>
                )}
              </span>
            ))}
          </div>

          <div className="grid gap-6 p-5 sm:p-7 lg:grid-cols-[1.05fr_0.95fr] lg:items-start">
            {/* Left Column: Value Proposition + Clear 2-Tier Format Contrast */}
            <div className="space-y-4">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#fef6e0] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#0c3733]">
                  <Sparkles size={12} className="text-[#e9a21b]" /> Instant Unlock · 100% Free
                </span>
                <h3 className="mt-2.5 font-display text-xl font-black text-[#101f1b] sm:text-2xl">
                  Unlock {university.name} Itemized Fees &amp; Instant 1-Page Cost PDF
                </h3>
                <p className="mt-1.5 text-xs leading-6 text-[#48564f] sm:text-sm">
                  Share your name, target subject, and WhatsApp number once to immediately inspect all organized ClearCost™ tabs and download your personalized 1-page university cost sheet.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-[#e4e4dc] bg-[#fbfbf8] p-4 space-y-2">
                  <p className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#0c3733]">
                    <Unlock size={13} className="text-[#1b7a57]" /> Instant Web Guide (1-Page PDF)
                  </p>
                  <ul className="space-y-1.5 text-xs text-[#48564f]">
                    <li className="flex items-start gap-1.5">
                      <CheckCircle2 size={13} className="mt-0.5 shrink-0 text-[#1b7a57]" />
                      <span>Itemized university tuition, dorms, insurance, medical &amp; residence permit</span>
                    </li>
                    <li className="flex items-start gap-1.5">
                      <CheckCircle2 size={13} className="mt-0.5 shrink-0 text-[#1b7a57]" />
                      <span>Lowest + 2-Bed &amp; 1-Bed campus dormitory rates</span>
                    </li>
                    <li className="flex items-start gap-1.5">
                      <CheckCircle2 size={13} className="mt-0.5 shrink-0 text-[#1b7a57]" />
                      <span>Scholarship overview, entry criteria &amp; CSCA guide</span>
                    </li>
                  </ul>
                </div>

                <div className="rounded-xl border-2 border-[#e9a21b] bg-[#fef6e0]/70 p-4 space-y-2">
                  <p className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#0c3733]">
                    <Award size={13} className="text-[#0c3733]" /> Counselor 2-Page Official Dossier
                  </p>
                  <ul className="space-y-1.5 text-xs text-[#101f1b]">
                    <li className="flex items-start gap-1.5">
                      <CheckCircle2 size={13} className="mt-0.5 shrink-0 text-[#0c3733]" />
                      <span>
                        <strong>GPA-matched Net Payable</strong> after scholarship waivers &amp; monthly stipends
                      </span>
                    </li>
                    <li className="flex items-start gap-1.5">
                      <CheckCircle2 size={13} className="mt-0.5 shrink-0 text-[#0c3733]" />
                      <span>
                        <strong>Year 2+ Renewal Rules</strong> &amp; full Page 2 Document Checklist
                      </span>
                    </li>
                    <li className="flex items-start gap-1.5">
                      <CheckCircle2 size={13} className="mt-0.5 shrink-0 text-[#0c3733]" />
                      <span>
                        <strong>FREE CSCA Master Pro</strong> code + Live QR verification by Dhaka Desk
                      </span>
                    </li>
                  </ul>
                </div>
              </div>
            </div>

            {/* Right Column: Fast 4-Field Lead Capture Form */}
            <form
              onSubmit={handleUnlockSubmit}
              noValidate
              className="rounded-2xl border border-[#0c3733]/20 bg-[#fbfbf8] p-5 space-y-3.5"
            >
              <div className="border-b border-[#e4e4dc] pb-3">
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#0c3733]">
                  Step 1 · Enter Details to Unlock Immediately
                </p>
                <p className="mt-0.5 text-[11.5px] text-[#48564f]">
                  University locked to <strong>{university.name}</strong> ({university.country})
                </p>
              </div>

              <div>
                <label htmlFor={`${formId}-name`} className="block text-xs font-bold text-[#101f1b]">
                  Full Name <span className="text-[#b4462f]">*</span>
                </label>
                <input
                  id={`${formId}-name`}
                  type="text"
                  required
                  value={leadName}
                  onFocus={handleFormFocus}
                  onChange={(e) => {
                    setLeadName(e.target.value);
                    if (formErrors.name) setFormErrors((p) => ({ ...p, name: undefined }));
                  }}
                  placeholder="e.g. Tanvir Ahmed"
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-[#d6d6cc] bg-white px-3 text-xs font-semibold text-[#101f1b] outline-none focus:border-[#0c3733]"
                />
                {formErrors.name && <p className="mt-1 text-[11px] font-semibold text-[#b4462f]">{formErrors.name}</p>}
              </div>

              <div>
                <label htmlFor={`${formId}-phone`} className="block text-xs font-bold text-[#101f1b]">
                  WhatsApp Number <span className="text-[#b4462f]">*</span>
                </label>
                <input
                  id={`${formId}-phone`}
                  type="tel"
                  inputMode="tel"
                  required
                  value={leadPhone}
                  onFocus={handleFormFocus}
                  onChange={(e) => {
                    setLeadPhone(e.target.value);
                    if (formErrors.phone) setFormErrors((p) => ({ ...p, phone: undefined }));
                  }}
                  placeholder="e.g. +880 17XX-XXXXXX"
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-[#d6d6cc] bg-white px-3 text-xs font-semibold text-[#101f1b] outline-none focus:border-[#0c3733]"
                />
                {formErrors.phone && (
                  <p className="mt-1 text-[11px] font-semibold text-[#b4462f]">{formErrors.phone}</p>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor={`${formId}-program`} className="block text-xs font-bold text-[#101f1b]">
                    Target Subject / Program <span className="text-[#b4462f]">*</span>
                  </label>
                  <select
                    id={`${formId}-program`}
                    value={selectedProgram?.id || ''}
                    onFocus={handleFormFocus}
                    onChange={(e) => {
                      onSelectProgramId(e.target.value);
                      setOverrides({});
                    }}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-[#d6d6cc] bg-white px-2.5 text-xs font-semibold text-[#101f1b] outline-none focus:border-[#0c3733]"
                  >
                    {programs.map((prog) => (
                      <option key={prog.id} value={prog.id}>
                        {prog.level} · {prog.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor={`${formId}-intake`} className="block text-xs font-bold text-[#101f1b]">
                    Target Intake
                  </label>
                  <select
                    id={`${formId}-intake`}
                    value={leadIntake}
                    onFocus={handleFormFocus}
                    onChange={(e) => setLeadIntake(e.target.value)}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-[#d6d6cc] bg-white px-2.5 text-xs font-semibold text-[#101f1b] outline-none focus:border-[#0c3733]"
                  >
                    {INTAKE_CHOICES.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <label className="flex cursor-pointer items-start gap-2 text-[11px] leading-4 text-[#48564f]">
                <input
                  type="checkbox"
                  checked={leadConsent}
                  onChange={(e) => {
                    setLeadConsent(e.target.checked);
                    if (formErrors.consent) setFormErrors((p) => ({ ...p, consent: undefined }));
                  }}
                  className="mt-0.5 size-4 shrink-0 accent-[#0c3733]"
                />
                <span>
                  I agree to the{' '}
                  <Link href="/privacy" className="font-bold text-[#0c3733] underline">
                    privacy policy
                  </Link>{' '}
                  and allow an EduExpress counselor to share scholarship &amp; admission guidance on WhatsApp.
                </span>
              </label>
              {formErrors.consent && (
                <p className="text-[11px] font-semibold text-[#b4462f]">{formErrors.consent}</p>
              )}

              {unlockError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-[#b4462f]/30 bg-[#fdf3f1] px-3 py-2.5 text-xs font-semibold text-[#b4462f]"
                >
                  <AlertCircle size={14} className="mt-0.5 shrink-0" />
                  <span>{unlockError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={unlocking || !selectedProgram}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#e9a21b] px-5 py-3 text-sm font-extrabold text-[#101f1b] shadow-sm transition hover:bg-[#d89312] disabled:opacity-60"
              >
                {unlocking ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
                {unlocking ? 'Unlocking & Preparing Your PDF…' : 'Unlock ClearCost™ Guide & Download PDF'}
              </button>
              <p className="text-center text-[10.5px] text-[#6b7770]">
                Instant 1-page university PDF download · Zero payment or documents required.
              </p>
            </form>
          </div>
        </div>
      ) : (
        /* STATE 2: UNLOCKED ORGANIZED 4-TAB CLEARCOST HUB */
        <div className="space-y-5">
          {/* Unlocked Success Strip + Direct Counselor Upgrade Path */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1b7a57]/30 bg-[#eef7f3] px-4 py-3 text-xs text-[#0c3733]">
            <span className="flex items-center gap-2 font-semibold">
              <CheckCircle2 size={16} className="shrink-0 text-[#1b7a57]" />
              <span>
                Unlocked for <strong>{unlockedLead.name}</strong> ({unlockedLead.intake}).
                {downloadedOnce
                  ? ' Your 1-Page University Cost Guide PDF has been downloaded.'
                  : ' Explore the organized tabs below or download your 1-Page PDF.'}{' '}
                Want your <strong>GPA-matched 2-Page Official Counselor Dossier</strong>?
              </span>
            </span>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() =>
                trackWhatsAppClick({ destination: university.country.toLowerCase(), label: 'clearcost_post_unlock_wa' })
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0c3733] px-3.5 py-1.5 font-extrabold text-white hover:bg-[#0f4a42]"
            >
              <MessageCircle size={13} /> Message Counselor on WhatsApp
            </a>
          </div>

          {downloadError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-[#b4462f]/30 bg-[#fdf3f1] px-4 py-3 text-xs font-medium text-[#b4462f]"
            >
              <AlertCircle size={16} className="mt-0.5 shrink-0" />
              <span>{downloadError}</span>
            </div>
          )}

          {/* Clean Program & Optional FX Controls */}
          <div className="grid gap-3 rounded-2xl border border-[#e4e4dc] bg-[#fbfbf8] p-4 sm:grid-cols-2">
            <label className="block text-xs font-bold text-[#48564f]">
              Switch Program ({programs.length} listed)
              <select
                value={selectedProgram?.id || ''}
                onChange={(e) => {
                  onSelectProgramId(e.target.value);
                  setOverrides({});
                }}
                className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#d6d6cc] bg-white px-3 text-xs font-semibold text-[#101f1b] outline-none focus:border-[#0c3733]"
              >
                {programs.map((prog) => (
                  <option key={prog.id} value={prog.id}>
                    {prog.level} · {prog.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-bold text-[#48564f]">
              Optional Planning BDT Rate (1 {studyCurrency} = ? BDT)
              <input
                type="number"
                inputMode="decimal"
                min="0.01"
                step="any"
                value={fxRateInput}
                onChange={(e) => setFxRateInput(e.target.value)}
                placeholder={
                  studyCurrency === 'BDT'
                    ? 'Already BDT'
                    : `e.g. ${
                        studyCurrency === 'CNY'
                          ? '17.5'
                          : studyCurrency === 'MYR'
                          ? '28.5'
                          : studyCurrency === 'GBP'
                          ? '158'
                          : '135'
                      }`
                }
                disabled={studyCurrency === 'BDT'}
                className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#d6d6cc] bg-white px-3 text-xs font-semibold text-[#101f1b] outline-none focus:border-[#0c3733] disabled:bg-slate-100"
              />
            </label>
          </div>

          {/* 4 Distinct Structured ClearCost™ Tabs */}
          <div
            role="tablist"
            aria-label="ClearCost University Guide Sections"
            className="flex gap-1.5 overflow-x-auto rounded-2xl border border-[#e4e4dc] bg-[#fbfbf8] p-1.5 no-scrollbar"
          >
            {tabs.map((tabItem) => {
              const isActive = activeTab === tabItem.id;
              return (
                <button
                  key={tabItem.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveTab(tabItem.id)}
                  className={`inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition ${
                    isActive
                      ? 'bg-[#0c3733] text-white shadow-xs'
                      : 'text-[#48564f] hover:bg-white hover:text-[#0c3733]'
                  }`}
                >
                  <span>{tabItem.label}</span>
                  {tabItem.badge && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                        isActive
                          ? 'bg-[#e9a21b] text-[#101f1b]'
                          : tabItem.highlight
                          ? 'bg-[#fef6e0] text-[#0c3733]'
                          : 'bg-slate-200/80 text-slate-700'
                      }`}
                    >
                      {tabItem.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* TAB 1: PURE UNIVERSITY FEES & CAMPUS DORMITORY OPTIONS */}
          {activeTab === 'fees' && (
            <div role="tabpanel" className="space-y-5">
              <div className="overflow-hidden rounded-2xl border border-[#e4e4dc] bg-white">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[700px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="bg-[#0c3733] text-[11px] font-extrabold uppercase tracking-wider text-white">
                        <th className="px-4 py-3">University &amp; Official Cost Item</th>
                        <th className="px-4 py-3 text-right">Amount</th>
                        <th className="px-4 py-3">Paid To</th>
                        <th className="px-4 py-3">Timing</th>
                        <th className="px-4 py-3">Refund Rule</th>
                      </tr>
                    </thead>
                    <tbody>
                      {uniSections.map((sec) => {
                        const items = editableUniversityItems.filter((it) => it.bucket === sec.key);
                        if (items.length === 0) return null;
                        return (
                          <UniversitySectionRows
                            key={sec.key}
                            code={sec.code}
                            title={sec.title}
                            subtotal={formatCurrencyMap(universityTotals.byBucket[sec.key])}
                            items={items}
                            overrides={overrides}
                            onOverride={(itemId, val) => setOverrides((prev) => ({ ...prev, [itemId]: val }))}
                          />
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Pure University Total Bar (NO EduExpress service charges!) */}
                <div className="flex flex-col gap-3 border-t border-[#e4e4dc] bg-[#f6f6f2] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#0c3733]">
                      Estimated First-Year University &amp; Campus Cost (Self-Funded Base)
                    </p>
                    <p className="mt-0.5 text-xs text-[#48564f]">
                      Direct university &amp; host-country fees only (lowest dorm option included; before scholarship waivers).
                    </p>
                  </div>
                  <div className="sm:text-right">
                    <p className="font-display text-xl font-black tabular-nums text-[#0c3733]">
                      {formatCurrencyMap(universityTotals.grandTotalsByCurrency)}
                    </p>
                    {universityTotals.grandTotalBdtEquivalent !== null && studyCurrency !== 'BDT' && (
                      <p className="text-xs font-bold text-[#1b7a57]">
                        Planning BDT Equivalent: ≈ BDT{' '}
                        {universityTotals.grandTotalBdtEquivalent.toLocaleString('en-US')}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {Object.keys(overrides).length > 0 && (
                <button
                  type="button"
                  onClick={() => setOverrides({})}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0c3733] hover:underline"
                >
                  <RotateCcw size={13} /> Reset edited planning amounts
                </button>
              )}

              {/* Campus Dormitory Room Options */}
              {dormitoryOptions.length > 0 && (
                <div className="rounded-2xl border border-[#e4e4dc] bg-[#fbfbf8] p-4 sm:p-5">
                  <p className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#0c3733]">
                    <BedDouble size={15} className="text-[#1b7a57]" aria-hidden="true" />
                    Campus Dormitory Room Options (Estimate Uses Lowest Tier — 2-Bed &amp; 1-Bed Available)
                  </p>
                  <div className="mt-3 grid gap-3 sm:grid-cols-3">
                    {dormitoryOptions.map((opt, idx) => (
                      <div
                        key={`${opt.label}-${idx}`}
                        className={`rounded-xl border p-3.5 text-xs ${
                          opt.isCalculatedLowest
                            ? 'border-[#1b7a57]/40 bg-[#eef7f3]'
                            : 'border-[#e4e4dc] bg-white'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#101f1b]">{opt.label}</span>
                          {opt.isCalculatedLowest && (
                            <span className="rounded-full bg-[#1b7a57] px-2 py-0.5 text-[10px] font-bold text-white">
                              Calculated
                            </span>
                          )}
                        </div>
                        <p className="mt-1.5 font-display text-base font-black tabular-nums text-[#0c3733]">
                          {opt.displayAmount ||
                            (opt.amount !== null
                              ? `${formatMoney(opt.amount, opt.currency)} ${opt.periodLabel || '/ Year'}`
                              : 'Confirm with university')}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: SCHOLARSHIPS OVERVIEW + OFFICIAL 2-PAGE COUNSELOR DOSSIER UPGRADE */}
          {activeTab === 'scholarships' && (
            <div role="tabpanel" className="space-y-5">
              {scholarshipTiers.length > 0 ? (
                <div className="overflow-hidden rounded-2xl border-2 border-[#e9a21b] bg-white shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e9a21b]/40 bg-[#0c3733] px-4 py-3 text-white">
                    <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#e9a21b]">
                      <Sparkles size={15} className="text-[#e9a21b]" aria-hidden="true" />
                      ★ Documented Scholarship Categories — {selectedProgram?.level} · {selectedProgram?.name}
                    </p>
                    <span className="rounded-full bg-[#e9a21b] px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#101f1b]">
                      Subject to official award letter
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[620px] border-collapse text-left text-xs">
                      <thead>
                        <tr className="bg-[#f6f6f2] text-[11px] font-extrabold uppercase tracking-wider text-[#0c3733]">
                          <th className="px-4 py-2.5">Category</th>
                          <th className="px-4 py-2.5">Tuition Coverage</th>
                          <th className="px-4 py-2.5">Dorm &amp; Insurance</th>
                          <th className="px-4 py-2.5">Monthly Stipend</th>
                        </tr>
                      </thead>
                      <tbody>
                        {scholarshipTiers.map((tier, idx) => {
                          const hasStipend = Boolean(
                            tier.stipend && !/^none$|^no$|^n\/a$|^0$/i.test(tier.stipend.trim()),
                          );
                          return (
                            <tr
                              key={`${tier.category}-${idx}`}
                              className={`border-t border-[#e4e4dc] ${
                                hasStipend ? 'bg-[#fef6e0]' : idx % 2 === 1 ? 'bg-[#fbfbf8]' : 'bg-white'
                              }`}
                            >
                              <td className="px-4 py-3 font-extrabold text-[#0c3733]">
                                {tier.category}
                                {tier.title && (
                                  <span className="block text-[11px] font-normal text-[#6b7770]">{tier.title}</span>
                                )}
                              </td>
                              <td className="px-4 py-3">
                                {/100%|full/i.test(tier.tuitionCoverage) ? (
                                  <span className="inline-flex rounded-md bg-[#0c3733] px-2.5 py-1 text-[11px] font-extrabold text-[#e9a21b]">
                                    {tier.tuitionCoverage}
                                  </span>
                                ) : (
                                  <span className="font-bold text-[#0c3733]">{tier.tuitionCoverage}</span>
                                )}
                              </td>
                              <td className="px-4 py-3 text-[#48564f]">
                                {[tier.dormCoverage, tier.insuranceCoverage].filter(Boolean).join(' · ')}
                              </td>
                              <td className="px-4 py-3">
                                {hasStipend ? (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-[#e9a21b] px-3 py-1 text-[11px] font-extrabold text-[#101f1b]">
                                    ★ STIPEND: {tier.stipend}
                                  </span>
                                ) : (
                                  <span className="text-[#6b7770]">No stipend</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-[#e4e4dc] bg-[#fbfbf8] p-5 text-xs leading-6 text-[#48564f]">
                  Scholarship availability for <strong>{university.name}</strong> depends on intake quota and your
                  academic GPA. Contact our Dhaka counseling desk below for a personalized scholarship eligibility check.
                </div>
              )}

              {/* High-Converting Contrast Card: 1-Page Web Guide vs. 2-Page Official Counselor Dossier */}
              <div className="overflow-hidden rounded-2xl border-2 border-[#0c3733] bg-[#0c3733] p-5 text-white sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e9a21b] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#101f1b]">
                    <Award size={13} /> Free Counselor Upgrade
                  </span>
                  <span className="text-[11px] font-bold text-white/75">
                    Issued by Dhanmondi Admissions Desk · Live QR Verified
                  </span>
                </div>
                <h3 className="mt-3 font-display text-lg font-black text-white sm:text-xl">
                  Request Your Full 2-Page Official Counselor-Issued ClearCost™ Dossier
                </h3>
                <p className="mt-1 text-xs leading-5 text-white/80">
                  Your instant 1-page web guide covers standard university fees. When you connect with an EduExpress counselor, we audit your transcripts and issue the full 2-page Executive ClearCost™ Dossier containing:
                </p>
                <div className="mt-4 grid gap-2.5 text-xs sm:grid-cols-2">
                  {[
                    'Exact GPA-matched Net First-Year Payable after scholarship waiver',
                    'Year 2+ Scholarship Continuation & Annual Renewal Conditions',
                    'Complete 4-stage cashflow & written fee-separation terms',
                    'Program Entry Requirements + FREE CSCA Master Pro code (cscamaster.com)',
                    'Full Program-Specific Required Documents Checklist (Page 2)',
                    'Live QR-verifiable written schedule signed off by a named counselor',
                  ].map((benefit) => (
                    <div key={benefit} className="flex items-start gap-2 rounded-xl bg-white/10 px-3 py-2">
                      <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-[#e9a21b]" />
                      <span className="text-white/95">{benefit}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-5 flex flex-wrap gap-3">
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() =>
                      trackWhatsAppClick({
                        destination: university.country.toLowerCase(),
                        label: 'clearcost_tab_official_dossier_wa',
                      })
                    }
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#e9a21b] px-5 text-xs font-extrabold text-[#101f1b] hover:bg-[#d89312]"
                  >
                    <MessageCircle size={15} /> Request 2-Page Official Dossier on WhatsApp
                  </a>
                  <a
                    href={assessmentHref}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 text-xs font-bold text-white hover:bg-white/20"
                  >
                    Book Free GPA Assessment <ArrowRight size={14} />
                  </a>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: ENTRY REQUIREMENTS, CSCA MASTER PRO & REQUIRED DOCUMENTS */}
          {activeTab === 'requirements' && (
            <div role="tabpanel" className="space-y-5">
              {(programRequirements.length > 0 || cscaRequirement) && (
                <div className="space-y-3 rounded-2xl border border-[#0c3733]/25 bg-white p-5">
                  <p className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#0c3733]">
                    <GraduationCap size={15} className="text-[#1b7a57]" aria-hidden="true" />
                    Program Entry Requirements — {selectedProgram?.level} · {selectedProgram?.name}
                  </p>
                  {programRequirements.length > 0 && (
                    <ul className="grid gap-2 sm:grid-cols-2">
                      {programRequirements.map((req, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-xs leading-5 text-[#48564f]">
                          <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-[#0c3733]" aria-hidden="true" />
                          <span>{req}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {cscaRequirement && (
                    <div className="space-y-2.5 rounded-xl border-2 border-[#e9a21b] bg-[#fef6e0] px-4 py-3.5">
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:gap-3">
                        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                          <span className="inline-flex w-fit items-center rounded-md bg-[#0c3733] px-2.5 py-1 text-[10.5px] font-extrabold uppercase tracking-wider text-[#e9a21b]">
                            ★ CSCA Exam Required
                          </span>
                          <span className="inline-flex w-fit items-center rounded-md bg-[#1b7a57] px-2 py-1 text-[10.5px] font-extrabold text-white">
                            Free Pro via cscamaster.com
                          </span>
                        </div>
                        <p className="text-xs font-semibold leading-5 text-[#101f1b]">{cscaRequirement}</p>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e9a21b]/35 pt-2.5 text-[11px]">
                        <span className="font-semibold text-[#0c3733]">
                          CSCA Master Pro (CNY 99 value, free when you open your China file with EduExpress):{' '}
                          <strong>{CSCA_MASTER_OFFER.mockPapersCount} Mock Papers</strong> ·{' '}
                          <strong>{CSCA_MASTER_OFFER.pastPapersCount} Past Papers (2025–2026)</strong> ·{' '}
                          <strong>{CSCA_MASTER_OFFER.syllabusDrillsCount.toLocaleString('en-US')} Drills</strong>
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          <a
                            href={CSCA_MASTER_OFFER.freeExamUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg bg-[#0c3733] px-2.5 py-1 font-extrabold text-white hover:bg-[#0f4a42]"
                          >
                            Try Free CSCA Mock (cscamaster.com) <ArrowRight size={12} />
                          </a>
                          <a
                            href={CSCA_MASTER_OFFER.officialPortalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-[#0c3733]/30 bg-white px-2.5 py-1 font-bold text-[#0c3733] hover:bg-[#fbfbf8]"
                          >
                            Official Portal (csca.cn)
                          </a>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {requiredDocuments.length > 0 && (
                <div className="rounded-2xl border border-[#e4e4dc] bg-white p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#0c3733]">
                      <ClipboardList size={15} className="text-[#1b7a57]" aria-hidden="true" />
                      Required Documents Checklist — {selectedProgram?.level} · {selectedProgram?.name}
                    </p>
                    <span className="text-[11px] font-semibold text-[#6b7770]">
                      Tick items you already have ready
                    </span>
                  </div>
                  <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                    {requiredDocuments.slice(0, 12).map((docText, idx) => (
                      <li key={idx}>
                        <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#e4e4dc] bg-[#fbfbf8] px-3 py-2.5 text-xs leading-5 text-[#101f1b] hover:border-[#0c3733]/40">
                          <input
                            type="checkbox"
                            checked={Boolean(checkedDocs[idx])}
                            onChange={(e) => setCheckedDocs((p) => ({ ...p, [idx]: e.target.checked }))}
                            className="mt-0.5 size-4 shrink-0 accent-[#1b7a57]"
                          />
                          <span className={checkedDocs[idx] ? 'line-through text-[#6b7770]' : ''}>{docText}</span>
                        </label>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: EDUEXPRESS INTERNATIONAL BRANDING, SERVICES & CONTACT */}
          {activeTab === 'services' && (
            <div role="tabpanel" className="space-y-5">
              <div className="rounded-2xl border border-[#0c3733]/20 bg-white p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4e4dc] pb-4">
                  <div>
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#1b7a57]">
                      <Building2 size={14} /> EduExpress International · Est. 2018 · 12 Destinations
                    </span>
                    <h3 className="mt-1 font-display text-lg font-black text-[#0c3733] sm:text-xl">
                      How EduExpress International Helps You Apply to {university.name}
                    </h3>
                  </div>
                  <Link
                    href="/fees-and-transparency"
                    className="inline-flex items-center gap-1 text-xs font-extrabold text-[#0c3733] underline"
                  >
                    Fee &amp; Transparency Policy <ArrowRight size={13} />
                  </Link>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {EDUEXPRESS_SERVICES.map((svc) => (
                    <div
                      key={svc.title}
                      className="rounded-xl border border-[#e4e4dc] bg-[#fbfbf8] p-4 text-xs leading-5"
                    >
                      <p className="font-extrabold text-[#0c3733]">{svc.title}</p>
                      <p className="mt-1.5 text-[#48564f]">{svc.detail}</p>
                    </div>
                  ))}
                  <div className="rounded-xl border-2 border-[#e9a21b] bg-[#fef6e0] p-4 text-xs leading-5">
                    <p className="font-extrabold text-[#0c3733]">6. Official Written ClearCost™ Dossier</p>
                    <p className="mt-1.5 text-[#101f1b]">
                      Before you pay or submit original documents, our Dhaka desk issues a QR-verifiable 2-page ClearCost™ Dossier with written fee separation, GPA-matched scholarships, and renewal rules.
                    </p>
                  </div>
                </div>

                {/* Direct Dhanmondi Head Office Contact Card */}
                <div className="mt-5 grid gap-4 rounded-2xl border border-[#0c3733]/20 bg-[#eef7f3] p-5 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
                  <div className="space-y-2 text-xs text-[#101f1b]">
                    <p className="flex items-center gap-2 font-extrabold uppercase tracking-wider text-[#0c3733]">
                      <FileCheck2 size={15} className="text-[#1b7a57]" />
                      Dhanmondi Head Office &amp; Direct Counseling Desk
                    </p>
                    <p className="flex items-start gap-2 text-[#48564f]">
                      <MapPin size={14} className="mt-0.5 shrink-0 text-[#0c3733]" />
                      <span>
                        Evergreen Latif, House 12/1, Road 4/A (Ground Floor), Dhanmondi, Dhaka 1209 · Sat–Thu 11:00 AM–6:00 PM (Friday Closed)
                      </span>
                    </p>
                    <p className="flex items-center gap-2 font-bold text-[#0c3733]">
                      <Phone size={14} className="shrink-0 text-[#1b7a57]" />
                      <span>+880 1983-333566 · +880 1329-663505 · info@eduexpressint.com</span>
                    </p>
                    <p className="text-[11px] text-[#48564f]">
                      Strictly academic higher-education admissions only — no job visas, work permits, or tourist visas.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2.5 lg:justify-end">
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() =>
                        trackWhatsAppClick({
                          destination: university.country.toLowerCase(),
                          label: 'clearcost_services_tab_wa',
                        })
                      }
                      className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0c3733] px-4 text-xs font-extrabold text-white hover:bg-[#0f4a42] lg:flex-none"
                    >
                      <MessageCircle size={14} /> WhatsApp Desk
                    </a>
                    <a
                      href={assessmentHref}
                      className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#e9a21b] px-4 text-xs font-extrabold text-[#101f1b] hover:bg-[#d89312] lg:flex-none"
                    >
                      Free Assessment <ArrowRight size={14} />
                    </a>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function UniversitySectionRows({
  code,
  title,
  subtotal,
  items,
  overrides,
  onOverride,
}: {
  code: string;
  title: string;
  subtotal: string;
  items: ClearCostLineItem[];
  overrides: Record<string, string>;
  onOverride: (id: string, value: string) => void;
}) {
  return (
    <>
      <tr className="border-t border-[#e4e4dc] bg-[#f6f6f2]">
        <td colSpan={3} className="px-4 py-2.5 text-[11px] font-extrabold uppercase tracking-wider text-[#0c3733]">
          {code}: {title}
        </td>
        <td colSpan={2} className="px-4 py-2.5 text-right text-[11px] font-extrabold text-[#0f4a42]">
          Subtotal: {subtotal}
        </td>
      </tr>
      {items.map((item) => {
        const currentInput =
          item.id in overrides ? overrides[item.id] : item.amount !== null ? String(item.amount) : '';
        return (
          <tr key={item.id} className="border-t border-[#e4e4dc] hover:bg-[#fbfbf8]">
            <td className="px-4 py-3 align-top">
              <p className="font-bold text-[#101f1b]">{item.item}</p>
              {item.notes && <p className="mt-0.5 text-[11px] leading-4 text-[#6b7770]">{item.notes}</p>}
            </td>
            <td className="px-4 py-3 text-right align-top">
              {item.isDeduction ? (
                <span className="font-extrabold tabular-nums text-[#1b7a57]">
                  -{formatMoney(Math.abs(item.amount || 0), item.currency)}
                </span>
              ) : (
                <div className="inline-flex items-center justify-end gap-1.5">
                  <span className="text-[11px] font-bold text-[#6b7770]">{item.currency}</span>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    aria-label={`Edit amount for ${item.item}`}
                    value={currentInput}
                    onChange={(e) => onOverride(item.id, e.target.value)}
                    placeholder="TBC"
                    className="w-24 rounded-lg border border-[#d6d6cc] bg-white px-2 py-1 text-right text-xs font-bold tabular-nums text-[#101f1b] outline-none focus:border-[#0c3733]"
                  />
                </div>
              )}
            </td>
            <td className="px-4 py-3 align-top text-[#48564f]">{item.recipient}</td>
            <td className="px-4 py-3 align-top text-[#48564f]">
              {item.dueLabel || DUE_STAGE_LABELS[item.dueStage].label}
            </td>
            <td className="px-4 py-3 align-top">
              <span
                className={`inline-flex rounded-md px-2 py-0.5 text-[10.5px] font-bold ${
                  item.refundStatus === 'non_refundable'
                    ? 'bg-[#fdf3f1] text-[#b4462f]'
                    : item.refundStatus === 'refundable_deductible'
                    ? 'bg-[#eef7f3] text-[#1b7a57]'
                    : 'bg-[#f6f6f2] text-[#48564f]'
                }`}
              >
                {REFUND_STATUS_LABELS[item.refundStatus]}
              </span>
            </td>
          </tr>
        );
      })}
    </>
  );
}
