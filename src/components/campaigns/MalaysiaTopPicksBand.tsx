'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Award, BadgeCheck, ExternalLink, MapPin, TrendingDown } from 'lucide-react';

type PickTab = 'lowest' | 'top';

type FeaturedUni = {
  slug: string;
  name: string;
  shortName: string;
  city: string;
  badge: string;
  feeMyr: string;
  feeBdt: string;
  highlight: string;
  logo: string;
  budgetTier: string;
};

const MARQUEE_LOGOS: { name: string; logo: string }[] = [
  { name: 'Universiti Malaya (UM)', logo: '/images/universities/logos/universiti-malaya.webp' },
  { name: 'Universiti Kebangsaan Malaysia (UKM)', logo: '/images/universities/logos/universiti-kebangsaan-malaysia.webp' },
  { name: 'Universiti Sains Malaysia (USM)', logo: '/images/universities/logos/universiti-sains-malaysia.webp' },
  { name: 'Universiti Putra Malaysia (UPM)', logo: '/images/universities/logos/universiti-putra-malaysia.webp' },
  { name: 'Universiti Teknologi Malaysia (UTM)', logo: '/images/universities/logos/universiti-teknologi-malaysia.webp' },
  { name: 'UCSI University', logo: '/images/universities/logos/ucsi-university.webp' },
  { name: "Taylor's University", logo: '/images/universities/logos/taylors-university.webp' },
  { name: 'Sunway University', logo: '/images/universities/logos/sunway-university.webp' },
  { name: 'Asia Pacific University (APU)', logo: '/images/universities/logos/asia-pacific-university.webp' },
  { name: 'INTI International University & College', logo: '/images/universities/logos/inti-international-university.webp' },
  { name: 'UOW Malaysia (University of Wollongong)', logo: '/images/universities/logos/uow-malaysia.webp' },
  { name: 'Xiamen University Malaysia', logo: '/images/universities/logos/xiamen-university-malaysia.webp' },
  { name: 'Management & Science University (MSU)', logo: '/images/universities/logos/management-and-science-university.webp' },
  { name: 'Lincoln University College', logo: '/images/universities/logos/lincoln-university-college.webp' },
];

const LOWEST_COST_PICKS: FeaturedUni[] = [
  {
    slug: 'universiti-malaya',
    name: 'Universiti Malaya (UM)',
    shortName: 'UM',
    city: 'Kuala Lumpur',
    badge: 'QS #58 · Malaysia #1 Public',
    feeMyr: 'MYR 9,900 start',
    feeBdt: 'MYR 59.4k full',
    highlight: 'Public subsidized tuition at Malaysia’s #1 global research university (QS World #58).',
    logo: '/images/universities/logos/universiti-malaya.webp',
    budgetTier: 'Public & Value MQA Tier (MYR 12,000–22,000/yr)',
  },
  {
    slug: 'universiti-putra-malaysia',
    name: 'Universiti Putra Malaysia (UPM)',
    shortName: 'UPM',
    city: 'Serdang, Selangor',
    badge: 'QS #134 · Public Research',
    feeMyr: 'MYR 15,950 start',
    feeBdt: 'MYR 47.5k full',
    highlight: 'Low public tuition across CS, Biotech, Engineering, Business & Master’s tracks.',
    logo: '/images/universities/logos/universiti-putra-malaysia.webp',
    budgetTier: 'Public & Value MQA Tier (MYR 12,000–22,000/yr)',
  },
  {
    slug: 'universiti-teknologi-malaysia',
    name: 'Universiti Teknologi Malaysia (UTM)',
    shortName: 'UTM',
    city: 'Johor Bahru & KL',
    badge: 'QS #153 · Public Eng Hub',
    feeMyr: 'MYR 13,750 start',
    feeBdt: 'MYR 51.6k full',
    highlight: 'Premier public engineering, AI & computing university with lower living costs.',
    logo: '/images/universities/logos/universiti-teknologi-malaysia.webp',
    budgetTier: 'Public & Value MQA Tier (MYR 12,000–22,000/yr)',
  },
  {
    slug: 'city-university-malaysia',
    name: 'City University Malaysia',
    shortName: 'CityU MY',
    city: 'Petaling Jaya, Selangor',
    badge: 'O-Level & MOI Friendly',
    feeMyr: 'MYR 20,990 start',
    feeBdt: 'MYR 55.5k full',
    highlight: 'Accessible private entry in IT, Business, Hospitality & MBA (MOI / ELP routes).',
    logo: '/images/universities/logos/city-university-malaysia.webp',
    budgetTier: 'Public & Value MQA Tier (MYR 12,000–22,000/yr)',
  },
];

const TOP_RANKED_PICKS: FeaturedUni[] = [
  {
    slug: 'ucsi-university',
    name: 'UCSI University',
    shortName: 'UCSI',
    city: 'Kuala Lumpur',
    badge: 'QS #269 · Top Private KL',
    feeMyr: 'MYR 27,250 start',
    feeBdt: 'MYR 85.2k full',
    highlight: 'Malaysia’s #1 ranked private university in Kuala Lumpur across CS, Business, Health & Engineering.',
    logo: '/images/universities/logos/ucsi-university.webp',
    budgetTier: 'Premier Private & UK/AU Dual Tier (MYR 22,000–36,000/yr)',
  },
  {
    slug: 'taylors-university',
    name: "Taylor's University",
    shortName: "Taylor's",
    city: 'Subang Jaya, Selangor',
    badge: 'QS #272 · UWE UK Dual',
    feeMyr: 'MYR 31,491 start',
    feeBdt: 'MYR 125.7k full',
    highlight: 'UWE Bristol UK dual awards, MQA self-accreditation & lakeside campus near KL.',
    logo: '/images/universities/logos/taylors-university.webp',
    budgetTier: 'Top Private & Dual-Degree / International Campuses (MYR 28,000–45,000/yr)',
  },
  {
    slug: 'sunway-university',
    name: 'Sunway University',
    shortName: 'Sunway',
    city: 'Subang Jaya, Selangor',
    badge: 'Lancaster UK Dual · QS 5-Star',
    feeMyr: 'MYR 7,500 1st sem',
    feeBdt: 'MYR 67.8k full',
    highlight: 'Lancaster University UK dual Bachelor awards + active Foundation/Diploma scholarships.',
    logo: '/images/universities/logos/sunway-university.webp',
    budgetTier: 'Premier Private & UK/AU Dual Tier (MYR 22,000–36,000/yr)',
  },
  {
    slug: 'asia-pacific-university',
    name: 'Asia Pacific University (APU)',
    shortName: 'APU',
    city: 'Kuala Lumpur',
    badge: 'De Montfort UK Dual · Tech #1',
    feeMyr: 'MYR 29,400 start',
    feeBdt: 'MYR 120.4k full',
    highlight: 'AI, Cybersecurity & CS hub in Tech Park KL with active international scholarships.',
    logo: '/images/universities/logos/asia-pacific-university.webp',
    budgetTier: 'Top Private & Dual-Degree / International Campuses (MYR 28,000–45,000/yr)',
  },
];

export default function MalaysiaTopPicksBand({
  onSelectForForm,
}: {
  onSelectForForm: (payload: { name: string; note: string; budgetTier?: string }) => void;
}) {
  const [tab, setTab] = useState<PickTab>('lowest');
  const activePicks = tab === 'lowest' ? LOWEST_COST_PICKS : TOP_RANKED_PICKS;

  return (
    <section id="universities" className="scroll-mt-20 border-b border-slate-200 bg-[#f8fafc] py-12 lg:py-14">
      {/* 1. Continuous Rolling University Logo Marquee Carousel */}
      <div className="mx-auto max-w-[1200px] px-4 sm:px-8">
        <p className="text-center text-xs font-extrabold uppercase tracking-[0.14em] text-slate-500">
          Direct Access to <span className="text-[#0b7a53]">60 MQA Accredited Malaysian Universities</span> · BDT 0 Consultancy Fee
        </p>
      </div>

      <div className="relative mt-5 overflow-hidden border-y border-slate-200/80 bg-white py-4">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 z-10 w-12 bg-gradient-to-r from-white to-transparent sm:w-24"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 z-10 w-12 bg-gradient-to-l from-white to-transparent sm:w-24"
        />

        <div className="flex w-max animate-[marquee_36s_linear_infinite] items-center gap-4 hover:[animation-play-state:paused] motion-reduce:animate-none">
          {[...MARQUEE_LOGOS, ...MARQUEE_LOGOS].map((item, idx) => (
            <div
              key={`${item.name}-${idx}`}
              className="flex h-16 w-36 shrink-0 items-center justify-center rounded-[12px] border border-slate-200/90 bg-white px-3.5 py-2 shadow-xs"
              title={item.name}
            >
              <Image
                src={item.logo}
                alt={item.name}
                width={108}
                height={42}
                loading="lazy"
                className="max-h-10 w-auto object-contain"
              />
            </div>
          ))}
        </div>
      </div>

      {/* 2. Curated Top Picks: Lowest Cost vs Top Ranked & UK/AU Dual (4 fast cards only!) */}
      <div className="mx-auto mt-10 max-w-[1200px] px-4 sm:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-[0.14em] text-[#0b7a53]">
              <BadgeCheck size={14} aria-hidden="true" />
              Most Requested by Bangladeshi Families
            </p>
            <h2 className="mt-1 font-display text-2xl font-black tracking-tight text-[#061c2e] sm:text-3xl">
              Lowest-cost &amp; top-ranked picks for 2027.
            </h2>
          </div>

          <div
            className="inline-flex self-start rounded-[11px] border border-slate-300 bg-white p-1 text-xs font-extrabold shadow-xs sm:self-auto"
            role="tablist"
            aria-label="Filter highlighted Malaysian universities"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'lowest'}
              onClick={() => setTab('lowest')}
              className={`inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-[8px] px-3.5 transition ${
                tab === 'lowest' ? 'bg-[#0b7a53] text-white shadow-sm' : 'text-slate-600 hover:text-[#061c2e]'
              }`}
            >
              <TrendingDown size={13} aria-hidden="true" />
              Lowest Cost
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'top'}
              onClick={() => setTab('top')}
              className={`inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-[8px] px-3.5 transition ${
                tab === 'top' ? 'bg-[#061c2e] text-[#9fe870] shadow-sm' : 'text-slate-600 hover:text-[#061c2e]'
              }`}
            >
              <Award size={13} aria-hidden="true" />
              Top Ranked &amp; UK/AU Dual
            </button>
          </div>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {activePicks.map(uni => (
            <article
              key={uni.slug}
              className="flex flex-col rounded-[14px] border border-slate-200 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:border-[#0b7a53]/45 hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex size-12 shrink-0 items-center justify-center rounded-[10px] border border-slate-200 bg-white p-1.5">
                  <Image
                    src={uni.logo}
                    alt={`${uni.name} logo`}
                    width={38}
                    height={38}
                    loading="lazy"
                    className="size-9 object-contain"
                  />
                </div>
                <span className="rounded-full bg-[#fef3c7] px-2.5 py-1 text-[10.5px] font-black text-[#92400e]">
                  {uni.badge}
                </span>
              </div>

              <h3 className="mt-3 font-display text-[16px] font-black leading-snug text-[#061c2e]">
                {uni.name}
              </h3>
              <p className="mt-0.5 flex items-center gap-1 text-[11.5px] font-semibold text-slate-500">
                <MapPin size={11} className="text-[#0b7a53]" aria-hidden="true" />
                {uni.city}
              </p>

              <div className="mt-3 rounded-[9px] border border-slate-100 bg-[#f8fafc] px-3 py-2">
                <p className="font-display text-[15px] font-black tabular-nums text-[#061c2e]">
                  {uni.feeMyr}{' '}
                  <span className="font-sans text-[11.5px] font-bold text-[#0b7a53]">{uni.feeBdt}</span>
                </p>
              </div>

              <p className="mb-4 mt-2.5 text-xs leading-5 text-slate-600">{uni.highlight}</p>

              <button
                type="button"
                onClick={() =>
                  onSelectForForm({
                    name: uni.name,
                    note: `${uni.badge} · ${uni.feeMyr} (${uni.feeBdt})`,
                    budgetTier: uni.budgetTier,
                  })
                }
                className="mt-auto inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-[8px] bg-[#0b7a53] px-3 text-xs font-extrabold text-white transition hover:bg-[#096845]"
              >
                Get ClearCost for {uni.shortName}
                <ArrowRight size={13} aria-hidden="true" />
              </button>
            </article>
          ))}
        </div>

        {/* Direct Link to Main University Directory (Keep Landing Page Fast!) */}
        <div className="mt-6 flex flex-col items-center justify-between gap-3 rounded-[12px] border border-slate-200 bg-white px-5 py-3.5 text-xs sm:flex-row">
          <p className="font-semibold text-slate-600">
            Want to browse all <strong className="text-[#061c2e]">60 verified Malaysian universities</strong> with full course fees?
          </p>
          <Link
            href="/universities?country=Malaysia"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center gap-1.5 font-extrabold text-[#0b7a53] underline underline-offset-4 hover:text-[#061c2e]"
          >
            Explore All 60 Universities on Main Directory
            <ExternalLink size={12} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
