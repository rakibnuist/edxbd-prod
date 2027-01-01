import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  Building2,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import prisma from '@/lib/prisma';
import {
  CLEARCOST_COMPLAINT_SLA,
  CLEARCOST_MANDATORY_DISCLAIMER,
  CLEARCOST_OFFICE,
  CLEARCOST_PACKAGES,
  PROTECTION_OPTION_LABELS,
  formatCurrencyMap,
  maskStudentNameForPublicRegistry,
  type ClearCostPackageTier,
  type ClearCostProtectionOption,
  type ClearCostTotals,
} from '@/lib/clear-cost-policy';
import { computeEffectiveSheetStatus } from '@/lib/clear-cost-server';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Verify Official ClearCost™ Sheet | EduExpress International',
  description:
    'Verify the authenticity, validity status, package policy, and issuing counselor of an official EduExpress International ClearCost™ Written Fee Schedule.',
  robots: { index: false, follow: true },
};

function formatDate(d: Date): string {
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default async function VerifyClearCostPage({
  params,
}: {
  params: Promise<{ sheetCode: string }>;
}) {
  const { sheetCode } = await params;
  const cleanCode = decodeURIComponent(sheetCode || '').trim().toUpperCase();
  if (!/^CCS-[A-Z0-9-]{4,40}$/.test(cleanCode)) notFound();

  const record = await prisma.issuedClearCostSheet.findUnique({
    where: { sheetCode: cleanCode },
  });
  if (!record) notFound();

  const status = computeEffectiveSheetStatus(record);
  const pkg =
    CLEARCOST_PACKAGES[(record.packageTier as ClearCostPackageTier) || 'CHINA_2L'] ||
    CLEARCOST_PACKAGES.CHINA_2L;
  const protection =
    PROTECTION_OPTION_LABELS[(record.paymentProtectionOption as ClearCostProtectionOption) || 'NONE'] ||
    PROTECTION_OPTION_LABELS.NONE;

  let totals: ClearCostTotals | null = null;
  try {
    totals = JSON.parse(record.totalsJson) as ClearCostTotals;
  } catch {
    totals = null;
  }

  const isHealthy = status === 'ISSUED' || status === 'ACKNOWLEDGED';
  const badgeConfig =
    status === 'ISSUED' || status === 'ACKNOWLEDGED'
      ? {
          icon: ShieldCheck,
          bg: 'bg-[#eef7f3] text-[#0c3733]',
          pill: 'Verified Active Official ClearCost Sheet',
        }
      : status === 'SUPERSEDED'
      ? {
          icon: AlertTriangle,
          bg: 'bg-amber-50 text-amber-800',
          pill: 'Superseded by a Newer Revision',
        }
      : {
          icon: ShieldAlert,
          bg: 'bg-[#fdf3f1] text-[#b4462f]',
          pill: status === 'EXPIRED' ? 'Validity Period Expired' : 'Voided Schedule',
        };

  const StatusIcon = badgeConfig.icon;

  return (
    <section className="min-h-[75vh] bg-[#fbfbf8] pb-20 pt-[108px] lg:pt-[144px]">
      <div className="mx-auto max-w-2xl px-5">
        <Link
          href="/fees-and-transparency"
          className="mb-6 inline-flex items-center gap-1.5 text-xs font-bold text-[#0c3733] hover:underline"
        >
          <ArrowLeft size={14} aria-hidden="true" /> EduExpress Fees &amp; ClearCost™ Transparency Policy
        </Link>

        <div className="overflow-hidden rounded-[24px] border border-[#e4e4dc] bg-white shadow-sm">
          {/* Top Brand Strip */}
          <div className="border-b-4 border-[#e9a21b] bg-[#0c3733] px-6 py-5 text-white sm:px-8">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#e9a21b]">
              EduExpress International · Public Document Registry
            </p>
            <h1 className="mt-1 font-display text-2xl font-black tracking-tight sm:text-3xl">
              ClearCost™ Schedule Verification
            </h1>
            <p className="mt-1 text-xs text-white/80">
              Privacy-safe authenticity check for official counselor-issued fee schedules.
            </p>
          </div>

          <div className="p-6 sm:p-8">
            {/* Status Header */}
            <div className="flex flex-col items-center text-center">
              <div className={`grid size-14 place-items-center rounded-2xl ${badgeConfig.bg}`}>
                <StatusIcon size={30} />
              </div>
              <span
                className={`mt-4 inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-extrabold uppercase tracking-wider ${badgeConfig.bg}`}
              >
                <BadgeCheck size={14} aria-hidden="true" />
                {badgeConfig.pill}
              </span>
              <p className="mt-3 font-mono text-lg font-black tracking-tight text-[#0c3733]">
                {record.sheetCode}
              </p>
              <p className="mt-1 text-xs text-[#6b7770]">
                Revision V{record.version} · Issued {formatDate(record.issuedAt)} · Valid until{' '}
                {formatDate(record.validUntil)}
              </p>
            </div>

            {!isHealthy && (
              <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-5 text-amber-950">
                {status === 'SUPERSEDED'
                  ? 'A newer ClearCost Sheet version has been issued for this file. Please rely only on the latest version inside the Student Live Tracking Portal.'
                  : 'This ClearCost Sheet is no longer active. Contact our Dhanmondi desk (+880 1983-333566) for an updated verified schedule before paying any fee.'}
              </div>
            )}

            {/* Verified Record Metadata */}
            <dl className="mt-6 divide-y divide-[#e4e4dc] rounded-2xl border border-[#e4e4dc] bg-[#fbfbf8] px-5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 py-3">
                <dt className="font-semibold text-[#6b7770]">Applicant (Privacy-Masked)</dt>
                <dd className="font-bold text-[#101f1b]">
                  {maskStudentNameForPublicRegistry(record.studentName)}
                  {record.leadRef ? ` · ${record.leadRef}` : ''}
                </dd>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 py-3">
                <dt className="font-semibold text-[#6b7770]">Institution &amp; Country</dt>
                <dd className="font-bold text-[#101f1b]">
                  {record.universityName} ({record.country})
                </dd>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 py-3">
                <dt className="font-semibold text-[#6b7770]">Program &amp; Intake</dt>
                <dd className="font-bold text-[#101f1b]">
                  {record.degreeLevel ? `${record.degreeLevel} · ` : ''}
                  {record.programName} ({record.intake})
                </dd>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 py-3">
                <dt className="font-semibold text-[#6b7770]">EduExpress Package Policy</dt>
                <dd className="font-bold text-[#0c3733]">
                  {record.packageTitle} · BDT {Math.round(record.serviceFeeBdt).toLocaleString('en-US')}
                </dd>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 py-3">
                <dt className="font-semibold text-[#6b7770]">Upfront File-Opening Fee</dt>
                <dd className="font-extrabold text-[#1b7a57]">BDT 0 (Zero Upfront Charge)</dd>
              </div>
              {pkg.supportsProtectionOptions && (
                <div className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <dt className="font-semibold text-[#6b7770]">Payment Protection Option</dt>
                  <dd className="font-bold text-[#101f1b]">{protection.title}</dd>
                </div>
              )}
              {totals && (
                <div className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <dt className="font-semibold text-[#6b7770]">Recorded Combined Schedule</dt>
                  <dd className="font-extrabold tabular-nums text-[#0c3733]">
                    {formatCurrencyMap(totals.grandTotalsByCurrency)}
                  </dd>
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2 py-3">
                <dt className="font-semibold text-[#6b7770]">Issuing Counselor</dt>
                <dd className="font-bold text-[#101f1b]">
                  {record.counselorName}
                  {record.counselorRole ? ` · ${record.counselorRole}` : ''}
                </dd>
              </div>
            </dl>

            {/* Anti-Fraud Guardrail Box */}
            <div className="mt-6 rounded-2xl border border-[#1b7a57]/25 bg-[#eef7f3] p-4 text-xs leading-6 text-[#0c3733]">
              <p className="flex items-center gap-1.5 font-extrabold">
                <Building2 size={14} className="text-[#1b7a57]" aria-hidden="true" />
                How to verify any payment request
              </p>
              <p className="mt-1 text-[#101f1b]/85">
                EduExpress International never accepts unreceipted cash or hidden service charges. Compare every payment request against the recipient, stage, and refund column on your full PDF inside your Student Live Tracking Portal.
              </p>
              <p className="mt-1.5 text-[11px] text-[#48564f]">
                <strong>Head Office:</strong> {CLEARCOST_OFFICE.address} · <strong>Phone / WhatsApp:</strong>{' '}
                {CLEARCOST_OFFICE.phonePrimary} · <strong>Complaints SLA:</strong> {CLEARCOST_COMPLAINT_SLA}
              </p>
            </div>

            <p className="mt-5 text-center text-[11px] leading-5 text-[#6b7770]">
              {CLEARCOST_MANDATORY_DISCLAIMER}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
