import Link from 'next/link';
import { ArrowRight, Building2, Check, ExternalLink, FileText, GraduationCap, ShieldCheck, Wallet } from 'lucide-react';
import EducationFitAssessment from '@/components/assessment/EducationFitAssessment';
import SopReviewerCard from '@/components/assessment/SopReviewerCard';
import CscaMasterProOfferCard from '@/components/china/CscaMasterProOfferCard';
import { CtaBand, FaqBlock, JsonLd, PageHero, Section, TrustBar, kit } from '@/components/page/PageKit';
import { citationJsonLd } from '@/lib/json-ld';
import { ogImage, pageMetadata } from '@/lib/seo';

const SITE = 'https://eduexpressint.com';
const PATH = '/csc-scholarship-bangladesh';

export const metadata = pageMetadata({
  title: 'CSC Scholarship 2027–2028 Bangladesh: 306 Universities & Application Guide | EduExpress',
  description:
    'Complete 2027/2028 Chinese Government (CSC) Scholarship guide for Bangladeshi students: Type A & Type B routes across 306+ universities, stipends, CSCA rules & deadlines.',
  path: PATH,
  image: ogImage('china', 'A student at the I love NUIST sign on campus in Nanjing'),
  type: 'article',
  locale: 'en_BD',
  languages: {
    'en-BD': PATH,
    'bn-BD': '/bn/csc-scholarship-bangladesh',
    'x-default': PATH,
  },
});

const visaFirstTerms = 'No file opening charge. No EduExpress service fee before China visa approval. Any university, embassy, medical, translation, courier, deposit or other third-party fee required earlier must be itemized in writing before the student proceeds.';

// University and CSC amounts are quoted in CNY only: no fixed BDT exchange rate is assumed.
const cscCoverage = [
  {
    title: 'Full tuition waiver',
    detail: 'Tuition is covered by the Chinese Government Scholarship for awarded scholars, subject to the annual CSC review and the university’s programme terms.',
    icon: GraduationCap,
  },
  {
    title: 'On-campus accommodation',
    detail: 'Free university dormitory accommodation (single or double room) or housing stipend.',
    icon: Building2,
  },
  {
    title: 'Monthly living stipend',
    detail: 'Standard full CSC award: Bachelor’s CNY 2,500/month, Master’s & General Scholars CNY 3,000/month, PhD & Senior Scholars CNY 3,500/month.',
    icon: Wallet,
  },
  {
    title: 'Comprehensive insurance',
    detail: 'Comprehensive medical insurance valued under CSC policy at CNY 800 per year (CNY 400 for programmes under 6 months)—coverage, not cash.',
    icon: ShieldCheck,
  },
];

const cscTypes = [
  {
    type: 'Type A · bilateral programme',
    appliedThrough: 'Designated dispatching authorities / Chinese Embassy notices',
    bestFor: 'Students applying through government or bilateral nomination channels',
    deadline: 'Annual notice window (often opens in winter; closes around Jan–Mar)',
    keyNote: 'Subject to dispatching authority procedures and country eligibility (regional EU, AUN and PIF schemes do not apply automatically).',
  },
  {
    type: 'Type B · Chinese university programme',
    appliedThrough: 'Directly through designated Chinese universities (CSC agency code)',
    bestFor: 'Students applying directly via participating universities for degree tracks',
    deadline: 'University notice window (typically winter to spring for Sept entry)',
    keyNote: 'Submitted with the host university’s 5-digit Agency Number; whether pre-admission or an advisor letter is needed depends on each university’s call.',
  },
];

const requiredDocuments = [
  'CSC Online Application Form (completed on campuschina.org)',
  'Highest diploma or degree certificate (notarized or authenticated per the current call)',
  'Academic transcripts matching the latest qualification (or official pre-graduation proof)',
  'Study plan or research proposal (length follows the target university’s current guide)',
  'Recommendation letters (typically two from Professors or Associate Professors where specified)',
  'Foreigner Physical Examination Form (completed according to stay-duration instructions)',
  'Non-Criminal Record Certificate (Police Clearance Certificate)',
  'Language evidence (HSK, IELTS/TOEFL, MOI or interview, only where accepted by the call)',
  'Valid ordinary passport copy meeting the validity stated in the current call',
];

const faqs = [
  {
    question: 'Can Bangladeshi students apply for CSC Scholarship without IELTS?',
    answer: 'Only when the chosen university and CSC programme expressly accept alternatives such as a Medium of Instruction (MOI) certificate or university interview. Top-tier or English-medium programmes may still require IELTS, TOEFL, or CSCA.',
  },
  {
    question: 'What is the difference between CSC Type A and Type B for Bangladeshi applicants?',
    answer: 'Type A refers to bilateral / dispatching-authority routes (such as ministry or embassy calls), while Type B refers to applications submitted directly through designated Chinese universities using their Agency Number. Coverage depends on the actual scholarship award, not just Type A vs Type B.',
  },
  {
    question: 'Is there any application fee for CSC Scholarship?',
    answer: 'The official CSC portal (campuschina.org) does not charge a portal submission fee. Individual universities under Type B may require their own non-refundable university application fee (published examples range from CNY 400 to CNY 800 at universities such as Shandong, Zhejiang or Tsinghua), confirmed in each notice.',
  },
  {
    question: 'What are the age limits for CSC Scholarship applicants from Bangladesh?',
    answer: 'Published CSC criteria set exclusive upper limits: Bachelor’s applicants must be under 25, Master’s under 35, Doctoral (PhD) under 40, General Scholars under 45, and Senior Scholars under 50.',
  },
  {
    question: 'Where can Bangladeshi students check the 2027 CSC university list, Agency Numbers and admissions contacts?',
    answer: 'Each designated Chinese university publishes its current 5-digit CSC Agency Number and international admissions office contact on its official admission notice and on campuschina.org. EduExpress also maintains an indexed 306-university CSC directory alongside verified China university profiles so students can shortlist departments safely without relying on outdated third-party email sheets.',
  },
  {
    question: 'How do I get free CSCA Master Pro exam preparation when applying through EduExpress?',
    answer: 'Students who complete a free Education Fit Assessment and open a verified China undergraduate or CSC scholarship application file with EduExpress (BDT 0 file-opening charge; no EduExpress service fee before China visa approval) receive a complimentary CSCA Master Pro activation code (worth CNY 99 per intake on cscamaster.com). It unlocks unlimited attempts across 155 full-length mock papers, 21 timed official past papers, and 2,867 syllabus drills. Official CSCA exam registration (CNY 450–700) remains payable directly on the official csca.cn portal.',
  },
];

const related = [
  { label: 'CSC Scholarship University List 2027', href: '/updates/csc-scholarship-university-list-2027' },
  { label: 'Chinese Universities Open for 2027 Intake', href: '/updates/chinese-universities-open-for-2027-intake' },
  { label: 'Top MS in Computer Science & AI (2027 CSC)', href: '/updates/top-ms-computer-science-ai-china-csc-scholarship-2027' },
  { label: 'Confucius Institute Scholarship 2027 (CLEC)', href: '/updates/confucius-institute-scholarship-2027' },
  { label: 'CGS 2027/2028 Type A embassy notice', href: '/updates/cgs-2027-2028-type-a-scholarship-bangladesh' },
  { label: 'China scholarships: every route compared', href: '/china-scholarships-bangladesh' },
  { label: 'CSC Type A bilateral guide', href: '/updates/how-to-apply-csc-type-a-scholarship-complete-guide' },
  { label: 'Complete CSC universities list (306)', href: '/updates/complete-csc-universities-list-2027' },
  { label: '2027 CSCA entrance test guide', href: '/updates/csca-guide-study-in-china' },
  { label: 'CSCA University Policy 2026–2028', href: '/updates/csca-exam-guide-chinese-universities-2026-2027' },
  { label: 'CSCA ভর্তি পরীক্ষার গাইড (বাংলা)', href: '/bn/csca-exam-bangladesh' },
  { label: 'China intakes and deadlines', href: '/china-intakes-deadlines' },
  { label: 'China admission requirements', href: '/china-admission-requirements' },
  { label: 'Study in China without IELTS', href: '/study-in-china-without-ielts' },
  { label: 'Study Costs & Budgeting', href: '/study-in-china-cost-bangladesh' },
  { label: 'Life in China for Bangladeshi students', href: '/life-in-china-bangladeshi-students' },
  { label: 'Bangladesh-China data & cost report', href: '/china-study-report-bangladesh' },
  { label: 'China program & tuition finder', href: '/programs' },
  { label: 'CSC স্কলারশিপ সম্পূর্ণ গাইড (বাংলা)', href: '/bn/csc-scholarship-bangladesh' },
  { label: 'Study in China from Bangladesh', href: '/study-in-china-from-bangladesh' },
];

const structuredData = {
  '@context': 'https://schema.org',
  '@type': ['WebPage', 'Article'],
  '@id': `${SITE}${PATH}#page`,
  url: `${SITE}${PATH}`,
  headline: 'CSC Scholarship from Bangladesh: Type A, Type B & Complete Rules',
  name: 'CSC Scholarship from Bangladesh (Chinese Government Scholarship)',
  description: 'Guide for Bangladeshi students applying for CSC Chinese Government Scholarships.',
  inLanguage: 'en-BD',
  mainEntityOfPage: `${SITE}${PATH}`,
  image: `${SITE}/og/china.jpg`,
  primaryImageOfPage: { '@type': 'ImageObject', url: `${SITE}/og/china.jpg` },
  datePublished: '2026-11-15T00:00:00Z',
  dateModified: '2026-11-15T00:00:00Z',
  author: { '@id': `${SITE}/#organization` },
  reviewedBy: { '@id': `${SITE}/#organization` },
  isPartOf: { '@id': `${SITE}/#website` },
  publisher: { '@id': `${SITE}/#organization` },
  breadcrumb: { '@id': `${SITE}${PATH}#breadcrumb` },
  ...citationJsonLd([
    { label: 'Chinese Government Scholarship Portal (CampusChina)', href: 'https://www.campuschina.org/' },
    { label: 'China Scholastic Competency Assessment (CSCA)', href: 'https://csca.cn/' },
    { label: 'CSCA Master — Independent CSCA Mock Exam & Preparation Platform', href: 'https://www.cscamaster.com/' },
    { label: 'Chinese Embassy Bangladesh Consular Notices', href: 'https://bd.china-embassy.gov.cn/eng/' },
    { label: 'Chinese Visa Application Service Center Dhaka (CVASC)', href: 'https://www.visaforchina.cn/DAC4_EN/' },
  ]),
};

export default function CscScholarshipBangladeshPage() {
  return (
    <>
      <JsonLd data={structuredData} />

      <PageHero
        path={PATH}
        trail={[{ name: 'Study in China', path: '/study-in-china-from-bangladesh' }, { name: 'CSC scholarship' }]}
        eyebrow="China Fully Funded Scholarship 2027/2028"
        title="CSC Scholarship 2027: Application Guide & Requirements."
        lead="For awarded scholars, the 2027/2028 Chinese Government Scholarship (CSC / CGS) is a premier fully funded award covering 100% tuition, free university housing, comprehensive medical insurance, and a monthly stipend of CNY 2,500 to 3,500 for undergraduate, Master's, and Doctoral students."
        actions={
          <>
            <a href="#csc-assessment" className="ed-btn ed-btn-signal min-h-[52px] px-7">Check your CSC eligibility <ArrowRight size={18} aria-hidden="true" /></a>
            <a href="#sop-reviewer" className="ed-btn ed-btn-outline min-h-[52px] px-7">AI Study Plan Reviewer</a>
            <a href="https://www.campuschina.org/" target="_blank" rel="noopener noreferrer" className="ed-btn ed-btn-outline min-h-[52px] px-7">
              Official portal: campuschina.org <ExternalLink size={16} aria-hidden="true" /><span className="sr-only">(opens in a new tab)</span>
            </a>
            <Link href="/bn/csc-scholarship-bangladesh" hrefLang="bn-BD" lang="bn" className="ed-btn ed-btn-outline min-h-[52px] px-7">
              বাংলায় CSC গাইড
            </Link>
          </>
        }
        aside={
          <div className={kit.cardDark}>
            <p className="text-[21px] font-semibold leading-[1.3] text-lime">A full CSC award at a glance</p>
            <dl className="mt-4 divide-y divide-white/15">
              {[
                ['Tuition', 'Full waiver'],
                ['Stipend', 'CNY 2,500–3,500 / month'],
                ['Housing', 'University dormitory or housing stipend'],
                ['CSCA Master Pro', 'Free (CNY 99 value) on file opening'],
                ['EduExpress terms', 'No service fee before visa approval'],
              ].map(([term, value]) => (
                <div key={term} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3.5">
                  <dt className="text-[15px] text-white/75">{term}</dt>
                  <dd className="text-[17px] font-semibold text-white">{value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 border-t border-white/15 pt-4 text-[15px] leading-6 text-white/80">
              Scholarships are competitive. Meeting the age or qualification criteria makes you eligible to apply; it does not secure an award.
            </p>
          </div>
        }
      />

      <TrustBar />

      <div className="mx-auto max-w-[1200px] px-5 sm:px-6 lg:px-8 mt-10">
        <div className="rounded-2xl border-2 border-signal/25 bg-peach/70 p-6 sm:p-7 shadow-sm">
          <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-5">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 rounded-full bg-signal px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-white">
                Official 2027/2028 Embassy Notice
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-petrol-800">
                Chinese Government Scholarship (CGS) Type A Open for Bangladesh
              </h2>
              <p className="max-w-2xl text-[15px] sm:text-[16px] leading-relaxed text-ink-soft">
                The Embassy of China in Bangladesh has opened CGS 2027/2028 Type A applications for Bachelor’s, Master’s, Doctoral, and Scholar programs with full tuition, dorm, stipends &amp; airfare. Deadline: <strong>10 January 2027</strong> on campuschina.org.
              </p>
            </div>
            <Link
              href="/updates/cgs-2027-2028-type-a-scholarship-bangladesh"
              className="ed-btn ed-btn-signal shrink-0 whitespace-nowrap px-6 py-3.5 text-base shadow-sm font-bold"
            >
              View 2027 Checklist &amp; Guide <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>

      <Section
        title="China Fully Funded Scholarship: What Does CSC 2027 Cover?"
        intro="The Chinese Government Scholarship (CSC) is premier fully funded award in China for 2027/2028, offering full tuition, accommodation, and living stipends for Bachelor, Master, and PhD students from Bangladesh."
        action={<Link href="/china-scholarships-bangladesh" className="ed-btn ed-btn-outline min-h-[48px] px-6">Compare every scholarship route <ArrowRight size={16} aria-hidden="true" /></Link>}
      >
        <div data-anim="stagger" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {cscCoverage.map(item => (
            <div key={item.title} className={kit.cardSage}>
              <span className={kit.icon}><item.icon size={22} aria-hidden="true" /></span>
              <h3 className={`mt-5 ${kit.h3}`}>{item.title}</h3>
              <p className="mt-2 text-[15px] leading-6 text-ink-soft">{item.detail}</p>
            </div>
          ))}
        </div>
        <div className={`mt-5 ${kit.cardLime}`}>
          <h3 className={kit.h3}>Know the coverage limits</h3>
          <ul className="mt-3 grid gap-x-8 gap-y-2.5 md:grid-cols-2">
            {[
              'A partial scholarship can fund only some of these items. Read the written coverage of your specific award.',
              'Airfare is included only where your specific award expressly covers it.',
              'Continued funding can depend on an annual review of academic progress, attendance and conduct.',
              'Keep CNY and BDT separate until a rate is supplied, and plan the cash you need before the first stipend arrives.',
            ].map(item => (
              <li key={item} className="flex items-start gap-2.5 text-[16px] leading-7 text-ink-soft">
                <Check size={17} className="mt-1.5 shrink-0 text-petrol-800" aria-hidden="true" />{item}
              </li>
            ))}
          </ul>
          <p className="mt-4 border-t border-petrol-800/10 pt-3.5 text-[15px] leading-6 text-ink-soft">
            Planning dormitory life, halal dining, and day-to-day living costs on a monthly CSC stipend? Read our{' '}
            <Link href="/life-in-china-bangladeshi-students" className="font-semibold text-petrol-800 underline underline-offset-4">
              life in China guide for Bangladeshi students
            </Link>.
          </p>
        </div>
      </Section>

      <Section
        tone="sage"
        title="CSC Type A vs Type B for Bangladeshi students."
        intro="These labels identify application routes. Type A is not a synonym for full funding, and Type B does not mean partial funding."
      >
        <div data-anim="stagger" className="grid gap-5 md:grid-cols-2">
          {cscTypes.map(item => (
            <article key={item.type} className={kit.card}>
              <span className={kit.badge}>{item.type}</span>
              <h3 className={`mt-4 ${kit.h3}`}>{item.appliedThrough}</h3>
              <dl className="mt-4 divide-y divide-canvas-soft border-y border-canvas-soft text-[16px]">
                <div className="py-3"><dt className="text-[14px] font-semibold text-ink-soft">Target group</dt><dd className="mt-1 text-petrol-800">{item.bestFor}</dd></div>
                <div className="py-3"><dt className="text-[14px] font-semibold text-ink-soft">Typical window</dt><dd className="mt-1 font-semibold text-petrol-800">{item.deadline}</dd></div>
              </dl>
              <p className="mt-4 text-[15px] leading-6 text-ink-soft">{item.keyNote}</p>
            </article>
          ))}
        </div>
        <p className="mt-6 text-[16px] leading-7 text-ink-soft">
          Windows vary by year and by university. Check the current notice for your route, follow our{' '}
          <Link href="/updates/how-to-apply-csc-type-a-scholarship-complete-guide" className="font-semibold text-petrol-800 underline underline-offset-4">step-by-step CSC Type A scholarship application guide</Link>, explore the{' '}
          <Link href="/updates/csc-scholarship-university-list-2027" className="font-semibold text-petrol-800 underline underline-offset-4">2027 CSC scholarship university list directory</Link>{' '}
          alongside the{' '}
          <Link href="/updates/complete-csc-universities-list-2027" className="font-semibold text-petrol-800 underline underline-offset-4">306 participating CSC universities directory</Link>,
          browse{' '}
          <Link href="/china-universities" className="font-semibold text-petrol-800 underline underline-offset-4">China university profiles &amp; requirements</Link>{' '}
          (including sample 2027 Type B calls like{' '}
          <Link href="/updates/china-medical-university-csc-scholarship-2027" className="font-semibold text-petrol-800 underline underline-offset-4">China Medical University CSC</Link> and{' '}
          <Link href="/updates/nanjing-university-csc-type-b-scholarship-2027" className="font-semibold text-petrol-800 underline underline-offset-4">Nanjing University CSC</Link>, as well as CSC-designated profiles such as{' '}
          <Link href="/universities/yangzhou-university" className="font-semibold text-petrol-800 underline underline-offset-4">Yangzhou University</Link> and{' '}
          <Link href="/universities/henan-university-of-technology" className="font-semibold text-petrol-800 underline underline-offset-4">Henan University of Technology</Link>),
          and see{' '}
          <Link href="/china-intakes-deadlines" className="font-semibold text-petrol-800 underline underline-offset-4">China intakes and deadlines</Link> for the March and September 2027 windows.
        </p>
      </Section>

      <Section
        title="Required document checklist for Bangladesh."
        intro="Requirements vary by programme, degree level and university notice. Prepare authentic, consistent records matching your current CSC and university call."
      >
        <ol data-anim="stagger" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {requiredDocuments.map((doc, index) => (
            <li key={doc} className={`flex items-start gap-3.5 ${kit.cardSage} !p-5`}>
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-lime font-display text-[16px] font-black text-petrol-800" aria-hidden="true">{index + 1}</span>
              <span className="text-[16px] leading-6 text-petrol-800">{doc}</span>
            </li>
          ))}
        </ol>
        <p className="mt-6 flex items-start gap-2.5 text-[15px] leading-6 text-ink-soft">
          <FileText size={18} className="mt-0.5 shrink-0 text-petrol-800" aria-hidden="true" />
          The receiving university or authority sets the final checklist. Your admission documents support both self-funded and scholarship applications.
        </p>
      </Section>

      <Section
        id="csca-master-pro"
        title="Complimentary CSCA Master Pro Access for EduExpress Applicants."
        intro="Undergraduate CSC scholarship and Chinese university applicants need strong CSCA scores. Open your verified China file with EduExpress at BDT 0 file-opening fee and receive full CSCA Master Pro access on cscamaster.com."
      >
        <CscaMasterProOfferCard assessmentHref="#csc-assessment" />
      </Section>

      <Section
        id="sop-reviewer"
        tone="sage"
        title="Critique your CSC study plan with Gemini AI."
        intro="The study plan is the single most scrutinised document in CSC Type A, Type B, and university scholarship reviews. Evaluate your draft against Chinese university rubrics before submitting."
      >
        <SopReviewerCard />
      </Section>

      <Section tone="navy" title="EduExpress China visa-first policy." intro={visaFirstTerms}>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Link href="/china-visa-first-policy" className="ed-btn ed-btn-signal min-h-[52px] px-7">Read the visa-first policy <ArrowRight size={18} aria-hidden="true" /></Link>
          <Link href="/fees-and-transparency" className="ed-btn ed-btn-on-dark min-h-[52px] px-7">How we handle fees</Link>
        </div>
      </Section>

      <FaqBlock items={faqs} tone="sage" />

      <Section id="csc-assessment" title="Check your CSC scholarship fit." intro="Share your GPA, major, and intake. Our team will evaluate your chances for CSC Type A & Type B routes in writing.">
        <EducationFitAssessment />
      </Section>

      <Section tone="sage" title="Keep planning your scholarship.">
        <nav aria-label="Related China guides">
          <ul data-anim="stagger" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {related.map(item => (
              <li key={item.href}>
                <Link href={item.href} className="flex min-h-[64px] items-center justify-between gap-4 rounded-3xl bg-white px-5 py-4 text-[16px] font-semibold text-petrol-800 transition-colors hover:bg-lime-pale">
                  {item.label}<ArrowRight size={17} className="shrink-0" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </Section>

      <CtaBand title="Find your scholarship route." text="Share your qualifications, intended major and budget. A counsellor replies within one working day with suitable CSC and university scholarship routes and the costs that remain." />
    </>
  );
}
