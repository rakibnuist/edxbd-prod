'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  Activity,
  ArrowRight,
  Globe2,
  GraduationCap,
  HeartPulse,
  Hospital,
  Stethoscope,
} from 'lucide-react';
import Mbbs2027LeadForm from './Mbbs2027LeadForm';
import { MbbsCompactBmdcWidget } from './MbbsBmdcAndStageExplorer';
import MbbsInteractiveRxExplorer from './MbbsInteractiveRxExplorer';

type VibeTab = 'hospital' | 'campus' | 'bmdc';

export default function Mbbs2027Experience({ whatsappNumber }: { whatsappNumber: string }) {
  const [vibeTab, setVibeTab] = useState<VibeTab>('hospital');
  const [budgetTier, setBudgetTier] = useState<string>('');
  const [selection, setSelection] = useState<{ name: string; note: string } | null>(null);

  const handleSelectForForm = (payload: { name: string; note: string; budgetTier?: string }) => {
    setSelection({ name: payload.name, note: payload.note });
    if (payload.budgetTier) setBudgetTier(payload.budgetTier);
    requestAnimationFrame(() => {
      document.getElementById('mbbs-2027-assessment')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  return (
    <>
      {/* Band 1: "Wear the White Coat" Split Medical Hero */}
      <section className="relative overflow-hidden bg-[#041826] px-4 pb-12 pt-6 text-white sm:px-8 lg:pb-16 lg:pt-9">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <Image
            src="/images/campaigns/mbbs-2027/hero-doctor-campus.webp"
            alt=""
            fill
            priority
            sizes="100vw"
            className="object-cover object-center opacity-20"
          />
          <div className="absolute inset-0 bg-gradient-to-br from-[#041524]/95 via-[#072638]/90 to-[#0a3c42]/85" />
          <div className="absolute -left-20 -top-20 size-80 rounded-full bg-emerald-400/15 blur-3xl" />
          <div className="absolute bottom-0 right-1/4 size-80 rounded-full bg-[#66b5e0]/15 blur-3xl" />
        </div>

        <div className="relative mx-auto max-w-[1200px]">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3.5 text-xs text-white/75">
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 font-medium">
              <Link href="/" className="transition hover:text-white">
                Home
              </Link>
              <span aria-hidden="true" className="text-white/35">
                /
              </span>
              <Link href="/mbbs-in-china-bangladesh" className="transition hover:text-white">
                MBBS in China
              </Link>
              <span aria-hidden="true" className="text-white/35">
                /
              </span>
              <span className="font-bold text-emerald-300">September 2027 Admissions</span>
            </nav>

            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/35 bg-emerald-400/15 px-3 py-1 font-bold text-emerald-200">
                <span className="relative flex size-2" aria-hidden="true">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-300 opacity-75" />
                  <span className="relative inline-flex size-2 rounded-full bg-emerald-400" />
                </span>
                September 2027 Early Shortlisting &amp; CSCA Prep Open
              </span>
              <Link
                href="/bn/mbbs-in-china-bangladesh"
                hrefLang="bn-BD"
                lang="bn"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 font-semibold text-white/90 transition hover:bg-white/20"
              >
                <Globe2 size={13} aria-hidden="true" />
                বাংলা গাইড
              </Link>
            </div>
          </div>

          <div className="grid gap-8 lg:grid-cols-[1.12fr_1fr] lg:items-start lg:gap-11">
            <div className="min-w-0">
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-300/35 bg-emerald-400/15 px-3.5 py-1.5 text-[11.5px] font-extrabold uppercase tracking-wider text-emerald-200">
                <HeartPulse size={14} className="shrink-0 text-emerald-300" aria-hidden="true" />
                <span>6-Year English Clinical Medicine · China MOE-45</span>
              </div>

              <h1 className="mt-4 font-display text-[38px] font-black leading-[0.98] tracking-[-0.025em] text-white sm:text-[50px] lg:text-[56px]">
                Wear the White Coat.
                <br />
                <span className="bg-gradient-to-r from-emerald-300 via-[#a9d6ee] to-white bg-clip-text text-transparent">
                  Study MBBS in China.
                </span>
              </h1>

              <p className="mt-3.5 max-w-xl text-[17px] leading-relaxed text-white/90 sm:text-[18.5px]">
                Train at China’s 45 MOE-authorized public medical universities &amp; Grade-3A teaching hospitals — with BMDC RQE clarity, a written ClearCost Sheet, and <strong>BDT 0 EduExpress fee before China visa approval</strong>.
              </p>

              {/* Featured White-Coat & Chinese Campus Visual Frame */}
              <figure className="relative mt-5 overflow-hidden rounded-3xl border border-white/20 bg-white/5 shadow-2xl">
                <div className="relative aspect-[16/9]">
                  <Image
                    src="/images/campaigns/mbbs-2027/hero-doctor-campus.webp"
                    alt="Bangladeshi medical students in white doctor coats and stethoscopes on a modern Chinese medical university campus"
                    fill
                    priority
                    sizes="(max-width:1024px) 100vw, 620px"
                    className="object-cover object-top"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#041524]/90 via-[#041524]/45 to-transparent p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1 text-xs font-extrabold text-[#051d2e]">
                        <Stethoscope size={13} className="text-[#0b7a53]" aria-hidden="true" />
                        5 Yrs English MBBS + 1 Yr Clinical Internship
                      </span>
                      <span className="rounded-full border border-emerald-300/40 bg-[#051d2e]/85 px-3 py-1 text-[11px] font-bold text-emerald-200">
                        45 MOE &amp; WDOMS Verified
                      </span>
                    </div>
                  </div>
                </div>
              </figure>

              {/* 3 Compact Proof Chips */}
              <div className="mt-4 grid grid-cols-3 gap-2.5">
                <div className="rounded-2xl border border-white/15 bg-white/[0.08] px-3 py-3 text-center backdrop-blur-sm">
                  <p className="font-display text-lg font-black tabular-nums text-emerald-300 sm:text-xl">45 Unis</p>
                  <p className="text-[11px] font-medium text-white/75">MOE English MBBS</p>
                </div>
                <div className="rounded-2xl border border-white/15 bg-white/[0.08] px-3 py-3 text-center backdrop-blur-sm">
                  <p className="font-display text-lg font-black tabular-nums text-white sm:text-xl">CNY 24k+</p>
                  <p className="text-[11px] font-medium text-white/75">Annual public tuition</p>
                </div>
                <div className="rounded-2xl border border-white/15 bg-white/[0.08] px-3 py-3 text-center backdrop-blur-sm">
                  <p className="font-display text-lg font-black tabular-nums text-white sm:text-xl">BDT 0</p>
                  <p className="text-[11px] font-medium text-white/75">Fee before China visa</p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-bold text-emerald-200">
                <a href="#universities" className="inline-flex items-center gap-1 text-white underline underline-offset-4 hover:text-emerald-300">
                  Launch 45-Uni Fee Matcher ↓
                </a>
                <Link href="/bangladesh-vs-china-mbbs" className="inline-flex items-center gap-1 hover:text-white hover:underline">
                  BD Private vs China Guide →
                </Link>
                <Link href="/bmdc-recognized-medical-colleges-abroad" className="inline-flex items-center gap-1 hover:text-white hover:underline">
                  BMDC RQE Rules →
                </Link>
              </div>
            </div>

            {/* Right: Sleek 1-Tap 2-Step Assessment Form */}
            <div className="min-w-0">
              <Mbbs2027LeadForm
                whatsappNumber={whatsappNumber}
                budgetTier={budgetTier}
                selection={selection}
                onClearSelection={() => setSelection(null)}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Band 2: Creative Interactive All-45 MOE Medical University Matcher Workbench */}
      <MbbsInteractiveRxExplorer onSelectForForm={handleSelectForForm} />

      {/* Band 3: Interactive "Inside China MBBS & Future Doctor Life" 3-Tab Visual Story */}
      <section id="doctor-life" className="border-b border-slate-200 bg-white px-4 py-14 sm:px-8 lg:py-16">
        <div className="mx-auto max-w-[1200px]">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-[0.14em] text-[#0b7a53]">
                <Activity size={14} aria-hidden="true" />
                The Future Doctor Experience
              </p>
              <h2 className="mt-1.5 font-display text-3xl font-black tracking-tight text-[#0b2b45] sm:text-4xl">
                Clinical hospitals, modern campuses &amp; BMDC clarity.
              </h2>
            </div>

            <div
              className="inline-flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-slate-50 p-1.5"
              role="tablist"
              aria-label="Explore China MBBS student experience"
            >
              {[
                { key: 'hospital', label: 'Teaching Hospitals', icon: Hospital },
                { key: 'campus', label: 'China Campus Life', icon: GraduationCap },
                { key: 'bmdc', label: '30-Sec BMDC Check', icon: Stethoscope },
              ].map(tab => {
                const active = vibeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setVibeTab(tab.key as VibeTab)}
                    className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold transition ${
                      active
                        ? 'bg-[#0b2b45] text-white shadow-sm'
                        : 'text-slate-600 hover:bg-white hover:text-[#0b2b45]'
                    }`}
                  >
                    <tab.icon size={14} aria-hidden="true" />
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-7 overflow-hidden rounded-3xl border border-slate-200 bg-[#f8fafc] shadow-sm">
            {vibeTab === 'hospital' && (
              <div className="grid gap-6 lg:grid-cols-[1.05fr_1fr] lg:items-center">
                <div className="relative aspect-[4/3] w-full">
                  <Image
                    src="/images/campaigns/mbbs-2027/clinical-hospital.webp"
                    alt="International MBBS trainees in white coats observing clinical diagnostics in a modern Chinese teaching hospital"
                    fill
                    sizes="(max-width:1024px) 100vw, 580px"
                    className="object-cover"
                  />
                </div>
                <div className="p-6 sm:p-8">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-green-100 px-3 py-1 text-xs font-bold text-green-900">
                    Grade-3A Public Affiliated Hospitals
                  </span>
                  <h3 className="mt-3 font-display text-2xl font-black text-[#0b2b45]">
                    Hands-on training inside 2,500 to 10,000+ bed hospital networks.
                  </h3>
                  <p className="mt-2.5 text-sm leading-6 text-slate-600">
                    China’s 45 MOE medical universities operate massive state teaching hospitals where international MBBS cohorts complete structured clinical rotations in English alongside medical Chinese (HSK) patient skills.
                  </p>
                  <div className="mt-5 flex flex-wrap items-center gap-4">
                    <a
                      href="#mbbs-2027-assessment"
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#0b7a53] px-5 text-xs font-extrabold text-white transition hover:bg-[#096845]"
                    >
                      Match My GPA to Top Hospitals
                      <ArrowRight size={14} aria-hidden="true" />
                    </a>
                    <Link
                      href="/mbbs-in-china-bangladesh"
                      className="text-xs font-bold text-[#12436b] underline underline-offset-4"
                    >
                      Read complete MBBS guide →
                    </Link>
                  </div>
                </div>
              </div>
            )}

            {vibeTab === 'campus' && (
              <div className="grid gap-6 lg:grid-cols-[1.05fr_1fr] lg:items-center">
                <div className="grid grid-cols-2 gap-1 bg-slate-200">
                  <div className="relative col-span-2 aspect-[4/3]">
                    <Image
                      src="/images/campaigns/mbbs-2027/campus-study.webp"
                      alt="Bangladeshi medical student studying anatomy inside a sunlit Chinese medical university library"
                      fill
                      sizes="(max-width:1024px) 100vw, 580px"
                      className="object-cover"
                    />
                  </div>
                  <div className="relative aspect-[16/10]">
                    <Image
                      src="/images/real/china_campus/nanjing_university_campus.webp"
                      alt="Modern Chinese public university campus grounds"
                      fill
                      sizes="(max-width:1024px) 50vw, 290px"
                      className="object-cover"
                    />
                  </div>
                  <div className="relative aspect-[16/10]">
                    <Image
                      src="/images/home/china-campus-group.webp"
                      alt="Bangladeshi students together on campus in China"
                      fill
                      sizes="(max-width:1024px) 50vw, 290px"
                      className="object-cover"
                    />
                  </div>
                </div>
                <div className="p-6 sm:p-8">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#eef5fb] px-3 py-1 text-xs font-bold text-[#12436b]">
                    Safe Campuses · Halal Dining · CSCA Ready
                  </span>
                  <h3 className="mt-3 font-display text-2xl font-black text-[#0b2b45]">
                    Built for serious Science students — backed by early CSCA prep.
                  </h3>
                  <p className="mt-2.5 text-sm leading-6 text-slate-600">
                    Enjoy secure on-campus dormitories, Muslim/halal canteens across major Chinese cities, active Bangladeshi medical student communities, and structured CSCA exam practice (via cscamaster.com) before September 2027 arrival.
                  </p>
                  <div className="mt-5 flex flex-wrap items-center gap-4">
                    <Link
                      href="/life-in-china-bangladeshi-students"
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#0b2b45] px-5 text-xs font-extrabold text-white transition hover:bg-[#12436b]"
                    >
                      Explore Student Life &amp; Halal Guide
                      <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                    <Link
                      href="/china-admission-requirements"
                      className="text-xs font-bold text-[#12436b] underline underline-offset-4"
                    >
                      CSCA &amp; IELTS rules →
                    </Link>
                  </div>
                </div>
              </div>
            )}

            {vibeTab === 'bmdc' && (
              <div className="grid gap-6 p-6 sm:p-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-green-100 px-3 py-1 text-xs font-bold text-green-900">
                    BMDC Act 2010 · Recognition First
                  </span>
                  <h3 className="mt-3 font-display text-2xl font-black text-[#0b2b45]">
                    Check your BMDC RQE pathway in 30 seconds.
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600">
                    No pre-departure BMDC Eligibility Certificate is needed anymore. Confirm your Science Biology baseline, pick strictly from China’s 45 MOE + WDOMS list, and sit the BMDC RQE upon returning to Bangladesh.
                  </p>
                  <Link
                    href="/bmdc-recognized-medical-colleges-abroad"
                    className="mt-4 inline-flex items-center gap-1.5 text-xs font-extrabold text-[#12436b] underline underline-offset-4"
                  >
                    Read complete BMDC RQE &amp; WDOMS legal guide →
                  </Link>
                </div>
                <MbbsCompactBmdcWidget />
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
