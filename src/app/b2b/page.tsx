import Link from 'next/link';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  ChevronRight,
  Clock3,
  FileCheck2,
  Globe2,
  GraduationCap,
  HandCoins,
  Headphones,
  Lock,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  Sparkles,
  Wallet,
} from 'lucide-react';
import B2BInquiryForm from '@/components/b2b/B2BInquiryForm';
import B2BPortalShowcase from '@/components/b2b/B2BPortalShowcase';
import { FaqBlock, JsonLd, kit } from '@/components/page/PageKit';
import { getB2BServiceCatalog } from '@/lib/b2b-service';
import { formatBangladeshPhone } from '@/lib/contact-format';
import { primaryImageOfPageSchema } from '@/lib/json-ld';
import prisma from '@/lib/prisma';
import { ogImage, pageMetadata } from '@/lib/seo';

const PATH = '/b2b';
const PAGE_URL = `https://eduexpressint.com${PATH}`;

export const revalidate = 3600;

export const metadata = pageMetadata({
  title: 'B2B Study Abroad Partner Desk for Agencies | EduExpress',
  description:
    'Turn student referrals into a growing business with EduExpress B2B: 430+ verified universities across China, Malaysia, Cyprus, North Cyprus & Greece, live visa tracking, written non-poaching protection, and transparent MOU terms.',
  path: PATH,
  image: ogImage('about', 'EduExpress International B2B partner desk in Dhanmondi, Dhaka'),
});

const SAMPLE_PIPELINE = [
  {
    initials: 'RH',
    name: 'Rahat',
    uni: 'Universiti Malaya · MYR Track',
    status: 'EMGS eVAL & payout cleared',
    done: true,
  },
  {
    initials: 'SA',
    name: 'Sadia',
    uni: 'Sichuan University · CSC / CNY',
    status: 'JW202 & X1 Visa approved',
    done: true,
  },
  {
    initials: 'TA',
    name: 'Tanvir',
    uni: 'Sunway University · Bachelor',
    status: 'Offer letter issued (48h audit)',
    done: false,
  },
];

const FOUR_STEPS = [
  {
    num: '1',
    title: 'Complete partner form',
    body: 'Submit your agency profile, trade details, and target destinations below. Our Dhanmondi & China B2B desk vets every request in 1–2 working days.',
  },
  {
    num: '2',
    title: 'HQ approves & sends MOU',
    body: 'Once approved, we activate your portal.eduexpressint.com login and send your tailored B2B Agreement & commercial schedule directly inside the portal.',
  },
  {
    num: '3',
    title: 'E-sign online & submit files',
    body: 'Sign your agreement online with our handwritten signature pad inside the portal, unlock your verifiable certificate, and submit student dossiers for 24–48h audits.',
  },
  {
    num: '4',
    title: 'Track offer, visa & settle',
    body: 'Monitor live JW201/JW202 or EMGS eVAL milestones, ClearCost bills, and transparent commission/wholesale settlements per your signed MOU.',
  },
];

export default async function B2BPage() {
  const [catalog, liveCounts] = await Promise.all([
    getB2BServiceCatalog(),
    (async () => {
      try {
        const [total, china, malaysia] = await Promise.all([
          prisma.university.count({ where: { isActive: true } }),
          prisma.university.count({ where: { isActive: true, country: 'China' } }),
          prisma.university.count({ where: { isActive: true, country: 'Malaysia' } }),
        ]);
        return { total: total || 468, china: china || 355, malaysia: malaysia || 65 };
      } catch {
        return { total: 468, china: 355, malaysia: 65 };
      }
    })(),
  ]);

  const phone = catalog.partnerDesk.phone;
  const telHref = `tel:${phone.replace(/[^\d+]/g, '')}`;

  const whyChooseCards = [
    {
      icon: HandCoins,
      title: 'Transparent B2B terms in writing',
      body: 'No hidden deductions or verbal promises. China wholesale net-fee tracks and Malaysia/global commission schedules are signed in a bilateral MOU before your first file moves.',
    },
    {
      icon: Lock,
      title: 'Written non-poaching protection',
      body: 'Your student leads stay 100% yours. Every dossier is tagged to your agency code, and EduExpress never markets directly to or solicits partner-submitted students.',
    },
    {
      icon: ShieldCheck,
      title: 'Live JW202, X1 & EMGS tracking',
      body: 'Track every file milestone — eligibility pre-audit, university portal submission proof, conditional/unconditional offer, JW202 or EMGS eVAL, and final visa issuance.',
    },
    {
      icon: Globe2,
      title: `5 Active B2B Markets · 430+ Universities`,
      body: `Launch immediately across China (${liveCounts.china}+ universities, CNY), Malaysia (${liveCounts.malaysia}+ universities, MYR), Cyprus, North Cyprus & Greece (EUR) — with indicative ৳ BDT family comparisons.`,
    },
    {
      icon: Headphones,
      title: 'Dedicated Dhanmondi B2B desk',
      body: 'Work directly with named admissions officers on WhatsApp or at our Dhanmondi head office (Sat–Thu, 11 AM–6 PM) with 24–48 hour file audits.',
    },
    {
      icon: Sparkles,
      title: 'Free to join, easy to scale',
      body: 'Zero partner onboarding charge. Test our workflow with a single student dossier or scale across March and September intakes with white-label SOP guidance.',
    },
  ];

  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${PAGE_URL}#webpage`,
        url: PAGE_URL,
        mainEntityOfPage: PAGE_URL,
        datePublished: '2026-11-20',
        dateModified: '2026-12-30',
        name: 'B2B Study Abroad Services & Partner Admissions Desk',
        description:
          'Dedicated B2B file processing, SOP governance, non-poaching protection, and bilateral MOU cooperation for education agencies and sub-agents.',
        inLanguage: 'en-BD',
        about: { '@id': 'https://eduexpressint.com/#organization' },
        publisher: { '@id': 'https://eduexpressint.com/#organization' },
        isPartOf: { '@id': 'https://eduexpressint.com/#website' },
        primaryImageOfPage: primaryImageOfPageSchema('/og/about.jpg'),
        breadcrumb: { '@id': `${PAGE_URL}#breadcrumb` },
        mainEntity: { '@id': `${PAGE_URL}#service` },
      },
      {
        '@type': 'Service',
        '@id': `${PAGE_URL}#service`,
        name: 'EduExpress B2B Partner Admissions & Processing Service',
        serviceType: 'B2B Study Abroad Admissions Support',
        url: PAGE_URL,
        description:
          'Structured B2B admissions processing, eligibility verification, portal submission tracking, and visa readiness support for education agencies across China, Malaysia, Cyprus, North Cyprus, and Greece under custom bilateral MOU terms.',
        provider: { '@id': 'https://eduexpressint.com/#organization' },
        areaServed: [
          { '@type': 'Country', name: 'Bangladesh' },
          { '@type': 'AdministrativeArea', name: 'International' },
        ],
        hasOfferCatalog: {
          '@type': 'OfferCatalog',
          name: 'B2B Partner Service Tracks',
          itemListElement: catalog.tracks.map((track) => ({
            '@type': 'Offer',
            itemOffered: {
              '@type': 'Service',
              name: track.title,
              description: track.summary,
              url: `${PAGE_URL}#${track.id}`,
            },
          })),
        },
      },
    ],
  };

  return (
    <>
      <JsonLd data={structuredData} />

      {/* 1. CONVERSION HERO + LIVE PARTNER DASHBOARD ILLUSTRATION */}
      <section className="relative overflow-hidden border-b border-slate-200/80 bg-gradient-to-b from-[#eef5fb] via-[#f6faff] to-white pb-16 pt-[96px] sm:pt-[112px] lg:pb-20 lg:pt-[138px]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 size-[500px] rounded-full bg-sky-400/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 bottom-0 size-[380px] rounded-full bg-lime/20 blur-3xl"
        />

        <div className="relative mx-auto max-w-[1200px] px-5 sm:px-6 lg:px-8">
          {/* Compact Breadcrumb */}
          <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap items-center gap-1.5 text-xs font-semibold text-slate-500">
            <Link href="/" className="hover:text-petrol-800">
              Home
            </Link>
            <ChevronRight size={13} className="text-slate-400" aria-hidden="true" />
            <Link href="/services" className="hover:text-petrol-800">
              Services
            </Link>
            <ChevronRight size={13} className="text-slate-400" aria-hidden="true" />
            <span className="text-petrol-900">B2B Partner Desk</span>
          </nav>

          <div className="grid items-center gap-10 lg:grid-cols-[1.08fr_0.92fr] lg:gap-12">
            {/* Left Column: Headline, Subcopy, 3 CTAs, 3-Metric Trust Strip */}
            <div className="min-w-0">
              <span className="inline-flex max-w-full flex-wrap items-center gap-2 rounded-2xl border border-petrol-600/20 bg-white px-3.5 py-1.5 text-xs font-bold leading-snug text-petrol-800 shadow-2xs sm:rounded-full sm:px-4">
                <span className="size-2 shrink-0 rounded-full bg-emerald-500" aria-hidden="true" />
                <span>For education agencies &amp; sub-agents · CBCA #08 · FACD-CAB FCM-452</span>
              </span>

              <h1 className="mt-5 font-display text-[36px] font-black leading-[1.03] tracking-[-0.025em] text-petrol-900 sm:text-[48px] lg:text-[52px] [text-wrap:balance]">
                Turn student referrals into a{' '}
                <span className="bg-gradient-to-r from-[#0b2b45] via-[#12436b] to-[#0b7a53] bg-clip-text text-transparent">
                  growing business.
                </span>
              </h1>

              <p className="mt-4 max-w-[54ch] text-[16.5px] leading-[1.6] text-slate-600 sm:text-[18px]">
                Process China ({liveCounts.china}+ universities), Malaysia ({liveCounts.malaysia}+ universities), Cyprus, North Cyprus &amp; Greece student files through one verified Dhanmondi B2B desk — backed by 24–48h file audits, live visa tracking, written non-poaching protection, and transparent bilateral MOU terms.
              </p>

              {/* Primary Action CTA Row: Apply First + Partner Portal Login + B2B WhatsApp */}
              <div className="mt-7 flex flex-wrap items-center gap-2.5">
                <a
                  href="#b2b-inquiry"
                  className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0b2b45] to-[#175180] px-5 text-[14px] font-extrabold text-white shadow-lg shadow-petrol-900/20 transition hover:-translate-y-0.5 hover:from-[#0f3a5c] hover:to-[#1d6399]"
                >
                  Apply as a partner — it&apos;s free <ArrowRight size={15} aria-hidden="true" />
                </a>
                <Link
                  href="https://portal.eduexpressint.com/login"
                  className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-[14px] font-bold text-petrol-900 transition hover:border-petrol-600 hover:bg-slate-50"
                >
                  <Lock size={15} aria-hidden="true" /> Partner Portal Login
                </Link>
                <a
                  href={catalog.partnerDesk.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-xl bg-[#0b7a53] px-4 text-[14px] font-bold text-white shadow-sm transition hover:bg-[#096845]"
                >
                  <MessageCircle size={16} aria-hidden="true" /> WhatsApp B2B
                </a>
              </div>
              <p className="mt-2.5 text-xs font-semibold text-slate-500">
                Dedicated B2B WhatsApp Desk:{' '}
                <a
                  href={catalog.partnerDesk.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold text-emerald-700 hover:underline"
                >
                  {catalog.partnerDesk.b2bWhatsapp}
                </a>{' '}
                · Approved partners receive &amp; e-sign their{' '}
                <Link href="/b2b/agreement" className="font-bold text-petrol-800 hover:underline">
                  B2B Agreement inside the portal
                </Link>
              </p>

              {/* 3-Metric Inline Trust Strip */}
              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-slate-200/90 pt-6">
                <div>
                  <p className="font-display text-[26px] font-black leading-none tabular-nums text-petrol-900">
                    {liveCounts.total}+
                  </p>
                  <p className="mt-1 text-xs font-semibold text-slate-500">Verified universities</p>
                </div>
                <span aria-hidden="true" className="hidden h-9 w-px bg-slate-200 sm:block" />
                <div>
                  <p className="font-display text-[26px] font-black leading-none tabular-nums text-petrol-900">
                    {catalog.activeDestinationCount}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-slate-500">Active destinations</p>
                </div>
                <span aria-hidden="true" className="hidden h-9 w-px bg-slate-200 sm:block" />
                <div>
                  <p className="font-display text-[26px] font-black leading-none text-emerald-700">
                    Live
                  </p>
                  <p className="mt-1 text-xs font-semibold text-slate-500">JW202 &amp; EMGS tracking</p>
                </div>
              </div>
            </div>

            {/* Right Column: Floating Partner Dashboard Illustration Card */}
            <div className="relative mx-auto w-full min-w-0 max-w-[440px]">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-6 -top-6 size-44 rounded-full bg-sky-300/35 blur-3xl"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-6 -left-6 size-44 rounded-full bg-[#fbbf24]/25 blur-3xl"
              />

              <div className="relative overflow-hidden rounded-[26px] border border-slate-200/90 bg-white p-5 shadow-[0_28px_70px_-22px_rgba(11,43,69,0.28)] sm:p-6">
                {/* Mockup Header */}
                <div className="flex items-center justify-between gap-2 pb-4">
                  <div className="flex items-center gap-2 text-sm font-extrabold text-petrol-900">
                    <span className="grid size-7 place-items-center rounded-lg bg-petrol-800 text-lime">
                      <Wallet size={14} aria-hidden="true" />
                    </span>
                    EduExpress Partner Desk
                  </div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Workflow Preview
                  </span>
                </div>

                {/* Dark Petrol Highlight Band */}
                <div className="rounded-2xl bg-gradient-to-br from-[#071c2e] to-[#113d62] p-4 text-white">
                  <div className="flex items-center gap-2 text-[10.5px] font-extrabold uppercase tracking-wider text-[#fcd34d]">
                    <span className="size-2 animate-pulse rounded-full bg-[#fbbf24]" aria-hidden="true" />
                    Written MOU · Non-Poaching Protected
                  </div>
                  <p className="mt-1.5 font-display text-[22px] font-black leading-tight text-white">
                    Tracked &amp; <span className="text-[#fbbf24]">transparent</span>
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-sky-100/80">
                    Every file → 24–48h audit → offer → JW202 / eVAL → visa → settlement, visible in writing.
                  </p>
                </div>

                {/* 3 Realistic Pipeline Rows */}
                <div className="mt-4 space-y-2.5">
                  {SAMPLE_PIPELINE.map((item) => (
                    <div
                      key={item.name}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50/80 px-3.5 py-3"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-petrol-800 text-xs font-extrabold text-lime">
                          {item.initials}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-[13.5px] font-bold text-petrol-900">
                            {item.name} <span className="font-medium text-slate-400">·</span>{' '}
                            <span className="font-semibold text-slate-600">{item.uni}</span>
                          </p>
                          <p className={`mt-0.5 truncate text-xs font-semibold ${item.done ? 'text-emerald-700' : 'text-petrol-600'}`}>
                            {item.status}
                          </p>
                        </div>
                      </div>
                      <CheckCircle2
                        size={18}
                        className={`shrink-0 ${item.done ? 'text-emerald-600' : 'text-slate-300'}`}
                        aria-hidden="true"
                      />
                    </div>
                  ))}
                </div>

                {/* Dual Action CTA inside Card */}
                <div className="mt-5 grid gap-2 sm:grid-cols-2">
                  <a
                    href="#b2b-inquiry"
                    className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl bg-[#fbbf24] px-3.5 text-xs font-extrabold text-[#3d2000] shadow-sm transition hover:brightness-105"
                  >
                    Apply as a partner <ArrowRight size={14} aria-hidden="true" />
                  </a>
                  <Link
                    href="https://portal.eduexpressint.com/login"
                    className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-petrol-800/20 bg-slate-50 px-3.5 text-xs font-extrabold text-petrol-900 transition hover:border-petrol-700 hover:bg-white"
                  >
                    <Lock size={14} aria-hidden="true" /> Partner Portal Login
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. "WHY PARTNERS CHOOSE US" 3x2 HOVER CARD GRID */}
      <section className="bg-white py-16 lg:py-20">
        <div className="mx-auto max-w-[1200px] px-5 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-extrabold uppercase tracking-[0.14em] text-petrol-600">
              Why Agencies Choose EduExpress
            </span>
            <h2 className="mt-2 font-display text-[30px] font-black leading-[1.08] tracking-[-0.02em] text-petrol-900 sm:text-[38px]">
              Built for agencies that value written proof.
            </h2>
            <p className="mt-3 text-[15.5px] leading-relaxed text-slate-600">
              The same ClearCost transparency and verification discipline we deliver to Bangladeshi families — engineered as a dependable back-office desk for your agency.
            </p>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {whyChooseCards.map((card) => {
              const Icon = card.icon;
              return (
                <article
                  key={card.title}
                  className="group rounded-2xl border border-slate-200/90 bg-white p-6 transition-all duration-200 hover:-translate-y-0.5 hover:border-petrol-400/60 hover:shadow-[0_18px_36px_-22px_rgba(11,43,69,0.28)]"
                >
                  <span className="inline-flex size-11 items-center justify-center rounded-xl bg-sky-100 text-petrol-800 transition-colors duration-200 group-hover:bg-petrol-800 group-hover:text-lime">
                    <Icon size={20} aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 font-display text-[19px] font-black leading-snug text-petrol-900">
                    {card.title}
                  </h3>
                  <p className="mt-2 text-[14.5px] leading-relaxed text-slate-600">{card.body}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. INTERACTIVE 4-STEP WORKFLOW BAND */}
      <section id="b2b-sop" className="scroll-mt-24 border-y border-slate-200/80 bg-[#f3f8fc] py-16 lg:py-20">
        <div className="mx-auto max-w-[1200px] px-5 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-extrabold uppercase tracking-[0.14em] text-petrol-600">
              How It Works
            </span>
            <h2 className="mt-2 font-display text-[30px] font-black leading-[1.08] tracking-[-0.02em] text-petrol-900 sm:text-[38px]">
              From sign-up to settlement in four steps.
            </h2>
          </div>

          <ol className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {FOUR_STEPS.map((step, index) => (
              <li
                key={step.num}
                className="relative flex flex-col rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs"
              >
                <div className="flex items-center justify-between">
                  <span className="grid size-10 place-items-center rounded-xl bg-gradient-to-br from-[#0b2b45] to-[#175180] font-display text-base font-black text-lime shadow-sm">
                    {step.num}
                  </span>
                  {index < FOUR_STEPS.length - 1 && (
                    <ArrowRight
                      size={18}
                      className="hidden text-slate-300 lg:block"
                      aria-hidden="true"
                    />
                  )}
                </div>
                <h3 className="mt-5 font-display text-[19px] font-black leading-snug text-petrol-900">
                  {step.title}
                </h3>
                <p className="mt-2 text-[14.5px] leading-relaxed text-slate-600">{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* 4. FULL-BLEED DARK PETROL STATS STRIP */}
      <section aria-label="EduExpress B2B coverage statistics" className="bg-[#071c2e] py-11 text-white">
        <div className="mx-auto grid max-w-[1200px] grid-cols-2 gap-6 px-5 text-center sm:px-6 lg:grid-cols-4 lg:px-8">
          <div>
            <p className="font-display text-3xl font-black tabular-nums text-white sm:text-4xl">
              {liveCounts.total}+
            </p>
            <p className="mt-1 text-xs font-semibold text-sky-200/80 sm:text-[13px]">
              Verified universities on file
            </p>
          </div>
          <div>
            <p className="font-display text-3xl font-black tabular-nums text-white sm:text-4xl">
              {liveCounts.malaysia}+
            </p>
            <p className="mt-1 text-xs font-semibold text-sky-200/80 sm:text-[13px]">
              Malaysian universities (MYR)
            </p>
          </div>
          <div>
            <p className="font-display text-3xl font-black tabular-nums text-white sm:text-4xl">
              {liveCounts.china}+
            </p>
            <p className="mt-1 text-xs font-semibold text-sky-200/80 sm:text-[13px]">
              Chinese universities (CNY)
            </p>
          </div>
          <div>
            <p className="font-display text-3xl font-black tabular-nums text-[#fbbf24] sm:text-4xl">
              24–48h
            </p>
            <p className="mt-1 text-xs font-semibold text-sky-200/80 sm:text-[13px]">
              Pre-submission file audit
            </p>
          </div>
        </div>
      </section>

      {/* 5. INTERACTIVE DUAL-TRACK PORTAL & COMMERCIAL SHOWCASE (Adapted from eduexpress-global) */}
      <B2BPortalShowcase
        totalUnis={liveCounts.total}
        chinaCount={liveCounts.china}
        malaysiaCount={liveCounts.malaysia}
      />

      {/* 6. FOUR DEDICATED B2B SERVICE TRACKS */}
      <section id="b2b-services" className="scroll-mt-24 bg-white py-16 lg:py-20">
        <div className="mx-auto max-w-[1200px] px-5 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <span className="text-xs font-extrabold uppercase tracking-[0.14em] text-petrol-600">
                Service Desks
              </span>
              <h2 className="mt-2 font-display text-[30px] font-black leading-[1.08] tracking-[-0.02em] text-petrol-900 sm:text-[38px]">
                Dedicated B2B service lines.
              </h2>
              <p className="mt-2.5 text-[15.5px] leading-relaxed text-slate-600">
                Choose the desk that matches your agency volume — from high-volume China scholarship files to Malaysia EMGS co-placement and bilateral representation.
              </p>
            </div>
            <Link href="/universities" className="ed-btn ed-btn-outline min-h-[46px] px-5 text-xs font-bold">
              <GraduationCap size={17} aria-hidden="true" /> Inspect live directory
            </Link>
          </div>

          <div className="mt-9 grid gap-5 lg:grid-cols-2">
            {catalog.tracks.map((track) => {
              const dark = Boolean(track.featured);
              return (
                <article
                  key={track.id}
                  id={track.id}
                  className={`scroll-mt-28 flex flex-col rounded-[24px] p-6 sm:p-7 ${
                    dark
                      ? 'bg-gradient-to-br from-[#071c2e] to-[#0f3a5c] text-white shadow-md'
                      : 'border border-slate-200/90 bg-[#f8fafc] text-petrol-900'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`rounded-full px-3.5 py-1 text-xs font-bold ${
                        dark ? 'bg-white/10 text-lime' : 'bg-white text-petrol-800 ring-1 ring-slate-200'
                      }`}
                    >
                      Track {track.number} · {track.turnaround}
                    </span>
                    <span className={`text-xs font-semibold ${dark ? 'text-sky-200/80' : 'text-slate-500'}`}>
                      {track.audience}
                    </span>
                  </div>

                  <h3 className={`mt-4 font-display text-[22px] font-black leading-snug ${dark ? 'text-lime' : 'text-petrol-900'}`}>
                    {track.title}
                  </h3>

                  <p className={`mt-2.5 text-[15px] leading-relaxed ${dark ? 'text-sky-100/85' : 'text-slate-600'}`}>
                    {track.summary}
                  </p>

                  <ul className="mt-5 grid gap-2 border-t border-current/10 pt-4">
                    {track.deliverables.map((deliverable) => (
                      <li
                        key={deliverable}
                        className={`flex items-start gap-2.5 text-[14.5px] leading-6 ${
                          dark ? 'text-white/90' : 'text-petrol-900'
                        }`}
                      >
                        <CheckCircle2
                          size={16}
                          className={`mt-1 shrink-0 ${dark ? 'text-lime' : 'text-emerald-600'}`}
                          aria-hidden="true"
                        />
                        <span>{deliverable}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-auto pt-5">
                    <p
                      className={`rounded-xl px-4 py-3 text-[13.5px] font-semibold ${
                        dark ? 'bg-white/[0.08] text-white' : 'bg-white text-petrol-900 ring-1 ring-slate-200/80'
                      }`}
                    >
                      {track.commercialModel}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 7. B2B ONBOARDING APPLICATION FORM */}
      <section id="b2b-inquiry" className="scroll-mt-24 border-t border-slate-200/80 bg-[#f8fafc] py-16 lg:py-20">
        <div className="mx-auto max-w-[1200px] px-5 sm:px-6 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-[0.82fr_1.18fr] lg:items-start lg:gap-12">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1 text-xs font-bold text-petrol-800 ring-1 ring-slate-200">
                <Building2 size={14} aria-hidden="true" /> Free Agency Onboarding
              </span>
              <h2 className="mt-4 font-display text-[30px] font-black leading-[1.08] tracking-[-0.02em] text-petrol-900 sm:text-[38px]">
                Apply for B2B partner access.
              </h2>
              <p className="mt-3 text-[15.5px] leading-relaxed text-slate-600">
                Share your agency profile, preferred destinations, and expected intake volume. Our Dhanmondi B2B desk reviews requests within 1–2 working days and sends your written MOU.
              </p>

              <div className="mt-6 space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
                <p className="text-[15px] font-bold text-petrol-900">{catalog.partnerDesk.name}</p>
                <ul className="space-y-2.5 text-[14.5px] leading-6 text-slate-600">
                  <li className="flex items-start gap-2.5">
                    <MapPin size={16} className="mt-1 shrink-0 text-petrol-800" aria-hidden="true" />
                    <span>{catalog.partnerDesk.address}</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Clock3 size={16} className="mt-1 shrink-0 text-petrol-800" aria-hidden="true" />
                    <span>{catalog.partnerDesk.hours}</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <MessageCircle size={16} className="mt-1 shrink-0 text-emerald-700" aria-hidden="true" />
                    <div>
                      <span className="block text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                        Dedicated B2B WhatsApp
                      </span>
                      <a
                        href={catalog.partnerDesk.whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-extrabold text-petrol-900 hover:underline"
                      >
                        {catalog.partnerDesk.b2bWhatsapp}
                      </a>
                    </div>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Phone size={16} className="mt-1 shrink-0 text-petrol-800" aria-hidden="true" />
                    <a href={telHref} className="font-bold text-petrol-900 hover:underline">
                      {formatBangladeshPhone(phone)} (Dhaka Office)
                    </a>
                  </li>
                </ul>
              </div>

              <div className="mt-5 flex flex-col gap-2.5 sm:flex-row lg:flex-col">
                <a
                  href={catalog.partnerDesk.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#0b7a53] px-5 text-sm font-bold text-white transition hover:bg-[#096845]"
                >
                  <MessageCircle size={17} aria-hidden="true" /> WhatsApp {catalog.partnerDesk.b2bWhatsapp}
                </a>
                <Link
                  href="https://portal.eduexpressint.com/login"
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-petrol-800 px-5 text-sm font-bold text-white transition hover:bg-petrol-700"
                >
                  <Lock size={16} aria-hidden="true" /> Approved Partner Portal Login
                </Link>
                <Link
                  href="/api/b2b/partner-pack"
                  prefetch={false}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 text-sm font-bold text-petrol-900 transition hover:bg-slate-50"
                >
                  <FileCheck2 size={17} aria-hidden="true" /> Download Partner Pack (PDF)
                </Link>
              </div>
            </div>

            <div className="rounded-[24px] border border-slate-200/90 bg-white p-2 shadow-sm sm:p-3">
              <B2BInquiryForm whatsappHref={catalog.partnerDesk.whatsappUrl} />
            </div>
          </div>
        </div>
      </section>

      {/* 8. B2B FAQs + FAQPage JSON-LD */}
      <FaqBlock items={catalog.faqs} title="B2B partnership questions, answered." tone="white" />

      {/* 9. ROUNDED DARK-NAVY CLOSING CONVERSION CTA BANNER (gaconnt-inspired silhouette) */}
      <section data-cta-band className="bg-white py-14 lg:py-16">
        <div className={kit.wrap}>
          <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#0e3658] via-[#0b2b45] to-[#071c2e] px-6 py-12 text-center text-white shadow-xl sm:px-12 sm:py-16">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -left-20 -top-20 size-72 rounded-full bg-sky-400/20 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-20 -right-20 size-72 rounded-full bg-[#fbbf24]/20 blur-3xl"
            />

            <div className="relative mx-auto max-w-2xl">
              <h2 className="font-display text-[30px] font-black leading-[1.08] tracking-[-0.02em] text-white sm:text-[42px]">
                Ready to grow your recruitment business?
              </h2>
              <p className="mt-4 text-[16px] leading-relaxed text-sky-100/85 sm:text-[17.5px]">
                Join EduExpress International&apos;s B2B Partner Desk today. It&apos;s free to apply — and every student file you submit is audited, protected, and settled under written MOU terms.
              </p>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <a
                  href="#b2b-inquiry"
                  className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-[#fbbf24] px-7 text-[15px] font-extrabold text-[#3d2000] shadow-md transition hover:brightness-105"
                >
                  Apply as a partner <ArrowRight size={17} aria-hidden="true" />
                </a>
                <Link
                  href="https://portal.eduexpressint.com/login"
                  className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 px-6 text-[15px] font-bold text-white backdrop-blur-xs transition hover:bg-white/15"
                >
                  <Lock size={16} aria-hidden="true" /> Partner Portal Login
                </Link>
                <a
                  href={catalog.partnerDesk.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-[#0b7a53] px-6 text-[15px] font-bold text-white shadow-sm transition hover:bg-[#096845]"
                >
                  <MessageCircle size={17} aria-hidden="true" /> WhatsApp {catalog.partnerDesk.b2bWhatsapp}
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
