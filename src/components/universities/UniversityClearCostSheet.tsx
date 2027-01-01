'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  BedDouble,
  Building2,
  CheckCircle2,
  ClipboardList,
  Download,
  FileCheck2,
  Loader2,
  MessageCircle,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  BUCKET_LABELS,
  DUE_STAGE_LABELS,
  PROTECTION_OPTION_LABELS,
  REFUND_STATUS_LABELS,
  applyScholarshipTierToLineItems,
  buildEduExpressServiceLineItems,
  calculateSheetTotals,
  formatCurrencyMap,
  formatMoney,
  resolveDestinationPackage,
  type ClearCostBucket,
  type ClearCostLineItem,
  type ClearCostProtectionOption,
  type ClearCostScholarshipTier,
} from '@/lib/clear-cost-policy';
import { buildAlignedProgramClearCostData } from '@/lib/clear-cost-program-builder';
import { CSCA_MASTER_OFFER, type ClearCostBlueprintData } from '@/lib/clear-cost-blueprint-shared';
import { trackCostSheetDownloaded, trackWhatsAppClick } from '@/lib/conversion-events';
import { config } from '@/lib/config';
import type { UniversityProgramDetail } from '@/types/university-profile';
import type { UniversityScholarshipOption } from '@/types/university-scholarship';
import { scholarshipReductionLabel } from '@/lib/university-scholarship-view';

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

export default function UniversityClearCostSheet({
  university,
  programs,
  fallbackDocuments = [],
  selectedProgramId,
  onSelectProgramId,
  scholarshipOptions,
  clearCostBlueprints = [],
  selectedScholarship,
  onSelectScholarship,
  intakeLabel = 'Next Available Intake',
  assessmentHref = '#university-enquiry',
}: Props) {
  const pkg = useMemo(() => resolveDestinationPackage(university.country), [university.country]);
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
    lineItems: baseNonServiceItems,
    dormitoryOptions,
    scholarshipTiers,
    requiredDocuments,
    programRequirements,
    cscaRequirement,
    matchingScholarships,
  } = aligned;

  const [protectionOption, setProtectionOption] = useState<ClearCostProtectionOption>(pkg.defaultProtectionOption);
  const [fxRateInput, setFxRateInput] = useState<string>('');
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  const [appliedTierChoice, setAppliedTierChoice] = useState<'auto' | 'none' | number>('auto');
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [downloadedOnce, setDownloadedOnce] = useState(false);

  const fxRateToBdt = useMemo(() => {
    const parsed = Number(fxRateInput.trim());
    return fxRateInput.trim() && Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }, [fxRateInput]);

  // Resolve active scholarship tier: explicit user pick -> parent dropdown -> auto-applied 1st-year waiver (e.g. NJUPT!)
  const activeScholarshipTier = useMemo<ClearCostScholarshipTier | null>(() => {
    if (appliedTierChoice === 'none') return null;
    if (typeof appliedTierChoice === 'number' && scholarshipTiers[appliedTierChoice]) {
      return scholarshipTiers[appliedTierChoice];
    }
    if (selectedScholarship) {
      const needle = selectedScholarship.title.toLowerCase();
      const matched = scholarshipTiers.find(
        (t) =>
          needle.includes(t.category.toLowerCase()) ||
          t.category.toLowerCase().includes(needle.slice(0, 14)),
      );
      if (matched) return matched;
    }
    const autoTier = scholarshipTiers.find((t) => Boolean(t.defaultApplied));
    return autoTier || null;
  }, [appliedTierChoice, scholarshipTiers, selectedScholarship]);

  const editableBaseItems = useMemo(
    () =>
      baseNonServiceItems.map((item) => {
        if (!(item.id in overrides)) return item;
        const raw = overrides[item.id].trim();
        if (!raw) return { ...item, amount: null, displayAmount: 'To be confirmed' };
        const n = Number(raw);
        if (!Number.isFinite(n) || n < 0) return item;
        return { ...item, amount: n, displayAmount: undefined };
      }),
    [baseNonServiceItems, overrides],
  );

  const appliedScholarship = useMemo(
    () =>
      applyScholarshipTierToLineItems({
        baseLineItems: editableBaseItems,
        tier: activeScholarshipTier,
        confirmed: false, // Public previews are always honest Target estimates subject to award letter
        studyCurrency,
      }),
    [editableBaseItems, activeScholarshipTier, studyCurrency],
  );

  const editableNonServiceItems = appliedScholarship.lineItems;

  const serviceItems = useMemo(
    () => buildEduExpressServiceLineItems(pkg, pkg.supportsProtectionOptions ? protectionOption : 'NONE'),
    [pkg, protectionOption],
  );

  const allLineItems = useMemo(
    () => [...editableNonServiceItems, ...serviceItems],
    [editableNonServiceItems, serviceItems],
  );

  const totals = useMemo(
    () => calculateSheetTotals(allLineItems, studyCurrency, fxRateToBdt),
    [allLineItems, studyCurrency, fxRateToBdt],
  );

  const selfFundedTotals = useMemo(
    () => calculateSheetTotals([...editableBaseItems, ...serviceItems], studyCurrency, fxRateToBdt),
    [editableBaseItems, serviceItems, studyCurrency, fxRateToBdt],
  );

  const handleDownloadPdf = async () => {
    if (!selectedProgram) return;
    setDownloading(true);
    setDownloadError(null);
    try {
      const res = await fetch('/api/clear-cost/preview-pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'university',
          universityName: university.name,
          universitySlug: university.slug,
          city: university.city,
          country: university.country,
          programName: selectedProgram.name,
          degreeLevel: selectedProgram.level,
          intake: selectedProgram.intake || intakeLabel,
          scholarshipTitle: appliedScholarship.scholarshipTitle || selectedScholarship?.title,
          scholarshipNote:
            appliedScholarship.scholarshipNote ||
            (selectedScholarship
              ? scholarshipReductionLabel(selectedScholarship) || selectedScholarship.coverage[0]
              : undefined),
          studyCurrency,
          fxRateToBdt,
          paymentProtectionOption: pkg.supportsProtectionOptions ? protectionOption : 'NONE',
          lineItems: editableNonServiceItems,
          dormitoryOptions,
          scholarshipTiers,
          requiredDocuments,
          programRequirements,
          cscaRequirement,
        }),
      });
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || 'Could not generate ClearCost Sheet PDF.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ClearCost-${university.slug}-${selectedProgram.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 42)}.pdf`;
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

  const whatsappText = encodeURIComponent(
    `Hello EduExpress International, I just generated a ClearCost Sheet preview for ${university.name} (${selectedProgram?.level || ''} ${selectedProgram?.name || ''}). Please share an official counselor-verified ClearCost Sheet for my profile.`,
  );
  const whatsappDigits = config.contact.whatsapp.replace(/\D/g, '');
  const whatsappUrl = `https://wa.me/${whatsappDigits}?text=${whatsappText}`;

  const buckets: ClearCostBucket[] = ['pre_departure_third_party', 'host_country_university', 'eduexpress_service'];

  return (
    <div className="space-y-6">
      {/* Header & Instant PDF Action */}
      <div className="flex flex-col gap-4 border-b border-[#e4e4dc] pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#eef7f3] px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#0c3733]">
            <ShieldCheck size={13} className="text-[#1b7a57]" aria-hidden="true" />
            {aligned.sourceMode === 'verified_blueprint'
              ? 'Admin-Verified ClearCost™ Schedule · Program-Aligned Scholarships & Documents'
              : 'ClearCost™ Written Fee Separation · Program-Aligned Scholarships & Documents'}
          </span>
          <h2 className="mt-2.5 font-display text-2xl font-black tracking-tight text-[#101f1b] sm:text-3xl">
            {university.name} — ClearCost Sheet
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm leading-6 text-[#48564f]">
            Calculated on the lowest dormitory option (with 2-bed and 1-bed options shown clearly), aligned directly with this program&apos;s verified scholarships and required document checklist. Download instantly with zero sign-up.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={downloading || !selectedProgram}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#e9a21b] px-5 py-2.5 text-sm font-extrabold text-[#101f1b] shadow-sm transition hover:bg-[#d89312] disabled:opacity-60"
          >
            {downloading ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
            {downloading ? 'Generating A4 PDF…' : 'Download ClearCost Sheet (PDF)'}
          </button>
          <a
            href={assessmentHref}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#0c3733]/25 bg-white px-4 py-2.5 text-xs font-bold text-[#0c3733] transition hover:bg-[#fbfbf8]"
          >
            Request Counselor-Verified Sheet <ArrowRight size={14} />
          </a>
        </div>
      </div>

      {downloadError && (
        <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-[#b4462f]/30 bg-[#fdf3f1] px-4 py-3 text-xs font-medium text-[#b4462f]">
          <AlertCircle size={16} className="mt-0.5 shrink-0" />
          <span>{downloadError}</span>
        </div>
      )}

      {downloadedOnce && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1b7a57]/30 bg-[#eef7f3] px-4 py-3 text-xs text-[#0c3733]">
          <span className="flex items-center gap-2 font-semibold">
            <CheckCircle2 size={15} className="text-[#1b7a57] shrink-0" />
            ClearCost Sheet PDF downloaded (including program-specific Required Documents on Page 2). Want an official counselor-issued copy?
          </span>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackWhatsAppClick({ destination: university.country.toLowerCase(), label: 'clearcost_post_download' })}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0c3733] px-3.5 py-1.5 font-bold text-white hover:bg-[#0f4a42]"
          >
            <MessageCircle size={13} /> WhatsApp a Counselor
          </a>
        </div>
      )}

      {/* Controls Bar */}
      <div className="grid gap-4 rounded-2xl border border-[#e4e4dc] bg-[#fbfbf8] p-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="block text-xs font-bold text-[#48564f]">
          Program
          <select
            value={selectedProgram?.id || ''}
            onChange={(e) => {
              onSelectProgramId(e.target.value);
              setOverrides({});
              setAppliedTierChoice('auto');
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
          Apply Scholarship to Payable Fees ({scholarshipTiers.length})
          <select
            value={
              activeScholarshipTier
                ? `tier-${scholarshipTiers.indexOf(activeScholarshipTier)}`
                : ''
            }
            onChange={(e) => {
              const val = e.target.value;
              if (!val) {
                setAppliedTierChoice('none');
                onSelectScholarship(null);
                return;
              }
              if (val.startsWith('tier-')) {
                const idx = Number(val.replace('tier-', ''));
                setAppliedTierChoice(Number.isInteger(idx) ? idx : 'none');
                onSelectScholarship(null);
                return;
              }
              setAppliedTierChoice('auto');
              const found = matchingScholarships.find((s) => s.id === val) || null;
              onSelectScholarship(found);
            }}
            className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#d6d6cc] bg-white px-3 text-xs font-semibold text-[#101f1b] outline-none focus:border-[#0c3733]"
          >
            <option value="">Self-Funded (Full Tuition — No Waiver Applied)</option>
            {scholarshipTiers.map((tier, idx) => (
              <option key={`tier-${idx}`} value={`tier-${idx}`}>
                {tier.category} · {tier.tuitionCoverage}
                {tier.stipend ? ` + ${tier.stipend}` : ''}
              </option>
            ))}
          </select>
        </label>

        {pkg.supportsProtectionOptions ? (
          <label className="block text-xs font-bold text-[#48564f]">
            China Payment Protection
            <select
              value={protectionOption}
              onChange={(e) => setProtectionOption(e.target.value as ClearCostProtectionOption)}
              className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#d6d6cc] bg-white px-3 text-xs font-semibold text-[#101f1b] outline-none focus:border-[#0c3733]"
            >
              <option value="OPTION_A_DOCS">Option A · BDT 0 deposit (Document custody)</option>
              <option value="OPTION_B_15K_DEPOSIT">Option B · BDT 15,000 refundable deposit</option>
            </select>
          </label>
        ) : (
          <div className="rounded-xl border border-[#e4e4dc] bg-white px-3.5 py-2.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#6b7770]">EduExpress Package Tier</p>
            <p className="mt-1 text-xs font-extrabold text-[#0c3733]">{pkg.priceLabel}</p>
            <p className="text-[11px] text-[#48564f]">{pkg.paymentTiming}</p>
          </div>
        )}

        <label className="block text-xs font-bold text-[#48564f]">
          Optional BDT Rate (1 {studyCurrency} = ? BDT)
          <input
            type="number"
            inputMode="decimal"
            min="0.01"
            step="any"
            value={fxRateInput}
            onChange={(e) => setFxRateInput(e.target.value)}
            placeholder={studyCurrency === 'BDT' ? 'Already BDT' : `e.g. ${studyCurrency === 'CNY' ? '17.5' : studyCurrency === 'MYR' ? '28.5' : studyCurrency === 'GBP' ? '158' : '135'}`}
            disabled={studyCurrency === 'BDT'}
            className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#d6d6cc] bg-white px-3 text-xs font-semibold text-[#101f1b] outline-none focus:border-[#0c3733] disabled:bg-slate-100"
          />
        </label>
      </div>

      {/* 3-Bucket x 5-Fact Table */}
      <div className="overflow-hidden rounded-2xl border border-[#e4e4dc] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] border-collapse text-left text-xs">
            <thead>
              <tr className="bg-[#0c3733] text-[11px] font-extrabold uppercase tracking-wider text-white">
                <th className="px-4 py-3">Cost Item</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3">Payment Recipient</th>
                <th className="px-4 py-3">Due Stage</th>
                <th className="px-4 py-3">Refund Status</th>
              </tr>
            </thead>
            <tbody>
              {buckets.map((bucketKey) => {
                const items = allLineItems.filter((it) => it.bucket === bucketKey);
                const meta = BUCKET_LABELS[bucketKey];
                return (
                  <BucketRows
                    key={bucketKey}
                    bucketKey={bucketKey}
                    code={meta.code}
                    title={meta.title}
                    subtotal={formatCurrencyMap(totals.byBucket[bucketKey])}
                    items={items}
                    overrides={overrides}
                    onOverride={(itemId, val) => setOverrides((prev) => ({ ...prev, [itemId]: val }))}
                  />
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Combined Footer Bar */}
        <div className="flex flex-col gap-3 border-t border-[#e4e4dc] bg-[#0c3733] px-5 py-4 text-white sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#e9a21b]">
              {appliedScholarship.waiverAmount > 0
                ? `Estimated First-Year Payable (Target Scholarship: ${appliedScholarship.scholarshipTitle})`
                : 'Combined Base First-Year Outlay (Lowest Dormitory + University + EduExpress)'}
            </p>
            <p className="mt-0.5 text-xs text-white/80">
              {appliedScholarship.waiverAmount > 0
                ? `Self-Funded base without scholarship: ${formatCurrencyMap(selfFundedTotals.grandTotalsByCurrency)}${
                    selfFundedTotals.grandTotalBdtEquivalent !== null && studyCurrency !== 'BDT'
                      ? ` (≈ BDT ${selfFundedTotals.grandTotalBdtEquivalent.toLocaleString('en-US')})`
                      : ''
                  }. Final scholarship tier is confirmed on your official university award letter.`
                : totals.unpricedItems.length > 0
                ? `Partial figure — confirm before payment: ${totals.unpricedItems.slice(0, 3).join(', ')}.`
                : 'Base self-funded outlay calculated on lowest dormitory option before any scholarship waivers below.'}
            </p>
            {appliedScholarship.stipend && (
              <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-[#e9a21b] px-3 py-0.5 text-[11px] font-extrabold text-[#101f1b]">
                ★ PLUS MONTHLY STIPEND RECEIVED BY STUDENT: {appliedScholarship.stipend}
              </span>
            )}
          </div>
          <div className="sm:text-right">
            <p className="font-display text-xl font-black tabular-nums">
              {formatCurrencyMap(totals.grandTotalsByCurrency)}
            </p>
            {totals.grandTotalBdtEquivalent !== null && studyCurrency !== 'BDT' && (
              <p className="text-xs font-semibold text-[#e9a21b]">
                Planning BDT Equivalent: ≈ BDT {totals.grandTotalBdtEquivalent.toLocaleString('en-US')}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Campus Dormitory Room Options */}
      {dormitoryOptions.length > 0 && (
        <div className="rounded-2xl border border-[#e4e4dc] bg-[#fbfbf8] p-4 sm:p-5">
          <p className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#0c3733]">
            <BedDouble size={15} className="text-[#1b7a57]" aria-hidden="true" />
            Campus Dormitory Room Options (Calculated on Lowest Option — 2-Bed &amp; 1-Bed Available)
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

      {/* Program-Aligned Scholarship Categories (Highlighted Hero Card) */}
      {scholarshipTiers.length > 0 && (
        <div className="overflow-hidden rounded-2xl border-2 border-[#e9a21b] bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e9a21b]/40 bg-[#0c3733] px-4 py-3 text-white">
            <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#e9a21b]">
              <Sparkles size={15} className="text-[#e9a21b]" aria-hidden="true" />
              ★ Scholarship Opportunities — {selectedProgram?.level} · {selectedProgram?.name}
            </p>
            <span className="rounded-full bg-[#e9a21b] px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#101f1b]">
              Click any tier to calculate payable fees
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left text-xs">
              <thead>
                <tr className="bg-[#f6f6f2] text-[11px] font-extrabold uppercase tracking-wider text-[#0c3733]">
                  <th className="px-4 py-2.5">Category</th>
                  <th className="px-4 py-2.5">Tuition Coverage</th>
                  <th className="px-4 py-2.5">Dorm &amp; Insurance</th>
                  <th className="px-4 py-2.5">Monthly Stipend</th>
                  <th className="px-4 py-2.5 text-right">Net Univ. Cost / Year</th>
                  <th className="px-4 py-2.5 text-right">Calculate Payable</th>
                </tr>
              </thead>
              <tbody>
                {scholarshipTiers.map((tier, idx) => {
                  const hasStipend = Boolean(tier.stipend && !/^none$|^no$|^n\/a$|^0$/i.test(tier.stipend.trim()));
                  const isApplied = activeScholarshipTier === tier;
                  return (
                    <tr
                      key={`${tier.category}-${idx}`}
                      className={`border-t border-[#e4e4dc] ${
                        isApplied
                          ? 'bg-[#eef7f3]'
                          : hasStipend
                          ? 'bg-[#fef6e0]'
                          : idx % 2 === 1
                          ? 'bg-[#fbfbf8]'
                          : 'bg-white'
                      }`}
                    >
                      <td className="px-4 py-3 font-extrabold text-[#0c3733]">
                        {tier.category}
                        {tier.title && <span className="block text-[11px] font-normal text-[#6b7770]">{tier.title}</span>}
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
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#e9a21b] px-3 py-1 text-[11px] font-extrabold text-[#101f1b] shadow-xs">
                            ★ STIPEND: {tier.stipend}
                          </span>
                        ) : (
                          <span className="text-[#6b7770]">No stipend</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className="font-extrabold tabular-nums text-[#1b7a57]">
                          {tier.netFirstYearUniversityCost !== null
                            ? formatMoney(tier.netFirstYearUniversityCost, tier.currency)
                            : 'Confirm award'}
                        </span>
                        {tier.netFirstYearUniversityCost !== null && fxRateToBdt && tier.currency === studyCurrency && (
                          <span className="block text-[11px] text-[#48564f]">
                            ≈ BDT {Math.round(tier.netFirstYearUniversityCost * fxRateToBdt).toLocaleString('en-US')}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            if (isApplied) {
                              setAppliedTierChoice('none');
                              onSelectScholarship(null);
                            } else {
                              setAppliedTierChoice(idx);
                              onSelectScholarship(null);
                            }
                          }}
                          className={`inline-flex items-center rounded-lg px-3 py-1.5 text-[11px] font-extrabold transition ${
                            isApplied
                              ? 'bg-[#1b7a57] text-white'
                              : 'border border-[#0c3733]/30 bg-white text-[#0c3733] hover:bg-[#fbfbf8]'
                          }`}
                        >
                          {isApplied ? '✓ Applied Above' : 'Apply to Payable'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* University-Specific Scholarship Continuation & Annual Renewal Conditions */}
          {scholarshipTiers.some((t) => Boolean(t.renewalCondition?.trim())) && (
            <div className="border-t border-[#e9a21b]/40 bg-[#fef6e0] px-4 py-3.5 text-xs">
              <p className="font-extrabold uppercase tracking-wider text-[#0c3733]">
                Conditions to Continue Scholarship (Year 2+ Annual Renewal — {university.name})
              </p>
              <ul className="mt-2 space-y-1.5 text-[#101f1b]/90">
                {scholarshipTiers
                  .filter((t) => Boolean(t.renewalCondition?.trim()))
                  .map((t, idx) => (
                    <li key={`ren-${idx}`} className="leading-5">
                      <strong className="font-extrabold text-[#0c3733]">
                        {t.category}
                        {t.title ? ` (${t.title})` : ''}:
                      </strong>{' '}
                      {t.renewalCondition}
                    </li>
                  ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Program Entry Requirements & Highlighted CSCA Exam Requirement (Printed on PDF Page 2) */}
      {(programRequirements.length > 0 || cscaRequirement) && (
        <div className="rounded-2xl border border-[#0c3733]/25 bg-white p-5 space-y-3">
          <p className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#0c3733]">
            <ShieldCheck size={15} className="text-[#1b7a57]" aria-hidden="true" />
            Program Entry Requirements — {selectedProgram?.level} · {selectedProgram?.name} (Included on Page 2 of PDF)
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
            <div className="rounded-xl border-2 border-[#e9a21b] bg-[#fef6e0] px-4 py-3.5 space-y-2.5">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:gap-3">
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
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
                  CSCA Master Pro (CNY 99 value, free with BDT 0 China file):{' '}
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

      {/* Program-Specific Required Documents (Printed on Page 2 of the PDF) */}
      {requiredDocuments.length > 0 && (
        <div className="rounded-2xl border border-[#e4e4dc] bg-white p-5">
          <p className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#0c3733]">
            <ClipboardList size={15} className="text-[#1b7a57]" aria-hidden="true" />
            Required Documents — {selectedProgram?.level} · {selectedProgram?.name} (Included on Page 2 of PDF)
          </p>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {requiredDocuments.slice(0, 12).map((doc, idx) => (
              <li key={idx} className="flex items-start gap-2 text-xs leading-5 text-[#48564f]">
                <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-[#1b7a57]" aria-hidden="true" />
                <span>{doc}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* 4-Stage Cashflow Timeline Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {totals.byStage.map((stage) => (
          <div
            key={stage.stage}
            className={`rounded-2xl border p-4 ${
              stage.stage === 'post_visa'
                ? 'border-[#1b7a57]/35 bg-[#eef7f3]'
                : 'border-[#e4e4dc] bg-white'
            }`}
          >
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#0f4a42]">{stage.label}</p>
            <p className="mt-1.5 font-display text-lg font-black tabular-nums text-[#101f1b]">
              {formatCurrencyMap(stage.totalsByCurrency)}
            </p>
            <p className="mt-1 text-[11.5px] text-[#6b7770]">
              {stage.bdtEquivalent !== null && studyCurrency !== 'BDT' && Object.keys(stage.totalsByCurrency).some((c) => c !== 'BDT')
                ? `≈ BDT ${stage.bdtEquivalent.toLocaleString('en-US')}`
                : stage.hasUnpricedItems
                ? '+ unpriced items to confirm'
                : 'Paid only at this milestone'}
            </p>
          </div>
        ))}
      </div>

      {/* Policy & Protection Note + Official Request */}
      <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="rounded-2xl border border-[#e4e4dc] bg-[#fbfbf8] p-5 text-xs leading-6 text-[#48564f]">
          <p className="flex items-center gap-2 font-extrabold text-[#0c3733]">
            <Building2 size={15} className="text-[#1b7a57]" aria-hidden="true" />
            {pkg.label} — Written Separation Guarantee
          </p>
          <p className="mt-2">{pkg.complianceNote}</p>
          {pkg.supportsProtectionOptions && (
            <p className="mt-2 font-medium text-[#101f1b]">
              Selected protection: {PROTECTION_OPTION_LABELS[protectionOption].title} —{' '}
              {PROTECTION_OPTION_LABELS[protectionOption].detail}
            </p>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-4">
            {Object.keys(overrides).length > 0 && (
              <button
                type="button"
                onClick={() => setOverrides({})}
                className="inline-flex items-center gap-1.5 font-bold text-[#0c3733] hover:underline"
              >
                <RotateCcw size={13} /> Reset edited amounts
              </button>
            )}
            <Link href="/fees-and-transparency" className="font-bold text-[#0c3733] underline">
              Read complete fee &amp; refund policy
            </Link>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-[#0c3733]/20 bg-white p-5">
          <div>
            <p className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#0c3733]">
              <FileCheck2 size={15} className="text-[#1b7a57]" aria-hidden="true" />
              Need an Official Counselor-Issued ClearCost Sheet?
            </p>
            <p className="mt-1.5 text-xs leading-5 text-[#48564f]">
              Before you pay a single Taka or submit documents, our Dhanmondi desk prepares a QR-verifiable 2-page ClearCost Sheet tailored to your exact profile.
            </p>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackWhatsAppClick({ destination: university.country.toLowerCase(), label: 'clearcost_official_cta' })}
              className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0c3733] px-4 text-xs font-bold text-white hover:bg-[#0f4a42]"
            >
              <MessageCircle size={14} /> WhatsApp Desk
            </a>
            <a
              href={assessmentHref}
              className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#0c3733]/25 px-4 text-xs font-bold text-[#0c3733] hover:bg-[#fbfbf8]"
            >
              Free Assessment <ArrowRight size={14} />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

function BucketRows({
  bucketKey,
  code,
  title,
  subtotal,
  items,
  overrides,
  onOverride,
}: {
  bucketKey: ClearCostBucket;
  code: string;
  title: string;
  subtotal: string;
  items: ClearCostLineItem[];
  overrides: Record<string, string>;
  onOverride: (id: string, value: string) => void;
}) {
  const isServiceBucket = bucketKey === 'eduexpress_service';

  return (
    <>
      <tr className={isServiceBucket ? 'bg-[#eef7f3]' : 'bg-[#f6f6f2]'}>
        <td colSpan={4} className="border-y border-[#e4e4dc] px-4 py-2.5 text-[11px] font-extrabold uppercase tracking-wider text-[#0c3733]">
          {code}: {title}
        </td>
        <td className="border-y border-[#e4e4dc] px-4 py-2.5 text-right text-xs font-extrabold tabular-nums text-[#0c3733]">
          {subtotal}
        </td>
      </tr>
      {items.length === 0 ? (
        <tr>
          <td colSpan={5} className="border-b border-[#e4e4dc] px-4 py-3 text-xs italic text-[#6b7770]">
            No separate items recorded in this category for this program.
          </td>
        </tr>
      ) : (
        items.map((item) => {
          const canEdit = !isServiceBucket && !item.isDeduction && item.displayAmount !== 'Included (BDT 0)';
          const displayVal =
            item.id in overrides
              ? overrides[item.id]
              : item.amount !== null
              ? String(item.amount)
              : '';

          return (
            <tr key={item.id} className="border-b border-[#e4e4dc]/70 hover:bg-[#fbfbf8]">
              <td className="px-4 py-3 align-top">
                <p className="font-bold text-[#101f1b]">{item.item}</p>
                {item.notes && <p className="mt-0.5 text-[11px] leading-4 text-[#6b7770]">{item.notes}</p>}
              </td>
              <td className="px-4 py-3 text-right align-top">
                {canEdit ? (
                  <div className="inline-flex items-center justify-end gap-1.5">
                    <span className="text-[11px] font-bold text-[#6b7770]">{item.currency}</span>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      aria-label={`Edit amount for ${item.item}`}
                      value={displayVal}
                      placeholder="Confirm"
                      onChange={(e) => onOverride(item.id, e.target.value)}
                      className="w-24 rounded-lg border border-[#d6d6cc] bg-white px-2 py-1 text-right text-xs font-bold tabular-nums text-[#101f1b] outline-none focus:border-[#0c3733]"
                    />
                  </div>
                ) : (
                  <span
                    className={`font-extrabold tabular-nums ${
                      item.isDeduction || item.amount === 0 ? 'text-[#1b7a57]' : 'text-[#101f1b]'
                    }`}
                  >
                    {item.displayAmount
                      ? item.displayAmount
                      : item.amount === null
                      ? 'To be confirmed'
                      : `${item.isDeduction ? '-' : ''}${formatMoney(Math.abs(item.amount), item.currency)}`}
                  </span>
                )}
              </td>
              <td className="px-4 py-3 align-top font-medium text-[#48564f]">{item.recipient}</td>
              <td className="px-4 py-3 align-top text-[#48564f]">
                {item.dueLabel || DUE_STAGE_LABELS[item.dueStage].label}
              </td>
              <td className="px-4 py-3 align-top">
                <span
                  className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    item.refundStatus === 'non_refundable'
                      ? 'bg-[#fdf3f1] text-[#b4462f]'
                      : item.refundStatus === 'free_service' ||
                        item.refundStatus === 'bdt_zero_pre_visa' ||
                        item.refundStatus === 'refundable_deductible'
                      ? 'bg-[#eef7f3] text-[#1b7a57]'
                      : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {REFUND_STATUS_LABELS[item.refundStatus]}
                </span>
              </td>
            </tr>
          );
        })
      )}
    </>
  );
}
