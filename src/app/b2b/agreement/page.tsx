import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  FileSignature,
  Lock,
  MessageCircle,
  ShieldCheck,
} from 'lucide-react';
import { MOU_LEGAL_CLAUSES } from '@/lib/b2b-portal/agreement-pdf';
import { B2B_WHATSAPP_DIGITS, B2B_WHATSAPP_DISPLAY } from '@/lib/b2b-portal/constants';
import { ogImage, pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'B2B Partner Agreement (MOU) — Approved Partner Process | EduExpress',
  description:
    'How EduExpress International issues online B2B Cooperation & Non-Poaching Agreements: submit your partner application first; once approved by HQ, e-sign directly inside portal.eduexpressint.com.',
  path: '/b2b/agreement',
  image: ogImage('about', 'EduExpress International B2B Partner Agreement Process'),
});

const GATED_STEPS = [
  {
    num: '01',
    title: 'Complete the Partner Application Form',
    body: 'Submit your agency name, trade license, contact details, target destinations, and expected monthly student volume on our B2B onboarding form.',
  },
  {
    num: '02',
    title: 'HQ Vetting & Agreement Sent in Portal',
    body: 'Our Dhanmondi & China B2B desk reviews your profile within 1–2 working days. Once approved, we activate your portal.eduexpressint.com login and dispatch your tailored B2B Agreement directly inside your portal.',
  },
  {
    num: '03',
    title: 'E-Sign Online & Unlock Your Certificate',
    body: 'Sign in to portal.eduexpressint.com/agreement, draw or type your signature, download your stamped PDF copy, and receive your publicly verifiable Authorized Representative Certificate.',
  },
];

export default function B2BAgreementInfoPage() {
  const waHref = `https://wa.me/${B2B_WHATSAPP_DIGITS}?text=${encodeURIComponent(
    'Hello EduExpress B2B Desk, I would like to apply as a partner agency and receive our B2B Agreement through the portal.',
  )}`;

  return (
    <div className="bg-[#f8fafc]">
      {/* Header Band */}
      <section className="border-b border-petrol-800/30 bg-gradient-to-br from-[#071c2e] via-[#0b2b45] to-[#113d62] pb-14 pt-[96px] text-white sm:pt-[112px] lg:pt-[134px]">
        <div className="mx-auto max-w-[1100px] px-5 sm:px-6 lg:px-8">
          <nav aria-label="Breadcrumb" className="mb-5 flex flex-wrap items-center gap-1.5 text-xs font-semibold text-white/60">
            <Link href="/" className="hover:text-white">
              Home
            </Link>
            <ChevronRight size={13} className="text-white/35" aria-hidden="true" />
            <Link href="/b2b" className="hover:text-white">
              B2B Partner Desk
            </Link>
            <ChevronRight size={13} className="text-white/35" aria-hidden="true" />
            <span className="text-lime">Partner Agreement (MOU)</span>
          </nav>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.08] px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-lime">
            <Lock size={12} aria-hidden="true" />
            Issued After Partner Approval · Inside portal.eduexpressint.com
          </span>

          <h1 className="mt-4 max-w-3xl font-display text-3xl font-black leading-[1.06] tracking-[-0.025em] text-white sm:text-4xl lg:text-[44px]">
            Online B2B Agreements are sent directly{' '}
            <span className="text-lime">after agency approval.</span>
          </h1>

          <p className="mt-3.5 max-w-2xl text-sm leading-relaxed text-sky-100/85 sm:text-base">
            To protect partner quality and issue tailored written commercial terms, EduExpress International does not use open public self-signing. Complete the partner form first — once our HQ team approves your agency, your online agreement is sent straight to your B2B workspace inside{' '}
            <strong className="text-white">portal.eduexpressint.com</strong>.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link
              href="/b2b#b2b-inquiry"
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-lime px-6 text-sm font-extrabold text-petrol-900 shadow-sm transition hover:bg-lime-hover"
            >
              Complete Partner Application <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link
              href="https://portal.eduexpressint.com/login"
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-5 text-sm font-bold text-white backdrop-blur-sm transition hover:bg-white/20"
            >
              <FileSignature size={15} aria-hidden="true" /> Already Approved? Sign in to Portal
            </Link>
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#0b7a53] px-5 text-sm font-bold text-white shadow-sm transition hover:bg-[#096845]"
            >
              <MessageCircle size={15} aria-hidden="true" /> WhatsApp {B2B_WHATSAPP_DISPLAY}
            </a>
          </div>
        </div>
      </section>

      {/* 3-Step Approval & E-Signing Flow */}
      <section className="py-14 lg:py-16">
        <div className="mx-auto max-w-[1100px] space-y-12 px-5 sm:px-6 lg:px-8">
          <div className="grid gap-5 md:grid-cols-3">
            {GATED_STEPS.map((s) => (
              <div
                key={s.num}
                className="rounded-[22px] border border-slate-200 bg-white p-6 shadow-2xs"
              >
                <span className="inline-flex size-10 items-center justify-center rounded-xl bg-petrol-800 font-display text-sm font-black text-lime">
                  {s.num}
                </span>
                <h2 className="mt-4 font-display text-lg font-black text-petrol-900">
                  {s.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{s.body}</p>
              </div>
            ))}
          </div>

          {/* Read-Only Preview of Core Clauses */}
          <div className="rounded-[24px] border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-petrol-600">
                  17-Section Institutional MOU + Live Schedule A · Edition 2027.2
                </p>
                <h2 className="mt-1 font-display text-2xl font-black text-petrol-900">
                  What Your Approved B2B Agreement Covers
                </h2>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">
                <ShieldCheck size={14} aria-hidden="true" /> Handwritten Canvas E-Sign + PDF
              </span>
            </div>

            <div className="mt-6 grid gap-4 md:grid-cols-2">
              {MOU_LEGAL_CLAUSES.map((clause) => (
                <div
                  key={clause.title}
                  className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4"
                >
                  <p className="flex items-start gap-2 text-sm font-bold text-petrol-900">
                    <CheckCircle2
                      size={16}
                      className="mt-0.5 shrink-0 text-emerald-700"
                      aria-hidden="true"
                    />
                    <span>{clause.title}</span>
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">{clause.body}</p>
                </div>
              ))}
            </div>

            <div className="mt-7 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#071c2e] p-5 text-white">
              <div>
                <p className="font-display text-base font-black text-white">
                  Ready to start? Submit your partner application first.
                </p>
                <p className="mt-0.5 text-xs text-sky-100/80">
                  Vetting takes 1–2 working days. Approved agencies receive their portal login and digital MOU directly inside portal.eduexpressint.com.
                </p>
              </div>
              <Link
                href="/b2b#b2b-inquiry"
                className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl bg-[#fbbf24] px-5 text-xs font-extrabold text-[#3d2000] transition hover:brightness-105"
              >
                Go to Partner Application <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
