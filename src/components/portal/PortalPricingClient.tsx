'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Award,
  CheckCircle2,
  Download,
  FileSignature,
  Globe,
  HandCoins,
  Loader2,
  MessageCircle,
  ShieldCheck,
} from 'lucide-react';
import type { SessionUser } from '@/lib/b2b-portal/auth';
import { PortalShell } from '@/components/portal/PortalShell';
import { SITE_CONFIG } from '@/lib/b2b-portal/constants';
import { formatUsd } from '@/lib/b2b-portal/currency';
import {
  formatBdt,
  type AgencyCommercialSchedule,
  type DestinationPricingConfig,
} from '@/lib/b2b-portal/commercial-schedule';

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

export interface PortalDestinationPricingRow {
  id: string;
  slug: string;
  name: string;
  region: string;
  currencyCode: string;
  defaultCommercialModel: string;
  showServiceCharge: boolean;
  showCommission: boolean;
  uniCount: number;
  pricing: DestinationPricingConfig;
}

const INTERNATIONAL_USD_SCHEDULE = [
  {
    track: 'Self-Funded Bachelor / Master / PhD (Public)',
    cnyPassThrough: 'CNY 400–800 app fee (official)',
    standardUsd: '$350 USD',
    silverUsd: '$300 USD',
    goldUsd: '$250 USD',
    trigger: 'Due on JW201/202',
    refundRule: 'Refundable minus direct third-party costs if EduExpress fails to secure JW202',
  },
  {
    track: 'University / Provincial Partial Scholarship',
    cnyPassThrough: 'CNY 400–800 app fee (official)',
    standardUsd: '$450–$650 USD',
    silverUsd: '$400–$600 USD',
    goldUsd: '$350–$550 USD',
    trigger: 'Due on Pre-Admission / JW202',
    refundRule: 'Written per-track MOU refund protection',
  },
  {
    track: 'MOE-Listed Clinical Medicine (MBBS — English)',
    cnyPassThrough: 'CNY 500–1,000 app fee + seat deposit',
    standardUsd: '$550–$900 USD',
    silverUsd: '$500–$850 USD',
    goldUsd: '$450–$800 USD',
    trigger: 'Due on JW202 / Visa Approval',
    refundRule: 'Refundable minus university costs if seat offer/JW202 fails within Party A control',
  },
  {
    track: 'Non-Degree Chinese Language Year (1–2 Semesters)',
    cnyPassThrough: 'CNY 400–600 app fee (official)',
    standardUsd: '$250 USD',
    silverUsd: '$200 USD',
    goldUsd: '$150 USD',
    trigger: 'Due on JW202',
    refundRule: 'Refundable if admission notice is not issued within Party A control',
  },
];

export function PortalPricingClient({
  user,
  schedule,
  agencyCountry,
  hasCustomAgencyTerms,
  destinations,
  hideCommissionsForCounselor,
}: {
  user: SessionUser;
  schedule: AgencyCommercialSchedule;
  agencyCountry: string;
  hasCustomAgencyTerms: boolean;
  destinations: PortalDestinationPricingRow[];
  hideCommissionsForCounselor: boolean;
}) {
  const [tab, setTab] = useState<'schedule' | 'countries' | 'commissions'>('schedule');
  const [loading, setLoading] = useState(true);
  const [commissionFilter, setCommissionFilter] = useState<'ALL' | 'PAID' | 'APPROVED' | 'PENDING'>(
    'ALL',
  );
  const [commissionItems, setCommissionItems] = useState<CommissionRow[]>([]);
  const [summary, setSummary] = useState({
    commissionPaidUsd: 0,
    commissionApprovedUsd: 0,
    commissionForecastUsd: 0,
  });

  const activeTier = (user.agencyTier || 'STANDARD').toUpperCase();
  const isBangladeshSchedule = schedule.profile === 'BANGLADESH_BDT';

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
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-extrabold text-ink">
                Live Schedule A · Service Charges &amp; Commissions
              </h1>
              {hasCustomAgencyTerms && (
                <span className="rounded-full bg-jade-50 px-2.5 py-0.5 text-[11px] font-bold text-jade-700">
                  Custom Partner Schedule Active
                </span>
              )}
            </div>
            <p className="mt-1 max-w-2xl text-sm text-ink-soft">
              Governed by Section 6.1 of your Master MOU ({schedule.effectiveLabel}). Country-wise service charges and commission splits updated here apply cleanly to future intakes without needing to re-sign your Master MOU.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <a
              href="/api/portal/pricing/pdf"
              target="_blank"
              rel="noopener noreferrer"
              className="btn-navy py-2 text-xs"
            >
              <Download className="h-3.5 w-3.5" /> Download Live Schedule A PDF
            </a>
            <Link href="/portal/agreement" className="btn-outline py-2 text-xs">
              <FileSignature className="h-3.5 w-3.5" /> My MOU
            </Link>
            <Link href="/portal/courses" className="btn-primary py-2 text-xs">
              Browse courses
            </Link>
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="inline-flex flex-wrap gap-1.5 rounded-xl border border-rule bg-white p-1.5 print:hidden">
          <button
            type="button"
            onClick={() => setTab('schedule')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              tab === 'schedule'
                ? 'bg-brand-700 text-white'
                : 'text-ink-soft hover:bg-surface-subtle hover:text-ink'
            }`}
          >
            {isBangladeshSchedule
              ? 'Bangladesh Partner Schedule A (BDT)'
              : 'International Wholesale Schedule (USD)'}
          </button>
          <button
            type="button"
            onClick={() => setTab('countries')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              tab === 'countries'
                ? 'bg-brand-700 text-white'
                : 'text-ink-soft hover:bg-surface-subtle hover:text-ink'
            }`}
          >
            <Globe className="h-3.5 w-3.5" />
            <span>Country-Wise Terms ({destinations.length})</span>
          </button>
          {!hideCommissionsForCounselor && (
            <button
              type="button"
              onClick={() => setTab('commissions')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                tab === 'commissions'
                  ? 'bg-brand-700 text-white'
                  : 'text-ink-soft hover:bg-surface-subtle hover:text-ink'
              }`}
            >
              <span>My Commission Ledger</span>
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
          )}
        </div>

        {/* TAB 1: SCHEDULE A OVERVIEW */}
        {tab === 'schedule' && (
          <div className="space-y-6">
            {/* Live Schedule A Governance Banner */}
            <div className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-brand-200 bg-brand-50/60 p-5">
              <div className="max-w-2xl">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-brand-800">
                  <ShieldCheck className="h-4 w-4 text-jade-600" /> ClearCost™ Partner Commercial Schedule ({agencyCountry})
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">
                  Official third-party costs (extra university application fees, tuition, university security deposits, dorm, and insurance) remain strictly separate from EduExpress service charges. You set your own transparent retail fee to students and retain 100% of your margin.
                </p>
                {schedule.customNote && (
                  <p className="mt-2 rounded-lg border border-brand-200 bg-white px-3 py-2 text-xs font-semibold text-brand-900">
                    Custom Partner Addendum Note: {schedule.customNote}
                  </p>
                )}
              </div>
              <a
                href={`https://wa.me/${SITE_CONFIG.whatsappDigits}?text=${encodeURIComponent(
                  `Hi EduExpress Partner Desk (${user.agencyCode || 'Partner'}), I would like to discuss volume B2B pricing or custom commission splits.`,
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-wa shrink-0 py-2 text-xs"
              >
                <MessageCircle className="h-4 w-4" /> Negotiate Volume Rates
              </a>
            </div>

            {isBangladeshSchedule ? (
              <>
                {/* 3 Core Bangladeshi B2B Commercial Pillars */}
                <div className="grid gap-4 md:grid-cols-3">
                  <div className="ap-stat ap-hue-petrol p-5">
                    <div className="text-xs font-bold uppercase tracking-wider text-brand-800">
                      China · JW202 Package
                    </div>
                    <div className="mt-2 font-display text-2xl font-extrabold text-ink ap-num">
                      {formatBdt(schedule.chinaJw202Bdt)}
                    </div>
                    <div className="mt-1 text-xs font-semibold text-jade-700">
                      Includes {schedule.chinaIncludesAppFeesCount} University Application Fee
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-ink-soft">
                      Covers Admission Notice, Scholarship guidance &amp; JW201/JW202 form. Payable upon JW202 issuance.
                    </p>
                  </div>

                  <div className="ap-stat ap-hue-blue p-5 ring-2 ring-brand-700/20">
                    <div className="text-xs font-bold uppercase tracking-wider text-brand-800">
                      China · Full Package
                    </div>
                    <div className="mt-2 font-display text-2xl font-extrabold text-ink ap-num">
                      {formatBdt(schedule.chinaFullPackageBdt)}
                    </div>
                    <div className="mt-1 text-xs font-semibold text-jade-700">
                      Includes {schedule.chinaIncludesAppFeesCount} University Application Fee
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-ink-soft">
                      Includes Admission, JW202, Embassy Visa Fee &amp; filing, BD Medical Checkup, One-Way Air Ticket &amp; China Airport Pickup. Due after Visa approval (strictly before air ticket).
                    </p>
                  </div>

                  <div className="ap-stat ap-hue-jade p-5">
                    <div className="text-xs font-bold uppercase tracking-wider text-jade-700">
                      Commission &amp; Other Countries
                    </div>
                    <div className="mt-2 font-display text-xl font-extrabold text-ink ap-num">
                      {hideCommissionsForCounselor
                        ? `${formatBdt(schedule.otherCountriesPartnerBdt)} Partner Rate`
                        : `${schedule.commissionShareMinPct}%–${schedule.commissionShareMaxPct}% Commission Share`}
                    </div>
                    <div className="mt-1 text-xs font-semibold text-brand-800">
                      Other {formatBdt(schedule.otherCountriesB2cBdt)} B2C countries → {formatBdt(schedule.otherCountriesPartnerBdt)}
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-ink-soft">
                      {hideCommissionsForCounselor
                        ? schedule.otherCountriesNote
                        : schedule.commissionNegotiableNote}
                    </p>
                  </div>
                </div>

                {/* China Side-by-Side Comparison Matrix */}
                <div className="ap-card overflow-hidden">
                  <div className="border-b border-rule px-5 py-4">
                    <h2 className="font-display text-base font-bold text-ink">
                      China B2B Packages Comparison (Bangladeshi Agencies)
                    </h2>
                    <p className="mt-0.5 text-xs text-ink-mute">
                      Choose JW202 Package or Full Package per student file. Both packages include {schedule.chinaIncludesAppFeesCount} university application fee.
                    </p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-rule bg-surface-subtle text-[11px] font-bold uppercase tracking-wider text-ink-mute">
                        <tr>
                          <th className="px-5 py-3">Service Item</th>
                          <th className="px-4 py-3">
                            JW202 Package ({formatBdt(schedule.chinaJw202Bdt)})
                          </th>
                          <th className="px-5 py-3">
                            Full Package ({formatBdt(schedule.chinaFullPackageBdt)})
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-rule">
                        {[
                          [
                            'Official University Application Fee',
                            `Included (${schedule.chinaIncludesAppFeesCount} University)`,
                            `Included (${schedule.chinaIncludesAppFeesCount} University)`,
                          ],
                          ['Pre-Admission & Official Admission Notice', 'Included', 'Included'],
                          ['Scholarship Guidance & Application', 'Included', 'Included'],
                          ['JW201 / JW202 Form Processing', 'Included', 'Included'],
                          ['China Embassy Visa Application & Filing', 'Not Included', 'Included'],
                          ['China Embassy Visa Fee', 'Not Included', 'Included'],
                          ['Bangladesh Medical Checkup', 'Not Included', 'Included'],
                          ['One-Way Air Ticket (Dhaka–China)', 'Not Included', 'Included'],
                          ['China Airport Pickup & Arrival Orientation', 'Not Included', 'Included'],
                          [
                            'Payment Trigger',
                            'Upon JW202 Form issuance',
                            'After Visa Approval (before air ticket purchase)',
                          ],
                        ].map(([item, jw, full]) => (
                          <tr key={item} className="hover:bg-surface-subtle/50">
                            <td className="px-5 py-3 font-semibold text-ink">{item}</td>
                            <td
                              className={`px-4 py-3 font-semibold ${
                                jw.startsWith('Included')
                                  ? 'text-jade-700'
                                  : jw === 'Not Included'
                                    ? 'text-ink-mute'
                                    : 'text-brand-800'
                              }`}
                            >
                              {jw}
                            </td>
                            <td
                              className={`px-5 py-3 font-semibold ${
                                full.startsWith('Included') ? 'text-jade-700' : 'text-brand-800'
                              }`}
                            >
                              {full}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Voluntary Cancellation & Penalty Policy */}
                <div className="ap-card p-5">
                  <h3 className="font-display text-sm font-bold text-ink">
                    Voluntary Withdrawal &amp; Cancellation Schedule (MOU Section 7.4)
                  </h3>
                  <p className="mt-1 text-xs text-ink-soft">
                    Applies only if a student voluntarily cancels after institutional progress (payable within 7 calendar days; waived in Force Majeure cases):
                  </p>
                  <div className="mt-3 grid gap-3 sm:grid-cols-3 text-xs">
                    <div className="rounded-lg border border-rule bg-surface-subtle p-3">
                      <div className="text-ink-mute">After Pre-Admission / Offer Letter</div>
                      <div className="mt-1 font-display text-base font-extrabold text-ink">
                        {formatBdt(schedule.cancellationPreAdmissionBdt)}
                      </div>
                    </div>
                    <div className="rounded-lg border border-rule bg-surface-subtle p-3">
                      <div className="text-ink-mute">After JW201 / JW202 Issuance</div>
                      <div className="mt-1 font-display text-base font-extrabold text-ink">
                        {formatBdt(schedule.cancellationJw202Bdt)}
                      </div>
                    </div>
                    <div className="rounded-lg border border-rule bg-surface-subtle p-3">
                      <div className="text-ink-mute">After Student Visa Issuance</div>
                      <div className="mt-1 font-display text-base font-extrabold text-ink">
                        {formatBdt(schedule.cancellationVisaBdt)}
                      </div>
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <>
                {/* International Partner Tiers + USD Table */}
                <div className="grid gap-4 md:grid-cols-3">
                  {[
                    {
                      key: 'STANDARD',
                      name: 'Standard Partner',
                      req: '0–4 approved visas / year',
                      perk: `China wholesale from $${schedule.chinaStandardUsd} USD + ${schedule.commissionShareMinPct}%–${schedule.commissionShareMaxPct}% commission share.`,
                      hue: 'ap-hue-petrol',
                    },
                    {
                      key: 'SILVER',
                      name: 'Silver Partner',
                      req: '5–14 approved visas / year',
                      perk: `China wholesale from $${schedule.chinaSilverUsd} USD per file + priority 24h file review.`,
                      hue: 'ap-hue-blue',
                    },
                    {
                      key: 'GOLD',
                      name: 'Gold Partner',
                      req: '15+ approved visas / year',
                      perk: `China wholesale from $${schedule.chinaGoldUsd} USD per file + priority CSC & MOE MBBS seat quotas.`,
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

                <div className="ap-card overflow-hidden">
                  <div className="border-b border-rule px-5 py-4">
                    <h2 className="font-display text-base font-bold text-ink">
                      International Wholesale Service Charge Schedule (USD)
                    </h2>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-rule bg-surface-subtle text-[11px] font-bold uppercase tracking-wider text-ink-mute">
                        <tr>
                          <th className="px-5 py-3">Admission Track</th>
                          <th className="px-4 py-3">Official Pass-Through</th>
                          <th className="px-4 py-3">Standard</th>
                          <th className="px-4 py-3">Silver</th>
                          <th className="px-4 py-3">Gold</th>
                          <th className="px-4 py-3">Trigger</th>
                          <th className="px-5 py-3">Protection</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-rule">
                        {INTERNATIONAL_USD_SCHEDULE.map((row) => (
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
              </>
            )}
          </div>
        )}

        {/* TAB 2: COUNTRY-WISE COMMERCIAL TERMS (CONTROLLED INDIVIDUALLY BY ADMIN) */}
        {tab === 'countries' && (
          <div className="space-y-4">
            <div className="rounded-xl border border-rule bg-white px-5 py-4 text-xs text-ink-soft">
              Each destination below reflects live commercial visibility configured by EduExpress HQ — showing Service Charge and/or Commission details only where applicable to that country.
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {destinations.map((dest) => {
                const isChina = dest.slug === 'china';
                return (
                  <div key={dest.id} className="ap-card flex flex-col justify-between p-5">
                    <div>
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <h3 className="font-display text-base font-extrabold text-ink">
                            {dest.name}
                          </h3>
                          <div className="mt-0.5 text-[11px] text-ink-mute">
                            {dest.region} · Currency: {dest.currencyCode} · {dest.uniCount} visible university(ies)
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {dest.showServiceCharge && (
                            <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-[10.5px] font-bold text-brand-800">
                              Service Charge
                            </span>
                          )}
                          {dest.showCommission && (
                            <span className="rounded-full bg-jade-50 px-2.5 py-0.5 text-[10.5px] font-bold text-jade-700">
                              Commissionable
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="mt-4 space-y-2.5 text-xs">
                        {dest.showServiceCharge && (
                          <div className="rounded-lg border border-brand-200/70 bg-brand-50/40 p-3">
                            <div className="text-[10.5px] font-bold uppercase tracking-wider text-brand-800">
                              Partner Service Charge
                            </div>
                            <div className="mt-1 font-bold text-ink">
                              {isChina && dest.pricing.bdJw202Bdt && dest.pricing.bdFullPackageBdt
                                ? `JW202: ${formatBdt(dest.pricing.bdJw202Bdt)} · Full Package: ${formatBdt(dest.pricing.bdFullPackageBdt)} (incl. ${dest.pricing.includesAppFeesCount ?? 1} uni app fee)`
                                : dest.pricing.bdServiceFeeBdt != null && dest.pricing.bdServiceFeeBdt > 0
                                  ? `${formatBdt(dest.pricing.bdServiceFeeBdt)} Partner Rate${dest.pricing.b2cReferenceBdt ? ` (vs ${formatBdt(dest.pricing.b2cReferenceBdt)} B2C)` : ''}`
                                  : dest.pricing.serviceChargeLabel}
                            </div>
                            <div className="mt-0.5 text-[11px] text-ink-soft">
                              {dest.pricing.serviceChargeTrigger}
                            </div>
                          </div>
                        )}

                        {dest.showCommission && (
                          <div className="rounded-lg border border-jade-600/25 bg-jade-50/60 p-3">
                            <div className="text-[10.5px] font-bold uppercase tracking-wider text-jade-700">
                              Partner Commission Share
                            </div>
                            <div className="mt-1 font-bold text-jade-700">
                              {dest.pricing.commissionLabel}
                            </div>
                            <div className="mt-0.5 text-[11px] text-ink-soft">
                              {dest.pricing.commissionTrigger}
                            </div>
                          </div>
                        )}

                        {!dest.showServiceCharge && !dest.showCommission && (
                          <div className="rounded-lg border border-rule bg-surface-subtle p-3 text-ink-soft">
                            Commercial terms for {dest.name} are quoted case-by-case. Contact the B2B Desk on WhatsApp before quoting a student.
                          </div>
                        )}

                        {dest.pricing.partnerNotes && (
                          <p className="text-[11px] leading-relaxed text-ink-mute">
                            {dest.pricing.partnerNotes}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-rule pt-3">
                      <Link
                        href={`/portal/courses?destination=${dest.slug}`}
                        className="text-xs font-bold text-brand-700 hover:underline"
                      >
                        Browse {dest.name} courses →
                      </Link>
                      <a
                        href={`https://wa.me/${SITE_CONFIG.whatsappDigits}?text=${encodeURIComponent(
                          `Hi EduExpress B2B Desk (${user.agencyCode || 'Partner'}), please confirm current partner terms for ${dest.name}.`,
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] font-semibold text-jade-700 hover:underline"
                      >
                        Confirm on WhatsApp
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: LIVE COMMISSION LEDGER */}
        {tab === 'commissions' && !hideCommissionsForCounselor && (
          <div className="space-y-6">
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

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-jade-600/25 bg-jade-50/70 px-4 py-3 text-xs text-jade-700">
              <span className="flex items-center gap-2 font-medium">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                Commission-based destinations share {schedule.commissionShareMinPct}%–{schedule.commissionShareMaxPct}% (or mutually agreed split) once university enrollment &amp; tuition are verified.
              </span>
              <Link
                href="/portal/finance"
                className="font-bold text-jade-700 underline-offset-2 hover:underline"
              >
                Submit commission claim →
              </Link>
            </div>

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
                    Browse Malaysia, Cyprus, North Cyprus, Greece, or commission-eligible programs in{' '}
                    <Link href="/portal/courses" className="font-bold text-brand-700 underline">
                      Browse Courses
                    </Link>
                    .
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
                          {c.entryNo} · {c.referenceNote || 'Commissionable track'}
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
