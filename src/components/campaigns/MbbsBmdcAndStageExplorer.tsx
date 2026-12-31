'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react';
import { MBBS_VISA_FIRST_TERMS } from '@/data/mbbsCampaign2027';

type YesNo = '' | 'yes' | 'no';

export function MbbsCompactBmdcWidget() {
  const [scienceBg, setScienceBg] = useState<YesNo>('yes');
  const [bioEligible, setBioEligible] = useState<YesNo>('');

  const answered = bioEligible !== '';
  const needsPivot = scienceBg === 'no' || bioEligible === 'no';

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 text-[#0b2b45] shadow-sm sm:p-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <p className="text-xs font-extrabold text-[#0b2b45]">1. SSC &amp; HSC / O &amp; A-Level Science?</p>
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            {[
              { val: 'yes', label: 'Yes (Science)' },
              { val: 'no', label: 'No' },
            ].map(opt => (
              <button
                key={opt.val}
                type="button"
                onClick={() => setScienceBg(opt.val as YesNo)}
                className={`min-h-[38px] rounded-xl border px-2.5 text-xs font-bold transition ${
                  scienceBg === opt.val
                    ? opt.val === 'yes'
                      ? 'border-[#0b7a53] bg-[#0b7a53] text-white'
                      : 'border-amber-600 bg-amber-600 text-white'
                    : 'border-slate-300 bg-slate-50 text-slate-700'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="text-xs font-extrabold text-[#0b2b45]">2. HSC Biology GP ≥ 3.50 / A-Level Bio?</p>
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            {[
              { val: 'yes', label: 'Yes (≥ 3.50)' },
              { val: 'no', label: 'Below / Unsure' },
            ].map(opt => (
              <button
                key={opt.val}
                type="button"
                onClick={() => setBioEligible(opt.val as YesNo)}
                className={`min-h-[38px] rounded-xl border px-2.5 text-xs font-bold transition ${
                  bioEligible === opt.val
                    ? opt.val === 'yes'
                      ? 'border-[#0b7a53] bg-[#0b7a53] text-white'
                      : 'border-amber-600 bg-amber-600 text-white'
                    : 'border-slate-300 bg-slate-50 text-slate-700'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-4">
        {!answered ? (
          <p className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-600">
            Tap Question 2 above for an instant BMDC RQE baseline check (no pre-departure Eligibility Certificate is needed anymore).
          </p>
        ) : needsPivot ? (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs leading-5 text-amber-950">
            <p className="flex items-center gap-1.5 font-extrabold text-amber-900">
              <AlertTriangle size={14} aria-hidden="true" />
              Review recommended before choosing MBBS for Bangladesh clinical practice.
            </p>
            <p className="mt-1">
              Our senior counselor can verify official BMDC session rules or show you high-scholarship English <strong>B.Sc. Pharmacy &amp; Biotechnology</strong> degrees in China.
            </p>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-green-300 bg-green-50 p-3.5 text-xs text-green-950">
            <p className="flex items-center gap-1.5 font-extrabold text-[#0b7a53]">
              <CheckCircle2 size={15} aria-hidden="true" />
              Baseline met for China MOE-45 English MBBS &amp; Bangladesh BMDC RQE!
            </p>
            <a
              href="#mbbs-2027-assessment"
              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-[#0b7a53] px-3 text-xs font-extrabold text-white"
            >
              Start Assessment
              <ArrowRight size={13} aria-hidden="true" />
            </a>
          </div>
        )}
      </div>
    </div>
  );
}

export function MbbsVisaFirstAndOfficeBand({ address }: { address: string }) {
  const [option, setOption] = useState<'A' | 'B'>('A');

  return (
    <section id="fee-policy" className="scroll-mt-28 border-b border-slate-200 bg-white px-4 py-14 sm:px-8 lg:py-16">
      <div className="mx-auto grid max-w-[1200px] gap-8 lg:grid-cols-[1.08fr_0.92fr] lg:items-center">
        {/* Left: Crisp Visa-First Card with Option A / B Toggle */}
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-[0.14em] text-[#0b7a53]">
            <ShieldCheck size={14} aria-hidden="true" />
            China Visa-First Fee Protection
          </p>
          <h2 className="mt-2 font-display text-3xl font-black tracking-tight text-[#0b2b45] sm:text-[34px]">
            BDT 0 EduExpress service fee before China visa approval.
          </h2>
          <p className="mt-3 rounded-2xl border border-green-200 bg-green-50/75 p-4 text-sm font-medium leading-6 text-[#0b2b45]">
            {MBBS_VISA_FIRST_TERMS}
          </p>

          <div className="mt-5 rounded-2xl border border-slate-200 bg-[#f8fafc] p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-display text-xl font-black tabular-nums text-[#0b2b45]">
                BDT 200,000{' '}
                <span className="font-sans text-xs font-semibold text-slate-500">
                  Full Package (100% After Visa)
                </span>
              </p>
              <span className="text-xs font-bold text-[#0b7a53]">Includes flight &amp; pickup</span>
            </div>

            <ul className="mt-3 grid gap-1.5 text-xs font-medium text-slate-700 sm:grid-cols-2">
              {[
                'MOE-45 shortlisting & admission filing',
                'JW201/JW202 & X1 visa guidance',
                'BD medical & pre-departure briefing',
                'One-way Dhaka–China ticket & pickup',
              ].map(item => (
                <li key={item} className="flex items-center gap-1.5">
                  <Check size={14} className="shrink-0 text-[#0b7a53]" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            {/* Interactive Option A / B Toggle */}
            <div className="mt-4 border-t border-slate-200 pt-4">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setOption('A')}
                  className={`min-h-[38px] rounded-xl border px-3 text-xs font-bold transition ${
                    option === 'A'
                      ? 'border-[#0b7a53] bg-[#0b7a53] text-white'
                      : 'border-slate-300 bg-white text-slate-700'
                  }`}
                >
                  Option A · BDT 0 Upfront
                </button>
                <button
                  type="button"
                  onClick={() => setOption('B')}
                  className={`min-h-[38px] rounded-xl border px-3 text-xs font-bold transition ${
                    option === 'B'
                      ? 'border-[#0b2b45] bg-[#0b2b45] text-white'
                      : 'border-slate-300 bg-white text-slate-700'
                  }`}
                >
                  Option B · Keep Originals
                </button>
              </div>
              <p className="mt-2.5 text-xs leading-5 text-slate-600">
                {option === 'A'
                  ? 'Option A: Pay BDT 0 deposit upfront; submit original academic documents and passport as documented security until China visa issuance.'
                  : 'Option B: Retain your original passport & transcripts by paying a BDT 15,000 refundable/deductible deposit, credited toward the BDT 200,000 package after visa approval.'}
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-bold">
            <Link href="/china-visa-first-policy" className="text-[#12436b] underline underline-offset-4">
              Full China Visa-First Policy →
            </Link>
            <Link href="/fees-and-transparency" className="text-slate-600 underline underline-offset-4">
              Itemized Third-Party Fees Guide →
            </Link>
          </div>
        </div>

        {/* Right: Real Dhanmondi Parent Counseling + Departure Support Photos */}
        <div className="space-y-4">
          <div className="grid gap-3.5 sm:grid-cols-2">
            <figure className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="relative aspect-[4/3]">
                <Image
                  src="/images/home/parent-counselling.webp"
                  alt="Parents reviewing verified MBBS options at EduExpress Dhanmondi office"
                  fill
                  sizes="(max-width:1024px) 100vw, 280px"
                  className="object-cover"
                />
              </div>
              <figcaption className="px-3.5 py-2 text-xs font-bold text-[#0b2b45]">
                Dhanmondi Office · Parent Counseling
              </figcaption>
            </figure>

            <figure className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="relative aspect-[4/3]">
                <Image
                  src="/images/home/student-departure-support.webp"
                  alt="Bangladeshi students pre-departure support to China"
                  fill
                  sizes="(max-width:1024px) 100vw, 280px"
                  className="object-cover"
                />
              </div>
              <figcaption className="px-3.5 py-2 text-xs font-bold text-[#0b2b45]">
                Dhaka–China Flight &amp; Arrival Pickup
              </figcaption>
            </figure>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-[#f8fafc] p-4 text-xs leading-6 text-slate-600">
            <p className="font-extrabold text-[#0b2b45]">Visit Our Dhaka Head Office With Your Parents</p>
            <p>{address}</p>
            <p className="mt-1">
              <strong>Hours:</strong> Sat–Thu, 11:30 AM – 6:00 PM (Friday Closed) · <strong>Call/WhatsApp:</strong> +880 1983-333566
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
