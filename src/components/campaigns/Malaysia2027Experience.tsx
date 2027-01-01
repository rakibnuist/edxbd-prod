'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Award, Globe2, GraduationCap } from 'lucide-react';
import Malaysia2027LeadForm from './Malaysia2027LeadForm';
import { MalaysiaEmgsAndFreeBand } from './MalaysiaEmgsAndFreeBand';
import MalaysiaTopPicksBand from './MalaysiaTopPicksBand';

export default function Malaysia2027Experience({
  whatsappNumber,
  address,
}: {
  whatsappNumber: string;
  address: string;
}) {
  const [budgetTier, setBudgetTier] = useState<string>('');
  const [selection, setSelection] = useState<{ name: string; note: string } | null>(null);

  const handleSelectForForm = (payload: { name: string; note: string; budgetTier?: string }) => {
    setSelection({ name: payload.name, note: payload.note });
    if (payload.budgetTier) setBudgetTier(payload.budgetTier);
    requestAnimationFrame(() => {
      document.getElementById('malaysia-2027-assessment')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  return (
    <>
      {/* Band 1: Clean High-Converting Split Hero + 1-Tap Form */}
      <section className="relative overflow-hidden bg-[#061c2e] px-4 pb-12 pt-6 text-white sm:px-8 lg:pb-14 lg:pt-8">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <Image
            src="/images/campaigns/malaysia-2027/hero-kl-campus.webp"
            alt=""
            fill
            priority
            sizes="100vw"
            className="object-cover object-center opacity-20"
          />
          <div className="absolute inset-0 bg-gradient-to-br from-[#061c2e]/95 via-[#092c44]/90 to-[#0d5760]/85" />
        </div>

        <div className="relative mx-auto max-w-[1200px]">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2.5 border-b border-white/10 pb-3 text-xs text-white/75">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#fbbf24]/45 bg-[#fbbf24]/15 px-3 py-1 font-bold text-[#fde68a]">
              <span className="relative flex size-2" aria-hidden="true">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-[#fbbf24] opacity-75" />
                <span className="relative inline-flex size-2 rounded-full bg-[#fbbf24]" />
              </span>
              2027 Intakes Open · Feb/Mar · May/Jun · Sep/Oct
            </span>

            <Link
              href="/bn/study-in-malaysia-from-bangladesh"
              hrefLang="bn-BD"
              lang="bn"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 font-semibold text-white/90 transition hover:bg-white/20"
            >
              <Globe2 size={13} aria-hidden="true" />
              বাংলা গাইড
            </Link>
          </div>

          <div className="grid gap-8 lg:grid-cols-[1.1fr_1fr] lg:items-start lg:gap-10">
            <div className="min-w-0">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#9fe870]/40 bg-[#9fe870]/15 px-3.5 py-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#9fe870]">
                <GraduationCap size={14} className="shrink-0 text-[#fbbf24]" aria-hidden="true" />
                <span>MQA Accredited · UK &amp; AU Dual Degrees · EMGS Desk</span>
              </div>

              <h1 className="mt-3.5 font-display text-[36px] font-black leading-[0.98] tracking-[-0.025em] text-white sm:text-[48px] lg:text-[54px]">
                Global Degree in Malaysia.
                <br />
                <span className="bg-gradient-to-r from-[#fbbf24] via-[#9fe870] to-[#67e8f9] bg-clip-text text-transparent">
                  BDT 0 Consultancy Fee.
                </span>
              </h1>

              <p className="mt-3 max-w-xl text-[16px] leading-relaxed text-white/90 sm:text-[17.5px]">
                Apply after O-Level, HSC, A-Level, or Bachelor’s to Malaysia’s 60 active MQA universities — with an itemized RM + BDT ClearCost Sheet and <strong>zero EduExpress service fee</strong>.
              </p>

              {/* Featured Kuala Lumpur Campus Photo */}
              <figure className="relative mt-5 overflow-hidden rounded-[20px] border border-white/20 bg-white/5 shadow-2xl">
                <div className="relative aspect-[16/9]">
                  <Image
                    src="/images/campaigns/malaysia-2027/hero-kl-campus.webp"
                    alt="Bangladeshi university students on a sunlit modern campus promenade in Kuala Lumpur"
                    fill
                    priority
                    sizes="(max-width:1024px) 100vw, 600px"
                    className="object-cover object-center"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#061c2e]/90 via-[#061c2e]/40 to-transparent p-3.5">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1 text-xs font-extrabold text-[#061c2e]">
                      <Award size={13} className="text-[#0b7a53]" aria-hidden="true" />
                      3.5-Hr Direct Flight · Halal &amp; English-Taught
                    </span>
                  </div>
                </div>
              </figure>

              {/* 3 Compact Proof Chips */}
              <div className="mt-4 grid grid-cols-3 gap-2.5">
                <div className="rounded-[12px] border border-white/15 bg-white/[0.08] px-3 py-2.5 text-center backdrop-blur-sm">
                  <p className="font-display text-lg font-black tabular-nums text-[#fbbf24] sm:text-xl">60 Unis</p>
                  <p className="text-[11px] font-medium text-white/75">MQA Verified</p>
                </div>
                <div className="rounded-[12px] border border-white/15 bg-white/[0.08] px-3 py-2.5 text-center backdrop-blur-sm">
                  <p className="font-display text-lg font-black tabular-nums text-white sm:text-xl">MYR 9.9k+</p>
                  <p className="text-[11px] font-medium text-white/75">Entry tuition</p>
                </div>
                <div className="rounded-[12px] border border-[#9fe870]/35 bg-[#9fe870]/10 px-3 py-2.5 text-center backdrop-blur-sm">
                  <p className="font-display text-lg font-black tabular-nums text-[#9fe870] sm:text-xl">BDT 0</p>
                  <p className="text-[11px] font-medium text-white/80">Service fee</p>
                </div>
              </div>
            </div>

            {/* Right: 1-Tap 2-Step Assessment Form */}
            <div className="min-w-0">
              <Malaysia2027LeadForm
                whatsappNumber={whatsappNumber}
                budgetTier={budgetTier}
                selection={selection}
                onClearSelection={() => setSelection(null)}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Band 2: Fast Rolling University Logo Carousel + 4 Curated Lowest-Cost / Top-Ranked Picks */}
      <MalaysiaTopPicksBand onSelectForForm={handleSelectForForm} />

      {/* Band 3: BDT 0 Consultancy Transparency + Real Dhanmondi Office + 4-Step EMGS Strip */}
      <MalaysiaEmgsAndFreeBand address={address} />
    </>
  );
}
