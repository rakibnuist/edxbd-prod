import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import Malaysia2027ContactLink from '@/components/campaigns/Malaysia2027ContactLink';
import Malaysia2027Experience from '@/components/campaigns/Malaysia2027Experience';
import { JsonLd } from '@/components/page/PageKit';
import StoryMarquee from '@/components/stories/StoryMarquee';
import type { StoryCardData } from '@/components/stories/StoryCard';
import {
  MALAYSIA_CAMPAIGN_FAQS,
  MALAYSIA_STANDARD_DISCLAIMER,
} from '@/data/malaysiaCampaign2027';
import { config } from '@/lib/config';
import { formatBangladeshPhone } from '@/lib/contact-format';
import { ogImage, pageMetadata } from '@/lib/seo';
import { getPublicTrustRecords } from '@/lib/trust-records';

export const revalidate = 1800;

const SITE = 'https://eduexpressint.com';
const PATH = '/malaysia-2027-intake';
const canonical = `${SITE}${PATH}`;

export const metadata = pageMetadata({
  title: 'Study in Malaysia 2027 Intake | Top MQA Unis, ClearCost & BDT 0 Fee | EduExpress',
  description:
    'Study in Malaysia from Bangladesh in 2027 with BDT 0 EduExpress consultancy fee. Get your personalized lowest-cost or top-ranked MQA shortlist & RM + BDT ClearCost Sheet.',
  path: PATH,
  locale: 'en_BD',
  image: ogImage('malaysia', 'Study in Malaysia 2027 Admissions — EduExpress International'),
  // Paid campaign landing page: keep organic SEO authority consolidated on /study-in-malaysia-from-bangladesh.
  noindex: true,
});

export default async function Malaysia2027IntakePage() {
  const trust = await getPublicTrustRecords().catch(() => null);
  const office = trust?.offices.find(item => item.isHeadOffice) ?? trust?.offices[0];
  const phonePrimary = office?.phonePrimary ?? config.contact.phone;
  const whatsappNumber = config.contact.whatsapp || phonePrimary;
  const cleanPhoneDigits = phonePrimary.replace(/\D/g, '');
  const cleanWaDigits = whatsappNumber.replace(/\D/g, '');
  const address =
    office?.address ??
    'Evergreen Latif, House 12/1, Road 4/A (Ground Floor), Dhanmondi, Dhaka 1209, Bangladesh';

  // Strictly Malaysia-only verified CMS stories (never borrow China testimonials)
  const malaysiaStories: StoryCardData[] = (trust?.testimonials ?? [])
    .filter(item => (item.country || '').toLowerCase().includes('malaysia') && item.content.trim().length > 0)
    .slice(0, 8)
    .map(item => ({
      id: item.id,
      name: item.displayName || item.studentName,
      quote: item.content,
      image: item.image || undefined,
      program: item.program || undefined,
      university: item.university || undefined,
      location: item.location || undefined,
      country: item.country || 'Malaysia',
      rating: item.rating ?? undefined,
    }));

  const whatsappHref = `https://wa.me/${cleanWaDigits}?text=${encodeURIComponent(
    'Hello EduExpress International, I would like a free Study in Malaysia (2027 Intake) MQA shortlist and RM + BDT ClearCost Sheet (BDT 0 consultancy).',
  )}`;

  const topFaqs = MALAYSIA_CAMPAIGN_FAQS.slice(0, 3);

  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${canonical}#webpage`,
        url: canonical,
        name: 'Study in Malaysia 2027 Admissions — EduExpress International',
        inLanguage: 'en-BD',
        isPartOf: { '@id': `${SITE}/#website` },
        publisher: { '@id': `${SITE}/#organization` },
      },
      {
        '@type': 'FAQPage',
        mainEntity: topFaqs.map(item => ({
          '@type': 'Question',
          name: item.question,
          acceptedAnswer: { '@type': 'Answer', text: item.answer },
        })),
      },
    ],
  };

  return (
    <div lang="en" className="min-h-screen bg-white pb-24 text-[#14212e] lg:pb-0">
      <JsonLd data={schema} />

      {/* Lean Standalone 2-Tier Campaign Header */}
      <header className="sticky top-0 z-40 shadow-[0_8px_28px_-18px_rgba(6,26,43,0.35)]">
        <div className="border-b border-white/10 bg-[#051624] px-4 text-xs text-white/85 sm:px-8">
          <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-x-5 gap-y-1.5 py-2">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="inline-flex items-center gap-1.5 font-bold text-[#fbbf24]">
                <ShieldCheck size={14} className="shrink-0" aria-hidden="true" />
                Study in Malaysia 2027 · BDT 0 Consultancy Desk
              </span>
              <span className="hidden items-center gap-1.5 text-white/75 md:inline-flex">
                <span aria-hidden="true" className="text-white/30">
                  •
                </span>
                <MapPin size={13} className="text-teal-300" aria-hidden="true" />
                Dhanmondi, Dhaka
              </span>
            </div>

            <div className="flex items-center gap-3.5 font-semibold">
              <Link href="/" className="inline-flex items-center gap-1 text-white/60 transition hover:text-white">
                <ArrowLeft size={13} aria-hidden="true" />
                Main Site
              </Link>
              <span aria-hidden="true" className="text-white/25">
                |
              </span>
              <Link
                href="/bn/study-in-malaysia-from-bangladesh"
                hrefLang="bn-BD"
                lang="bn"
                className="text-[#9fe870] underline underline-offset-4 hover:text-white"
              >
                বাংলায় পড়ুন
              </Link>
            </div>
          </div>
        </div>

        <div className="border-b border-slate-200 bg-white/95 px-4 backdrop-blur-md sm:px-8">
          <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-3 py-2.5 sm:py-3">
            <div className="flex min-w-0 items-center gap-3 sm:gap-5">
              <Link href="/" aria-label="EduExpress International home" className="shrink-0">
                <Image
                  src="/logo.png"
                  alt="EduExpress International"
                  width={196}
                  height={56}
                  className="h-7 w-auto sm:h-9"
                  priority
                />
              </Link>

              <nav
                aria-label="Malaysia campaign sections"
                className="hidden items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1 text-[13px] font-bold text-slate-600 xl:flex"
              >
                {[
                  ['#universities', 'Top Picks'],
                  ['#fee-policy', 'BDT 0 & EMGS'],
                  ['#faqs', 'FAQs'],
                ].map(([href, label]) => (
                  <a
                    key={href}
                    href={href}
                    className="whitespace-nowrap rounded-lg px-3 py-1.5 transition hover:bg-white hover:text-[#061c2e] hover:shadow-sm"
                  >
                    {label}
                  </a>
                ))}
              </nav>
            </div>

            <div className="flex items-center gap-2 sm:gap-2.5">
              <Malaysia2027ContactLink
                href={`tel:+${cleanPhoneDigits}`}
                kind="phone"
                className="hidden min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-[#061c2e] transition hover:bg-slate-50 md:inline-flex"
              >
                <Phone size={14} className="text-[#0b7a53]" aria-hidden="true" />
                {formatBangladeshPhone(phonePrimary)}
              </Malaysia2027ContactLink>

              <Malaysia2027ContactLink
                href={whatsappHref}
                kind="whatsapp"
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-green-200 bg-green-50 px-3 text-xs font-bold text-[#0b7a53] transition hover:bg-green-100 sm:px-3.5"
              >
                <MessageCircle size={15} className="text-[#0b7a53]" aria-hidden="true" />
                <span>WhatsApp</span>
              </Malaysia2027ContactLink>

              <a
                href="#malaysia-2027-assessment"
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#0b7a53] px-3.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#096845] sm:px-4"
              >
                <span>Free ClearCost</span>
                <ArrowRight size={14} aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </header>

      <main>
        {/* Band 1–3: Split Hero + 1-Tap Form → Fast Logo Carousel & Top Picks → BDT 0 Fee & Dhanmondi Office + EMGS */}
        <Malaysia2027Experience whatsappNumber={whatsappNumber} address={address} />

        {/* Optional Malaysia-Only Verified Stories (renders only if Malaysia CMS stories exist) */}
        {malaysiaStories.length > 0 && (
          <section className="overflow-hidden border-b border-slate-200 bg-white py-12">
            <div className="mx-auto max-w-[1200px] px-4 sm:px-8">
              <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-[#0b7a53]">
                Verified Malaysia Students
              </p>
              <h2 className="mt-1 font-display text-2xl font-black text-[#061c2e]">
                Real EduExpress Malaysia journeys.
              </h2>
            </div>
            <div className="mt-6">
              <StoryMarquee stories={malaysiaStories} />
            </div>
          </section>
        )}

        {/* Band 4: Lean 3-Question FAQ + Final Conversion CTA */}
        <section id="faqs" className="scroll-mt-24 bg-[#f8fafc] px-4 py-12 sm:px-8 lg:py-14">
          <div className="mx-auto max-w-[880px]">
            <h2 className="font-display text-2xl font-black text-[#061c2e] sm:text-3xl">
              Quick Answers Before You Apply
            </h2>

            <div className="mt-5 divide-y divide-slate-200 rounded-[14px] border border-slate-200 bg-white">
              {topFaqs.map(item => (
                <details key={item.question} className="group p-4 sm:p-5">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[14.5px] font-bold text-[#061c2e]">
                    <span>{item.question}</span>
                    <ChevronDown
                      size={17}
                      className="shrink-0 text-slate-500 transition-transform group-open:rotate-180"
                      aria-hidden="true"
                    />
                  </summary>
                  <p className="mt-2.5 text-sm leading-6 text-slate-600">{item.answer}</p>
                </details>
              ))}
            </div>

            {/* Final CTA Banner */}
            <div className="mt-8 rounded-[18px] bg-[#061c2e] p-6 text-center text-white shadow-lg sm:p-9">
              <p className="text-xs font-extrabold uppercase tracking-[0.15em] text-[#fbbf24]">
                BDT 0 Consultancy Fee · Written RM &amp; BDT ClearCost
              </p>
              <h3 className="mt-2 font-display text-2xl font-black sm:text-3xl">
                Get your personalized Malaysia shortlist in 1 working day.
              </h3>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                <a
                  href="#malaysia-2027-assessment"
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-[10px] bg-[#9fe870] px-6 text-sm font-black text-[#061c2e] shadow-md transition hover:bg-[#b8f28f]"
                >
                  Get My Free ClearCost Sheet
                  <ArrowRight size={16} aria-hidden="true" />
                </a>
                <Malaysia2027ContactLink
                  href={whatsappHref}
                  kind="whatsapp"
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-[10px] border border-white/25 bg-white/10 px-5 text-sm font-bold text-white transition hover:bg-white/20"
                >
                  <MessageCircle size={16} aria-hidden="true" />
                  WhatsApp Counselor
                </Malaysia2027ContactLink>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Clean Minimal Footer */}
      <footer className="border-t border-slate-200 bg-white px-4 py-8 text-xs leading-6 text-slate-600 sm:px-8">
        <div className="mx-auto max-w-[1200px] space-y-3">
          <p className="font-medium text-slate-700">{MALAYSIA_STANDARD_DISCLAIMER}</p>
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-3">
            <p>
              © {new Date().getFullYear()} EduExpress International · {address}
            </p>
            <div className="flex flex-wrap gap-4 font-semibold text-[#0f3a5c]">
              <Link href="/student-data-privacy" className="hover:underline">
                Privacy Policy
              </Link>
              <Link href="/fees-and-transparency" className="hover:underline">
                Fee Policy
              </Link>
              <Link href="/universities?country=Malaysia" className="hover:underline">
                All 60 Malaysia Unis
              </Link>
              <Link href="/study-in-malaysia-from-bangladesh" className="hover:underline">
                Full Malaysia Guide
              </Link>
              <Link href="/bn/study-in-malaysia-from-bangladesh" hrefLang="bn-BD" lang="bn" className="hover:underline">
                বাংলা গাইড
              </Link>
            </div>
          </div>
        </div>
      </footer>

      {/* Mobile Sticky Conversion Bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 px-3 py-2.5 shadow-[0_-8px_24px_rgba(6,26,43,0.12)] backdrop-blur-md lg:hidden">
        <div className="mx-auto grid max-w-md grid-cols-3 gap-2">
          <Malaysia2027ContactLink
            href={`tel:+${cleanPhoneDigits}`}
            kind="phone"
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[10px] border border-slate-300 bg-white text-xs font-bold text-[#061c2e]"
          >
            <Phone size={15} className="text-[#0b7a53]" aria-hidden="true" />
            Call
          </Malaysia2027ContactLink>
          <Malaysia2027ContactLink
            href={whatsappHref}
            kind="whatsapp"
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[10px] border border-green-200 bg-green-50 text-xs font-bold text-[#0b7a53]"
          >
            <MessageCircle size={15} className="text-[#0b7a53]" aria-hidden="true" />
            WhatsApp
          </Malaysia2027ContactLink>
          <a
            href="#malaysia-2027-assessment"
            className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-[10px] bg-[#0b7a53] px-2 text-xs font-extrabold text-white"
          >
            ClearCost
            <ArrowRight size={14} aria-hidden="true" />
          </a>
        </div>
      </div>
    </div>
  );
}
