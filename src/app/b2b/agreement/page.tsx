import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronRight, FileSignature, Lock, MessageCircle, ShieldCheck } from 'lucide-react';
import OnlineAgreementSigner from '@/components/b2b/OnlineAgreementSigner';
import { B2B_WHATSAPP_DIGITS, B2B_WHATSAPP_DISPLAY } from '@/lib/b2b-portal/constants';
import { ogImage, pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Online B2B Partner Agreement (MOU) E-Signing | EduExpress',
  description:
    'Sign your official EduExpress International B2B Cooperation & Non-Poaching Agreement online with handwritten e-signature, instant timestamped PDF copy, and Partner Portal onboarding.',
  path: '/b2b/agreement',
  image: ogImage('about', 'EduExpress International Online B2B Partner Agreement Signing'),
});

export default function B2BOnlineAgreementPage() {
  const waHref = `https://wa.me/${B2B_WHATSAPP_DIGITS}?text=${encodeURIComponent(
    'Hello EduExpress B2B Desk, I would like assistance with signing our B2B Partner Agreement online.',
  )}`;

  return (
    <div className="bg-[#f8fafc]">
      {/* Compact Navy Header Band */}
      <section className="border-b border-petrol-800/30 bg-gradient-to-br from-[#071c2e] via-[#0b2b45] to-[#113d62] pb-12 pt-[96px] text-white sm:pt-[112px] lg:pt-[134px]">
        <div className="mx-auto max-w-[1200px] px-5 sm:px-6 lg:px-8">
          <nav aria-label="Breadcrumb" className="mb-5 flex flex-wrap items-center gap-1.5 text-xs font-semibold text-white/60">
            <Link href="/" className="hover:text-white">
              Home
            </Link>
            <ChevronRight size={13} className="text-white/35" aria-hidden="true" />
            <Link href="/b2b" className="hover:text-white">
              B2B Partner Desk
            </Link>
            <ChevronRight size={13} className="text-white/35" aria-hidden="true" />
            <span className="text-lime">Online Agreement Signing</span>
          </nav>

          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.08] px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-lime">
                <FileSignature size={13} aria-hidden="true" />
                Digital B2B MOU · Version 2027.1
              </span>
              <h1 className="mt-3 font-display text-3xl font-black leading-[1.06] tracking-[-0.025em] text-white sm:text-4xl lg:text-[44px]">
                Sign your B2B Partner Agreement{' '}
                <span className="text-lime">online in 2 minutes.</span>
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-sky-100/80 sm:text-base">
                Review EduExpress International&apos;s written non-poaching and dual-track commercial terms, sign using our handwritten signature pad, and download your timestamped executed MOU PDF immediately.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href="/portal/login"
                className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 text-xs font-bold text-white backdrop-blur-sm transition hover:bg-white/20"
              >
                <Lock size={14} aria-hidden="true" /> Already a partner? Portal Login
              </Link>
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-lime px-4 text-xs font-extrabold text-petrol-900 shadow-sm transition hover:bg-lime-hover"
              >
                <MessageCircle size={14} aria-hidden="true" /> WhatsApp {B2B_WHATSAPP_DISPLAY}
              </a>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/10 pt-4 text-xs font-semibold text-sky-100/80">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck size={14} className="text-lime" aria-hidden="true" /> Handwritten Canvas or Typed E-Signature
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck size={14} className="text-lime" aria-hidden="true" /> Instant Executed PDF Download
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck size={14} className="text-lime" aria-hidden="true" /> Verifiable Certificate Issued on HQ Approval
            </span>
          </div>
        </div>
      </section>

      {/* Main Signing Workspace */}
      <section className="py-12 lg:py-16">
        <div className="mx-auto max-w-[1200px] px-5 sm:px-6 lg:px-8">
          <OnlineAgreementSigner />
        </div>
      </section>
    </div>
  );
}
