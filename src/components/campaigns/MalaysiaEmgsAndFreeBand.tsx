'use client';

import { useState } from 'react';
import Image from 'next/image';
import {
  Check,
  FileCheck2,
  Info,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import { MALAYSIA_EMGS_STAGES } from '@/data/malaysiaCampaign2027';

export function MalaysiaEmgsAndFreeBand({ address }: { address: string }) {
  const [costTab, setCostTab] = useState<'free' | 'direct'>('free');

  return (
    <section id="fee-policy" className="scroll-mt-24 border-b border-slate-200 bg-white px-4 py-12 sm:px-8 lg:py-14">
      <div className="mx-auto max-w-[1200px]">
        <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
          {/* Left: Clean BDT 0 Consultancy vs Official Direct Costs Toggle */}
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-[0.14em] text-[#0b7a53]">
              <ShieldCheck size={14} aria-hidden="true" />
              Zero Agency Markup · Written ClearCost
            </p>
            <h2 className="mt-1.5 font-display text-3xl font-black tracking-tight text-[#061c2e] sm:text-[34px]">
              BDT 0 EduExpress service fee for Malaysia.
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Our counseling, MQA verification, admission filing, and EMGS eVAL support cost <strong>BDT 0</strong>. You pay official tuition and visa charges directly to your university and Malaysian authorities.
            </p>

            <div className="mt-5 rounded-[14px] border border-slate-200 bg-[#f8fafc] p-4 sm:p-5">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setCostTab('free')}
                  className={`min-h-[38px] rounded-[9px] border px-3 text-xs font-extrabold transition ${
                    costTab === 'free'
                      ? 'border-[#0b7a53] bg-[#0b7a53] text-white'
                      : 'border-slate-300 bg-white text-slate-700'
                  }`}
                >
                  Included Free (BDT 0)
                </button>
                <button
                  type="button"
                  onClick={() => setCostTab('direct')}
                  className={`min-h-[38px] rounded-[9px] border px-3 text-xs font-extrabold transition ${
                    costTab === 'direct'
                      ? 'border-[#061c2e] bg-[#061c2e] text-white'
                      : 'border-slate-300 bg-white text-slate-700'
                  }`}
                >
                  You Pay Directly
                </button>
              </div>

              {costTab === 'free' ? (
                <ul className="mt-3.5 grid gap-2 text-xs font-semibold text-slate-700 sm:grid-cols-2">
                  {[
                    'MQA accreditation & scholarship check',
                    'Offer letter & admission submission',
                    'EMGS 0%–70% eVAL visa tracking',
                    'Dhaka SEV & Bank Student File guide',
                  ].map(item => (
                    <li key={item} className="flex items-center gap-1.5">
                      <Check size={14} className="shrink-0 text-[#0b7a53]" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <ul className="mt-3.5 space-y-2 text-xs leading-5 text-slate-600">
                  <li className="flex items-start gap-2">
                    <Info size={14} className="mt-0.5 shrink-0 text-[#0b7a53]" aria-hidden="true" />
                    <span>
                      <strong>Direct Tuition:</strong> Sent via Bangladesh Bank AD Student File (SWIFT) straight to the university.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Info size={14} className="mt-0.5 shrink-0 text-[#0b7a53]" aria-hidden="true" />
                    <span>
                      <strong>EMGS, Insurance &amp; SEV (~RM 2,250–3,200):</strong> Official Malaysian visa fees + Dhaka SEV &amp; flight.
                    </span>
                  </li>
                </ul>
              )}
            </div>
          </div>

          {/* Right: Single Real Dhanmondi Parent Counseling Photo + Compact Office Card */}
          <div className="overflow-hidden rounded-[16px] border border-slate-200 bg-[#f8fafc] shadow-sm">
            <div className="relative aspect-[16/10]">
              <Image
                src="/images/home/parent-counselling.webp"
                alt="Bangladeshi parents reviewing written ClearCost Sheets at EduExpress Dhanmondi Head Office"
                fill
                sizes="(max-width:1024px) 100vw, 520px"
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs leading-5 text-slate-600">
              <p className="flex items-center gap-1.5 font-extrabold text-[#061c2e]">
                <MapPin size={13} className="shrink-0 text-[#0b7a53]" aria-hidden="true" />
                Visit Our Dhanmondi Head Office (Est. 2018)
              </p>
              <p className="mt-1">{address}</p>
              <p className="mt-1 font-semibold text-slate-700">
                Sat–Thu, 11:30 AM – 6:00 PM (Friday Closed) · +880 1983-333566
              </p>
            </div>
          </div>
        </div>

        {/* Ultra-Clean 4-Step EMGS eVAL Bar */}
        <div className="mt-8 rounded-[16px] bg-[#061c2e] p-5 text-white">
          <div className="flex items-center gap-2">
            <FileCheck2 size={16} className="text-[#fbbf24]" aria-hidden="true" />
            <h3 className="font-display text-base font-black sm:text-lg">
              4-Step Official EMGS &amp; eVAL Visa Roadmap
            </h3>
          </div>
          <div className="mt-3.5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {MALAYSIA_EMGS_STAGES.map(stage => (
              <div key={stage.pct} className="rounded-[10px] border border-white/15 bg-white/[0.06] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-[#fbbf24]/20 px-2 py-0.5 text-[10.5px] font-black text-[#fde68a]">
                    {stage.pct}
                  </span>
                  <span className="text-[10.5px] font-semibold text-white/60">{stage.timing}</span>
                </div>
                <p className="mt-2 text-xs font-extrabold text-white">{stage.title}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
