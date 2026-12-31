import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpenCheck,
  ChevronDown,
  Globe2,
  Hospital,
  MapPin,
  MessageCircle,
  Phone,
  Scale,
  ShieldCheck,
  Stethoscope,
} from 'lucide-react';
import { MbbsVisaFirstAndOfficeBand } from '@/components/campaigns/MbbsBmdcAndStageExplorer';
import Mbbs2027ContactLink from '@/components/campaigns/Mbbs2027ContactLink';
import Mbbs2027Experience from '@/components/campaigns/Mbbs2027Experience';
import { JsonLd } from '@/components/page/PageKit';
import StoryMarquee from '@/components/stories/StoryMarquee';
import type { StoryCardData } from '@/components/stories/StoryCard';
import {
  MBBS_CAMPAIGN_FAQS,
  MBBS_CAMPAIGN_UNIVERSITIES,
  MBBS_STANDARD_DISCLAIMER,
} from '@/data/mbbsCampaign2027';
import { config } from '@/lib/config';
import { formatBangladeshPhone } from '@/lib/contact-format';
import { ogImage, pageMetadata } from '@/lib/seo';
import { getPublicTrustRecords } from '@/lib/trust-records';

export const revalidate = 1800;

const SITE = 'https://eduexpressint.com';
const PATH = '/china-mbbs-2027-intake';
const canonical = `${SITE}${PATH}`;

export const metadata = pageMetadata({
  title: 'MBBS in China September 2027 Intake | MOE-45 & ClearCost Assessment | EduExpress',
  description:
    'Wear the white coat — study 6-year English-medium MBBS at China’s 45 MOE public medical universities. Get your written ClearCost Sheet & BMDC check with zero EduExpress service fee before visa approval.',
  path: PATH,
  locale: 'en_BD',
  image: ogImage('china-guide', 'MBBS in China September 2027 Admissions — EduExpress International'),
  // Paid campaign landing page: keep organic SEO authority consolidated on /mbbs-in-china-bangladesh.
  noindex: true,
});

const RESOURCE_HUB_LINKS = [
  {
    icon: Stethoscope,
    title: 'Complete MBBS in China Guide',
    summary: 'Full syllabus, English teaching rules, clinical internship & university profiles.',
    href: '/mbbs-in-china-bangladesh',
    cta: 'Read EN Guide',
    secondaryHref: '/bn/mbbs-in-china-bangladesh',
    secondaryLabel: 'বাংলা গাইড',
  },
  {
    icon: Scale,
    title: 'BD Private Medical vs. China (45 MOE List)',
    summary: 'Interactive 45-university directory, MOHFW fee comparison & full BDT calculator.',
    href: '/bangladesh-vs-china-mbbs',
    cta: 'Open 45-Uni Directory',
  },
  {
    icon: ShieldCheck,
    title: 'BMDC RQE & Recognition Law',
    summary: 'Updated BMDC Act 2010 rules, WDOMS check & Dhaka RQE licensing steps.',
    href: '/bmdc-recognized-medical-colleges-abroad',
    cta: 'View BMDC Rules',
  },
  {
    icon: Award,
    title: 'China Medical Scholarships',
    summary: 'Year-1 freshman awards, provincial grants & realistic renewal conditions.',
    href: '/china-scholarships-bangladesh',
    cta: 'Explore Scholarships',
  },
  {
    icon: BookOpenCheck,
    title: 'CSCA & Admission Requirements',
    summary: 'Subject-wise CSCA prep (Math/Chemistry/Physics), IELTS/MOI & cscamaster.com.',
    href: '/china-admission-requirements',
    cta: 'See Requirements',
  },
  {
    icon: Globe2,
    title: 'Student Life & Halal Food in China',
    summary: 'Campus dorms, halal dining, safety & Bangladeshi communities across China.',
    href: '/life-in-china-bangladeshi-students',
    cta: 'Read Life Guide',
  },
];

export default async function ChinaMbbs2027IntakePage() {
  const trust = await getPublicTrustRecords().catch(() => null);
  const office = trust?.offices.find(item => item.isHeadOffice) ?? trust?.offices[0];
  const phonePrimary = office?.phonePrimary ?? config.contact.phone;
  const whatsappNumber = config.contact.whatsapp || phonePrimary;
  const cleanPhoneDigits = phonePrimary.replace(/\D/g, '');
  const cleanWaDigits = whatsappNumber.replace(/\D/g, '');
  const address =
    office?.address ??
    'Evergreen Latif, House 12/1, Road 4/A (Ground Floor), Dhanmondi, Dhaka 1209, Bangladesh';

  const chinaStories: StoryCardData[] = (trust?.testimonials ?? [])
    .filter(item => (item.country || '').toLowerCase().includes('china') && item.content.trim().length > 0)
    .slice(0, 10)
    .map(item => ({
      id: item.id,
      name: item.displayName || item.studentName,
      quote: item.content,
      image: item.image || undefined,
      program: item.program || undefined,
      university: item.university || undefined,
      location: item.location || undefined,
      country: item.country || 'China',
      rating: item.rating ?? undefined,
    }));

  const whatsappHref = `https://wa.me/${cleanWaDigits}?text=${encodeURIComponent(
    'Hello EduExpress International, I would like a free MBBS in China (September 2027) MOE-45 shortlist and ClearCost Sheet.',
  )}`;

  const topFaqs = MBBS_CAMPAIGN_FAQS.slice(0, 4);

  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${canonical}#webpage`,
        url: canonical,
        name: 'MBBS in China September 2027 Admissions — EduExpress International',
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
      {
        '@type': 'ItemList',
        name: 'Featured MOE-45 English MBBS Universities in China',
        numberOfItems: MBBS_CAMPAIGN_UNIVERSITIES.length,
        itemListElement: MBBS_CAMPAIGN_UNIVERSITIES.map((uni, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          item: {
            '@type': 'CollegeOrUniversity',
            name: uni.name,
            address: { '@type': 'PostalAddress', addressLocality: uni.city, addressCountry: 'CN' },
          },
        })),
      },
    ],
  };

  return (
    <div lang="en" className="min-h-screen bg-white pb-24 text-[#14212e] lg:pb-0">
      <JsonLd data={schema} />

      {/* Standalone 2-Tier Campaign Header */}
      <header className="sticky top-0 z-40 shadow-[0_8px_28px_-18px_rgba(6,26,43,0.35)]">
        <div className="border-b border-white/10 bg-[#041524] px-4 text-xs text-white/85 sm:px-8">
          <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-x-5 gap-y-1.5 py-2">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="inline-flex items-center gap-1.5 font-bold text-emerald-300">
                <Stethoscope size={14} className="shrink-0" aria-hidden="true" />
                MBBS in China · September 2027 Desk
              </span>
              <span className="hidden items-center gap-1.5 text-white/75 md:inline-flex">
                <span aria-hidden="true" className="text-white/30">
                  •
                </span>
                <MapPin size={13} className="text-emerald-300" aria-hidden="true" />
                Dhanmondi Head Office, Dhaka
              </span>
            </div>

            <div className="flex items-center gap-3.5 font-semibold">
              <Link href="/" className="inline-flex items-center gap-1 text-white/85 transition hover:text-emerald-300">
                <ArrowLeft size={13} aria-hidden="true" />
                Main Site
              </Link>
              <span aria-hidden="true" className="text-white/25">
                |
              </span>
              <Link
                href="/bn/mbbs-in-china-bangladesh"
                hrefLang="bn-BD"
                lang="bn"
                className="text-emerald-300 underline underline-offset-4 hover:text-white"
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
                aria-label="MBBS campaign sections"
                className="hidden items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1 text-[13px] font-bold text-slate-600 xl:flex"
              >
                {[
                  ['#universities', '45-Uni Matcher'],
                  ['#doctor-life', 'Doctor Life'],
                  ['#fee-policy', 'Visa-First'],
                  ['#guides', 'Full Guides'],
                  ['#faqs', 'FAQs'],
                ].map(([href, label]) => (
                  <a
                    key={href}
                    href={href}
                    className="whitespace-nowrap rounded-lg px-3 py-1.5 transition hover:bg-white hover:text-[#0b2b45] hover:shadow-sm"
                  >
                    {label}
                  </a>
                ))}
              </nav>
            </div>

            <div className="flex items-center gap-2 sm:gap-2.5">
              <Mbbs2027ContactLink
                href={`tel:+${cleanPhoneDigits}`}
                kind="phone"
                className="hidden min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-[#0b2b45] transition hover:bg-slate-50 md:inline-flex"
              >
                <Phone size={14} className="text-[#0b7a53]" aria-hidden="true" />
                {formatBangladeshPhone(phonePrimary)}
              </Mbbs2027ContactLink>

              <Mbbs2027ContactLink
                href={whatsappHref}
                kind="whatsapp"
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-green-200 bg-green-50 px-3 text-xs font-bold text-green-900 transition hover:bg-green-100 sm:px-3.5"
              >
                <MessageCircle size={15} className="text-[#0b7a53]" aria-hidden="true" />
                <span>WhatsApp</span>
              </Mbbs2027ContactLink>

              <a
                href="#mbbs-2027-assessment"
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
        {/* Band 1–3: White-Coat Hero + 1-Tap Form + 3-Tab Doctor Experience + Airy MOE-45 Cards + Compact Budget Estimator */}
        <Mbbs2027Experience whatsappNumber={whatsappNumber} />

        {/* Band 4A: Verified China Student Stories (Only Real CMS Testimonials) */}
        {chinaStories.length > 0 && (
          <section className="overflow-hidden border-b border-slate-200 bg-white py-14">
            <div className="mx-auto max-w-[1200px] px-4 sm:px-8">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-[#0b7a53]">
                    Real Bangladeshi Students in China
                  </p>
                  <h2 className="mt-1.5 font-display text-3xl font-black tracking-tight text-[#0b2b45]">
                    Verified EduExpress student journeys.
                  </h2>
                </div>
                <Link
                  href="/success-stories"
                  className="inline-flex items-center gap-1.5 text-sm font-bold text-[#12436b] hover:underline"
                >
                  All verified stories
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </div>
            </div>
            <div className="mt-7">
              <StoryMarquee stories={chinaStories} />
            </div>
          </section>
        )}

        {/* Band 4B: Compact Visa-First Protection Toggle + Real Dhanmondi Office Photos */}
        <MbbsVisaFirstAndOfficeBand address={address} />

        {/* Band 5: Deep-Dive EduExpress Resource Hub (Links Out Instead of Bloating the Page!) */}
        <section id="guides" className="scroll-mt-28 border-b border-slate-200 bg-[#f8fafc] px-4 py-14 sm:px-8 lg:py-16">
          <div className="mx-auto max-w-[1200px]">
            <div className="max-w-2xl">
              <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-[0.14em] text-[#0b7a53]">
                <Hospital size={14} aria-hidden="true" />
                Want Every Detail Before Deciding?
              </p>
              <h2 className="mt-1.5 font-display text-3xl font-black tracking-tight text-[#0b2b45]">
                Explore our full verified MBBS &amp; China guides.
              </h2>
            </div>

            <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {RESOURCE_HUB_LINKS.map(item => (
                <div
                  key={item.title}
                  className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 transition hover:-translate-y-0.5 hover:border-[#0b7a53]/40 hover:shadow-md"
                >
                  <span className="grid size-10 place-items-center rounded-xl bg-green-50 text-[#0b7a53]">
                    <item.icon size={19} aria-hidden="true" />
                  </span>
                  <h3 className="mt-3.5 text-[16px] font-extrabold text-[#0b2b45]">{item.title}</h3>
                  <p className="mt-1.5 text-xs leading-5 text-slate-600">{item.summary}</p>
                  <div className="mt-auto flex flex-wrap items-center gap-4 pt-4 text-xs font-extrabold">
                    <Link
                      href={item.href}
                      className="inline-flex items-center gap-1 text-[#0b7a53] hover:underline"
                    >
                      {item.cta}
                      <ArrowRight size={13} aria-hidden="true" />
                    </Link>
                    {item.secondaryHref && item.secondaryLabel && (
                      <Link
                        href={item.secondaryHref}
                        hrefLang="bn-BD"
                        lang="bn"
                        className="text-[#12436b] hover:underline"
                      >
                        {item.secondaryLabel} →
                      </Link>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Band 6: Compact 4-Question FAQ + Final White-Coat CTA */}
        <section id="faqs" className="scroll-mt-28 bg-white px-4 py-14 sm:px-8 lg:py-16">
          <div className="mx-auto max-w-[900px]">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-[#0b7a53]">Quick Answers</p>
                <h2 className="mt-1 font-display text-2xl font-black text-[#0b2b45] sm:text-3xl">
                  Common MBBS &amp; BMDC questions.
                </h2>
              </div>
              <Link
                href="/mbbs-in-china-bangladesh#mbbs-faq"
                className="text-xs font-bold text-[#12436b] underline underline-offset-4"
              >
                Read all FAQs →
              </Link>
            </div>

            <div className="mt-6 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
              {topFaqs.map(item => (
                <details key={item.question} className="group p-5">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[15px] font-bold text-[#0b2b45]">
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

            {/* Final Doctor-Vibe CTA */}
            <div className="relative mt-10 overflow-hidden rounded-3xl bg-[#051d2e] p-7 text-center text-white shadow-lg sm:p-10">
              <Image
                src="/images/campaigns/mbbs-2027/campus-study.webp"
                alt=""
                fill
                sizes="900px"
                aria-hidden="true"
                className="object-cover opacity-15"
              />
              <div className="relative">
                <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-emerald-300">
                  September 2027 · China MOE-45 Public Universities
                </p>
                <h3 className="mt-2 font-display text-2xl font-black sm:text-3xl">
                  Ready to take your first step toward the white coat?
                </h3>
                <p className="mx-auto mt-2.5 max-w-xl text-sm leading-6 text-white/80">
                  Get your personalized MOE-45 shortlist, BMDC eligibility check &amp; written ClearCost Sheet within 1 working day.
                </p>
                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  <a
                    href="#mbbs-2027-assessment"
                    className="inline-flex min-h-[50px] items-center gap-2 rounded-xl bg-[#0b7a53] px-7 text-sm font-extrabold text-white shadow-md transition hover:bg-[#096845]"
                  >
                    Get My Free ClearCost Sheet
                    <ArrowRight size={17} aria-hidden="true" />
                  </a>
                  <Mbbs2027ContactLink
                    href={whatsappHref}
                    kind="whatsapp"
                    className="inline-flex min-h-[50px] items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-6 text-sm font-bold text-white transition hover:bg-white/20"
                  >
                    <MessageCircle size={17} aria-hidden="true" />
                    WhatsApp Counselor
                  </Mbbs2027ContactLink>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Clean Campaign Footer */}
      <footer className="border-t border-slate-200 bg-slate-50 px-4 py-9 text-xs leading-6 text-slate-600 sm:px-8">
        <div className="mx-auto max-w-[1200px] space-y-3">
          <p className="font-medium text-slate-700">{MBBS_STANDARD_DISCLAIMER}</p>
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-3">
            <p>
              © {new Date().getFullYear()} EduExpress International · {address}
            </p>
            <div className="flex flex-wrap gap-4 font-semibold text-[#12436b]">
              <Link href="/student-data-privacy" className="hover:underline">
                Privacy Policy
              </Link>
              <Link href="/fees-and-transparency" className="hover:underline">
                Fees &amp; Transparency
              </Link>
              <Link href="/complaints-and-resolution" className="hover:underline">
                Complaints
              </Link>
              <Link href="/mbbs-in-china-bangladesh" className="hover:underline">
                Full MBBS Guide
              </Link>
            </div>
          </div>
        </div>
      </footer>

      {/* Mobile Sticky Conversion Bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 px-3 py-2.5 shadow-[0_-8px_24px_rgba(6,26,43,0.12)] backdrop-blur-md lg:hidden">
        <div className="mx-auto grid max-w-md grid-cols-3 gap-2">
          <Mbbs2027ContactLink
            href={`tel:+${cleanPhoneDigits}`}
            kind="phone"
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-[#0b2b45]"
          >
            <Phone size={15} className="text-[#0b7a53]" aria-hidden="true" />
            Call
          </Mbbs2027ContactLink>
          <Mbbs2027ContactLink
            href={whatsappHref}
            kind="whatsapp"
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-green-200 bg-green-50 text-xs font-bold text-green-900"
          >
            <MessageCircle size={15} className="text-[#0b7a53]" aria-hidden="true" />
            WhatsApp
          </Mbbs2027ContactLink>
          <a
            href="#mbbs-2027-assessment"
            className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl bg-[#0b7a53] px-2 text-xs font-extrabold text-white"
          >
            ClearCost
            <ArrowRight size={14} aria-hidden="true" />
          </a>
        </div>
      </div>
    </div>
  );
}
