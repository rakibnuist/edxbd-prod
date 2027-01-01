import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  ExternalLink,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Wallet,
} from 'lucide-react';
import prisma from '@/lib/prisma';
import { FaqBlock, JsonLd, PageHero, Section, TrustBar, kit } from '@/components/page/PageKit';
import EducationFitAssessment from '@/components/assessment/EducationFitAssessment';
import MalaysiaPillarDirectory, { type MalaysiaPillarUniCard } from '@/components/malaysia/MalaysiaPillarDirectory';
import malaysiaCatalog from '../../../data/malaysia-gaconnt-60.json';
import { citationJsonLd, primaryImageOfPageSchema } from '@/lib/json-ld';
import { ogImage, pageMetadata } from '@/lib/seo';

const SITE = 'https://eduexpressint.com';
const PATH = '/study-in-malaysia-from-bangladesh';
const canonical = `${SITE}${PATH}`;
export const revalidate = 3600;

const MALAYSIA_HUB_SOURCES = [
  { label: 'Education Malaysia Global Services (EMGS)', href: 'https://educationmalaysia.gov.my/' },
  { label: 'Malaysian Qualifications Agency (MQA)', href: 'https://www2.mqa.gov.my/mqr/' },
  { label: 'Ministry of Higher Education Malaysia (MoHE)', href: 'https://www.mohe.gov.my/en' },
];

export async function generateMetadata() {
  return pageMetadata({
    title: 'Study in Malaysia from Bangladesh 2027: 60 MQA Unis, Cost in BDT & EMGS Visa | EduExpress',
    description:
      'Study in Malaysia from Bangladesh in 2027 across 60 active MQA universities (UM, UKM, USM, UPM, UTM, UCSI, Taylor’s, Sunway, APU, UOW Malaysia): costs in MYR & BDT, EMGS eVAL timeline & BDT 0 service charge.',
    path: PATH,
    locale: 'en_BD',
    image: ogImage('malaysia', 'Study in Malaysia from Bangladesh — EduExpress International'),
  });
}

const MARQUEE_CRESTS: { name: string; logo: string }[] = [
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

type CatalogEntry = (typeof malaysiaCatalog.universities)[number];
const catalogBySlug = new Map<string, CatalogEntry>(malaysiaCatalog.universities.map((u) => [u.slug, u]));

async function getActiveMalaysiaUniversities(): Promise<MalaysiaPillarUniCard[]> {
  try {
    const dbUnis = await prisma.university.findMany({
      where: { country: 'Malaysia', isActive: true },
      select: {
        slug: true,
        name: true,
        city: true,
        province: true,
        rankingWorld: true,
        tuition: true,
        degree: true,
        majors: true,
        logo: true,
        scholarships: { where: { status: 'active' }, select: { id: true } },
      },
    });
    if (dbUnis.length > 0) {
      return dbUnis
        .map((u): MalaysiaPillarUniCard => {
          const cat = catalogBySlug.get(u.slug);
          const kind = (cat?.kindShort === 'Public' || cat?.kindShort === 'Private' || cat?.kindShort === 'College'
            ? cat.kindShort
            : 'Private') as 'Public' | 'Private' | 'College';
          const bachelor = cat?.levels && 'Bachelor' in cat.levels ? (cat.levels as { Bachelor?: { entryText?: string; fullText?: string } }).Bachelor : undefined;
          return {
            slug: u.slug,
            name: u.name,
            city: u.city,
            area: cat?.area || u.province || 'Malaysia',
            kind,
            kindLabel: cat?.kind || kind,
            qsRankNumber: u.rankingWorld ?? cat?.qsRankNumber ?? null,
            qsRankDisplay: cat?.qsRankDisplay || (u.rankingWorld ? String(u.rankingWorld) : null),
            tuition: u.tuition,
            bachelorStart: bachelor?.entryText,
            bachelorFull: bachelor?.fullText,
            levels: u.degree.split(',').map((s) => s.trim()).filter(Boolean),
            subjects: u.majors.split(',').map((s) => s.trim()).filter(Boolean),
            hasScholarship: u.scholarships.length > 0 || Boolean(cat?.hasScholarship),
            logo: u.logo || cat?.logo || `/images/universities/logos/${u.slug}.webp`,
          };
        })
        .sort((a, b) => {
          const qa = a.qsRankNumber ?? 99999;
          const qb = b.qsRankNumber ?? 99999;
          if (qa !== qb) return qa - qb;
          const ko = { Public: 0, Private: 1, College: 2 };
          if (ko[a.kind] !== ko[b.kind]) return ko[a.kind] - ko[b.kind];
          return a.name.localeCompare(b.name);
        });
    }
  } catch {
    // Fall back to static active 60-university catalog if DB is unavailable at build time
  }
  return malaysiaCatalog.universities.map((cat): MalaysiaPillarUniCard => {
    const bachelor = cat.levels && 'Bachelor' in cat.levels ? (cat.levels as { Bachelor?: { entryText?: string; fullText?: string } }).Bachelor : undefined;
    return {
      slug: cat.slug,
      name: cat.name,
      city: cat.city,
      area: cat.area,
      kind: cat.kindShort as 'Public' | 'Private' | 'College',
      kindLabel: cat.kind,
      qsRankNumber: cat.qsRankNumber,
      qsRankDisplay: cat.qsRankDisplay,
      tuition:
        cat.minAnnual === cat.maxAnnual
          ? `${cat.currency} ${cat.minAnnual.toLocaleString('en-US')} / year`
          : `${cat.currency} ${cat.minAnnual.toLocaleString('en-US')} – ${cat.currency} ${cat.maxAnnual.toLocaleString('en-US')} / year`,
      bachelorStart: bachelor?.entryText,
      bachelorFull: bachelor?.fullText,
      levels: cat.taughtLevels,
      subjects: cat.subjects,
      hasScholarship: cat.hasScholarship,
      logo: cat.logo,
    };
  });
}

const foundationDiplomaPrograms = [
  {
    institution: 'Asia Pacific University (APU)',
    program: 'Foundation in Computing & Technology (Pre-U)',
    level: '1-Year Foundation',
    duration: '1 Year (3 Semesters)',
    requirement: '5 O-Level / SSC Credits (incl. Math)',
    tuitionMyr: 'RM 27,600',
    tuitionBdt: '~BDT 7.45 Lakhs',
    progression: 'Direct entry to Year 1 of BSc (Hons) Computer Science, Software Engineering, Cyber Security, or AI',
  },
  {
    institution: 'Asia Pacific University (APU)',
    program: 'Diploma in Information & Communication Technology (ICT)',
    level: '2-Year Diploma',
    duration: '2 Years (5 Semesters)',
    requirement: '3 O-Level / SSC Credits (incl. Math)',
    tuitionMyr: 'RM 54,200',
    tuitionBdt: '~BDT 14.63 Lakhs',
    progression: 'Direct Credit Transfer into Year 2 of Bachelor’s in Computing / Software Engineering at APU',
  },
  {
    institution: 'University of Cyberjaya (UoC)',
    program: 'Foundation in Allied Science (FAS)',
    level: '1-Year Foundation',
    duration: '1 Year (3 Semesters)',
    requirement: '5 O-Level / SSC Credits (Science stream)',
    tuitionMyr: 'RM 18,700 (Net)',
    tuitionBdt: '~BDT 5.05 Lakhs',
    progression: 'Pathway to Bachelor of Pharmacy (BPharm), MBBS, Physiotherapy, or Biomedical Sciences (RM 8,700 scholarship applied)',
  },
  {
    institution: 'University of Cyberjaya (UoC)',
    program: 'Diploma in Pharmacy / Diploma in Nursing',
    level: '3-Year Diploma',
    duration: '3 Years (Full-time)',
    requirement: '3–5 O-Level / SSC Credits (Science/Biology)',
    tuitionMyr: 'RM 45,000 – RM 56,000',
    tuitionBdt: '~BDT 12.15L – 15.12L',
    progression: 'Pharmacy Board / Nursing Board Malaysia accredited with full hospital clinical rotations; eligible for bachelor progression',
  },
  {
    institution: 'MAHSA University',
    program: 'Foundation in Science',
    level: '1-Year Foundation',
    duration: '1 Year (3 Semesters)',
    requirement: '5 O-Level / SSC Credits (incl. Sciences)',
    tuitionMyr: 'RM 24,200 (Net)',
    tuitionBdt: '~BDT 6.53 Lakhs',
    progression: 'Direct entry into MBBS, Dentistry, Pharmacy, Physiotherapy, or Biomedical Engineering (RM 7,200 scholarship applied)',
  },
  {
    institution: 'MAHSA University',
    program: 'Foundation in Business / Arts',
    level: '1-Year Foundation',
    duration: '1 Year (3 Semesters)',
    requirement: '5 O-Level / SSC Credits',
    tuitionMyr: 'RM 20,600 (Net)',
    tuitionBdt: '~BDT 5.56 Lakhs',
    progression: 'Direct entry into BBA, Accounting & Finance, International Business, or Hospital Management',
  },
  {
    institution: 'SEGi University & Colleges',
    program: 'Foundation in Science / Foundation in Arts',
    level: '1-Year Foundation',
    duration: '1 Year (3 Semesters)',
    requirement: '5 O-Level / SSC Credits',
    tuitionMyr: 'RM 37,868 – RM 39,628 (All-in)',
    tuitionBdt: '~BDT 10.22L – 10.70L',
    progression: 'Inclusive of EMGS, admin & facilities fees. Progresses to UK Dual Award degrees (University of Central Lancashire)',
  },
  {
    institution: 'SEGi University & Colleges',
    program: 'Diploma in Computer Science / IT / Business',
    level: '2.5-Year Diploma',
    duration: '2.5 Years',
    requirement: '3 O-Level / SSC Credits',
    tuitionMyr: 'RM 38,000 – RM 44,000',
    tuitionBdt: '~BDT 10.26L – 11.88L',
    progression: 'Credit transfer into Year 2 of Bachelor’s Degree with practical software & IT industry projects',
  },
  {
    institution: 'Lincoln University College',
    program: 'Diploma in Computer Science / Multimedia',
    level: '2.5-Year Diploma',
    duration: '2.5 Years (Coursework)',
    requirement: '3 O-Level / SSC Credits (incl. Math)',
    tuitionMyr: 'RM 42,200 (Total)',
    tuitionBdt: '~BDT 11.39 Lakhs',
    progression: 'Direct credit transfer into Year 2 of BSc (Hons) Computer Science or Software Engineering',
  },
  {
    institution: 'Lincoln University College',
    program: 'Diploma in Electrical & Electronic Engineering (EEE)',
    level: '2.5-Year Diploma',
    duration: '2.5 Years',
    requirement: '3 O-Level / SSC Credits (Math & Science)',
    tuitionMyr: 'RM 39,200 (Total)',
    tuitionBdt: '~BDT 10.58 Lakhs',
    progression: 'Practical lab & engineering workshop curriculum with direct progression into BEng (Hons) Engineering',
  },
  {
    institution: 'Sunway University & College',
    program: 'Sunway Foundation in Arts (FIA) / Science (FIST)',
    level: '1-Year Foundation',
    duration: '1 Year (3 Semesters)',
    requirement: '5 O-Level / SSC Credits',
    tuitionMyr: 'RM 28,000 – RM 35,000',
    tuitionBdt: '~BDT 7.56L – 9.45L',
    progression: 'Direct pathway to Lancaster University (UK) Dual Honours Degrees at Sunway University',
  },
  {
    institution: 'Taylor’s University',
    program: 'Taylor’s Foundation in Computing / Business / Design',
    level: '1-Year Foundation',
    duration: '1 Year (3 Semesters)',
    requirement: '5 O-Level / SSC Credits',
    tuitionMyr: 'RM 32,000 – RM 38,000',
    tuitionBdt: '~BDT 8.64L – 10.26L',
    progression: 'Premier pre-university preparation leading into QS Asia #41 Bachelor’s degrees',
  },
];

const faqs = [
  {
    question: 'Why is Malaysia so popular among Bangladeshi students?',
    answer:
      'Malaysia offers globally recognized Malaysian public degrees (UM #58, UKM #126, USM #128, UPM #134, UTM #153), international branch campuses (UOW Malaysia, Xiamen University Malaysia), and UK dual-award private universities (Sunway, Taylor’s, APU, UCSI) at 60%–70% lower tuition and living costs than London or Melbourne. Instruction across international degree programs is in English, MQA-accredited qualifications are recognized for global higher study and employment, and Malaysia is a welcoming, multicultural Muslim-majority nation with widely available halal food and a short 3.5-hour direct flight from Dhaka.',
  },
  {
    question: 'What is EduExpress’s service charge for Malaysian university applications?',
    answer:
      'EduExpress charges BDT 0 for Malaysian university counseling, application submission, document attestation guidance, and EMGS visa support. Students pay all institutional application fees, EMGS processing charges, and tuition directly to the respective university and Malaysian government agencies.',
  },
  {
    question: 'Do Bangladeshi students need an IELTS score to study in Malaysia?',
    answer:
      'Most undergraduate programs require an IELTS score of 5.0 to 6.0 (or equivalent TOEFL iBT / PTE Academic). However, several premier private universities accept a Medium of Instruction (MOI) English verification letter from Bangladeshi English-medium schools or recognized universities for conditional admission. Students entering without the requisite IELTS can also take an intensive English pathway course on campus in Malaysia.',
  },
  {
    question: 'How long does the EMGS eVAL visa approval process take?',
    answer:
      'The Education Malaysia Global Services (EMGS) visa clearance process generally takes 3 to 6 weeks from document submission to the issuance of the electronic Visa Approval Letter (eVAL) by the Malaysian Immigration Department. Once the eVAL is generated, students apply for their Single Entry Visa (SEV) either online or via the High Commission of Malaysia in Dhaka.',
  },
  {
    question: 'Can Bangladeshi students work part-time while studying in Malaysia?',
    answer:
      'Malaysian Immigration strictly regulates student employment. International students are permitted to work a maximum of 20 hours per week only during semester breaks or vacations exceeding 7 days. Permitted sectors are limited to restaurants, petrol stations, minimarkets, and hotels. Working off-campus during term time or without university permission is illegal and risks Student Pass cancellation.',
  },
  {
    question: 'How does credit transfer (2+1 or 1+2) to the UK, Australia, or Canada work?',
    answer:
      'Many Malaysian private institutions maintain formal articulation agreements with partner universities in the UK, Australia, New Zealand, the USA, and Canada. Under these agreements, students complete 1 or 2 years in Malaysia paying local Malaysian fees, and then transfer credits to the parent or partner institution abroad to complete their degree, saving millions of BDT in total overseas tuition.',
  },
];

export default async function StudyInMalaysiaPage() {
  const universities = await getActiveMalaysiaUniversities();
  const uniCount = universities.length;

  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${canonical}#page`,
        url: canonical,
        mainEntityOfPage: canonical,
        dateModified: '2027-01-02',
        name: 'Study in Malaysia from Bangladesh | 60 MQA Universities, Costs & EMGS Visa',
        description:
          'Comprehensive guide for Bangladeshi students: 60 active MQA universities, UK/AU dual degrees, EMGS eVAL visa roadmap, itemized costs in MYR & BDT, and BDT 0 service charge.',
        inLanguage: 'en-BD',
        isPartOf: { '@id': `${SITE}/#website` },
        publisher: { '@id': `${SITE}/#organization` },
        primaryImageOfPage: primaryImageOfPageSchema('/og/malaysia.jpg'),
        breadcrumb: { '@id': `${canonical}#breadcrumb` },
        ...citationJsonLd(MALAYSIA_HUB_SOURCES),
      },
      {
        '@type': 'ItemList',
        '@id': `${canonical}#universities`,
        name: `${uniCount} Active Malaysian Universities for Bangladeshi Students`,
        numberOfItems: uniCount,
        itemListElement: universities.map((u, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name: u.name,
          url: `${SITE}/universities/${u.slug}`,
        })),
      },
    ],
  };

  return (
    <article lang="en">
      <JsonLd data={schema} />

      {/* Modernized Editorial Hero */}
      <PageHero
        path={PATH}
        trail={[{ name: 'Destinations', path: '/destinations' }, { name: 'Malaysia' }]}
        eyebrow={`${uniCount} Active MQA Universities · QS Top 200 Public & UK Dual Degrees · BDT 0 Agency Fee`}
        title="Study in Malaysia from Bangladesh."
        lead="Compare all 60 active MQA-accredited Malaysian universities — from QS World #58 Universiti Malaya and Top 200 public campuses to UOW Malaysia and UK dual-award private universities — with transparent MYR & BDT costs, EMGS eVAL guidance, and BDT 0 EduExpress service charge."
        actions={
          <>
            <a href="#check-eligibility" className="ed-btn ed-btn-signal min-h-[52px] px-7">
              Get My Free ClearCost &amp; Shortlist <ArrowRight size={18} aria-hidden="true" />
            </a>
            <a href="#universities" className="ed-btn ed-btn-outline min-h-[52px] px-7">
              Explore {uniCount} Active Universities
            </a>
            <Link href="/universities?country=Malaysia" className="ed-btn ed-btn-outline min-h-[52px] px-7">
              Interactive Fee Finder
            </Link>
          </>
        }
        aside={
          <div className="space-y-3">
            <figure className="relative overflow-hidden rounded-3xl border border-rule bg-white shadow-sm">
              <div className="relative aspect-[16/10] w-full">
                <Image
                  src="/images/campaigns/malaysia-2027/hero-kl-campus.webp"
                  alt="Bangladeshi university students on a modern campus in Kuala Lumpur, Malaysia"
                  fill
                  priority
                  sizes="(max-width:1024px) 100vw, 480px"
                  className="object-cover"
                />
              </div>
              <figcaption className="flex items-center justify-between p-3.5 text-xs font-semibold text-petrol-800">
                <span className="flex items-center gap-1.5">
                  <MapPin size={15} className="text-emerald-600" aria-hidden="true" />
                  Kuala Lumpur, Selangor, Penang &amp; Johor
                </span>
                <span className="rounded-full bg-lime/40 px-2.5 py-0.5 text-[11px] font-bold text-petrol-800">
                  1 MYR ≈ 27 BDT
                </span>
              </figcaption>
            </figure>
            <div className="grid grid-cols-4 gap-2 text-center">
              {[
                { val: `${uniCount}`, label: 'MQA Unis' },
                { val: 'QS #58', label: 'Top Public' },
                { val: 'BDT 0', label: 'Agency Fee' },
                { val: '3–6 Wks', label: 'EMGS eVAL' },
              ].map((stat) => (
                <div key={stat.label} className="rounded-2xl border border-rule bg-white px-2 py-2.5 shadow-xs">
                  <p className="text-sm font-black tabular-nums text-petrol-800">{stat.val}</p>
                  <p className="text-[10.5px] font-semibold text-slate-500">{stat.label}</p>
                </div>
              ))}
            </div>
          </div>
        }
      />

      <TrustBar destination="Malaysia" universities={uniCount} />

      {/* Rolling Crest Strip of Active Malaysian Partner Universities */}
      <div className="relative overflow-hidden border-b border-rule bg-white py-3.5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 z-10 w-10 bg-gradient-to-r from-white to-transparent sm:w-20"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 z-10 w-10 bg-gradient-to-l from-white to-transparent sm:w-20"
        />
        <div className="flex w-max animate-[marquee_38s_linear_infinite] items-center gap-3.5 hover:[animation-play-state:paused] motion-reduce:animate-none">
          {[...MARQUEE_CRESTS, ...MARQUEE_CRESTS].map((item, idx) => (
            <div
              key={`${item.name}-${idx}`}
              className="flex h-14 w-32 shrink-0 items-center justify-center rounded-xl border border-slate-200/90 bg-white px-3 py-1.5 shadow-xs"
              title={item.name}
            >
              <Image
                src={item.logo}
                alt={item.name}
                width={96}
                height={38}
                loading="lazy"
                className="max-h-9 w-auto object-contain"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Value Statement & Quick Navigation Bar */}
      <section aria-label="Malaysia study guide overview" className="border-b border-canvas-soft bg-white py-8">
        <div className={`${kit.wrap} grid gap-6 lg:grid-cols-[1fr_1.1fr] lg:items-center lg:gap-12`}>
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-800">The EduExpress Standard</span>
            <p className="mt-2 text-[17px] font-medium leading-relaxed text-slate-700">
              Malaysia bridges world-class international curriculum and affordable living in Southeast Asia. We process applications across {uniCount} active MQA-accredited institutions at BDT 0 consultancy fee — students pay official tuition and EMGS fees directly.
            </p>
          </div>
          <nav aria-label="On this page" className="flex flex-wrap gap-2">
            {[
              ['Why Malaysia', '#why-malaysia'],
              ['Who It Fits', '#who-it-fits'],
              [`${uniCount} Universities`, '#universities'],
              ['Admission Rules', '#admission'],
              ['Costs & Living', '#costs'],
              ['EMGS Visa', '#visa'],
              ['Work Rights', '#work-rights'],
              ['Comparison', '#comparison'],
              ['FAQs', '#faq'],
            ].map(([label, href]) => (
              <a
                key={href}
                href={href}
                className="inline-flex min-h-[40px] items-center rounded-full bg-canvas-soft px-4 text-xs font-bold text-petrol-800 transition-colors hover:bg-lime/30"
              >
                {label}
              </a>
            ))}
          </nav>
        </div>
      </section>

      {/* Module 1: Why Study in Malaysia */}
      <Section
        id="why-malaysia"
        title="Why Study in Malaysia? Education Quality First."
        intro="Malaysia has emerged as Southeast Asia’s premier higher education hub, combining globally ranked public universities, Western dual-degree certifications, English-medium coursework, and affordable living costs."
      >
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <div className={kit.cardSage}>
            <div className="mb-4 inline-flex size-12 items-center justify-center rounded-2xl bg-white text-petrol-800 shadow-sm">
              <Award size={24} className="text-emerald-700" />
            </div>
            <h3 className="text-lg font-bold text-petrol-800">QS Top 200 Public &amp; Branch Campuses</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Study at Malaysia’s five QS World Top 200 public research universities (UM #58, UKM #126, USM #128, UPM #134, UTM #153) or international branch campuses like UOW Malaysia and Xiamen University Malaysia at a fraction of Western costs.
            </p>
          </div>

          <div className={kit.cardSage}>
            <div className="mb-4 inline-flex size-12 items-center justify-center rounded-2xl bg-white text-petrol-800 shadow-sm">
              <Sparkles size={24} className="text-emerald-700" />
            </div>
            <h3 className="text-lg font-bold text-petrol-800">Dual Degree Awards</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Leading private universities offer dual degrees with prominent British institutions—such as Sunway University with Lancaster University UK, Taylor’s with UWE Bristol, and APU with De Montfort University UK.
            </p>
          </div>

          <div className={kit.cardSage}>
            <div className="mb-4 inline-flex size-12 items-center justify-center rounded-2xl bg-white text-petrol-800 shadow-sm">
              <ShieldCheck size={24} className="text-emerald-700" />
            </div>
            <h3 className="text-lg font-bold text-petrol-800">MQA & Global Recognition</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              All degree programs are accredited by the Malaysian Qualifications Agency (MQA) and fully recognized by the University Grants Commission (UGC) Bangladesh, ensuring global credibility for further study and careers.
            </p>
          </div>

          <div className={kit.cardSage}>
            <div className="mb-4 inline-flex size-12 items-center justify-center rounded-2xl bg-white text-petrol-800 shadow-sm">
              <Wallet size={24} className="text-emerald-700" />
            </div>
            <h3 className="text-lg font-bold text-petrol-800">Affordable Modern Living</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Monthly living expenses range from RM 1,200 to RM 2,000 (~BDT 32,000–54,000), covering campus dormitories, halal food, and subsidized public transit across Kuala Lumpur and Selangor.
            </p>
          </div>
        </div>
      </Section>

      {/* Module 2: Who This Destination Fits — And Who Should Reconsider */}
      <Section
        id="who-it-fits"
        tone="sage"
        title="Who This Destination Fits — And Who Should Reconsider"
        intro="Transparent guidance ensures students make the right educational investment. Here is our realistic evaluation of who thrives in Malaysia and who should reconsider."
      >
        <div className="grid gap-8 lg:grid-cols-2">
          <div className="rounded-3xl border border-emerald-200 bg-white p-7 shadow-sm sm:p-9">
            <div className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-800">
                <CheckCircle2 size={22} />
              </span>
              <h3 className="text-xl font-bold text-petrol-800">Malaysia Is an Ideal Fit For:</h3>
            </div>
            <ul className="mt-6 space-y-4 text-sm leading-relaxed text-slate-700">
              <li className="flex items-start gap-3">
                <span className="mt-1 size-1.5 shrink-0 rounded-full bg-emerald-600" />
                <span>
                  <strong>Cost-Conscious Quality Seekers:</strong> Students wanting verified UK or Australian qualifications without bearing UK/US living costs of 30–50 lakh BDT per year.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="mt-1 size-1.5 shrink-0 rounded-full bg-emerald-600" />
                <span>
                  <strong>Credit Transfer Planners:</strong> High school graduates planning a 1+2 or 2+1 twinning pathway to transition smoothly to campus in Australia, the UK, or Canada.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="mt-1 size-1.5 shrink-0 rounded-full bg-emerald-600" />
                <span>
                  <strong>STEM, Computing & AI Enthusiasts:</strong> Applicants aiming for top digital technology programs (cybersecurity, software engineering, FinTech, and cloud computing) with industry internships.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="mt-1 size-1.5 shrink-0 rounded-full bg-emerald-600" />
                <span>
                  <strong>Comfortable Cultural Transition:</strong> Families who value safety, modern infrastructure, widely available halal food, and close proximity to Dhaka (3.5 hours flight time).
                </span>
              </li>
            </ul>
          </div>

          <div className="rounded-3xl border border-amber-200 bg-white p-7 shadow-sm sm:p-9">
            <div className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-2xl bg-amber-100 text-amber-900">
                <ShieldAlert size={22} />
              </span>
              <h3 className="text-xl font-bold text-petrol-800">Who Should Reconsider:</h3>
            </div>
            <ul className="mt-6 space-y-4 text-sm leading-relaxed text-slate-700">
              <li className="flex items-start gap-3">
                <span className="mt-1 size-1.5 shrink-0 rounded-full bg-amber-600" />
                <span>
                  <strong>Students Relying on Part-Time Work for Tuition:</strong> Malaysian law strictly caps part-time student work at 20 hours/week during semester breaks only. Term-time off-campus work is illegal and leads to Student Pass cancellation.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="mt-1 size-1.5 shrink-0 rounded-full bg-amber-600" />
                <span>
                  <strong>Applicants Seeking Immediate Permanent Residency (PR):</strong> Malaysia does not offer permanent residency through student pathways. Post-study options require skilled Employment Pass (EP) sponsorship or the DE Rantau Nomad Pass.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="mt-1 size-1.5 shrink-0 rounded-full bg-amber-600" />
                <span>
                  <strong>Students Expecting 100% Free Government Grants:</strong> Unlike China’s CSC Scholarships, Malaysian public scholarships are highly restricted for international students. Expect partial merit awards (15%–75%), not zero-tuition government stipends.
                </span>
              </li>
            </ul>
          </div>
        </div>
      </Section>

      {/* Module 3: Active 60 Verified Malaysian Universities */}
      <Section
        id="universities"
        title={`${uniCount} Active Malaysian Universities & Colleges`}
        intro={`Explore all ${uniCount} MQA-accredited Malaysian universities we actively process for Bangladeshi students — including 12 public research campuses, 33 private & dual-degree universities, and 15 specialized colleges with updated QS 2026 rankings and itemized tuition.`}
      >
        <MalaysiaPillarDirectory universities={universities} />
      </Section>

      {/* Module 4: Admission Requirements for Bangladesh */}
      <Section
        id="admission"
        tone="sage"
        title="Admission Requirements for Bangladeshi Students"
        intro="Direct entry criteria vary by study level and university tier. Here are the standardized benchmarks for applicants from Bangladesh."
      >
        <div className="grid gap-6 md:grid-cols-3">
          <div className="rounded-3xl bg-white p-7 shadow-sm">
            <span className="inline-flex size-10 items-center justify-center rounded-2xl bg-emerald-100 font-bold text-emerald-800">
              UG
            </span>
            <h3 className="mt-4 text-lg font-bold text-petrol-800">Bachelor’s Degree Entry</h3>
            <ul className="mt-4 space-y-2.5 text-xs leading-relaxed text-slate-600">
              <li>• <strong>HSC / Alim:</strong> Minimum GPA 3.50 to 4.00 (Engineering and Computing require GPA 4.00+ with Higher Math and Physics).</li>
              <li>• <strong>A Levels:</strong> Minimum 2–3 passes with grade C or above in relevant subjects.</li>
              <li>• <strong>Foundation Year:</strong> Available for students with SSC or O-Level passes to bridge into undergraduate programs.</li>
              <li>• <strong>English:</strong> IELTS 5.5–6.0 or Medium of Instruction (MOI) verification.</li>
            </ul>
            <div className="mt-4 border-t border-rule pt-3">
              <Link
                href="/study-in-malaysia-after-o-level"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-petrol-800 hover:underline"
              >
                O-Level Foundation &amp; Diploma Guide (Skip 2-Yr A-Levels) <ArrowRight size={13} aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="rounded-3xl bg-white p-7 shadow-sm">
            <span className="inline-flex size-10 items-center justify-center rounded-2xl bg-emerald-100 font-bold text-emerald-800">
              PG
            </span>
            <h3 className="mt-4 text-lg font-bold text-petrol-800">Master’s & MBA Entry</h3>
            <ul className="mt-4 space-y-2.5 text-xs leading-relaxed text-slate-600">
              <li>• <strong>Bachelor’s CGPA:</strong> Minimum 2.75 / 4.00 from a recognized Bangladeshi university (public or private).</li>
              <li>• <strong>Work Experience:</strong> 2+ years preferred for executive MBA tracks; not mandatory for standard MSc programs.</li>
              <li>• <strong>Research Proposal:</strong> Required only for Master’s by Research or MPhil pathways.</li>
              <li>• <strong>English:</strong> IELTS 6.0–6.5 or institutional English proficiency letter.</li>
            </ul>
          </div>

          <div className="rounded-3xl bg-white p-7 shadow-sm">
            <span className="inline-flex size-10 items-center justify-center rounded-2xl bg-emerald-100 font-bold text-emerald-800">
              DOC
            </span>
            <h3 className="mt-4 text-lg font-bold text-petrol-800">Required File Checklist</h3>
            <ul className="mt-4 space-y-2.5 text-xs leading-relaxed text-slate-600">
              <li>• <strong>Passport:</strong> Clean scan of all pages with minimum 18 months remaining validity.</li>
              <li>• <strong>Academic Transcripts:</strong> Certificates & marksheets attested by Education Board & MoFA.</li>
              <li>• <strong>Photographs:</strong> 35mm x 45mm passport photos with white and blue backgrounds (EMGS spec).</li>
              <li>• <strong>Health Form:</strong> Pre-departure EMGS Health Declaration Form signed by applicant.</li>
            </ul>
          </div>
        </div>
      </Section>

      {/* Module 4B: O-Level & SSC Fast-Track: Foundation & Diploma Pathways */}
      <Section
        id="olevel-pathways"
        title="O-Level &amp; SSC Fast-Track: Foundation &amp; Diploma Pathways"
        intro="Skip 2 years of expensive A-Levels or HSC in Bangladesh: Enter accredited Malaysian universities directly after Grade 10 / Year 11 through 1-Year Pre-University Foundation or 2 to 2.5-Year Professional Diploma programs."
      >
        <div className="grid gap-6 md:grid-cols-2">
          {/* Pathway A */}
          <div className="flex flex-col justify-between rounded-3xl border-2 border-emerald-500/20 bg-emerald-50/40 p-7 shadow-sm">
            <div>
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                  Option A · Fastest Route
                </span>
                <span className="text-xs font-bold text-slate-500">Duration: 12 Months</span>
              </div>
              <h3 className="mt-4 text-xl font-bold text-petrol-800">1-Year Pre-University Foundation</h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                Specifically designed for students completing O-Levels (IGCSE) or SSC. Provides an intensive, subject-tailored academic bridge covering required prerequisite modules in Computing, Allied Science, Engineering, or Business.
              </p>

              <div className="mt-5 space-y-2.5 text-xs text-slate-700">
                <div className="flex items-start gap-2">
                  <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-emerald-600" />
                  <span><strong>Minimum Entry:</strong> 5 Credits (Grade C / GPA 3.0+) in O-Level or SSC subjects.</span>
                </div>
                <div className="flex items-start gap-2">
                  <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-emerald-600" />
                  <span><strong>Progression:</strong> Direct entry into Year 1 of a 3-Year Bachelor’s degree.</span>
                </div>
                <div className="flex items-start gap-2">
                  <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-emerald-600" />
                  <span><strong>Total Time to Degree:</strong> 4 Years from O-Level (saves 1 full year vs traditional 2-year A-Level + 3-year degree).</span>
                </div>
                <div className="flex items-start gap-2">
                  <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-emerald-600" />
                  <span><strong>Tuition Range:</strong> RM 18,000 – RM 32,000 total (~BDT 4.86L – 8.64L).</span>
                </div>
              </div>
            </div>

            <div className="mt-6 border-t border-emerald-200/60 pt-4">
              <span className="text-[11px] font-semibold text-emerald-800">Best For: Students targeting Computing, Business, Engineering, or Pre-Med degrees.</span>
            </div>
          </div>

          {/* Pathway B */}
          <div className="flex flex-col justify-between rounded-3xl border-2 border-petrol-800/15 bg-white p-7 shadow-sm">
            <div>
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-petrol-100 px-3 py-1 text-xs font-bold text-petrol-800">
                  Option B · Practical Dual-Exit
                </span>
                <span className="text-xs font-bold text-slate-500">Duration: 24–30 Months</span>
              </div>
              <h3 className="mt-4 text-xl font-bold text-petrol-800">2 to 2.5-Year Professional Diploma</h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                Hands-on, skills-focused qualifications accredited by MQA, Pharmacy Board, and Nursing Board. Combines theoretical coursework, industry laboratory training, and compulsory paid/supervised internships.
              </p>

              <div className="mt-5 space-y-2.5 text-xs text-slate-700">
                <div className="flex items-start gap-2">
                  <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-petrol-800" />
                  <span><strong>Minimum Entry:</strong> 3 Credits (Grade C / GPA 2.5+) in O-Level or SSC subjects.</span>
                </div>
                <div className="flex items-start gap-2">
                  <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-petrol-800" />
                  <span><strong>Credit Transfer Advantage:</strong> Articulates directly into <strong>Year 2</strong> of a relevant Bachelor’s degree.</span>
                </div>
                <div className="flex items-start gap-2">
                  <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-petrol-800" />
                  <span><strong>Dual-Exit Safety:</strong> Graduate with an immediate career-ready Diploma OR complete a Bachelor’s in just 1.5–2 additional years.</span>
                </div>
                <div className="flex items-start gap-2">
                  <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-petrol-800" />
                  <span><strong>Tuition Range:</strong> RM 36,000 – RM 56,000 total (~BDT 9.72L – 15.12L across 2–2.5 yrs).</span>
                </div>
              </div>
            </div>

            <div className="mt-6 border-t border-rule pt-4">
              <span className="text-[11px] font-semibold text-petrol-800">Best For: Students with 3–4 credits, or those pursuing Nursing, Pharmacy, ICT, or EEE.</span>
            </div>
          </div>
        </div>

        {/* Authentic Program Fee Schedule Table */}
        <div className="mt-10 overflow-hidden rounded-3xl border border-rule bg-white shadow-sm">
          <div className="border-b border-rule bg-canvas-soft px-6 py-4">
            <h3 className="text-sm font-bold text-petrol-800">
              Verified Foundation &amp; Diploma Fee Schedules (Asian Education Solutions Partner Rates)
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Exact published tuition, duration, and degree progression pathways for Bangladeshi students at top partner institutions.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-rule bg-slate-50 font-bold text-petrol-800">
                <tr>
                  <th className="p-4">Institution &amp; Program</th>
                  <th className="p-4">Pathway Level</th>
                  <th className="p-4">Duration &amp; Requirement</th>
                  <th className="p-4">Official Total Tuition</th>
                  <th className="p-4">Bachelor Degree Progression</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rule text-slate-700">
                {foundationDiplomaPrograms.map((p, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/50">
                    <td className="p-4">
                      <span className="font-bold text-petrol-800 block">{p.program}</span>
                      <span className="text-[11px] text-slate-500">{p.institution}</span>
                    </td>
                    <td className="p-4">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          p.level.includes('Foundation')
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-blue-100 text-blue-800'
                        }`}
                      >
                        {p.level}
                      </span>
                    </td>
                    <td className="p-4">
                      <span className="font-semibold block">{p.duration}</span>
                      <span className="text-[11px] text-slate-500">{p.requirement}</span>
                    </td>
                    <td className="p-4">
                      <span className="font-bold text-emerald-800 block">{p.tuitionMyr}</span>
                      <span className="text-[11px] text-slate-500">{p.tuitionBdt}</span>
                    </td>
                    <td className="p-4 text-[11px] leading-relaxed text-slate-600 max-w-xs">
                      {p.progression}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-rule bg-canvas-soft p-5 text-xs">
            <div className="flex items-center gap-2">
              <ShieldCheck className="size-5 text-emerald-700 shrink-0" />
              <span className="text-slate-700">
                <strong>EduExpress Zero-Fee Policy:</strong> BDT 0 application and EMGS student visa processing charge for all Foundation &amp; Diploma applicants.
              </span>
            </div>
            <Link
              href="/study-in-malaysia-after-o-level"
              className="inline-flex items-center gap-1.5 font-bold text-petrol-800 hover:text-emerald-700 whitespace-nowrap"
            >
              Read Full O-Level Comparison Guide <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </Section>

      {/* Module 5: Total Cost & Funding Reality */}
      <Section
        id="costs"
        title="Total Cost of Studying in Malaysia"
        intro="Financial planning for Bangladeshi families: Tuition fees in MYR & BDT, monthly living budgets, and the Bangladesh Bank Student File remittance pathway."
      >
        <div className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="overflow-x-auto rounded-3xl border border-rule bg-white shadow-sm">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-rule bg-canvas-soft font-bold text-petrol-800">
                <tr>
                  <th className="p-4">Institution Category</th>
                  <th className="p-4">Annual Tuition (MYR)</th>
                  <th className="p-4">Annual Tuition (BDT)</th>
                  <th className="p-4">Degree Awarded</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rule text-slate-700">
                <tr>
                  <td className="p-4 font-bold text-petrol-800">Pre-U Foundation Programs (1 Year)</td>
                  <td className="p-4">RM 18,000 – 32,000 total</td>
                  <td className="p-4">~4.8L – 8.6L BDT</td>
                  <td className="p-4">Direct Bachelor Year 1 Entry (Skip A-Levels)</td>
                </tr>
                <tr>
                  <td className="p-4 font-bold text-petrol-800">Diploma Programs (2 – 2.5 Years Total)</td>
                  <td className="p-4">RM 36,000 – 56,000 total</td>
                  <td className="p-4">~9.7L – 15.1L BDT</td>
                  <td className="p-4">MQA Diploma + Direct Credit Transfer to Degree Yr 2</td>
                </tr>
                <tr>
                  <td className="p-4 font-bold text-petrol-800">Public Research Universities (UM, UTM, UKM, USM)</td>
                  <td className="p-4">RM 14,000 – 24,000 / yr</td>
                  <td className="p-4">~3.8L – 6.5L BDT</td>
                  <td className="p-4">Malaysian Public Degree</td>
                </tr>
                <tr>
                  <td className="p-4 font-bold text-petrol-800">Premier Private Dual-Award (Sunway, Taylor’s, APU, SEGi)</td>
                  <td className="p-4">RM 24,000 – 42,000 / yr</td>
                  <td className="p-4">~6.5L – 11.3L BDT</td>
                  <td className="p-4">UK Dual Degree / Malaysian Degree</td>
                </tr>
                <tr>
                  <td className="p-4 font-bold text-petrol-800">International Branch Campuses (UOW Malaysia, Xiamen MY)</td>
                  <td className="p-4">MYR 22,000 – 34,000 / yr</td>
                  <td className="p-4">~5.9L – 9.2L BDT</td>
                  <td className="p-4">Australian / International Branch Parchment</td>
                </tr>
                <tr>
                  <td className="p-4 font-bold text-petrol-800">Initial Visa &amp; EMGS Processing (One-Time)</td>
                  <td className="p-4">RM 2,800 – 3,500</td>
                  <td className="p-4">~75,000 – 95,000 BDT</td>
                  <td className="p-4">EMGS eVAL, Medical Screening &amp; Insurance</td>
                </tr>
                <tr>
                  <td className="p-4 font-bold text-petrol-800">Monthly Living Expenses (Food &amp; Dorm)</td>
                  <td className="p-4">RM 1,200 – 2,000 / mo</td>
                  <td className="p-4">~32,000 – 54,000 BDT</td>
                  <td className="p-4">Hostel, Meals, Local Transit, SIM (No hidden agency fee)</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="flex flex-col justify-between rounded-3xl bg-petrol-800 p-7 text-white shadow-sm sm:p-8">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-lime">Bank Student File Note</span>
              <h3 className="mt-2 text-xl font-bold">Bangladesh Bank Student File</h3>
              <p className="mt-3 text-xs leading-relaxed text-white/80">
                Unlike China’s full scholarship route, studying in Malaysia requires setting up an Authorized Dealer (AD) Bank Student File in Dhaka. This enables legal wire transfers of semester tuition directly to the Malaysian institution and releases an international Education Card for living expenses.
              </p>
            </div>

            <div className="mt-6 space-y-2.5 border-t border-white/20 pt-4">
              <Link
                href="/malaysia-study-cost-bangladesh"
                className="flex items-center gap-2 text-sm font-bold text-lime hover:underline"
              >
                Read Itemized Malaysia Cost Guide <ArrowRight size={16} />
              </Link>
              <Link
                href="/malaysia-scholarships-bangladesh"
                className="flex items-center gap-2 text-sm font-bold text-white hover:text-lime hover:underline"
              >
                Explore Malaysia Scholarships &amp; 10%–75% Merit Waivers <ArrowRight size={16} />
              </Link>
            </div>
          </div>
        </div>
      </Section>

      {/* Module 6: EMGS Visa & Residence Process */}
      <Section
        id="visa"
        tone="sage"
        title="EMGS Student Visa & Immigration Process"
        intro="The Malaysian student pass system is fully centralized under Education Malaysia Global Services (EMGS). Here is the 5-step official pathway from Dhaka to arrival."
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[
            {
              step: 'Step 1',
              title: 'Offer Letter',
              desc: 'Apply and receive an official Offer Letter from an MQA-accredited Malaysian institution.',
            },
            {
              step: 'Step 2',
              title: 'EMGS eVAL',
              desc: 'University submits passport and medical file to EMGS. Approval letter (eVAL) issued in 3–6 weeks.',
            },
            {
              step: 'Step 3',
              title: 'SEV in Dhaka',
              desc: 'Apply for Single Entry Visa (SEV) at Malaysian High Commission in Dhaka or via eVISA portal.',
            },
            {
              step: 'Step 4',
              title: 'Airport Meet',
              desc: 'Fly to KLIA. University officer meets and clears student at Immigration border control.',
            },
            {
              step: 'Step 5',
              title: 'Medical & i-KAD',
              desc: 'Complete 7-day post-arrival clinic check. Passport stamped with Student Pass sticker and i-KAD issued.',
            },
          ].map((item) => (
            <div key={item.step} className="rounded-3xl bg-white p-5 shadow-sm">
              <span className="text-xs font-black uppercase text-emerald-700">{item.step}</span>
              <h3 className="mt-2 text-sm font-bold text-petrol-800">{item.title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{item.desc}</p>
            </div>
          ))}
        </div>

        <div className="mt-8 rounded-3xl border border-rule bg-white p-6 shadow-sm">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                Official Regulatory Roadmap · 2027 Intake
              </span>
              <h3 className="text-base font-bold text-petrol-800">
                Deep Dive: EMGS eVAL Tracking, High Commission (Dhaka) Checklist & i-KAD
              </h3>
              <p className="mt-1 text-xs text-slate-600">
                Access percentage milestone breakdown (0% to 100%), required certificate attestations (Board & MoFA), Section 15 airport border escort protocols, and BDT 0 service terms.
              </p>
            </div>
            <Link
              href="/malaysia-student-visa-bangladesh"
              className="ed-btn ed-btn-signal min-h-[48px] px-6 text-xs font-bold whitespace-nowrap shrink-0"
            >
              Read Visa & eVAL Guide <ArrowRight size={16} />
            </Link>
          </div>
        </div>

        <div className="mt-6 text-center">
          <Link
            href="/malaysia-student-visa-bangladesh"
            className="ed-btn ed-btn-outline min-h-[48px] px-8 text-sm"
          >
            View Complete Malaysia Student Visa Guide <ArrowRight size={16} />
          </Link>
        </div>
      </Section>

      {/* Module 7: Work Rights & Career Pathways */}
      <Section
        id="work-rights"
        title="Work Rights and Post-Study Career Pathways"
        intro="Understand the realistic legal boundaries of part-time employment and post-graduation opportunities in Malaysia."
      >
        <div className="grid gap-8 lg:grid-cols-2">
          <div className="rounded-3xl border border-rule bg-white p-7 shadow-sm">
            <h3 className="text-lg font-bold text-petrol-800">Part-Time Student Work Regulations</h3>
            <ul className="mt-4 space-y-3 text-xs leading-relaxed text-slate-600">
              <li className="flex items-start gap-2.5">
                <span className="mt-1 size-1.5 shrink-0 rounded-full bg-emerald-700" />
                <span><strong>Permitted Hours:</strong> Maximum 20 hours per week strictly during semester breaks or vacations exceeding 7 days.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="mt-1 size-1.5 shrink-0 rounded-full bg-emerald-700" />
                <span><strong>Permitted Sectors:</strong> Restaurants, petrol stations, minimarkets, and hotels only. Work in other roles (e.g. cashiering, bars, entertainment) is prohibited.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="mt-1 size-1.5 shrink-0 rounded-full bg-emerald-700" />
                <span><strong>University Approval:</strong> A formal application must be endorsed by the university dean before commencing work.</span>
              </li>
            </ul>
          </div>

          <div className="rounded-3xl border border-rule bg-white p-7 shadow-sm">
            <h3 className="text-lg font-bold text-petrol-800">Post-Graduation Career Progression</h3>
            <ul className="mt-4 space-y-3 text-xs leading-relaxed text-slate-600">
              <li className="flex items-start gap-2.5">
                <span className="mt-1 size-1.5 shrink-0 rounded-full bg-emerald-700" />
                <span><strong>Employment Pass (EP):</strong> Multinational corporations (MNCs) in Greater KL and Penang actively hire STEM, IT, and Finance graduates under EP category visas.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="mt-1 size-1.5 shrink-0 rounded-full bg-emerald-700" />
                <span><strong>DE Rantau Nomad Visa:</strong> Tech and software graduates working remotely can transition to Malaysia’s official Digital Nomad Visa.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="mt-1 size-1.5 shrink-0 rounded-full bg-emerald-700" />
                <span><strong>UK/Australia Mobility:</strong> Dual-degree and branch-campus credentials allow seamless admission to postgraduate and career routes in the UK, Australia, and Singapore.</span>
              </li>
            </ul>
          </div>
        </div>
      </Section>

      {/* Module 8: Comparison with Alternatives */}
      <Section
        id="comparison"
        tone="sage"
        title="Comparing Malaysia with Alternative Destinations"
        intro="How does studying in Malaysia compare with China’s full-scholarship routes or direct study in the UK and Australia?"
      >
        <div className="overflow-x-auto rounded-3xl border border-rule bg-white shadow-sm">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-rule bg-canvas-soft font-bold text-petrol-800">
              <tr>
                <th className="p-4">Criteria</th>
                <th className="p-4 text-emerald-800">Study in Malaysia</th>
                <th className="p-4">Study in China</th>
                <th className="p-4">Direct UK / Australia</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-rule text-slate-700">
              <tr>
                <td className="p-4 font-bold text-petrol-800">Annual Tuition</td>
                <td className="p-4 font-bold text-emerald-800">RM 14,000 – 45,000 (~3.8L – 12L BDT)</td>
                <td className="p-4">0 BDT (CSC) / 12,000–30,000 RMB (~2.2L–5.6L BDT)</td>
                <td className="p-4">£15,000 – £35,000 (~23L – 55L BDT)</td>
              </tr>
              <tr>
                <td className="p-4 font-bold text-petrol-800">Annual Living Cost</td>
                <td className="p-4 font-bold text-emerald-800">~3.8L – 6.5L BDT / year</td>
                <td className="p-4">~2.2L – 3.5L BDT (Stipends offset for CSC)</td>
                <td className="p-4">~18L – 25L BDT / year</td>
              </tr>
              <tr>
                <td className="p-4 font-bold text-petrol-800">Medium of Instruction</td>
                <td className="p-4 font-bold text-emerald-800">English medium across international programs</td>
                <td className="p-4">English or Chinese (HSK required for bilingual)</td>
                <td className="p-4">English medium</td>
              </tr>
              <tr>
                <td className="p-4 font-bold text-petrol-800">Degree Type</td>
                <td className="p-4 font-bold text-emerald-800">UK/AU Branch, UK Dual, or Malaysian</td>
                <td className="p-4">Chinese National University Degree</td>
                <td className="p-4">UK or Australian Degree</td>
              </tr>
              <tr>
                <td className="p-4 font-bold text-petrol-800">Bank Student File</td>
                <td className="p-4 font-bold text-emerald-800">Required (Semester tuition wire transfer)</td>
                <td className="p-4">Not Required (Zero pre-departure tuition)</td>
                <td className="p-4">Required (Substantial financial solvency)</td>
              </tr>
              <tr>
                <td className="p-4 font-bold text-petrol-800">EduExpress Service Charge</td>
                <td className="p-4 font-bold text-emerald-800">BDT 0 (Free Service)</td>
                <td className="p-4">BDT 0 Pre-Visa / Package Fee Post-Visa</td>
                <td className="p-4">Standard Agency Terms</td>
              </tr>
            </tbody>
          </table>
        </div>
      </Section>

      {/* Module 9: FAQs */}
      <Section id="faq" title="Frequently Asked Questions" intro="Common questions from Bangladeshi students and parents regarding studying in Malaysia.">
        <FaqBlock items={faqs} />
      </Section>

      {/* Module 10: EduExpress Commitment & Sources */}
      <Section tone="sage" title="Our Transparent Service Commitment">
        <div className="grid gap-6 md:grid-cols-3">
          <div className="rounded-3xl bg-white p-6 shadow-sm">
            <h3 className="text-base font-bold text-petrol-800">BDT 0 Service Charge</h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              EduExpress charges zero service fees for Malaysian university applications, offer letter issuance, and EMGS visa guidance.
            </p>
          </div>
          <div className="rounded-3xl bg-white p-6 shadow-sm">
            <h3 className="text-base font-bold text-petrol-800">Official Direct Transfers</h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              Students pay application fees, EMGS visa charges, and tuition directly to the university’s official account via Bangladesh Bank student file.
            </p>
          </div>
          <div className="rounded-3xl bg-white p-6 shadow-sm">
            <h3 className="text-base font-bold text-petrol-800">Official Regulatory Sources</h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              Data verified against Malaysian Qualifications Agency (MQA), Education Malaysia Global Services (EMGS), and Ministry of Higher Education Malaysia (MoHE).
            </p>
            <ul className="mt-3 space-y-1.5 text-xs font-semibold text-petrol-800">
              {MALAYSIA_HUB_SOURCES.map((source) => (
                <li key={source.href}>
                  <a
                    href={source.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-start gap-1.5 underline-offset-4 hover:underline"
                  >
                    <ExternalLink size={12} className="mt-0.5 shrink-0 text-emerald-700" aria-hidden="true" />
                    <span>{source.label}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Section>

      {/* Module 11: Education Fit Assessment CTA */}
      <section id="check-eligibility" className="scroll-mt-20 bg-canvas-soft py-14">
        <div className={kit.wrap}>
          <div className="mx-auto max-w-3xl">
            <div className="mb-8 text-center">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-800">Free Assessment</span>
              <h2 className="mt-1 text-2xl font-bold sm:text-3xl text-petrol-800">Check Your Malaysia Eligibility & Cost</h2>
              <p className="mt-2 text-sm text-slate-600">
                Share your academic results and preferred subject. An EduExpress counselor will evaluate your direct admission and scholarship eligibility within one working day.
              </p>
            </div>
            <div className="rounded-3xl border border-rule bg-white p-6 shadow-sm sm:p-10">
              <EducationFitAssessment />
            </div>
          </div>
        </div>
      </section>
    </article>
  );
}
