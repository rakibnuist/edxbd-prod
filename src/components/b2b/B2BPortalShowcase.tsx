'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  CheckSquare,
  FileCheck2,
  HandCoins,
  Lock,
  ReceiptText,
  ShieldCheck,
  Wallet,
} from 'lucide-react';

type PortalTab = {
  id: 'catalog' | 'ledger' | 'sop';
  label: string;
  icon: typeof CheckSquare;
  badge: string;
  urlPath: string;
  headline: string;
  description: string;
  rows: {
    title: string;
    meta: string;
    tag: string;
    tagClass: string;
  }[];
};

function buildTabs(totalUnis: number, chinaCount: number, malaysiaCount: number): PortalTab[] {
  return [
    {
      id: 'catalog',
      label: '468+ University Catalog',
      icon: CheckSquare,
      badge: 'CNY · MYR · EUR · GBP',
      urlPath: 'eduexpressint.com/universities',
      headline: `Match student profiles across ${totalUnis}+ verified universities in seconds`,
      description:
        'Filter by country-native annual tuition, QS World Rank, English medium, scholarship eligibility, and CSCA status — with indicative ৳ lakh estimates ready for family counselling.',
      rows: [
        {
          title: 'Sichuan University · Software Engineering (English)',
          meta: `China (${chinaCount} unis) · From CNY 22,000 / yr · CSC & Provincial Track`,
          tag: 'VERIFIED',
          tagClass: 'bg-emerald-600 text-white',
        },
        {
          title: 'Universiti Malaya (UM) · Computer Science (Bachelor)',
          meta: `Malaysia (${malaysiaCount} unis) · From MYR 14,000 / yr · QS #60 · EMGS`,
          tag: 'MYR TRACK',
          tagClass: 'bg-[#fbbf24] text-[#3d2000]',
        },
        {
          title: 'International Islamic University Malaysia (IIUM)',
          meta: 'Malaysia · From MYR 12,900 / yr · QS #613 · MQA Accredited',
          tag: 'ACTIVE',
          tagClass: 'bg-sky-500 text-white',
        },
      ],
    },
    {
      id: 'ledger',
      label: 'Dual-Track Settlement',
      icon: Wallet,
      badge: 'Written MOU Terms',
      urlPath: 'eduexpressint.com/b2b#partner-protection',
      headline: 'Honest dual-track B2B accounting built for real agency margins',
      description:
        'Every destination is tagged clearly before you submit a file — separating China wholesale processing from commission-eligible Malaysia and multi-destination placements.',
      rows: [
        {
          title: 'China Wholesale Net-Fee Processing Track',
          meta: 'Fixed bilateral B2B desk charge · University fees paid transparently in CNY',
          tag: 'NET FEE',
          tagClass: 'bg-white/15 text-sky-100',
        },
        {
          title: 'Malaysia & Multi-Destination Commission Track',
          meta: 'Written per-enrollment commission schedule settled after enrolment confirmation',
          tag: 'COMMISSION',
          tagClass: 'bg-lime text-petrol-900',
        },
        {
          title: 'Itemised Student ClearCost Sheet',
          meta: 'Separates university tuition, EMGS/visa, and agency fees in writing',
          tag: 'WRITTEN PROOF',
          tagClass: 'bg-emerald-600 text-white',
        },
      ],
    },
    {
      id: 'sop',
      label: 'Written SOP & Non-Poaching',
      icon: ShieldCheck,
      badge: 'Partner Protected',
      urlPath: 'eduexpressint.com/b2b#b2b-sop',
      headline: 'Every partner student file stays 100% owned by your agency',
      description:
        'Submit documents once for a 24–48 hour pre-audit, receive portal submission proofs, and track JW202 / EMGS eVAL milestones without any direct solicitation of your leads.',
      rows: [
        {
          title: '24–48h Pre-Submission Document Audit',
          meta: 'Flags transcript, passport validity, MOI/IELTS, or solvency gaps early',
          tag: 'STAGE 01',
          tagClass: 'bg-sky-500 text-white',
        },
        {
          title: 'Strict Written Non-Poaching Covenant',
          meta: 'Your student records are tagged to your agency code under bilateral MOU',
          tag: 'PROTECTED',
          tagClass: 'bg-[#fbbf24] text-[#3d2000]',
        },
        {
          title: 'Official Submission Receipts & Visa Tracking',
          meta: 'Dated offer letters, JW201/JW202 or EMGS eVAL updates shared with your desk',
          tag: 'LIVE UPDATES',
          tagClass: 'bg-emerald-600 text-white',
        },
      ],
    },
  ];
}

export default function B2BPortalShowcase({
  totalUnis,
  chinaCount,
  malaysiaCount,
}: {
  totalUnis: number;
  chinaCount: number;
  malaysiaCount: number;
}) {
  const tabs = buildTabs(totalUnis, chinaCount, malaysiaCount);
  const [activeId, setActiveId] = useState<PortalTab['id']>('catalog');
  const current = tabs.find((t) => t.id === activeId) || tabs[0];

  return (
    <section
      id="partner-protection"
      className="relative scroll-mt-24 overflow-hidden bg-gradient-to-br from-[#071c2e] via-[#0b2b45] to-[#103b5e] py-16 text-white lg:py-20"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-32 top-0 size-[420px] rounded-full bg-lime/[0.06] blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 bottom-0 size-[420px] rounded-full bg-sky-400/[0.09] blur-3xl"
      />

      <div className="relative mx-auto max-w-[1200px] px-5 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
          {/* Left 5 Cols — Honest Dual Commercial Models */}
          <div className="lg:col-span-5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.08] px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-lime">
              <Lock size={13} aria-hidden="true" />
              Transparent B2B Economics
            </span>

            <h2 className="mt-4 font-display text-[30px] font-black leading-[1.08] tracking-[-0.02em] text-white sm:text-[38px]">
              Two clear commercial models — zero ambiguity.
            </h2>

            <p className="mt-3.5 text-[15px] leading-relaxed text-sky-100/80">
              Every destination and programme is tagged in writing before your first file moves, so
              your counsellors know the exact university fee, wholesale processing track, or
              commission structure up front.
            </p>

            <div className="mt-6 space-y-3">
              <div className="rounded-2xl border border-white/15 bg-white/[0.06] p-4 backdrop-blur-xs">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-sky-200">
                  <ReceiptText size={15} className="text-lime" aria-hidden="true" />
                  China Desk · Wholesale Net-Fee Track
                </div>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-sky-100/85">
                  Public Chinese universities and CSC / Provincial scholarship tracks operate on a
                  clear bilateral wholesale processing fee — keeping your agency in full control of
                  its local counselling margin.
                </p>
              </div>

              <div className="rounded-2xl border border-lime/30 bg-lime/[0.08] p-4 backdrop-blur-xs">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-lime">
                  <HandCoins size={15} className="text-[#fbbf24]" aria-hidden="true" />
                  Malaysia &amp; Global · Commissionable Track
                </div>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-sky-100/85">
                  Across {malaysiaCount}+ Malaysian universities (MYR) plus UK, Europe, and select
                  self-funded China tracks, approved partners earn transparent per-enrolment
                  commissions under written MOU triggers.
                </p>
              </div>
            </div>

            <div className="mt-7 flex flex-wrap gap-3">
              <a
                href="#b2b-inquiry"
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#fbbf24] px-6 text-sm font-extrabold text-[#3d2000] shadow-md transition hover:brightness-105"
              >
                Apply for partner access <ArrowRight size={16} aria-hidden="true" />
              </a>
              <Link
                href="https://portal.eduexpressint.com/login"
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 text-sm font-bold text-white transition hover:bg-white/15"
              >
                <FileCheck2 size={16} className="text-lime" aria-hidden="true" /> Partner Portal Login
              </Link>
            </div>
          </div>

          {/* Right 7 Cols — Interactive Browser-Frame Portal Preview */}
          <div className="space-y-4 lg:col-span-7">
            {/* Tab Switcher */}
            <div role="tablist" aria-label="B2B Desk features" className="flex flex-wrap gap-2">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const active = tab.id === activeId;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveId(tab.id)}
                    className={`inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-xs font-bold transition-all ${
                      active
                        ? 'bg-white text-petrol-900 shadow-md'
                        : 'border border-white/15 bg-white/[0.07] text-sky-100/85 hover:bg-white/15 hover:text-white'
                    }`}
                  >
                    <Icon size={14} aria-hidden="true" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Browser Mockup Frame */}
            <div className="overflow-hidden rounded-[24px] border border-white/15 bg-[#061626]/90 shadow-2xl">
              <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-[#04101c] px-4 py-3 text-[11px]">
                <div className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-full bg-rose-400/80" />
                  <span className="size-2.5 rounded-full bg-[#fbbf24]/85" />
                  <span className="size-2.5 rounded-full bg-emerald-400/85" />
                </div>
                <span className="truncate rounded-full bg-white/[0.07] px-3 py-0.5 font-mono text-[10.5px] text-sky-200/80">
                  https://{current.urlPath}
                </span>
                <span className="shrink-0 rounded-full bg-lime/15 px-2.5 py-0.5 text-[10px] font-bold text-lime">
                  {current.badge}
                </span>
              </div>

              <div className="p-5 sm:p-6">
                <h3 className="font-display text-[19px] font-black leading-snug text-white">
                  {current.headline}
                </h3>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-sky-100/75">
                  {current.description}
                </p>

                <div className="mt-5 space-y-2.5">
                  {current.rows.map((row) => (
                    <div
                      key={row.title}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-white/[0.05] px-4 py-3.5"
                    >
                      <div className="min-w-0">
                        <p className="text-[13.5px] font-bold text-white">{row.title}</p>
                        <p className="mt-0.5 text-[12px] text-sky-200/75">{row.meta}</p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-1 text-[10.5px] font-extrabold uppercase tracking-wide ${row.tagClass}`}
                      >
                        {row.tag}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4 text-xs text-sky-200/80">
                  <div className="flex flex-wrap items-center gap-4">
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2 size={14} className="text-lime" aria-hidden="true" />
                      Written Non-Poaching
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2 size={14} className="text-lime" aria-hidden="true" />
                      24–48h File Audit
                    </span>
                  </div>
                  <Link
                    href="https://portal.eduexpressint.com/login"
                    className="inline-flex items-center gap-1 font-bold text-lime hover:underline"
                  >
                    Launch live B2B portal <ArrowRight size={13} aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>

            {/* Verified Dhanmondi Partner Ops Strip */}
            <div className="flex flex-col items-start gap-4 overflow-hidden rounded-2xl border border-white/12 bg-white/[0.05] p-3.5 sm:flex-row sm:items-center">
              <div className="relative h-20 w-full shrink-0 overflow-hidden rounded-xl sm:w-36">
                <Image
                  src="/images/home/education-partners-meeting.webp"
                  alt="EduExpress Dhanmondi B2B partner desk meeting"
                  fill
                  sizes="144px"
                  className="object-cover"
                />
              </div>
              <div className="text-xs">
                <p className="font-display text-sm font-bold text-white">
                  Dedicated Dhanmondi &amp; China Admissions Operations Desk
                </p>
                <p className="mt-1 leading-relaxed text-sky-100/75">
                  CBCA Founding Member (#08) &amp; FACD-CAB Registered (FCM-452). Direct file-level
                  updates and official university portal proofs for approved partner agencies.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
