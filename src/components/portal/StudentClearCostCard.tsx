'use client';

import { Fragment } from 'react';
import {
  BedDouble,
  CheckCircle2,
  ClipboardList,
  Download,
  ExternalLink,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  BUCKET_LABELS,
  DUE_STAGE_LABELS,
  PROTECTION_OPTION_LABELS,
  REFUND_STATUS_LABELS,
  formatCurrencyMap,
  formatMoney,
  type ClearCostBucket,
  type SerializedIssuedClearCost,
} from '@/lib/clear-cost-policy';

interface Props {
  token: string;
  studentName: string;
  sheets: SerializedIssuedClearCost[];
  onAcknowledged?: () => void;
}

export default function StudentClearCostCard({ sheets }: Props) {
  const activeSheet =
    sheets.find((s) => s.status === 'ISSUED' || s.status === 'ACKNOWLEDGED') || sheets[0] || null;
  const previousSheets = sheets.filter((s) => s.id !== activeSheet?.id);

  if (!activeSheet) return null;

  const buckets: ClearCostBucket[] = ['pre_departure_third_party', 'host_country_university', 'eduexpress_service'];
  const protection = PROTECTION_OPTION_LABELS[activeSheet.paymentProtectionOption || 'NONE'];
  const dormOptions = activeSheet.dormitoryOptions || [];
  const scholarshipTiers = activeSheet.scholarshipTiers || [];
  const requiredDocuments = activeSheet.requiredDocuments || [];

  return (
    <section className="overflow-hidden rounded-2xl border border-[#0c3733]/20 bg-white shadow-xs">
      {/* Header */}
      <div className="border-b-4 border-[#e9a21b] bg-[#0c3733] px-5 py-4 text-white sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#e9a21b]">
              <ShieldCheck size={14} /> Official ClearCost™ Written Fee Schedule
            </p>
            <h2 className="mt-1 text-lg font-black tracking-tight sm:text-xl">
              {activeSheet.universityName} — {activeSheet.programName}
            </h2>
            <p className="mt-0.5 text-xs text-white/80">
              Ref: <span className="font-mono font-bold text-white">{activeSheet.sheetCode}</span> · {activeSheet.intake} · Issued{' '}
              {activeSheet.issuedAt.slice(0, 10)} · Valid until {activeSheet.validUntil.slice(0, 10)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={activeSheet.pdfUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#e9a21b] px-4 text-xs font-extrabold text-[#101f1b] hover:bg-[#d89312]"
            >
              <Download size={14} /> Download Official PDF
            </a>
            <a
              href={activeSheet.verifyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3.5 text-xs font-bold text-white hover:bg-white/20"
            >
              <ExternalLink size={13} /> Verify QR
            </a>
          </div>
        </div>
      </div>

      <div className="space-y-5 p-5 sm:p-6">
        {/* 3-Bucket x 5-Fact Table */}
        <div className="overflow-x-auto rounded-xl border border-[#e4e4dc]">
          <table className="w-full min-w-[640px] border-collapse text-left text-xs">
            <thead>
              <tr className="bg-[#0c3733] text-[10.5px] font-extrabold uppercase tracking-wider text-white">
                <th className="px-3.5 py-2.5">Cost Item</th>
                <th className="px-3.5 py-2.5 text-right">Amount</th>
                <th className="px-3.5 py-2.5">Recipient</th>
                <th className="px-3.5 py-2.5">Due Stage</th>
                <th className="px-3.5 py-2.5">Refund Status</th>
              </tr>
            </thead>
            <tbody>
              {buckets.map((bucketKey) => {
                const rows = activeSheet.lineItems.filter((it) => it.bucket === bucketKey);
                const meta = BUCKET_LABELS[bucketKey];
                return (
                  <Fragment key={bucketKey}>
                    <tr className={bucketKey === 'eduexpress_service' ? 'bg-[#eef7f3]' : 'bg-[#f6f6f2]'}>
                      <td colSpan={4} className="border-y border-[#e4e4dc] px-3.5 py-2 text-[10.5px] font-extrabold uppercase tracking-wider text-[#0c3733]">
                        {meta.code}: {meta.title}
                      </td>
                      <td className="border-y border-[#e4e4dc] px-3.5 py-2 text-right text-xs font-extrabold tabular-nums text-[#0c3733]">
                        {formatCurrencyMap(activeSheet.totals.byBucket[bucketKey])}
                      </td>
                    </tr>
                    {rows.map((it) => (
                      <tr key={it.id} className="border-b border-[#e4e4dc]/70">
                        <td className="px-3.5 py-2.5">
                          <p className="font-bold text-[#101f1b]">{it.item}</p>
                          {it.notes && <p className="mt-0.5 text-[11px] text-[#6b7770]">{it.notes}</p>}
                        </td>
                        <td className={`px-3.5 py-2.5 text-right font-extrabold tabular-nums ${it.isDeduction || it.amount === 0 ? 'text-[#1b7a57]' : 'text-[#101f1b]'}`}>
                          {it.displayAmount
                            ? it.displayAmount
                            : it.amount === null
                            ? 'To be confirmed'
                            : `${it.isDeduction ? '-' : ''}${formatMoney(Math.abs(it.amount), it.currency)}`}
                        </td>
                        <td className="px-3.5 py-2.5 text-[#48564f]">{it.recipient}</td>
                        <td className="px-3.5 py-2.5 text-[#48564f]">
                          {it.dueLabel || DUE_STAGE_LABELS[it.dueStage].label}
                        </td>
                        <td className="px-3.5 py-2.5">
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-[10.5px] font-bold ${
                              it.refundStatus === 'non_refundable'
                                ? 'bg-[#fdf3f1] text-[#b4462f]'
                                : 'bg-[#eef7f3] text-[#1b7a57]'
                            }`}
                          >
                            {REFUND_STATUS_LABELS[it.refundStatus]}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Dormitory Room Options */}
        {dormOptions.length > 0 && (
          <div className="rounded-xl border border-[#e4e4dc] bg-[#fbfbf8] p-4">
            <p className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#0c3733]">
              <BedDouble size={14} className="text-[#1b7a57]" />
              Campus Dormitory Options (Calculated on Lowest Option — 2-Bed &amp; 1-Bed Available)
            </p>
            <div className="mt-2.5 grid gap-2.5 sm:grid-cols-3">
              {dormOptions.map((opt, idx) => (
                <div
                  key={idx}
                  className={`rounded-lg border p-3 text-xs ${
                    opt.isCalculatedLowest ? 'border-[#1b7a57]/35 bg-[#eef7f3]' : 'border-[#e4e4dc] bg-white'
                  }`}
                >
                  <p className="font-bold text-[#101f1b]">{opt.label}</p>
                  <p className="mt-1 font-extrabold tabular-nums text-[#0c3733]">
                    {opt.displayAmount ||
                      (opt.amount !== null
                        ? `${formatMoney(opt.amount, opt.currency)} ${opt.periodLabel || '/ Year'}`
                        : 'Confirm on arrival')}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Separate Scholarship Categories (Type A / B / C + Stipend Highlight) */}
        {scholarshipTiers.length > 0 && (
          <div className="overflow-hidden rounded-xl border border-[#e4e4dc]">
            <div className="bg-[#0f4a42] px-4 py-2.5 text-white">
              <p className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider">
                <Sparkles size={13} className="text-[#e9a21b]" />
                Scholarship Categories — Separate First-Year University Cost
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] border-collapse text-left text-xs">
                <thead>
                  <tr className="bg-[#f6f6f2] text-[10.5px] font-extrabold uppercase text-[#0c3733]">
                    <th className="px-3.5 py-2">Category</th>
                    <th className="px-3.5 py-2">Tuition Coverage</th>
                    <th className="px-3.5 py-2">Dorm &amp; Insurance</th>
                    <th className="px-3.5 py-2">Monthly Stipend</th>
                    <th className="px-3.5 py-2 text-right">Net Univ. / Year</th>
                  </tr>
                </thead>
                <tbody>
                  {scholarshipTiers.map((tier, idx) => {
                    const hasStipend = Boolean(tier.stipend && !/^none$|^no$|^n\/a$|^0$/i.test(tier.stipend.trim()));
                    return (
                      <tr
                        key={idx}
                        className={`border-t border-[#e4e4dc] ${hasStipend ? 'bg-[#fef6e0]' : 'bg-white'}`}
                      >
                        <td className="px-3.5 py-2.5 font-extrabold text-[#0c3733]">{tier.category}</td>
                        <td className="px-3.5 py-2.5 font-semibold text-[#101f1b]">{tier.tuitionCoverage}</td>
                        <td className="px-3.5 py-2.5 text-[#48564f]">
                          {[tier.dormCoverage, tier.insuranceCoverage].filter(Boolean).join(' · ')}
                        </td>
                        <td className="px-3.5 py-2.5">
                          {hasStipend ? (
                            <span className="inline-flex rounded-full bg-[#e9a21b] px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#101f1b]">
                              ★ STIPEND: {tier.stipend}
                            </span>
                          ) : (
                            <span className="text-[#6b7770]">No stipend</span>
                          )}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-extrabold tabular-nums text-[#1b7a57]">
                          {tier.netFirstYearUniversityCost !== null
                            ? formatMoney(tier.netFirstYearUniversityCost, tier.currency)
                            : 'Confirm award'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Program-Specific Required Documents */}
        {requiredDocuments.length > 0 && (
          <div className="rounded-xl border border-[#e4e4dc] bg-[#fbfbf8] p-4">
            <p className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#0c3733]">
              <ClipboardList size={14} className="text-[#1b7a57]" />
              Required Documents — {activeSheet.degreeLevel ? `${activeSheet.degreeLevel} · ` : ''}
              {activeSheet.programName}
            </p>
            <ul className="mt-2.5 grid gap-2 sm:grid-cols-2">
              {requiredDocuments.slice(0, 12).map((doc, idx) => (
                <li key={idx} className="flex items-start gap-2 text-xs leading-5 text-[#48564f]">
                  <CheckCircle2 size={13} className="mt-0.5 shrink-0 text-[#1b7a57]" />
                  <span>{doc}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* 4-Stage Cashflow Summary */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {activeSheet.totals.byStage.map((st) => (
            <div
              key={st.stage}
              className={`rounded-xl border p-3.5 ${
                st.stage === 'post_visa'
                  ? 'border-[#1b7a57]/30 bg-[#eef7f3]'
                  : 'border-[#e4e4dc] bg-[#fbfbf8]'
              }`}
            >
              <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#0f4a42]">{st.label}</p>
              <p className="mt-1 text-base font-black tabular-nums text-[#101f1b]">
                {formatCurrencyMap(st.totalsByCurrency)}
              </p>
              {st.bdtEquivalent !== null &&
                activeSheet.studyCurrency !== 'BDT' &&
                Object.keys(st.totalsByCurrency).some((c) => c !== 'BDT') && (
                  <p className="text-[11px] text-[#6b7770]">≈ BDT {st.bdtEquivalent.toLocaleString('en-US')}</p>
                )}
            </div>
          ))}
        </div>

        {/* Protection & Combined Total Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e4e4dc] bg-[#fbfbf8] px-4 py-3 text-xs">
          <div>
            <p className="font-bold text-[#0c3733]">
              {activeSheet.packageTitle} · {protection.title}
            </p>
            <p className="text-[11px] text-[#48564f]">{protection.detail}</p>
          </div>
          <div className="text-right">
            <p className="text-[10.5px] font-bold uppercase text-[#6b7770]">Combined Base Schedule (Lowest Dorm)</p>
            <p className="text-base font-black tabular-nums text-[#0c3733]">
              {formatCurrencyMap(activeSheet.totals.grandTotalsByCurrency)}
            </p>
            {activeSheet.totals.grandTotalBdtEquivalent !== null && activeSheet.studyCurrency !== 'BDT' && (
              <p className="text-[11px] font-semibold text-[#1b7a57]">
                ≈ BDT {activeSheet.totals.grandTotalBdtEquivalent.toLocaleString('en-US')}
              </p>
            )}
          </div>
        </div>

        {/* Revision History */}
        {previousSheets.length > 0 && (
          <details className="rounded-xl border border-[#e4e4dc] bg-[#fbfbf8] px-4 py-3 text-xs">
            <summary className="cursor-pointer font-bold text-[#0c3733]">
              Previous ClearCost Revisions ({previousSheets.length})
            </summary>
            <div className="mt-2.5 space-y-2">
              {previousSheets.map((prev) => (
                <div key={prev.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e4e4dc] pt-2">
                  <span>
                    <strong className="font-mono">{prev.sheetCode}</strong> ({prev.status}) · {prev.universityName} ·{' '}
                    {prev.issuedAt.slice(0, 10)}
                  </span>
                  <a
                    href={prev.pdfUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-bold text-[#0c3733] underline"
                  >
                    Download PDF
                  </a>
                </div>
              ))}
            </div>
          </details>
        )}
      </div>
    </section>
  );
}
