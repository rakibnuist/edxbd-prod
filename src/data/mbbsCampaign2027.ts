export type MbbsCampaignTier = 'budget' | 'flagship' | 'scholarship';

export interface MbbsCampaignUniversity {
  id: string;
  moeNo: number;
  name: string;
  acronym: string;
  city: string;
  province: string;
  tierLabel: string;
  category: 'budget' | 'flagship';
  hasScholarshipHighlight: boolean;
  logo: string;
  tuitionRmb: number;
  hostelRmb: number;
  otherFeesRmb: number;
  hospitalNote: string;
  scholarshipSummary: string;
  cscaRule: string;
  englishRule: string;
  targetGpa: string;
  hskRule: string;
  profileSlug: string;
}

export const MBBS_VISA_FIRST_TERMS =
  'No file opening charge. No EduExpress service fee before China visa approval. Any university, embassy, medical, translation, courier, deposit or other third-party fee required earlier must be itemized in writing before the student proceeds.';

export const MBBS_STANDARD_DISCLAIMER =
  'EduExpress International provides admission and visa-application guidance under written service terms. Final admission, scholarship award, and visa issuance decisions rest solely with the respective universities and official embassy authorities.';

export const MBBS_CNY_TO_BDT_ESTIMATE = 17.2;

export const MOE_45_LOGO_MAP: Record<string, string> = {
  'anhui-medical-university': '/images/universities/medical-logos/anhui-medical-university.jpg',
  'beihua-university': '/images/universities/medical-logos/beihua-university.png',
  'capital-medical-university': '/images/universities/medical-logos/capital-medical-university.png',
  'china-medical-university': '/images/universities/medical-logos/china-medical-university.png',
  'chongqing-medical-university': '/images/universities/medical-logos/chongqing-medical-university.png',
  ctgu: '/images/universities/medical-logos/ctgu.png',
  'dalian-medical-university': '/images/universities/medical-logos/dalian-medical-university.svg',
  'fudan-university': '/images/universities/medical-logos/fudan-university.svg',
  'fujian-medical-university': '/images/universities/medical-logos/fujian-medical-university.gif',
  'guangxi-medical-university': '/images/universities/medical-logos/guangxi-medical-university.png',
  'guangzhou-medical-university': '/images/universities/medical-logos/guangzhou-medical-university.jpg',
  'harbin-medical-university': '/images/universities/medical-logos/harbin-medical-university.png',
  'huazhong-university-of-science-and-technology': '/images/universities/medical-logos/huazhong-university-of-science-and-technology.png',
  'jiangsu-university': '/images/universities/medical-logos/jiangsu-university.png',
  'jilin-university': '/images/universities/medical-logos/jilin-university.png',
  'jinan-university': '/images/universities/medical-logos/jinan-university.svg',
  'jinzhou-medical-university': '/images/universities/medical-logos/jinzhou-medical-university.jpeg',
  'kunming-medical-university': '/images/universities/medical-logos/kunming-medical-university.png',
  'nanjing-medical-university': '/images/universities/medical-logos/nanjing-medical-university.jpg',
  'nankai-university': '/images/universities/medical-logos/nankai-university.svg',
  'ningbo-university': '/images/universities/medical-logos/ningbo-university.svg',
  'north-sichuan-medical-college': '/images/universities/medical-logos/north-sichuan-medical-college.png',
  ntu: '/images/universities/medical-logos/ntu.svg',
  'peking-university-health-science-center': '/images/universities/medical-logos/peking-university-health-science-center.svg',
  'qingdao-university': '/images/universities/medical-logos/qingdao-university.svg',
  'shandong-university': '/images/universities/medical-logos/shandong-university.svg',
  'shanghai-jiao-tong-university': '/images/universities/medical-logos/shanghai-jiao-tong-university.svg',
  'shantou-university': '/images/universities/medical-logos/shantou-university.png',
  'shihezi-university': '/images/universities/medical-logos/shihezi-university.png',
  'sichuan-university': '/images/universities/medical-logos/sichuan-university.svg',
  'soochow-university': '/images/universities/medical-logos/soochow-university.png',
  'southeast-university': '/images/universities/medical-logos/southeast-university.png',
  'southern-medical-university': '/images/universities/medical-logos/southern-medical-university.png',
  'southwest-medical-university': '/images/universities/medical-logos/southwest-medical-university.jpg',
  'sun-yat-sen-university': '/images/universities/medical-logos/sun-yat-sen-university.png',
  'tianjin-medical-university': '/images/universities/medical-logos/tianjin-medical-university.png',
  'tongji-university': '/images/universities/medical-logos/tongji-university.svg',
  'wenzhou-medical-university': '/images/universities/medical-logos/wenzhou-medical-university.svg',
  'wuhan-university': '/images/universities/medical-logos/wuhan-university.png',
  'xiamen-university': '/images/universities/medical-logos/xiamen-university.svg',
  'xian-jiaotong-university': '/images/universities/medical-logos/xian-jiaotong-university.png',
  'xuzhou-medical-university': '/images/universities/medical-logos/xuzhou-medical-university.jpg',
  'yangzhou-university': '/images/universities/medical-logos/yangzhou-university.png',
  'zhejiang-university': '/images/universities/medical-logos/zhejiang-university.svg',
  zzu: '/images/universities/medical-logos/zzu.png',
};

export const MBBS_CAMPAIGN_UNIVERSITIES: readonly MbbsCampaignUniversity[] = [
  {
    id: 'wmu',
    moeNo: 24,
    name: 'Wenzhou Medical University',
    acronym: 'WMU',
    city: 'Wenzhou',
    province: 'Zhejiang',
    tierLabel: 'Provincial Flagship Medical',
    category: 'flagship',
    hasScholarshipHighlight: true,
    logo: '/images/universities/medical-logos/wenzhou-medical-university.svg',
    tuitionRmb: 33000,
    hostelRmb: 4400,
    otherFeesRmb: 1400,
    hospitalNote: '8,500+ bed Grade-3A affiliated hospital network',
    scholarshipSummary: 'Freshman awards up to CNY 20,000 (20k / 10k / 5k) + Zhejiang Govt options',
    cscaRule: 'CSCA: Mathematics & Chemistry in English',
    englishRule: 'Accepted English evidence + entrance assessment',
    targetGpa: 'HSC Science GPA 4.2+ (75%+)',
    hskRule: 'HSK-4 before clinical year',
    profileSlug: 'wenzhou-medical-university',
  },
  {
    id: 'zzu',
    moeNo: 29,
    name: 'Zhengzhou University',
    acronym: 'ZZU',
    city: 'Zhengzhou',
    province: 'Henan',
    tierLabel: 'Project 211 · Double First-Class',
    category: 'flagship',
    hasScholarshipHighlight: true,
    logo: '/images/universities/medical-logos/zzu.png',
    tuitionRmb: 35000,
    hostelRmb: 4500,
    otherFeesRmb: 1700,
    hospitalNote: '10,000+ bed affiliated clinical teaching hospitals',
    scholarshipSummary: 'Henan Govt Scholarship (CNY 15,000) + ZZU President Merit options',
    cscaRule: 'CSCA / University academic interview',
    englishRule: 'IELTS / Duolingo / verified English-medium evidence',
    targetGpa: 'HSC Science GPA 4.2+ (75%+)',
    hskRule: 'HSK-4 before clinical rotation',
    profileSlug: 'zzu',
  },
  {
    id: 'fjmu',
    moeNo: 27,
    name: 'Fujian Medical University',
    acronym: 'FJMU',
    city: 'Fuzhou',
    province: 'Fujian',
    tierLabel: 'Provincial Key Medical',
    category: 'flagship',
    hasScholarshipHighlight: true,
    logo: '/images/universities/medical-logos/fujian-medical-university.gif',
    tuitionRmb: 35000,
    hostelRmb: 4500,
    otherFeesRmb: 1700,
    hospitalNote: 'Provincial Grade-3A clinical teaching hospital network',
    scholarshipSummary: 'Fujian Provincial Govt Scholarship (up to CNY 30,000) + FJMU Freshman',
    cscaRule: 'University interview & science screening',
    englishRule: 'English proficiency proof or English-medium schooling',
    targetGpa: 'HSC Science GPA 4.0+ (70%+)',
    hskRule: 'HSK-4 before internship',
    profileSlug: 'fujian-medical-university',
  },
  {
    id: 'nbu',
    moeNo: 25,
    name: 'Ningbo University',
    acronym: 'NBU',
    city: 'Ningbo',
    province: 'Zhejiang',
    tierLabel: 'Double First-Class',
    category: 'flagship',
    hasScholarshipHighlight: true,
    logo: '/images/universities/medical-logos/ningbo-university.svg',
    tuitionRmb: 30000,
    hostelRmb: 4500,
    otherFeesRmb: 1700,
    hospitalNote: 'Modern coastal teaching hospitals in Zhejiang',
    scholarshipSummary: 'Ningbo Municipal Scholarship (CNY 30,000) + NBU Merit Awards',
    cscaRule: 'CSCA / academic interview',
    englishRule: 'English proficiency evidence + interview',
    targetGpa: 'HSC Science GPA 4.2+ (75%+)',
    hskRule: 'HSK-4 before Year 4',
    profileSlug: 'ningbo-university',
  },
  {
    id: 'cqmu',
    moeNo: 36,
    name: 'Chongqing Medical University',
    acronym: 'CQMU',
    city: 'Chongqing',
    province: 'Chongqing',
    tierLabel: 'Key Public Medical University',
    category: 'flagship',
    hasScholarshipHighlight: true,
    logo: '/images/universities/medical-logos/chongqing-medical-university.png',
    tuitionRmb: 30000,
    hostelRmb: 4800,
    otherFeesRmb: 1250,
    hospitalNote: '10,000+ bed Grade-3A state hospital system',
    scholarshipSummary: 'CNY 15,000 first-year award for 30% of admitted freshmen',
    cscaRule: 'CSCA: Mathematics in English',
    englishRule: 'IELTS 6.0 / TOEFL 85 / Duolingo 105 / English-medium high school',
    targetGpa: 'Minimum 70% in HSC Science exit exams',
    hskRule: 'Medical Chinese integrated in curriculum',
    profileSlug: 'chongqing-medical-university',
  },
  {
    id: 'ctgu',
    moeNo: 32,
    name: 'China Three Gorges University',
    acronym: 'CTGU',
    city: 'Yichang',
    province: 'Hubei',
    tierLabel: 'Budget MOE-45 Public Tier',
    category: 'budget',
    hasScholarshipHighlight: true,
    logo: '/images/universities/medical-logos/ctgu.png',
    tuitionRmb: 24000,
    hostelRmb: 3600,
    otherFeesRmb: 1500,
    hospitalNote: 'Affiliated Grade-3A hospitals in Yichang, Hubei',
    scholarshipSummary: 'CTGU Academic Merit Awards (20%–50% tuition for top performers)',
    cscaRule: 'University academic interview',
    englishRule: 'English proficiency proof + interview',
    targetGpa: 'HSC Science GPA 3.8+ (65%+)',
    hskRule: 'HSK-4 before internship',
    profileSlug: 'ctgu',
  },
  {
    id: 'ntu',
    moeNo: 21,
    name: 'Nantong University',
    acronym: 'NTU',
    city: 'Nantong',
    province: 'Jiangsu',
    tierLabel: 'Budget MOE-45 Public Tier',
    category: 'budget',
    hasScholarshipHighlight: true,
    logo: '/images/universities/medical-logos/ntu.svg',
    tuitionRmb: 26000,
    hostelRmb: 4000,
    otherFeesRmb: 1600,
    hospitalNote: 'Large Jiangsu provincial affiliated medical hospital',
    scholarshipSummary: 'NTU Freshman & Annual Merit Awards (CNY 4,000–12,000/yr)',
    cscaRule: 'University academic interview',
    englishRule: 'English proficiency evidence + interview',
    targetGpa: 'HSC Science GPA 4.0+ (70%+)',
    hskRule: 'HSK-4 before internship',
    profileSlug: 'ntu',
  },
  {
    id: 'nsmc',
    moeNo: 41,
    name: 'North Sichuan Medical College',
    acronym: 'NSMC',
    city: 'Nanchong',
    province: 'Sichuan',
    tierLabel: 'Budget MOE-45 Public Tier',
    category: 'budget',
    hasScholarshipHighlight: false,
    logo: '/images/universities/medical-logos/north-sichuan-medical-college.png',
    tuitionRmb: 26000,
    hostelRmb: 3800,
    otherFeesRmb: 1500,
    hospitalNote: 'Dedicated medical college affiliated teaching hospitals',
    scholarshipSummary: 'NSMC Merit & Freshman Awards (CNY 3,000–10,000)',
    cscaRule: 'University academic interview',
    englishRule: 'English proficiency evidence + interview',
    targetGpa: 'HSC Science GPA 3.8+ (65%+)',
    hskRule: 'HSK-4 before internship',
    profileSlug: 'north-sichuan-medical-college',
  },
] as const;

export const MBBS_COST_COMPARISON_ROWS = [
  {
    factor: 'Upfront Admission / Seat Payment',
    bdPrivate: 'BDT 12,74,400+ upfront on Day 1 under MOHFW fee structure (plus college charges)',
    chinaMoe: 'Zero capitation donation. Tuition is paid year-by-year directly to the Chinese public university.',
  },
  {
    factor: 'Annual Tuition (English MBBS)',
    bdPrivate: 'Fixed multi-year installment structure + separate clinical, prof exam & internship costs',
    chinaMoe: 'CNY 24,000–35,000/yr (~BDT 4.1L–6.0L/yr at CNY 1 ≈ BDT 17.2) across featured MOE-45 schools',
  },
  {
    factor: 'Estimated 6-Year Study Cost',
    bdPrivate: 'Typically BDT 35 – 45+ Lakh including hostel, development, exam & living expenses',
    chinaMoe: 'Approx. BDT 32 – 44 Lakh gross before scholarships (tuition + dorm + insurance; living costs itemized separately)',
  },
  {
    factor: 'Teaching Hospital Scale',
    bdPrivate: '250 – 750 bed private medical college hospitals (varies widely by institution)',
    chinaMoe: 'Grade-3A public hospitals with 2,500 to 10,000+ beds (e.g., ZZU 10,000+, CQMU 10,000+, WMU 8,500+)',
  },
  {
    factor: 'First-Year & Merit Scholarships',
    bdPrivate: 'Limited strictly to statutory indigent quota seats',
    chinaMoe: 'Competitive Freshman & Provincial awards (CNY 5,000–30,000/yr) assessed on academic & CSCA merit',
  },
  {
    factor: 'Bangladesh Practice Licensing',
    bdPrivate: 'Direct BMDC provisional registration after final prof & internship',
    chinaMoe: 'Complete MOE-45 + WDOMS degree & clinical training → sit BMDC Registration Qualifying Exam (RQE) in Dhaka',
  },
] as const;

export const MBBS_BMDC_STEPS = [
  {
    step: 'Step 01 · Before Admission',
    title: 'Verify MOE-45 English Authorization & Biology Baseline',
    detail:
      'No pre-departure BMDC Eligibility Certificate is required anymore. However, to sit the BMDC RQE later, your university MUST be on China’s official 45 MOE English-medium MBBS list and WDOMS, and your HSC Science record should satisfy BMDC Biology (GP ≥ 3.50) and study-gap rules.',
  },
  {
    step: 'Step 02 · During 6 Years in China',
    title: 'Complete On-Campus Degree, HSK & Clinical Internship',
    detail:
      'Finish all 5 years of English-taught medical study plus 1 year of supervised clinical internship. Build medical Chinese (HSK-4 is typically required before hospital rotations or graduation) and retain all original passports, X1 visa records, and transcripts.',
  },
  {
    step: 'Step 03 · Returning to Bangladesh',
    title: 'Pass BMDC RQE & Complete Registration',
    detail:
      'Upon returning home, submit your verified degree and study records to BMDC, pass the biannual Registration Qualifying Examination (RQE) in Dhaka, and complete the applicable internship/registration steps to practice medicine legally in Bangladesh.',
  },
] as const;

export const MBBS_EARLY_ACTION_REASONS = [
  {
    title: 'Time to Prepare for CSCA Subjects',
    body: 'Top MOE-45 medical universities (including WMU, CQMU, ZZU, and Ningbo) screen applicants through CSCA (Mathematics, Chemistry, or Physics in English). Starting early gives you structured preparation time rather than rushing exams.',
  },
  {
    title: 'First-Round Freshman Scholarship Quotas',
    body: 'Provincial and freshman medical awards (such as WMU up to CNY 20,000, CQMU CNY 15,000 for 30% of intake, and Fujian/Ningbo grants) are competitive and allocated on complete early applications.',
  },
  {
    title: 'Document & Recognition Verification Buffer',
    body: 'Checking HSC Biology GP ≥ 3.50, passport validity, notarized transcripts, police clearance, and university quotas early lets you choose your preferred hospital city before seats fill.',
  },
] as const;

export const MBBS_CAMPAIGN_FAQS = [
  {
    question: 'Can Bangladeshi graduates from Chinese MOE-45 medical universities practice in Bangladesh?',
    answer:
      'Yes. Graduates from China’s 45 MOE-authorized English-medium MBBS universities (also listed in WDOMS) who meet BMDC’s HSC Science/Biology baseline and complete their full in-person degree and clinical training can sit the BMDC Registration Qualifying Examination (RQE) in Dhaka and register to practice in Bangladesh.',
  },
  {
    question: 'Do I still need a pre-departure BMDC Eligibility Certificate before going to China?',
    answer:
      'No pre-departure BMDC Eligibility Certificate is required anymore to begin MBBS abroad. Still, we verify your SSC/HSC Science GPA, HSC Biology grade (≥ 3.50), study gap, and the exact MOE-45 English-medium authorization before you apply so your future RQE pathway stays protected.',
  },
  {
    question: 'What is EduExpress International’s exact China service fee and when is it paid?',
    answer:
      'No file opening charge and no EduExpress service fee before China visa approval. EduExpress’s full China package service fee is BDT 200,000, payable 100% after China visa approval (covering admission support, visa processing, BD medical checkup, pre-departure briefing, one-way Dhaka–China air ticket, and airport pickup). University application fees, seat deposits, translation/notarization/courier, and university tuition/dorm/insurance are paid separately and itemized in writing on your ClearCost Sheet before you proceed.',
  },
  {
    question: 'How do EduExpress China payment protection options (Option A & Option B) work?',
    answer:
      'Option A requires BDT 0 upfront deposit: students submit original academic documents and original passport as documented security until visa issuance. Option B allows students to retain their original documents by paying a BDT 15,000 refundable/deductible security deposit, which is credited toward the BDT 200,000 service package upon China visa approval.',
  },
  {
    question: 'Is IELTS or CSCA mandatory for English-medium MBBS in China?',
    answer:
      'Requirements vary by university. Several MOE-45 universities require CSCA subjects in English (for example, WMU requires Math & Chemistry; CQMU requires Math in English) and English proficiency proof (IELTS 6.0, Duolingo 100–105, TOEFL 80–85, or accepted English-medium schooling evidence). Your EduFit assessment matches your exact scores to eligible universities and includes CSCA preparation support.',
  },
  {
    question: 'Are 100% free full scholarships available for English-taught MBBS in China?',
    answer:
      'Honestly, full 6-year free scholarships for English-medium MBBS are extremely rare. Most qualified Bangladeshi students qualify for Year-1 Freshman or Provincial grants (CNY 5,000 to CNY 30,000) plus Annual Academic Merit awards in Years 2–5. We always prepare your ClearCost Sheet using verified gross tuition first so your family budget has zero unpleasant surprises.',
  },
] as const;
