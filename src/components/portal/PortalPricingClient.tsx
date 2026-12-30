'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Award,
  CheckCircle2,
  HandCoins,
  Loader2,
  MessageCircle,
  Printer,
  ShieldCheck,
} from 'lucide-react';
import type { SessionUser } from '@/lib/b2b-portal/auth';
import { PortalShell } from '@/components/portal/PortalShell';
import { SITE_CONFIG } from '@/lib/b2b-portal/constants';
import { formatUsd } from '@/lib/b2b-portal/currency';

interface CommissionRow {
  id: string;
  entryNo: string;
  description: string;
  amountUsd: number;
  status: string;
  referenceNote: string | null;
  createdAt: string;
  application: {
    id: string;
    applicationNo: string;
    university: { name: string };
    student: { firstName: string; lastName: string };
  } | null;
}

const SERVICE_SCHEDULE = [
  {
    track: 'Self-Funded Bachelor / Master / PhD (Public)',
    cnyPassThrough: 'CNY 400–800 app fee (official)',
    standardUsd: '$350 USD',
    silverUsd: '$300 USD',
    goldUsd: '$250 USD',
    trigger: 'Due on JW201/202',
    refundRule: '100% refundable if Admission / JW202 is not issued',
  },
  {
    track: 'University / Provincial Partial Scholarship',
    cnyPassThrough: 'CNY 400–800 app fee (official)',
    standardUsd: '$450–$650 USD',
    silverUsd: '$400–$600 USD',
    goldUsd: '$350–$550 USD',
    trigger: 'Due on Pre-Admission / JW202',
    refundRule: '100% refundable if contracted scholarship tier is not granted',
  },
  {
    track: 'CSC / Full Tuition + Dorm Scholarship Seat',
    cnyPassThrough: 'CNY 400–800 app fee (official)',
    standardUsd: 'Ask Partner Desk',
    silverUsd: 'Ask Partner Desk',
    goldUsd: 'Priority Quota Rate',
    trigger: 'Split: Offer + JW201/202',
    refundRule: 'Written per-quota MOU terms before submission',
  },
  {
    track: 'MOE-Listed Clinical Medicine (MBBS — English)',
    cnyPassThrough: 'CNY 500–1,000 app fee + seat deposit',
    standardUsd: '$550–$900 USD',
    silverUsd: '$500–$850 USD',
    goldUsd: '$450–$800 USD',
    trigger: 'Due on JW202 / Visa Approval',
    refundRule: '100% refundable if MOE seat offer or JW202 fails',
  },
  {
    track: 'Non-Degree Chinese Language Year (1–2 Semesters)',
    cnyPassThrough: 'CNY 400–600 app fee (official)',
    standardUsd: '$250 USD',
    silverUsd: '$200 USD',
    goldUsd: '$150 USD',
    trigger: 'Due on JW202',
    refundRule: '100% refundable if admission notice is not issued',
  },
];

export function PortalPricingClient({ user }: { user: SessionUser }) {
  const [tab, setTab] = useState<'service_charges' | 'commissions'>('service_charges');
  const [loading, setLoading] = useState(true);
  const [commissionFilter, setCommissionFilter] = useState<'ALL' | 'PAID' | 'APPROVED' | 'PENDING'>(
    'ALL'
  );
  const [commissionItems, setCommissionItems] = useState<CommissionRow[]>([]);
  const [summary, setSummary] = useState({
    commissionPaidUsd: 0,
    commissionApprovedUsd: 0,
    commissionForecastUsd: 0,
  });

  const activeTier = (user.agencyTier || 'STANDARD').toUpperCase();

  useEffect(() => {
    fetch('/api/portal/finance')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        setCommissionItems(d.commissionItems || []);
        if (d.summary) setSummary(d.summary);
      })
      .finally(() => setLoading(false));
  }, []);

  const filteredCommissions =
    commissionFilter === 'ALL'
      ? commissionItems
      : commissionItems.filter((c) => c.status === commissionFilter);

  return (
    <PortalShell user={user}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-extrabold text-ink">
              Service charges &amp; commissions
            </h1>
            <p className="mt-0.5 max-w-2xl text-sm text-ink-soft">
              Wholesale USD B2B Service Charges for China public/scholarship tracks — plus direct
              USD partner commissions for Republic of Cyprus (EU / CYQAA) and North Cyprus (YÖDAK).
            </p>
          </div>
          <div className="flex items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={() => window.print()}
              className="btn-outline py-2 text-xs"
            >
              <Printer className="h-3.5 w-3.5" /> Download PDF
            </button>
            <Link href="/portal/courses" className="btn-primary py-2 text-xs">
              Browse courses
            </Link>
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="inline-flex flex-wrap gap-1.5 rounded-xl border border-rule bg-white p-1.5 print:hidden">
          <button
            type="button"
            onClick={() => setTab('service_charges')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              tab === 'service_charges'
                ? 'bg-brand-700 text-white'
                : 'text-ink-soft hover:bg-surface-subtle hover:text-ink'
            }`}
          >
            China B2B Service Charges (Primary)
          </button>
          <button
            type="button"
            onClick={() => setTab('commissions')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              tab === 'commissions'
                ? 'bg-brand-700 text-white'
                : 'text-ink-soft hover:bg-surface-subtle hover:text-ink'
            }`}
          >
            <span>Cyprus, North Cyprus &amp; Commissionable Tracks</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] ap-num ${
                tab === 'commissions'
                  ? 'bg-white/20 text-white'
                  : 'bg-surface-muted text-ink-mute'
              }`}
            >
              {commissionItems.length}
            </span>
          </button>
        </div>

        {tab === 'service_charges' ? (
          <div className="space-y-6">
            {/* Honesty & Margin Control Banner */}
            <div className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-brand-200 bg-brand-50/60 p-5">
              <div className="max-w-2xl">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-brand-800">
                  <ShieldCheck className="h-4 w-4 text-jade-600" /> Why China uses Net Service
                  Charges
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">
                  Chinese public universities (especially CSC, Provincial, and subsidized English
                  tracks) generally do not pay agent commissions. Instead of hiding markups inside
                  inflated tuition, EduExpress bills a transparent wholesale{' '}
                  <strong className="text-ink">USD B2B Service Charge</strong> only when your
                  student reaches the written milestone.{' '}
                  <strong className="text-ink">
                    You decide your own retail counseling fee to the student and keep 100% of your
                    margin.
                  </strong>
                </p>
              </div>
              <a
                href={`https://wa.me/${SITE_CONFIG.whatsappDigits}?text=${encodeURIComponent(
                  `Hi EduExpress Partner Desk (${user.agencyCode || 'Partner'}), I would like to discuss custom volume B2B MOU rates for China.`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-wa shrink-0 py-2 text-xs"
              >
                <MessageCircle className="h-4 w-4" /> Custom MOU rates
              </a>
            </div>

            {/* 3 Partner Volume Tiers */}
            <div className="grid gap-4 md:grid-cols-3">
              {[
                {
                  key: 'STANDARD',
                  name: 'Standard Partner',
                  req: '0–4 approved visas / year',
                  perk: 'Full access to 354 Chinese universities, 24–48h file audit & prepaid USD wallet.',
                  hue: 'ap-hue-petrol',
                },
                {
                  key: 'SILVER',
                  name: 'Silver Partner',
                  req: '5–14 approved visas / year',
                  perk: '$50 USD discount per student file on China wholesale B2B service charges + priority review.',
                  hue: 'ap-hue-blue',
                },
                {
                  key: 'GOLD',
                  name: 'Gold Partner',
                  req: '15+ approved visas / year',
                  perk: '$100 USD discount per file + priority CSC & MOE MBBS seat quotas + dedicated China manager.',
                  hue: 'ap-hue-gold',
                },
              ].map((t) => {
                const isCurrent = activeTier === t.key;
                return (
                  <div
                    key={t.key}
                    className={`ap-stat ${t.hue} p-5 ${
                      isCurrent ? 'ring-2 ring-brand-700/30' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-display text-sm font-bold text-ink">
                        <Award className="h-4 w-4 text-marigold-600" /> {t.name}
                      </span>
                      {isCurrent && (
                        <span className="rounded-full bg-brand-700 px-2 py-0.5 text-[10px] font-bold text-white">
                          Your tier
                        </span>
                      )}
                    </div>
                    <div className="mt-1 text-xs font-semibold text-ink-soft">{t.req}</div>
                    <p className="mt-2 text-xs leading-relaxed text-ink-soft">{t.perk}</p>
                  </div>
                );
              })}
            </div>

            {/* Written Service Charge Table */}
            <div className="ap-card overflow-hidden">
              <div className="border-b border-rule px-5 py-4">
                <h2 className="font-display text-base font-bold text-ink">
                  Standard China B2B Service Charge Schedule (2026–2027)
                </h2>
                <p className="mt-0.5 text-xs text-ink-mute">
                  Exact per-program fees appear directly on every row in Browse Courses.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-rule bg-surface-subtle text-[11px] font-bold uppercase tracking-wider text-ink-mute">
                    <tr>
                      <th className="px-5 py-3">China Admission Track</th>
                      <th className="px-4 py-3">Official Pass-Through (CNY)</th>
                      <th className="px-4 py-3">Standard</th>
                      <th className="px-4 py-3">Silver</th>
                      <th className="px-4 py-3">Gold</th>
                      <th className="px-4 py-3">Billing Trigger</th>
                      <th className="px-5 py-3">Refund Protection</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-rule">
                    {SERVICE_SCHEDULE.map((row) => (
                      <tr key={row.track} className="hover:bg-surface-subtle/60">
                        <td className="px-5 py-3.5 font-semibold text-ink">{row.track}</td>
                        <td className="px-4 py-3.5 text-ink-soft ap-num">{row.cnyPassThrough}</td>
                        <td className="whitespace-nowrap px-4 py-3.5 font-bold text-ink ap-num">
                          {row.standardUsd}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 font-semibold text-brand-700 ap-num">
                          {row.silverUsd}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 font-semibold text-jade-700 ap-num">
                          {row.goldUsd}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5">
                          <span className="rounded-full bg-amberx-50 px-2.5 py-0.5 text-[11px] font-semibold text-amberx-600">
                            {row.trigger}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-ink-soft">{row.refundRule}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* GAConnt-inspired 3 Tinted Interactive Commission Status Cards */}
            <div className="grid gap-4 sm:grid-cols-3">
              <button
                type="button"
                onClick={() => setCommissionFilter(commissionFilter === 'PAID' ? 'ALL' : 'PAID')}
                className={`ap-stat ap-hue-jade p-5 text-left ${
                  commissionFilter === 'PAID' ? 'ring-2 ring-jade-600/40' : ''
                }`}
              >
                <div className="text-xs font-semibold text-jade-700">Yours already</div>
                <div className="mt-2 font-display text-2xl font-extrabold text-ink ap-num">
                  {formatUsd(summary.commissionPaidUsd)}
                </div>
                <div className="mt-1 text-xs text-ink-mute">
                  Credited to your wallet or transferred
                </div>
              </button>

              <button
                type="button"
                onClick={() =>
                  setCommissionFilter(commissionFilter === 'APPROVED' ? 'ALL' : 'APPROVED')
                }
                className={`ap-stat ap-hue-blue p-5 text-left ${
                  commissionFilter === 'APPROVED' ? 'ring-2 ring-brand-600/40' : ''
                }`}
              >
                <div className="text-xs font-semibold text-brand-700">On its way</div>
                <div className="mt-2 font-display text-2xl font-extrabold text-ink ap-num">
                  {formatUsd(summary.commissionApprovedUsd)}
                </div>
                <div className="mt-1 text-xs text-ink-mute">
                  University settled — releasing to your wallet
                </div>
              </button>

              <button
                type="button"
                onClick={() =>
                  setCommissionFilter(commissionFilter === 'PENDING' ? 'ALL' : 'PENDING')
                }
                className={`ap-stat ap-hue-amber p-5 text-left ${
                  commissionFilter === 'PENDING' ? 'ring-2 ring-amberx-500/40' : ''
                }`}
              >
                <div className="text-xs font-semibold text-amberx-600">
                  Waiting for the university
                </div>
                <div className="mt-2 font-display text-2xl font-extrabold text-ink ap-num">
                  {formatUsd(summary.commissionForecastUsd)}
                </div>
                <div className="mt-1 text-xs text-ink-mute">
                  Paid after the student enrols and settles tuition
                </div>
              </button>
            </div>

            {/* Reassurance Banner */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-jade-600/25 bg-jade-50/70 px-4 py-3 text-xs text-jade-700">
              <span className="flex items-center gap-2 font-medium">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                Paying the university directly never reduces your Cyprus or North Cyprus commission.
                Withdraw from your wallet or apply it toward any China B2B service bill.
              </span>
              <Link
                href="/portal/finance"
                className="font-bold text-jade-700 underline-offset-2 hover:underline"
              >
                Submit commission claim →
              </Link>
            </div>

            {/* Cyprus (EU) vs North Cyprus Jurisdiction & Commission Guide */}
            <div className="ap-card overflow-hidden">
              <div className="border-b border-rule px-5 py-4">
                <h2 className="font-display text-base font-bold text-ink">
                  Cyprus (EU) vs. North Cyprus — B2B Commission &amp; Jurisdiction Guide
                </h2>
                <p className="mt-0.5 text-xs text-ink-mute">
                  Always confirm campus jurisdiction in writing before taking a student deposit.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-rule bg-surface-subtle text-[11px] font-bold uppercase tracking-wider text-ink-mute">
                    <tr>
                      <th className="px-5 py-3">Market</th>
                      <th className="px-4 py-3">Accreditation</th>
                      <th className="px-4 py-3">Official Tuition (EUR)</th>
                      <th className="px-4 py-3">Partner Commission</th>
                      <th className="px-5 py-3">Visa &amp; Work Compliance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-rule">
                    <tr>
                      <td className="px-5 py-3.5 font-bold text-ink">
                        Cyprus (Republic of Cyprus · EU)
                      </td>
                      <td className="px-4 py-3.5 text-ink-soft">
                        CYQAA + EU Bologna ECTS (plus UK QAA at UCLan)
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-ink ap-num">
                        EUR 6,000–12,430/yr (MD EUR 21k–23k)
                      </td>
                      <td className="px-4 py-3.5 font-extrabold text-jade-700 ap-num">
                        $800–$1,800 USD / student
                      </td>
                      <td className="px-5 py-3.5 text-ink-soft">
                        EU Entry Permit + ~EUR 7,000 bank proof; 20 hrs/wk work after 6 months
                      </td>
                    </tr>
                    <tr>
                      <td className="px-5 py-3.5 font-bold text-ink">
                        North Cyprus (TRNC)
                      </td>
                      <td className="px-4 py-3.5 text-ink-soft">
                        YÖDAK &amp; YÖK (Separate from EU Republic of Cyprus)
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-ink ap-num">
                        EUR 1,625–5,500/yr (after auto 50%–75% waiver)
                      </td>
                      <td className="px-4 py-3.5 font-extrabold text-jade-700 ap-num">
                        $550–$1,500 USD / student
                      </td>
                      <td className="px-5 py-3.5 text-ink-soft">
                        EUR 0 app fee · 3–5 day conditional offer · TRNC Residence Permit (no EU Schengen)
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Commission List */}
            <div className="ap-card overflow-hidden">
              {loading ? (
                <div className="flex items-center justify-center gap-2 py-12 text-sm text-ink-mute">
                  <Loader2 className="h-4 w-4 animate-spin" /> Loading commissions...
                </div>
              ) : filteredCommissions.length === 0 ? (
                <div className="px-6 py-12 text-center">
                  <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-jade-50 text-jade-700">
                    <HandCoins className="h-5 w-5" />
                  </div>
                  <p className="mt-3 font-display text-sm font-bold text-ink">
                    No commissionable entries yet
                  </p>
                  <p className="mx-auto mt-1 max-w-md text-xs text-ink-soft">
                    Filter by <strong>Commission Eligible</strong> in Browse Courses to view
                    self-funded China tracks and upcoming multi-destination programs that pay USD
                    commission.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-rule">
                  {filteredCommissions.map((c) => (
                    <div
                      key={c.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"
                    >
                      <div>
                        <div className="text-sm font-semibold text-ink">{c.description}</div>
                        <div className="mt-0.5 text-xs text-ink-mute">
                          {c.entryNo} · {c.referenceNote || 'Self-funded commission track'}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-display text-base font-extrabold text-jade-700 ap-num">
                          +{formatUsd(c.amountUsd)}
                        </div>
                        <div className="text-[11px] font-semibold text-ink-mute">{c.status}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </PortalShell>
  );
}
