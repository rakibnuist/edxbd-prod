import Image from 'next/image';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BookOpen,
  Check,
  Compass,
  ExternalLink,
  GraduationCap,
  Plane,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import AerospaceUniversityFinder from '@/components/china/AerospaceUniversityFinder';
import CscaMasterProOfferCard from '@/components/china/CscaMasterProOfferCard';
import { CtaBand, FaqBlock, JsonLd, PageHero, Section, TrustBar, kit } from '@/components/page/PageKit';
import {
  AEROSPACE_FAQS,
  AEROSPACE_GUIDE_CHECKED_AT,
  AEROSPACE_GUIDE_NEXT_REVIEW,
  AEROSPACE_OFFICIAL_SOURCES,
  AEROSPACE_UNIVERSITIES,
  CNY_TO_BDT_PLANNING_RATE,
  SPOTLIGHT_COMPARISON_ROWS,
  aerospaceApplyHref,
} from '@/data/chinaAerospaceGuide';
import { citationJsonLd, primaryImageOfPageSchema } from '@/lib/json-ld';
import { toSafeExternalUrl } from '@/lib/safe-url';
import { ogImage, pageMetadata } from '@/lib/seo';

export const revalidate = 3600;

const SITE = 'https://eduexpressint.com';
const PATH = '/aeronautical-aerospace-engineering-in-china';
const canonical = `${SITE}${PATH}`;

const heroImage = {
  url: '/images/real/china_campus/nanjing_university_campus.webp',
  width: 1600,
  height: 1200,
  alt: 'Chinese public university campus in Nanjing, home to Nanjing University of Aeronautics and Astronautics (NUAA)',
};

const visaFirstTerms =
  'No file opening charge. No EduExpress service fee before China visa approval. Any university, embassy, medical, translation, courier, deposit or other third-party fee required earlier must be itemized in writing before the student proceeds.';

const contents: [string, string][] = [
  ['9 Universities', 'aerospace-universities'],
  ['NUAA vs Beihang vs SAU', 'spotlight-comparison'],
  ['Scholarships', 'aerospace-scholarships'],
  ['Entry, CSCA & Docs', 'aerospace-eligibility'],
  ['Total Cost (CNY/BDT)', 'aerospace-cost'],
  ['Curriculum & Careers', 'aerospace-curriculum'],
  ['Fit & Risks', 'aerospace-fit-risks'],
  ['Official Sources', 'aerospace-sources'],
  ['FAQs', 'aerospace-faq'],
];

const documents = [
  'Valid passport bio page (minimum 18 months validity recommended)',
  'SSC & HSC (or O/A-Level) certificates and complete mark sheets',
  'English proficiency (IELTS, Duolingo, EFSET, or university-accepted MOI)',
  'CSCA score report where required (Mathematics & Physics in English)',
  'Study plan / personal statement (plus research proposal for Master/PhD)',
  'Two academic recommendation letters (mandatory for Master/PhD; helpful for scholarships)',
  'Supervisor Acceptance Letter (mandatory for NUAA Master/PhD; strongly advised for Beihang/NPU)',
  'Foreigner Physical Examination Form, Police Clearance Certificate & bank sponsorship statement',
];

const related = [
  {
    title: 'Study in China from Bangladesh',
    body: 'Full decision hub: degrees, recognition, scholarships, intakes, visa and China package terms.',
    href: '/study-in-china-from-bangladesh',
  },
  {
    title: 'Study Engineering & Robotics in China (2027 Guide)',
    body: 'Deep dive into Mechanical, Automation, Robotics, Civil & Washington Accord accreditation.',
    href: '/updates/study-engineering-in-china-bangladesh',
  },
  {
    title: 'NUAA 0.5+4 International Foundation Guide',
    body: 'Spring 2027 pathway at NUAA with CSCA preparation and progression to Aeronautical Engineering.',
    href: '/updates/nuaa-international-foundation-program-guide-2027',
  },
  {
    title: 'China Scholarships (CSC 306 List)',
    body: 'CSC Type A/B, provincial awards, eligibility conditions, and annual GPA renewal rules.',
    href: '/china-scholarships-bangladesh',
  },
  {
    title: 'China Admission Requirements & CSCA',
    body: 'HSC/A-Level conversion, CSCA exam subjects, English rules, and document attestation.',
    href: '/china-admission-requirements',
  },
  {
    title: 'Cost of Studying in China (BDT)',
    body: 'Itemized tuition, dormitory, insurance, food, visa, and flight planning from Dhaka.',
    href: '/study-in-china-cost-bangladesh',
  },
  {
    title: 'China Student Visa (X1 / X2)',
    body: 'Current embassy checklist, JW201/JW202 processing, bank solvency, and visa timelines.',
    href: '/china-student-visa-bangladesh',
  },
  {
    title: 'China Visa-First Payment Policy',
    body: 'Exact BDT 200,000 China package inclusions, Option A/B security terms, and third-party items.',
    href: '/china-visa-first-policy',
  },
];

export const metadata = pageMetadata({
  title: 'Aerospace & Aeronautical Engineering in China | EduExpress',
  description:
    'Compare NUAA, Beihang, Shenyang Aerospace, NPU & 5 more Chinese aerospace universities: English tuition in CNY/BDT, CSC scholarships, CSCA & visa-first terms.',
  path: PATH,
  image: ogImage('china-guide', heroImage.alt),
  type: 'article',
  locale: 'en_BD',
});

export default function AeronauticalAerospaceEngineeringChinaPage() {
  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': ['WebPage', 'Article'],
        '@id': `${canonical}#webpage`,
        url: canonical,
        headline: 'Study Aeronautical & Aerospace Engineering in China: NUAA, Beihang, SAU & Top Universities',
        name: 'Study Aeronautical & Aerospace Engineering in China',
        description:
          'Evidence-first 2027 guide for Bangladeshi students comparing NUAA, Beihang University, Shenyang Aerospace University, NPU, BIT, HIT, Nanchang Hangkong, CAUC, and CTGU for Aeronautical & Aerospace Engineering in China.',
        image: `${SITE}/og/china-guide.jpg`,
        primaryImageOfPage: primaryImageOfPageSchema('/og/china-guide.jpg'),
        inLanguage: 'en-BD',
        mainEntityOfPage: canonical,
        datePublished: `${AEROSPACE_GUIDE_CHECKED_AT}T00:00:00Z`,
        dateModified: `${AEROSPACE_GUIDE_CHECKED_AT}T00:00:00Z`,
        author: {
          '@type': 'Person',
          name: 'Abdullah Al Rakib',
          url: `${SITE}/author/abdullah-al-rakib`,
          jobTitle: 'Founder & CEO, EduExpress International',
        },
        reviewedBy: {
          '@type': 'Person',
          name: 'Sakib Al Jubaer',
          jobTitle: 'Managing Director, EduExpress International',
        },
        isPartOf: { '@id': `${SITE}/#website` },
        publisher: { '@id': `${SITE}/#organization` },
        breadcrumb: { '@id': `${canonical}#breadcrumb` },
        ...citationJsonLd(AEROSPACE_OFFICIAL_SOURCES),
      },
      {
        '@type': 'ItemList',
        name: 'Chinese universities for Aeronautical and Aerospace Engineering',
        itemListElement: AEROSPACE_UNIVERSITIES.map((item, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: item.name,
          url: `${canonical}#aero-${item.id}`,
        })),
      },
    ],
  };

  return (
    <article lang="en">
      <JsonLd data={schema} />

      <PageHero
        path={PATH}
        trail={[
          { name: 'Study in China', path: '/study-in-china-from-bangladesh' },
          { name: 'Aeronautical & Aerospace Engineering' },
        ]}
        eyebrow="China Engineering & Aviation Route · 2027 Intake"
        title="Study Aeronautical & Aerospace Engineering in China."
        lead="Compare NUAA, Beihang University, Shenyang Aerospace University, and six more MoE-recognized Chinese aerospace institutions—with verified English-taught tuition in CNY and BDT, CSC & provincial scholarships, CSCA rules, and written costs before you commit."
        reviewed="December 2026"
        actions={
          <>
            <Link href={aerospaceApplyHref()} className="ed-btn ed-btn-signal min-h-[52px] px-7">
              Get my aerospace shortlist <ArrowRight size={18} aria-hidden="true" />
            </Link>
            <a href="#aerospace-universities" className="ed-btn ed-btn-outline min-h-[52px] px-7">
              Compare all 9 universities
            </a>
            <a href="#spotlight-comparison" className="ed-btn ed-btn-outline min-h-[52px] px-7">
              NUAA vs Beihang vs SAU
            </a>
          </>
        }
        aside={
          <figure className="overflow-hidden rounded-3xl bg-white">
            <div className="relative aspect-[4/3]">
              <Image
                src={heroImage.url}
                alt={heroImage.alt}
                fill
                priority
                sizes="(max-width:1024px) 100vw, 480px"
                className="object-cover"
              />
              <figcaption className="absolute bottom-4 left-4 rounded-full bg-white px-4 py-1.5 text-[14px] font-semibold text-petrol-800">
                Nanjing &amp; China’s aerospace hubs
              </figcaption>
            </div>
            <dl className="grid grid-cols-3 divide-x divide-canvas-soft p-5 text-center">
              {[
                ['Universities', '9 verified'],
                ['Bachelor tuition', 'CNY 14k–30.6k'],
                ['Duration', '4 yrs B.Eng'],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-[13.5px] text-ink-soft">{label}</dt>
                  <dd className="mt-1 font-display text-[20px] font-black text-petrol-800 sm:text-[22px]">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
          </figure>
        }
      />

      <TrustBar universities={9} />

      <section aria-label="Direct summary and page navigation" className="border-b border-canvas-soft bg-white py-8">
        <div className={`${kit.wrap} grid gap-6 lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:gap-12`}>
          <div className="space-y-2.5">
            <p className={kit.body}>
              <strong className="text-petrol-800">The direct answer for Bangladeshi families:</strong>{' '}
              China is one of the few destinations where HSC Science students can study full English-taught{' '}
              <strong>Aeronautical Engineering</strong>, <strong>Aircraft Design</strong>, or{' '}
              <strong>Aerospace Engineering</strong> at state-funded aviation universities—led by{' '}
              <strong>NUAA (Nanjing)</strong>, <strong>Beihang University (Beijing)</strong>, and{' '}
              <strong>Shenyang Aerospace University (SAU)</strong>, alongside{' '}
              <strong>NPU (Xi’an)</strong>, <strong>BIT</strong>, <strong>HIT</strong>,{' '}
              <strong>Nanchang Hangkong</strong>, <strong>CAUC</strong>, and <strong>CTGU</strong>—at
              published tuition of <strong>CNY 14,000–30,600/year</strong> (approx. BDT 2.38–5.20 Lakh/year
              before scholarships), with CAST Washington Accord alignment and zero EduExpress service fee
              before China visa approval.
            </p>
            <p className="text-[14px] text-ink-soft">
              Written by{' '}
              <Link href="/author/abdullah-al-rakib" className="font-semibold text-petrol-800 underline-offset-4 hover:underline">
                Abdullah Al Rakib
              </Link>{' '}
              · Reviewed by <strong className="text-petrol-800">Sakib Al Jubaer</strong> · Last verified{' '}
              <time dateTime={AEROSPACE_GUIDE_CHECKED_AT}>3 December 2026</time> · Next review{' '}
              {AEROSPACE_GUIDE_NEXT_REVIEW}
            </p>
          </div>
          <nav aria-label="On this page" className="flex flex-wrap gap-2">
            {contents.map(([label, id]) => (
              <a
                key={id}
                href={`#${id}`}
                className="inline-flex min-h-[44px] items-center rounded-full bg-canvas-soft px-4 text-[14.5px] font-semibold text-petrol-800 transition-colors hover:bg-lime-pale"
              >
                {label}
              </a>
            ))}
          </nav>
        </div>
      </section>

      <Section
        id="aerospace-universities"
        title="Compare 9 verified Chinese aerospace & aeronautical universities."
        intro="Start with the spotlight trio—NUAA, Beihang University, and Shenyang Aerospace University—then compare six additional verified aerospace, robotics, and civil-aviation universities from our China directory."
        action={
          <Link href="/universities?country=China&search=aero" className="ed-btn ed-btn-outline min-h-[48px] px-6">
            Full China directory <ArrowRight size={16} aria-hidden="true" />
          </Link>
        }
      >
        <AerospaceUniversityFinder universities={AEROSPACE_UNIVERSITIES} />
      </Section>

      <Section
        id="spotlight-comparison"
        tone="sage"
        title="NUAA vs. Beihang vs. Shenyang Aerospace University."
        intro="Choosing between China’s three best-known aerospace destinations comes down to your HSC Physics/Math strength, city preference, postgraduate ambition, and annual family budget."
        action={
          <Link href={aerospaceApplyHref()} className="ed-btn ed-btn-signal min-h-[48px] px-6">
            Compare my eligibility <ArrowRight size={16} aria-hidden="true" />
          </Link>
        }
      >
        <div className="overflow-x-auto rounded-3xl border border-canvas-soft bg-white">
          <table className="w-full min-w-[680px] border-collapse text-left text-[15px] leading-6">
            <caption className="sr-only">
              Side-by-side comparison of NUAA, Beihang University, and Shenyang Aerospace University
            </caption>
            <thead className="bg-petrol-800 text-white">
              <tr>
                <th scope="col" className="px-5 py-4 font-semibold">Criterion</th>
                <th scope="col" className="px-5 py-4 font-semibold text-lime">
                  NUAA (Nanjing)
                </th>
                <th scope="col" className="px-5 py-4 font-semibold text-lime">
                  Beihang University (Beijing)
                </th>
                <th scope="col" className="px-5 py-4 font-semibold text-lime">
                  Shenyang Aerospace (SAU)
                </th>
              </tr>
            </thead>
            <tbody>
              {SPOTLIGHT_COMPARISON_ROWS.map((row) => (
                <tr key={row.criterion} className="border-t border-canvas-soft">
                  <th scope="row" className="min-w-[160px] bg-canvas-soft/60 px-5 py-4 align-top font-semibold text-petrol-800">
                    {row.criterion}
                  </th>
                  <td className="px-5 py-4 align-top text-ink-soft">{row.nuaa}</td>
                  <td className="px-5 py-4 align-top text-ink-soft">{row.beihang}</td>
                  <td className="px-5 py-4 align-top text-ink-soft">{row.sau}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div data-anim="stagger" className="mt-6 grid gap-4 md:grid-cols-3">
          <div className={kit.card}>
            <p className="text-[13.5px] font-bold uppercase tracking-wide text-lime-deep">Also consider · Project 985</p>
            <h3 className={`mt-2 ${kit.h3}`}>NPU, BIT &amp; HIT</h3>
            <p className={`mt-2 ${kit.body}`}>
              Want Project 985 research depth outside Beijing or an explicit split between{' '}
              <strong>Aeronautics</strong> and <strong>Astronautics</strong>?{' '}
              <a href="#aero-npu" className="font-semibold text-petrol-800 underline">
                Northwestern Polytechnical University (Xi’an)
              </a>
              ,{' '}
              <a href="#aero-bit" className="font-semibold text-petrol-800 underline">
                Beijing Institute of Technology
              </a>
              , and{' '}
              <a href="#aero-hit" className="font-semibold text-petrol-800 underline">
                Harbin Institute of Technology
              </a>{' '}
              pair elite labs with CSC &amp; President awards.
            </p>
          </div>
          <div className={kit.card}>
            <p className="text-[13.5px] font-bold uppercase tracking-wide text-lime-deep">Also consider · Value Specialist</p>
            <h3 className={`mt-2 ${kit.h3}`}>Nanchang Hangkong &amp; CTGU</h3>
            <p className={`mt-2 ${kit.body}`}>
              Looking for lower base tuition alongside Shenyang Aerospace?{' '}
              <a href="#aero-nchu" className="font-semibold text-petrol-800 underline">
                Nanchang Hangkong University
              </a>{' '}
              (CNY 14,000/yr Bachelor, CSC 10406) and{' '}
              <a href="#aero-ctgu" className="font-semibold text-petrol-800 underline">
                China Three Gorges University
              </a>{' '}
              offer accessible English aeronautical routes in lower-cost cities.
            </p>
          </div>
          <div className={kit.cardLime}>
            <p className="text-[13.5px] font-bold uppercase tracking-wide text-lime-deep">Also consider · Civil Aviation</p>
            <h3 className={`mt-2 ${kit.h3}`}>Civil Aviation University of China</h3>
            <p className={`mt-2 ${kit.body}`}>
              More interested in <strong>Air Traffic Control, Airline Management, or Aviation Communications</strong>{' '}
              than aircraft structural design?{' '}
              <a href="#aero-cauc" className="font-semibold text-petrol-800 underline">
                CAUC (Tianjin)
              </a>{' '}
              operates under China’s civil aviation authority with a 0.5+4 Foundation and Type A/B/C awards.
            </p>
          </div>
        </div>
      </Section>

      <Section
        id="aerospace-scholarships"
        title="Scholarships for aerospace engineering in China."
        intro="Treat scholarships as an affordability boost assessed after academic fit—never as a guaranteed entitlement. Always verify what is covered, what stays payable, and the annual GPA renewal rule."
        action={
          <Link href="/china-scholarships-bangladesh" className="ed-btn ed-btn-outline min-h-[48px] px-6">
            Full China scholarship guide <ArrowRight size={16} aria-hidden="true" />
          </Link>
        }
      >
        <div data-anim="stagger" className="grid gap-4 md:grid-cols-3">
          <div className={kit.cardSage}>
            <span className={kit.iconLime}>
              <Award size={22} aria-hidden="true" />
            </span>
            <h3 className={`mt-4 ${kit.h3}`}>CSC Scholarship (Type A &amp; B)</h3>
            <p className={`mt-2 ${kit.body}`}>
              <strong>Covered:</strong> 100% tuition waiver, campus dorm (or subsidy), CNY 800/yr medical
              insurance, and monthly stipend (CNY 2,500 UG / CNY 3,000 Master / CNY 3,500 PhD).
            </p>
            <p className="mt-3 text-[14.5px] leading-6 text-ink-soft">
              <strong>Remains payable:</strong> Application fees (where charged), passport/attestation,
              visa/medical in Bangladesh, airfare, and initial arrival setup. Strongest odds at{' '}
              <strong>Master’s &amp; PhD</strong> via Beihang (10006), BIT (10007), SAU (10143),
              NCHU (10406), NUAA, NPU, and HIT.
            </p>
          </div>

          <div className={kit.cardSage}>
            <span className={kit.iconLime}>
              <GraduationCap size={22} aria-hidden="true" />
            </span>
            <h3 className={`mt-4 ${kit.h3}`}>Provincial &amp; City Awards</h3>
            <p className={`mt-2 ${kit.body}`}>
              <strong>Examples:</strong> Beijing Government Scholarship (Beihang &amp; BIT, partial–100%
              tuition), Jiangsu Jasmine Scholarship (NUAA), Liaoning Provincial Award (SAU), Xi’an Belt
              &amp; Road Scholarship (NPU), Jiangxi Provincial Award (NCHU, CNY 20,000–25,000/yr), and
              Tianjin Municipal Award (CAUC).
            </p>
            <p className="mt-3 text-[14.5px] leading-6 text-ink-soft">
              <strong>Important:</strong> Most provincial awards cover tuition only (not dorm or monthly
              food) and require annual academic review.
            </p>
          </div>

          <div className={kit.cardLime}>
            <span className={kit.icon}>
              <Plane size={22} aria-hidden="true" />
            </span>
            <h3 className={`mt-4 ${kit.h3}`}>University Merit &amp; Foundation Awards</h3>
            <p className={`mt-2 ${kit.body}`}>
              <strong>Examples:</strong> NUAA Fly-High Postgraduate &amp; Year 2+ Academic Scholarships
              (up to CNY 20,000/yr), NPU President Scholarship (1st–3rd Prize), and CAUC Year 2–4 Type
              A/B/C awards (top 20% free tuition + dorm + CNY 1,400/mo stipend).
            </p>
            <p className="mt-3 text-[14.5px] leading-6 text-ink-soft">
              <strong>Strategy:</strong> Plan your family budget so you can afford Year 1 safely even if
              merit tiers adjust after registration.
            </p>
          </div>
        </div>
      </Section>

      <Section
        id="aerospace-eligibility"
        tone="sage"
        title="Admission requirements, CSCA & documents for Bangladeshi students."
      >
        <div className="grid gap-10 lg:grid-cols-2 lg:gap-14">
          <div>
            <p className={kit.lead}>
              Aeronautical and aerospace faculties are mathematics- and physics-intensive. Universities
              assess your HSC / A-Level Science grades, age (typically 18–25 for Bachelor’s), English
              evidence, and—for many undergraduate tracks—your CSCA score.
            </p>
            <div data-anim="stagger" className="mt-6 grid gap-4">
              <div className={kit.card}>
                <h3 className={kit.h3}>Academic benchmarks (HSC / A-Level / B.Sc.)</h3>
                <p className={`mt-2 ${kit.body}`}>
                  <strong>Bachelor’s:</strong> HSC Science with Physics and Higher Mathematics. Specialist
                  universities (SAU, NCHU, CAUC, CTGU) typically consider strong GPA 4.0–4.5+ profiles;
                  elite Project 985/211 universities (Beihang, NPU, BIT, HIT, NUAA) expect 75%+ minimum and
                  favour GPA 4.5–5.0 or strong A-Level STEM grades.
                </p>
                <p className={`mt-2 ${kit.body}`}>
                  <strong>Master’s &amp; PhD:</strong> Relevant B.Sc./M.Sc. in Aerospace, Mechanical,
                  Mechatronics, EEE, or Physics, plus a focused research proposal.{' '}
                  <strong>NUAA mandates a signed Supervisor Acceptance Letter</strong> before filing.
                </p>
              </div>
              <div className={kit.card}>
                <h3 className={kit.h3}>CSCA exam &amp; 0.5+4 Foundation bridges</h3>
                <p className={`mt-2 ${kit.body}`}>
                  CSC undergraduate routes and universities like <strong>NUAA</strong> and{' '}
                  <strong>NPU</strong> require the China Scholastic Competency Assessment (CSCA—typically
                  Mathematics &amp; Physics in English for engineering). If you want structured preparation
                  before September degree entry, <strong>NUAA’s 0.5+4 International Foundation</strong>{' '}
                  (CNY 8,400/semester, March start) and <strong>CAUC’s 0.5+4 Foundation</strong>{' '}
                  (CNY 7,500/semester) combine STEM/CSCA preparation with direct bachelor progression.
                </p>
                <Link
                  href="/china-admission-requirements#guide-3-understand-csca-and-language-proof"
                  className={`mt-3 ${kit.link}`}
                >
                  Read the CSCA &amp; English proof guide <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </div>
              <div className={kit.card}>
                <h3 className={kit.h3}>English proof (IELTS, Duolingo or MOI)</h3>
                <p className={`mt-2 ${kit.body}`}>
                  Requirements differ strictly by university: NPU specifies IELTS 6.0 / DET 115; NUAA lists
                  IELTS 5.5 / DET 95 / EFSET or accepted MOI; several universities accept an English-medium
                  certificate plus an online interview. Never assume universal IELTS exemption—confirm your
                  target university’s current intake notice first.
                </p>
                <Link href="/study-in-china-without-ielts" className={`mt-3 ${kit.link}`}>
                  Explore MOI &amp; no-IELTS rules <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>

          <aside className={`${kit.card} border border-petrol-800/15 self-start`}>
            <h3 className={kit.h3}>Your aerospace application file</h3>
            <p className={`mt-2 ${kit.body}`}>
              Prepare clean scans early so you hit Batch 1/2 deadlines (especially November–February for
              CSC Type B and February–May for September degree intakes).
            </p>
            <ul className="mt-5 space-y-3">
              {documents.map((item) => (
                <li key={item} className="flex items-start gap-3 text-[15.5px] leading-6 text-ink-soft">
                  <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-lime text-petrol-800">
                    <Check size={13} strokeWidth={3} aria-hidden="true" />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
            <p className="mt-5 border-t border-canvas-soft pt-4 text-[14.5px] leading-6 text-ink-soft">
              EduExpress provides written document verification and an Application Record &amp; Proof Pack
              for every submission.
            </p>
            <Link
              href={aerospaceApplyHref()}
              className="ed-btn ed-btn-signal mt-5 min-h-[50px] px-6"
            >
              Have my documents reviewed <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </aside>
        </div>

        <div className="mt-8">
          <CscaMasterProOfferCard assessmentHref={aerospaceApplyHref()} compact />
        </div>
      </Section>

      <Section
        id="aerospace-cost"
        title="Transparent total cost: university charges vs. EduExpress fee."
        intro={`We separate every CNY university charge from third-party visa/travel costs and EduExpress’s BDT service package. Planning estimates below use 1 CNY ≈ ${CNY_TO_BDT_PLANNING_RATE} BDT (confirm actual bank remittance rates when paying).`}
      >
        <div className="grid gap-8 lg:grid-cols-2 lg:gap-10">
          <div className={kit.cardSage}>
            <h3 className={kit.h3}>Sample annual university budget (before scholarship)</h3>
            <div className="mt-4 overflow-x-auto rounded-2xl border border-canvas-soft bg-white">
              <table className="w-full min-w-[420px] border-collapse text-left text-[14.5px] leading-6">
                <caption className="sr-only">Annual China aerospace university budget comparison</caption>
                <thead className="bg-canvas-soft">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold text-petrol-800">Cost Item</th>
                    <th scope="col" className="px-4 py-3 font-semibold text-petrol-800">SAU (Shenyang)</th>
                    <th scope="col" className="px-4 py-3 font-semibold text-petrol-800">NUAA (Nanjing)</th>
                    <th scope="col" className="px-4 py-3 font-semibold text-petrol-800">Beihang (Beijing)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-t border-canvas-soft">
                    <th scope="row" className="px-4 py-3 font-semibold text-petrol-800">English Bachelor Tuition</th>
                    <td className="px-4 py-3 text-ink-soft">CNY 18,000</td>
                    <td className="px-4 py-3 text-ink-soft">CNY 23,900</td>
                    <td className="px-4 py-3 text-ink-soft">CNY 30,000</td>
                  </tr>
                  <tr className="border-t border-canvas-soft">
                    <th scope="row" className="px-4 py-3 font-semibold text-petrol-800">Campus Dorm (est./yr)</th>
                    <td className="px-4 py-3 text-ink-soft">CNY 4,000–6,000</td>
                    <td className="px-4 py-3 text-ink-soft">CNY 4,000–8,000</td>
                    <td className="px-4 py-3 text-ink-soft">CNY 6,000–12,000</td>
                  </tr>
                  <tr className="border-t border-canvas-soft">
                    <th scope="row" className="px-4 py-3 font-semibold text-petrol-800">Medical Insurance</th>
                    <td className="px-4 py-3 text-ink-soft">CNY 800</td>
                    <td className="px-4 py-3 text-ink-soft">CNY 800</td>
                    <td className="px-4 py-3 text-ink-soft">CNY 800</td>
                  </tr>
                  <tr className="border-t border-canvas-soft">
                    <th scope="row" className="px-4 py-3 font-semibold text-petrol-800">Food &amp; Living (10–12 mo)</th>
                    <td className="px-4 py-3 text-ink-soft">CNY 14,400–21,600</td>
                    <td className="px-4 py-3 text-ink-soft">CNY 18,000–26,400</td>
                    <td className="px-4 py-3 text-ink-soft">CNY 26,400–38,400</td>
                  </tr>
                  <tr className="border-t border-petrol-800/20 bg-lime-pale/60">
                    <th scope="row" className="px-4 py-3 font-bold text-petrol-800">Est. Annual Total (BDT)</th>
                    <td className="px-4 py-3 font-bold text-petrol-800">~BDT 6.3–7.9L</td>
                    <td className="px-4 py-3 font-bold text-petrol-800">~BDT 7.9–10.0L</td>
                    <td className="px-4 py-3 font-bold text-petrol-800">~BDT 10.7–13.8L</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="mt-4 text-[14.5px] leading-6 text-ink-soft">
              Figures above are self-funded baselines paid directly to the university or spent locally in
              China; confirmed CSC, provincial, or university scholarships reduce tuition and/or dorm
              costs accordingly.
            </p>
            <div className="mt-4 flex flex-wrap gap-4">
              <Link href="/study-in-china-cost-bangladesh" className={kit.link}>
                Full China cost guide <ArrowRight size={15} aria-hidden="true" />
              </Link>
              <Link href="/compare-costs" className={kit.link}>
                Compare 3 programs side by side <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className={`${kit.cardLime} self-start`}>
            <h3 className={kit.h3}>EduExpress China Package &amp; Visa-First Policy</h3>
            <p className="mt-2 font-display text-[32px] font-black leading-none text-petrol-800">
              BDT 200,000{' '}
              <span className="font-sans text-[15px] font-semibold text-lime-deep">
                · 100% after China visa approval
              </span>
            </p>
            <p className="mt-3 text-[15px] leading-6 text-petrol-800 font-medium">{visaFirstTerms}</p>
            <dl className="mt-4 divide-y divide-white text-[15px]">
              <div className="py-3">
                <dt className="font-semibold text-petrol-800">Included in the BDT 200,000 package</dt>
                <dd className="mt-1 text-ink-soft">
                  Shortlisting &amp; admission processing, visa filing support, Bangladesh medical checkup,
                  pre-departure briefing, one-way Dhaka–China air ticket, and airport pickup on arrival.
                </dd>
              </div>
              <div className="py-3">
                <dt className="font-semibold text-petrol-800">Paid separately by student (itemized in writing)</dt>
                <dd className="mt-1 text-ink-soft">
                  University application/seat fees (where charged by the university), document
                  translation/notarization/courier, and arrival dormitory/insurance/residence permit in China.
                </dd>
              </div>
              <div className="py-3">
                <dt className="font-semibold text-petrol-800">Payment protection options</dt>
                <dd className="mt-1 text-ink-soft">
                  <strong>Option A:</strong> BDT 0 upfront deposit (original academic certificates &amp;
                  passport held under documented receipt until visa issuance). <strong>Option B:</strong>{' '}
                  Keep your original documents with a BDT 15,000 refundable/deductible security deposit,
                  credited toward the BDT 200,000 package after visa approval.
                </dd>
              </div>
            </dl>
            <div className="mt-4 flex flex-wrap gap-3">
              <Link href={aerospaceApplyHref()} className="ed-btn ed-btn-signal min-h-[48px] px-6">
                Request my ClearCost Sheet <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <Link href="/china-visa-first-policy" className="ed-btn ed-btn-outline min-h-[48px] px-5">
                Read written fee terms
              </Link>
            </div>
          </div>
        </div>
      </Section>

      <Section
        id="aerospace-curriculum"
        tone="navy"
        title="What you study, accreditation & global aviation careers."
        intro="Aeronautical engineering focuses on atmospheric flight (aircraft, helicopters, UAVs, propulsion), while astronautical/aerospace engineering extends into orbital mechanics, satellites, and spacecraft systems."
      >
        <ol data-anim="stagger" className="grid gap-4 md:grid-cols-3">
          {[
            [
              'Years 1–2 · Engineering Core',
              'Engineering Mathematics, Classical & Fluid Mechanics, Thermodynamics, Materials Science, CAD/SolidWorks, C++/MATLAB computing, and foundational Chinese for daily campus life.',
            ],
            [
              'Years 2–3 · Flight & Propulsion',
              'Aerodynamics, Aircraft Structures & Composite Materials, Jet & Rocket Propulsion, Flight Mechanics, Automatic Control Systems, Avionics, and Computational Fluid Dynamics (CFD).',
            ],
            [
              'Year 4 · Labs & Capstone Design',
              'Wind-tunnel & structural testing labs, UAV/aircraft design capstone project, thesis defense, and preparation for civil-aviation engineering roles or international M.Sc./PhD admission.',
            ],
          ].map(([title, copy], i) => (
            <li key={title} className="rounded-3xl border border-white/20 p-6 sm:p-7">
              <span className="text-[14px] font-semibold text-lime">Stage 0{i + 1}</span>
              <h3 className="mt-2 text-[20px] font-semibold text-white">{title}</h3>
              <p className="mt-2 text-[15.5px] leading-7 text-white/80">{copy}</p>
            </li>
          ))}
        </ol>

        <div className="mt-8 grid gap-4 md:grid-cols-2">
          <div className="rounded-3xl border border-white/20 bg-white/5 p-6">
            <p className="inline-flex items-center gap-2 text-[15px] font-semibold text-lime">
              <ShieldCheck size={18} aria-hidden="true" /> Recognition &amp; Washington Accord
            </p>
            <p className="mt-2 text-[15.5px] leading-7 text-white/85">
              All nine universities listed above are public Chinese Ministry of Education (MOE) recognized
              institutions verifiable via CHSI/CSSD. China’s engineering accreditation body (CAST) is a
              full signatory of the <strong>Washington Accord</strong>, supporting substantial academic
              equivalence for engineering education across signatory countries including Bangladesh, the
              UK, USA, Canada, and Australia.
            </p>
          </div>
          <div className="rounded-3xl border border-white/20 bg-white/5 p-6">
            <p className="inline-flex items-center gap-2 text-[15px] font-semibold text-lime">
              <Wrench size={18} aria-hidden="true" /> Realistic career pathways for international graduates
            </p>
            <p className="mt-2 text-[15.5px] leading-7 text-white/85">
              Commercial aircraft maintenance, repair &amp; overhaul (MRO), airline technical operations &amp;
              air-traffic systems (especially via CAUC), commercial UAV/drone &amp; robotics startups,
              CAD/CFD simulation engineering in automotive/energy/aviation manufacturing, and funded
              Master’s/PhD research across Asia, Europe, and North America.
            </p>
          </div>
        </div>
      </Section>

      <Section
        id="aerospace-fit-risks"
        tone="sage"
        title="Honest fit check: who should pause & what may change."
        intro="A responsible consultancy tells you when a route does not fit—before you spend time or money on applications."
      >
        <div data-anim="stagger" className="grid gap-5 lg:grid-cols-2">
          <div className={kit.card}>
            <span className={kit.iconLime}>
              <AlertTriangle size={22} aria-hidden="true" />
            </span>
            <h3 className={`mt-4 ${kit.h3}`}>Who this route is not suitable for</h3>
            <ul className="mt-4 space-y-2.5 text-[15.5px] leading-6 text-ink-soft">
              <li className="flex items-start gap-2.5">
                <span className="mt-2 size-2 shrink-0 rounded-full bg-petrol-800" aria-hidden="true" />
                <span>
                  <strong>Students who dislike Higher Mathematics or Physics:</strong> Aerospace degrees
                  rely heavily on differential equations, fluid dynamics, and structural mechanics; weak
                  math foundations cause high Year 1–2 failure risk.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="mt-2 size-2 shrink-0 rounded-full bg-petrol-800" aria-hidden="true" />
                <span>
                  <strong>Applicants expecting defense-sector aerospace jobs or guaranteed work visas:</strong>{' '}
                  Military and defense-aerospace companies globally restrict hiring to local citizens under
                  national-security and export-control laws. Target civil aviation, commercial MRO, UAVs,
                  robotics, or mechanical/simulation engineering instead.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="mt-2 size-2 shrink-0 rounded-full bg-petrol-800" aria-hidden="true" />
                <span>
                  <strong>Families relying on part-time student jobs to pay tuition:</strong> Chinese X1
                  student visas do not permit open off-campus employment to fund living costs.
                </span>
              </li>
            </ul>
          </div>

          <div className={kit.card}>
            <span className={kit.iconLime}>
              <Compass size={22} aria-hidden="true" />
            </span>
            <h3 className={`mt-4 ${kit.h3}`}>What may change between intakes</h3>
            <ul className="mt-4 space-y-2.5 text-[15.5px] leading-6 text-ink-soft">
              <li className="flex items-start gap-2.5">
                <span className="mt-2 size-2 shrink-0 rounded-full bg-petrol-800" aria-hidden="true" />
                <span>
                  <strong>CSCA &amp; batch deadlines:</strong> Universities update CSCA subject lists,
                  interview slots, and seat-quota cutoff dates each cycle (some close early once filled).
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="mt-2 size-2 shrink-0 rounded-full bg-petrol-800" aria-hidden="true" />
                <span>
                  <strong>Scholarship quotas &amp; renewal GPAs:</strong> Provincial and university awards
                  depend on annual government budgets and strict yearly attendance/GPA reviews.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="mt-2 size-2 shrink-0 rounded-full bg-petrol-800" aria-hidden="true" />
                <span>
                  <strong>Exchange rates &amp; room tiers:</strong> Tuition and dorms are billed in CNY;
                  BDT equivalents fluctuate with remittance rates and single vs. twin-room allocation.
                </span>
              </li>
            </ul>
            <p className="mt-4 border-t border-canvas-soft pt-3 text-[14px] leading-6 text-ink-soft">
              EduExpress International provides admission and visa-application guidance under written
              service terms. Final admission, scholarship award, and visa issuance decisions rest solely
              with the respective universities and official embassy authorities.
            </p>
          </div>
        </div>
      </Section>

      <Section id="aerospace-apply">
        <div className="grid items-center gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-14">
          <div data-anim="up" className="relative aspect-[4/3] overflow-hidden rounded-3xl">
            <Image
              src="/images/real/counseling/counseling_global_ambitions.webp"
              alt="In-person study counselling at EduExpress International in Dhanmondi, Dhaka"
              fill
              sizes="(max-width:1024px) 100vw, 440px"
              className="object-cover"
            />
          </div>
          <div>
            <span className={kit.iconLime}>
              <BookOpen size={22} aria-hidden="true" />
            </span>
            <h2 className={`mt-5 ${kit.h2}`}>Get a written aerospace shortlist within 1 working day.</h2>
            <p className={`mt-4 ${kit.lead}`}>
              Share your SSC and HSC (or O/A-Level / B.Sc.) grades, Physics &amp; Math scores, target
              degree level, and family budget. Our Dhaka counsellors match you across NUAA, Beihang,
              Shenyang Aerospace, NPU, BIT, HIT, Nanchang Hangkong, and CAUC with a written ClearCost
              Sheet—parents are welcome to visit our Dhanmondi office or join by WhatsApp.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href={aerospaceApplyHref()} className="ed-btn ed-btn-signal min-h-[52px] px-7">
                Start my free assessment <ArrowRight size={18} aria-hidden="true" />
              </Link>
              <Link href="/education-fit-assessment" className="ed-btn ed-btn-outline min-h-[52px] px-6">
                Education Fit Assessment
              </Link>
            </div>
          </div>
        </div>
      </Section>

      <Section
        id="aerospace-sources"
        tone="sage"
        title="Official sources & registries."
        intro="University figures, CSC agency numbers, and program tracks on this page were checked against official university portals, CampusChina, MOE China, and the International Engineering Alliance on 3 December 2026."
      >
        <ul data-anim="stagger" className="grid gap-3 md:grid-cols-2">
          {AEROSPACE_OFFICIAL_SOURCES.map((source) => {
            const safeHref = toSafeExternalUrl(source.href);
            return safeHref ? (
              <li key={source.href}>
                <a
                  href={safeHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex h-full min-h-[64px] items-start justify-between gap-4 rounded-3xl bg-white p-5 transition-colors hover:bg-lime-pale"
                >
                  <span className="text-[15.5px] font-semibold leading-6 text-petrol-800 group-hover:underline">
                    {source.label}
                  </span>
                  <ExternalLink size={17} className="mt-1 shrink-0 text-petrol-800" aria-hidden="true" />
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              </li>
            ) : null;
          })}
        </ul>
      </Section>

      <div id="aerospace-faq" className="scroll-mt-28">
        <FaqBlock
          items={AEROSPACE_FAQS}
          title="Aeronautical & Aerospace Engineering in China: FAQs."
          tone="white"
        />
      </div>

      <Section tone="sage" title="Keep planning your engineering study in China.">
        <nav aria-label="Related China engineering and study guides">
          <ul data-anim="stagger" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="group flex h-full flex-col rounded-3xl bg-white p-6 transition-colors hover:bg-lime-pale"
                >
                  <span className="flex items-start justify-between gap-2 text-[17px] font-semibold text-petrol-800">
                    {item.title}
                    <ArrowRight size={17} className="mt-1 shrink-0" aria-hidden="true" />
                  </span>
                  <span className="mt-2 text-[15px] leading-6 text-ink-soft">{item.body}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </Section>

      <CtaBand
        title="Plan your aerospace degree with written costs."
        text="Send your Physics and Math results plus target budget. A senior counsellor replies within one working day with realistic universities—NUAA, Beihang, SAU, NPU, and beyond—and every fee itemized in writing."
      />
    </article>
  );
}
