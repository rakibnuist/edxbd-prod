export type AerospaceUniversityOption = {
  id: string;
  profileSlug: string;
  name: string;
  shortName: string;
  chineseName: string;
  city: string;
  province: string;
  tier: 'spotlight' | 'elite-985' | 'specialist';
  tierLabel: string;
  spotlight?: boolean;
  cscDesignated: boolean;
  cscAgencyNumber?: string;
  /** Published English-taught Bachelor annual tuition in CNY (before scholarship). */
  bachelorTuitionCny: number;
  bachelorTuitionNote: string;
  postgradTuitionNote: string;
  foundationNote?: string;
  degrees: string[];
  teachingLanguages: string;
  intakes: string;
  highlight: string;
  coreAerospaceMajors: string[];
  scholarships: string;
  admissionRequirements: string;
  cscaAndLanguage: string;
  housingAndLiving: string;
  officialUrl: string;
  officialLabel: string;
  /** Verified local logo path under public/, or null if icon fallback should be rendered. */
  logo: string | null;
  tags: string[];
};

export const AEROSPACE_GUIDE_CHECKED_AT = '2026-12-03';
export const AEROSPACE_GUIDE_NEXT_REVIEW = 'March 2027';
export const CNY_TO_BDT_PLANNING_RATE = 17;

export function aerospaceApplyHref(university?: string, program = 'Aeronautical & Aerospace Engineering') {
  const query = new URLSearchParams({ country: 'China', program });
  if (university) query.set('university', university);
  return `/apply?${query.toString()}`;
}

export const AEROSPACE_UNIVERSITIES: AerospaceUniversityOption[] = [
  {
    id: 'nuaa',
    profileSlug: 'nuaa',
    name: 'Nanjing University of Aeronautics and Astronautics',
    shortName: 'NUAA',
    chineseName: '南京航空航天大学',
    city: 'Nanjing',
    province: 'Jiangsu',
    tier: 'spotlight',
    tierLabel: 'Featured Spotlight · Double First-Class',
    spotlight: true,
    cscDesignated: true,
    bachelorTuitionCny: 23900,
    bachelorTuitionNote: 'CNY 23,900/year (Engineering Bachelor); CNY 22,900/year (Business)',
    postgradTuitionNote: 'Master CNY 30,000–33,600/year · PhD CNY 34,000–37,800/year (30+ English-taught majors)',
    foundationNote: 'NUAA International Foundation (0.5+4 Fast-Track): CNY 8,400/semester with progression to 6 English bachelor majors including Aeronautical Engineering',
    degrees: ['Foundation (0.5+4)', 'Bachelor', 'Master', 'PhD', 'Language'],
    teachingLanguages: 'English & Chinese',
    intakes: 'March (Foundation/Language) · September (Degree)',
    highlight: 'Flagship English Aircraft Design & Aeronautical Engineering + 0.5+4 Foundation pathway',
    coreAerospaceMajors: [
      'Aeronautical Engineering (English Bachelor)',
      'Aircraft Design and Engineering (English Bachelor)',
      'Mechanical Engineering',
      'Electrical & Electronic Engineering',
      'Artificial Intelligence & Computer Science',
      '30+ English-taught Master & PhD aerospace/engineering tracks',
    ],
    scholarships: 'CSC Type B (Postgraduate), Jiangsu Provincial Jasmine Scholarship, NUAA Fly-High International Postgraduate Scholarship (partial to full tuition), and Year 2+ NUAA Academic Scholarships (up to CNY 20,000/year based on GPA).',
    admissionRequirements: 'HSC Science (Physics & Mathematics) with 75%+ equivalent for Bachelor (age 18–25). Master/PhD applicants require a mandatory NUAA Supervisor Acceptance Letter before application.',
    cscaAndLanguage: 'CSCA required for undergraduate degree entry (Spring 0.5+4 Foundation includes structured CSCA exam prep). IELTS 5.5, Duolingo 95, EFSET, or accepted English-medium MOI.',
    housingAndLiving: 'Guaranteed on-campus international dormitories at Jiangning Campus; typical campus living budget CNY 1,500–2,200/month in Nanjing.',
    officialUrl: 'https://cie.nuaa.edu.cn/',
    officialLabel: 'NUAA College of International Education (cie.nuaa.edu.cn)',
    logo: '/images/universities/logos/nuaa.webp',
    tags: ['Project 211', 'Double First-Class', 'CSC Designated', '0.5+4 Foundation'],
  },
  {
    id: 'beihang',
    profileSlug: 'beihang-university',
    name: 'Beihang University',
    shortName: 'Beihang (BUAA)',
    chineseName: '北京航空航天大学',
    city: 'Beijing',
    province: 'Beijing',
    tier: 'spotlight',
    tierLabel: 'Featured Spotlight · Project 985',
    spotlight: true,
    cscDesignated: true,
    cscAgencyNumber: '10006',
    bachelorTuitionCny: 30000,
    bachelorTuitionNote: 'CNY 30,000/year (English Engineering Bachelor); CNY 25,000/year (Chinese Bachelor)',
    postgradTuitionNote: 'Master CNY 35,000/year (English) · PhD CNY 42,000/year (English)',
    degrees: ['Bachelor', 'Master', 'PhD', 'Language'],
    teachingLanguages: 'English & Chinese',
    intakes: 'March (Language) · September (Degree)',
    highlight: 'China’s premier Project 985 aerospace & space-technology university in Beijing · CSC Agency 10006',
    coreAerospaceMajors: [
      'Aerospace Engineering (English Bachelor & Master)',
      'Space Technology & Satellite Systems',
      'Mechanical Engineering',
      'Computer Science & Software Engineering',
      'Aerospace & Engineering Doctoral Programs (PhD)',
    ],
    scholarships: 'Chinese Government Scholarship (CSC Type A & B · Agency 10006: full tuition, dormitory, CNY 800/yr insurance, and CNY 2,500–3,500/mo stipend) plus Beijing Government Scholarship (partial to 100% tuition waiver).',
    admissionRequirements: 'Highly competitive Project 985 selection: strong HSC Science / A-Level grades (typically GPA 4.5–5.0 with strong Physics & Math) for Bachelor; strong academic record, study plan/research proposal & recommendation letters for Master/PhD.',
    cscaAndLanguage: 'Check intake-specific CSCA undergraduate notice; IELTS/TOEFL or accepted English-medium proof for English tracks, HSK for Chinese tracks.',
    housingAndLiving: 'Beijing university dormitories and off-campus options; plan CNY 2,200–3,200/month for meals and city living in Beijing.',
    officialUrl: 'https://is.buaa.edu.cn/',
    officialLabel: 'Beihang International School (is.buaa.edu.cn)',
    logo: null,
    tags: ['Project 985', 'Project 211', 'Double First-Class', 'CSC Agency 10006'],
  },
  {
    id: 'sau',
    profileSlug: 'shenyang-aerospace-university',
    name: 'Shenyang Aerospace University',
    shortName: 'SAU',
    chineseName: '沈阳航空航天大学',
    city: 'Shenyang',
    province: 'Liaoning',
    tier: 'spotlight',
    tierLabel: 'Featured Spotlight · Aerospace Specialist',
    spotlight: true,
    cscDesignated: true,
    cscAgencyNumber: '10143',
    bachelorTuitionCny: 18000,
    bachelorTuitionNote: 'CNY 18,000/year (English Aeronautical Engineering, CS & AI Bachelor)',
    postgradTuitionNote: 'Master CNY 22,000/year · PhD CNY 28,000/year · Chinese Language CNY 13,000/year',
    degrees: ['Bachelor', 'Master', 'PhD', 'Language'],
    teachingLanguages: 'English & Chinese',
    intakes: 'March (Language) · September (Degree)',
    highlight: 'Most affordable dedicated aerospace university in the spotlight trio · CNY 18,000/yr Bachelor · CSC 10143',
    coreAerospaceMajors: [
      'Aeronautical Engineering (English Bachelor)',
      'Aerospace Engineering (Bachelor & Master)',
      'Aeronautical & Astronautical Science and Technology (PhD)',
      'Mechanical Engineering',
      'Computer Science & Artificial Intelligence',
    ],
    scholarships: 'Chinese Government Scholarship (CSC Type A & B · Agency 10143) plus Liaoning Provincial Government Scholarship and SAU International Scholarships (partial to full tuition waivers for strong engineering applicants).',
    admissionRequirements: 'Accessible entry compared to Project 985 institutions: HSC Science with solid Physics & Mathematics results, valid passport, transcripts, physical exam form, and police clearance.',
    cscaAndLanguage: 'Confirm intake-specific CSCA requirement before filing; English-medium applicants submit IELTS, Duolingo, or accepted MOI/interview proof.',
    housingAndLiving: 'Shenyang is one of China’s lowest-cost industrial aviation hubs; budget CNY 1,200–1,800/month for food and daily expenses alongside campus accommodation.',
    officialUrl: 'https://www.sau.edu.cn/',
    officialLabel: 'Shenyang Aerospace University (www.sau.edu.cn)',
    logo: null,
    tags: ['Aerospace Specialist', 'CSC Agency 10143', 'Budget-Friendly'],
  },
  {
    id: 'npu',
    profileSlug: 'npu',
    name: 'Northwestern Polytechnical University',
    shortName: 'NPU (NWPU)',
    chineseName: '西北工业大学',
    city: "Xi'an",
    province: 'Shaanxi',
    tier: 'elite-985',
    tierLabel: 'Project 985 · Double First-Class',
    cscDesignated: true,
    bachelorTuitionCny: 25000,
    bachelorTuitionNote: 'CNY 25,000/year (English Aeronautics, Astronautics & Engineering Bachelor)',
    postgradTuitionNote: 'CSC Type B & NPU President Postgraduate Scholarships across aerospace & engineering faculties',
    foundationNote: 'NPU International Pre-University Foundation Program (Chinese or English Track) available for Spring/Fall progression',
    degrees: ['Foundation', 'Bachelor', 'Master', 'PhD', 'Language'],
    teachingLanguages: 'English & Chinese',
    intakes: 'March (Foundation/Language) · September (Degree)',
    highlight: 'Separate English Aeronautics & Astronautics tracks + NPU President & Xi’an Belt & Road scholarships',
    coreAerospaceMajors: [
      'Aerospace Engineering (Aeronautics)',
      'Aerospace Engineering (Astronautics)',
      'Mechanical Engineering',
      'Materials Science and Engineering',
      'Electrical Engineering & Automation',
      'NPU Pre-University Foundation Program',
    ],
    scholarships: 'CSC Type B, NPU President Scholarship (1st Prize: full tuition + dorm + CNY 1,500–3,500/mo stipend; 2nd Prize: 100% tuition; 3rd Prize: 50% tuition), and Xi’an City Belt & Road Scholarship (annual review required).',
    admissionRequirements: 'HSC Science GPA 75%+ equivalent (age 18–25) plus entrance exam and online interview; evaluated across structured admission batches.',
    cscaAndLanguage: 'CSCA required alongside NPU exam/interview. IELTS 6.0 or Duolingo 115 for direct English undergraduate admission.',
    housingAndLiving: "Xi'an offers moderate living costs (approx. CNY 1,400–2,000/month) and strong halal-food availability near major university districts.",
    officialUrl: 'https://www.nwpu.edu.cn/',
    officialLabel: 'Northwestern Polytechnical University (www.nwpu.edu.cn)',
    logo: '/images/universities/logos/npu.webp',
    tags: ['Project 985', 'Double First-Class', 'CSC Designated', 'Aeronautics & Astronautics'],
  },
  {
    id: 'bit',
    profileSlug: 'beijing-institute-of-technology',
    name: 'Beijing Institute of Technology',
    shortName: 'BIT',
    chineseName: '北京理工大学',
    city: 'Beijing',
    province: 'Beijing',
    tier: 'elite-985',
    tierLabel: 'Project 985 · Double First-Class',
    cscDesignated: true,
    cscAgencyNumber: '10007',
    bachelorTuitionCny: 30600,
    bachelorTuitionNote: 'CNY 30,600/year (English Aeronautical, Mechanical & CS Bachelor); CNY 23,600/year (Chinese)',
    postgradTuitionNote: 'Master CNY 36,600/year (English) · PhD CNY 45,600/year',
    degrees: ['Bachelor', 'Master', 'PhD', 'Language'],
    teachingLanguages: 'English & Chinese',
    intakes: 'March (Language) · September (Degree)',
    highlight: 'Top Beijing Project 985 engineering hub offering English Aeronautical Engineering & Automation · CSC 10007',
    coreAerospaceMajors: [
      'Aeronautical Engineering (English Bachelor)',
      'Mechanical Engineering & Robotics',
      'Automation & Control Systems',
      'Computer Science & Applied Science',
    ],
    scholarships: 'Chinese Government Scholarship (CSC Type A & B · Agency 10007) and Beijing Government Scholarship (partial to full tuition waivers for strong engineering files).',
    admissionRequirements: 'Strong HSC Science / A-Level results in Physics & Higher Mathematics; postgraduate candidates need a focused research proposal and academic references.',
    cscaAndLanguage: 'Check current BIT undergraduate CSCA requirement; IELTS/TOEFL or accepted English-medium proof required for English tracks.',
    housingAndLiving: 'Beijing campus dorms with access to Beijing’s major engineering and research ecosystem; plan CNY 2,200–3,200/month for living expenses.',
    officialUrl: 'https://isc.bit.edu.cn/',
    officialLabel: 'BIT Office of International Students (isc.bit.edu.cn)',
    logo: null,
    tags: ['Project 985', 'Double First-Class', 'CSC Agency 10007'],
  },
  {
    id: 'hit',
    profileSlug: 'hit-harbin',
    name: 'Harbin Institute of Technology',
    shortName: 'HIT',
    chineseName: '哈尔滨工业大学',
    city: 'Harbin',
    province: 'Heilongjiang',
    tier: 'elite-985',
    tierLabel: 'C9 League · Project 985',
    cscDesignated: true,
    bachelorTuitionCny: 26000,
    bachelorTuitionNote: 'CNY 26,000/year (English Engineering, Robotics & Automation Bachelor)',
    postgradTuitionNote: 'CSC Type B & HIT International Scholarships across space systems, control & robotics',
    degrees: ['Bachelor', 'Master', 'PhD', 'Language'],
    teachingLanguages: 'English & Chinese',
    intakes: 'March · September',
    highlight: 'C9 League space-systems & robotics powerhouse (QS 256 / THE 131 recorded in directory)',
    coreAerospaceMajors: [
      'Robot Engineering & Autonomous Systems',
      'Automation & Flight-Adjacent Control',
      'Electrical Engineering & Automation',
      'Integrated Circuit Design & Embedded Systems',
      'Computer Science & Artificial Intelligence',
    ],
    scholarships: 'CSC Type B (Postgraduate) and HIT International Freshman/Merit Scholarships (up to full tuition depending on academic evaluation).',
    admissionRequirements: 'High HSC Science performance in Mathematics & Physics (75%+ minimum, higher recommended for C9 League competitiveness).',
    cscaAndLanguage: 'Confirm intake CSCA subjects; IELTS 5.5+ / Duolingo 95+ or accepted English-medium evidence for English undergraduate tracks.',
    housingAndLiving: 'Harbin offers lower living expenses than Beijing/Shanghai (approx. CNY 1,300–1,900/month), with well-heated campus dormitories for winter.',
    officialUrl: 'https://www.hit.edu.cn/',
    officialLabel: 'Harbin Institute of Technology (www.hit.edu.cn)',
    logo: '/images/universities/logos/hit-harbin.webp',
    tags: ['C9 League', 'Project 985', 'CSC Designated', 'Robotics & Space'],
  },
  {
    id: 'nchu',
    profileSlug: 'nanchang-hangkong-university',
    name: 'Nanchang Hangkong University',
    shortName: 'NCHU',
    chineseName: '南昌航空大学',
    city: 'Nanchang',
    province: 'Jiangxi',
    tier: 'specialist',
    tierLabel: 'Aeronautical Specialist · CSC Designated',
    cscDesignated: true,
    cscAgencyNumber: '10406',
    bachelorTuitionCny: 14000,
    bachelorTuitionNote: 'CNY 14,000/year (Aeronautical & Engineering Bachelor)',
    postgradTuitionNote: 'English Aeronautical & Engineering Master CNY 20,000/year · Management Master CNY 18,000/year',
    degrees: ['Bachelor', 'Master', 'Language'],
    teachingLanguages: 'English & Chinese',
    intakes: 'March · September',
    highlight: 'High-value dedicated aeronautical specialist · CNY 14,000/yr Bachelor + Jiangxi Provincial awards · CSC 10406',
    coreAerospaceMajors: [
      'Aeronautical Engineering (Bachelor & English Master)',
      'Mechanical Engineering',
      'Software & Civil Engineering',
      'Environmental Engineering',
    ],
    scholarships: 'Chinese Government Scholarship (CSC Type A & B · Agency 10406) and Jiangxi Provincial Government Scholarship (CNY 20,000–25,000/year for qualified aeronautical/engineering students).',
    admissionRequirements: 'HSC Science with Physics & Mathematics for Bachelor; engineering Bachelor degree with transcripts & study plan for Master.',
    cscaAndLanguage: 'Verify intake CSCA requirement before applying; English-medium proof or IELTS/interview accepted per annual brochure.',
    housingAndLiving: 'Affordable Nanchang campus living (approx. CNY 1,200–1,700/month) with practical aircraft manufacturing industry ties in Jiangxi.',
    officialUrl: 'https://www.nchu.edu.cn/',
    officialLabel: 'Nanchang Hangkong University (www.nchu.edu.cn)',
    logo: null,
    tags: ['Aeronautical Specialist', 'CSC Agency 10406', 'Lowest Tuition'],
  },
  {
    id: 'cauc',
    profileSlug: 'civil-aviation-university-of-china',
    name: 'Civil Aviation University of China',
    shortName: 'CAUC',
    chineseName: '中国民航大学',
    city: 'Tianjin',
    province: 'Tianjin',
    tier: 'specialist',
    tierLabel: 'Civil Aviation Specialist (CAAC)',
    cscDesignated: false,
    bachelorTuitionCny: 16000,
    bachelorTuitionNote: 'CNY 15,000–16,000/year (English Aviation Management & Communication Engineering)',
    postgradTuitionNote: 'Air Traffic and Transportation Master: CNY 22,000/year',
    foundationNote: '0.5+4 International Foundation Program (CNY 7,500/semester) with direct progression to English Bachelor & Year 2 scholarship eligibility',
    degrees: ['Foundation (0.5+4)', 'Bachelor', 'Master'],
    teachingLanguages: 'English',
    intakes: 'March (Foundation) · September (Degree)',
    highlight: 'Dedicated civil aviation, air traffic & airline-operations university with Type A/B/C scholarships',
    coreAerospaceMajors: [
      'Air Traffic and Transportation (Master)',
      'Communication Engineering (Aviation Systems)',
      'Aviation Management (BBA)',
      'International Foundation Program (0.5+4 Pathway)',
    ],
    scholarships: 'CAUC Bachelor Scholarships (Year 2–4 performance tiers: Top 20% Type A free tuition + dorm + CNY 1,400/mo stipend; 30% Type B free tuition + dorm; 50% Type C free tuition) plus Tianjin Municipal Government Scholarship.',
    admissionRequirements: 'HSC / A-Level with strong Math/English; March 0.5+4 Foundation provides a structured bridge for students upgrading readiness before September degree entry.',
    cscaAndLanguage: 'English-taught programmes assess English readiness via interview or recognised test; check current CSCA rules for direct September entry.',
    housingAndLiving: 'Tianjin campus accommodation (approx. CNY 6,000/year if self-paid under Type C) and ~CNY 1,500–2,000/month living costs.',
    officialUrl: 'https://www.cauc.edu.cn/',
    officialLabel: 'Civil Aviation University of China (www.cauc.edu.cn)',
    logo: '/images/universities/logos/civil-aviation-university-of-china.webp',
    tags: ['Civil Aviation', 'Air Traffic', '0.5+4 Foundation', 'Type A/B/C Awards'],
  },
  {
    id: 'ctgu',
    profileSlug: 'ctgu',
    name: 'China Three Gorges University',
    shortName: 'CTGU',
    chineseName: '三峡大学',
    city: 'Yichang',
    province: 'Hubei',
    tier: 'specialist',
    tierLabel: 'Budget-Friendly · CSC Designated',
    cscDesignated: true,
    bachelorTuitionCny: 16000,
    bachelorTuitionNote: 'CNY 10,000–24,000/year across engineering & technical tracks (confirm exact Aeronautical Engineering tariff per intake)',
    postgradTuitionNote: 'CSC & Hubei Provincial postgraduate tracks available in engineering disciplines',
    degrees: ['Bachelor', 'Language'],
    teachingLanguages: 'English & Chinese',
    intakes: 'September · March (Language)',
    highlight: 'Accessible English-taught Aeronautical Engineering option with low living costs in Yichang',
    coreAerospaceMajors: [
      'Aeronautical Engineering (English Bachelor)',
      'Mechanical Design, Manufacturing & Automation',
      'Electrical Engineering & Automation',
      'Opto-Electronics & New Energy Materials',
    ],
    scholarships: 'CSC Designated institution plus Hubei Provincial & CTGU International Student Merit Awards (subject to annual academic review).',
    admissionRequirements: 'HSC Science with Physics & Mathematics; realistic option for students with solid mid-to-high GPA seeking an affordable English-taught aeronautical degree.',
    cscaAndLanguage: 'Check intake-specific CSCA notice; English proficiency verified via IELTS, MOI, or university interview.',
    housingAndLiving: 'Yichang offers one of the most budget-friendly student environments in Hubei (approx. CNY 1,100–1,600/month living expenses).',
    officialUrl: 'https://iro.ctgu.edu.cn',
    officialLabel: 'CTGU International Relations Office (iro.ctgu.edu.cn)',
    logo: '/images/universities/logos/ctgu.webp',
    tags: ['CSC Designated', 'English Aeronautical', 'Low Living Cost'],
  },
];

export const SPOTLIGHT_COMPARISON_ROWS: {
  criterion: string;
  nuaa: string;
  beihang: string;
  sau: string;
}[] = [
  {
    criterion: 'City & Aviation Hub',
    nuaa: 'Nanjing, Jiangsu (Yangtze River Delta aviation & research corridor)',
    beihang: 'Beijing (National aerospace, satellite & space-tech capital)',
    sau: 'Shenyang, Liaoning (China’s historic aircraft-manufacturing hub)',
  },
  {
    criterion: 'National Status & CSC',
    nuaa: 'Double First-Class · Project 211 · CSC Designated',
    beihang: 'Double First-Class · Project 985 · CSC Agency 10006',
    sau: 'Dedicated Aerospace Specialist · CSC Agency 10143',
  },
  {
    criterion: 'English Bachelor Tuition',
    nuaa: 'CNY 23,900/yr (~BDT 4.06 Lakh/yr)',
    beihang: 'CNY 30,000/yr (~BDT 5.10 Lakh/yr)',
    sau: 'CNY 18,000/yr (~BDT 3.06 Lakh/yr)',
  },
  {
    criterion: 'Master / PhD Tuition',
    nuaa: 'Master CNY 30,000–33,600/yr · PhD CNY 34,000–37,800/yr',
    beihang: 'Master CNY 35,000/yr · PhD CNY 42,000/yr',
    sau: 'Master CNY 22,000/yr · PhD CNY 28,000/yr',
  },
  {
    criterion: 'Signature Aerospace Programs',
    nuaa: 'Aircraft Design & Engineering, Aeronautical Engineering, 0.5+4 Foundation',
    beihang: 'Aerospace Engineering, Space Technology, Mechanical & CS',
    sau: 'Aeronautical Engineering, Aerospace Engineering, AI & Mechanical',
  },
  {
    criterion: 'Foundation / Spring Pathway',
    nuaa: 'Yes — NUAA 0.5+4 Foundation (CNY 8,400/sem, starts March, includes CSCA prep)',
    beihang: 'Chinese Language track available; direct September entry for English degrees',
    sau: 'Chinese Language track (CNY 13,000/yr); direct September entry for English degrees',
  },
  {
    criterion: 'Best Fit for Bangladeshi Students',
    nuaa: 'Strong HSC science students wanting top-tier aircraft design + clear 0.5+4 or direct route',
    beihang: 'Top GPA 4.8–5.0 / A-Level high achievers targeting Project 985 prestige or CSC Master/PhD',
    sau: 'Budget-conscious science students seeking a dedicated aerospace degree with lower tuition & living cost',
  },
];

export const AEROSPACE_OFFICIAL_SOURCES = [
  { label: 'NUAA College of International Education — Undergraduate, Foundation & Postgraduate Notices', href: 'https://cie.nuaa.edu.cn/' },
  { label: 'Beihang University (BUAA) International School — Admissions & Tuition (CSC 10006)', href: 'https://is.buaa.edu.cn/' },
  { label: 'Shenyang Aerospace University (SAU) — Official Portal (CSC 10143)', href: 'https://www.sau.edu.cn/' },
  { label: 'Northwestern Polytechnical University (NPU) — International Admissions', href: 'https://www.nwpu.edu.cn/' },
  { label: 'Beijing Institute of Technology (BIT) — International Students Office (CSC 10007)', href: 'https://isc.bit.edu.cn/' },
  { label: 'Harbin Institute of Technology (HIT) — Official University Portal', href: 'https://www.hit.edu.cn/' },
  { label: 'Nanchang Hangkong University (NCHU) — Official Portal (CSC 10406)', href: 'https://www.nchu.edu.cn/' },
  { label: 'Civil Aviation University of China (CAUC) — Official Portal', href: 'https://www.cauc.edu.cn/' },
  { label: 'China Three Gorges University (CTGU) — International Relations Office', href: 'https://iro.ctgu.edu.cn' },
  { label: 'China Scholarship Council (CSC) — CampusChina Official Portal', href: 'https://www.campuschina.org/' },
  { label: 'International Engineering Alliance — Washington Accord (CAST Signatory)', href: 'https://www.ieagreements.org/accords/washington/' },
  { label: 'Ministry of Education of the People’s Republic of China (MOE)', href: 'http://en.moe.gov.cn/' },
];

export const AEROSPACE_FAQS: { question: string; answer: string }[] = [
  {
    question: 'Which Chinese university is best for Aeronautical & Aerospace Engineering: NUAA, Beihang, or Shenyang Aerospace University?',
    answer:
      'All three are MoE-recognized, CSC-designated aerospace institutions, but each fits a different student profile. Beihang University (Beijing, Project 985) sits at the top for national prestige and space-technology research, with higher entry competition and CNY 30,000/yr English Bachelor tuition. NUAA (Nanjing, Double First-Class / Project 211) balances elite Aircraft Design & Aeronautical Engineering labs with CNY 23,900/yr tuition and a unique 0.5+4 International Foundation pathway. Shenyang Aerospace University (SAU) offers the lowest tuition of the three (CNY 18,000/yr Bachelor) and lower living costs, making it a strong practical choice for budget-focused HSC science students. Students can also compare NPU (Xi’an), BIT (Beijing), HIT (Harbin), Nanchang Hangkong, and CAUC (Tianjin).',
  },
  {
    question: 'How much does it cost in BDT to study Aerospace Engineering in China?',
    answer:
      'Before scholarships, annual English-taught Bachelor tuition across these nine universities ranges from CNY 14,000 at Nanchang Hangkong and CNY 18,000 at Shenyang Aerospace University to CNY 23,900 at NUAA, CNY 25,000 at NPU, and CNY 30,000–30,600 at Beihang and BIT (roughly BDT 2.38 Lakh to BDT 5.20 Lakh per year at a 1 CNY ≈ 17 BDT planning rate). Add campus dormitory (typically CNY 4,000–10,000/yr), compulsory medical insurance (CNY 800/yr), and food/living expenses (CNY 1,200–3,000/month depending on city). EduExpress’s China support package is BDT 200,000, payable 100% after China visa approval, and is itemized separately from university and third-party charges on your written ClearCost Sheet.',
  },
  {
    question: 'What HSC or A-Level subjects and GPA do Bangladeshi students need?',
    answer:
      'Aeronautical and aerospace engineering requires a strong Science background with Physics and Higher Mathematics. Most Chinese aerospace universities expect at least 75%+ equivalent marks (around HSC GPA 4.0–4.5+ for specialist universities like SAU, NCHU, CAUC, and CTGU, and GPA 4.5–5.0 or strong A-Level Physics/Math grades for Project 985/211 universities such as Beihang, NPU, BIT, HIT, and NUAA). Students missing direct entry criteria or preparing for the CSCA test can consider NUAA’s or CAUC’s 0.5+4 International Foundation pathways.',
  },
  {
    question: 'Is the CSCA entrance exam or IELTS mandatory for Aerospace Engineering in China?',
    answer:
      'CSCA requirements vary by university and scholarship track. CSC undergraduate applicants and universities like NUAA and NPU require CSCA (typically Mathematics and Physics in English for aerospace majors), while NUAA’s Spring 0.5+4 Foundation specifically prepares students for CSCA progression. For English proficiency, NPU asks for IELTS 6.0 / DET 115, NUAA accepts IELTS 5.5 / DET 95 / EFSET or accepted MOI, and several universities evaluate English-medium background plus an online interview. Students who open a verified China file with EduExpress (BDT 0 file-opening fee) receive complimentary CSCA Master Pro access on cscamaster.com.',
  },
  {
    question: 'Can Bangladeshi students get a CSC or full scholarship for Aerospace Engineering?',
    answer:
      'Yes, particularly at Master’s and PhD levels through CSC Type B (university channel) and CSC Type A (bilateral embassy channel). Beihang (Agency 10006), BIT (10007), Shenyang Aerospace (10143), Nanchang Hangkong (10406), NUAA, NPU, HIT, and CTGU are all CSC-designated. For Bachelor’s students, realistic funding routes include provincial and university awards such as the Beijing Government Scholarship, Jiangsu Jasmine Scholarship, Liaoning Provincial & SAU awards, NPU President & Xi’an Belt & Road Scholarships, Jiangxi Provincial Scholarship, and CAUC Type A/B/C awards. Always plan your budget assuming scholarships require annual GPA renewal and do not automatically cover airfare or personal setup costs.',
  },
  {
    question: 'Do Master’s and PhD applicants at NUAA, Beihang, or NPU need a Supervisor Acceptance Letter?',
    answer:
      'At NUAA, a signed Supervisor Acceptance Letter is mandatory for all Master’s and PhD applications (with 30+ English-taught postgraduate tracks). At Beihang, NPU, BIT, and HIT, contacting a professor early with your CV, transcripts, and research proposal significantly strengthens both admission and CSC Type B scholarship competitiveness. EduExpress helps postgraduate applicants shortlist matching labs and structure clean academic outreach.',
  },
  {
    question: 'Are Chinese Aeronautical & Aerospace Engineering degrees recognized internationally and in Bangladesh?',
    answer:
      'Degrees awarded by Ministry of Education (MOE) recognized Chinese public universities are verified through China’s official CSSD/CHSI registry. Furthermore, the China Association for Science and Technology (CAST) is a full signatory of the Washington Accord, supporting international academic and engineering-education equivalence across signatory countries including Bangladesh, the UK, USA, Canada, and Australia. Before paying any seat deposit, EduExpress issues a written Official Recognition Check naming the authority and verification date for your specific university and major.',
  },
  {
    question: 'What are the realistic career paths and restrictions after an aerospace degree in China?',
    answer:
      'Graduates pursue careers in civil aviation maintenance, repair and overhaul (MRO), commercial aircraft & component manufacturing, UAV/drone and robotics engineering, airport operations and air traffic systems (especially from CAUC), CAD/CFD simulation engineering, or Master’s/PhD research in Europe, North America, and Asia. Families should be aware that defense-sector aerospace roles in China and Western countries carry strict citizenship and export-control restrictions, so international students should target civil aviation, commercial aerospace, robotics/UAV, propulsion materials, or academic research pathways.',
  },
];
