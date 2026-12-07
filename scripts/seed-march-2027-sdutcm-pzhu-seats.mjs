// Syncs March 2027 updates to the University database and profile details:
// 1. Adds Shandong University of Traditional Chinese Medicine (SDUTCM) — Language + Bachelor without CSCA
// 2. Updates Panzhihua University (PZHU) — March 2027 Direct Major Bachelor Scholarship & Merit Prizes
// 3. Marks March 2027 seats finished for Shandong University of Technology (SDUT) and Nanjing Institute of Technology (NJIT)
// Global international student framing; zero third-party / agency solicitation text.

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const now = () => new Date();

async function upsertPrograms(universityId, programs) {
  for (const p of programs) {
    const existing = await prisma.program.findFirst({
      where: { universityId, name: p.name, level: p.level },
    });
    const data = {
      ...p,
      universityId,
      eligibility: JSON.stringify(p.eligibility),
      status: p.status || 'active',
    };
    if (existing) {
      await prisma.program.update({ where: { id: existing.id }, data });
    } else {
      await prisma.program.create({ data });
    }
  }
}

async function upsertFees(universityId, fees, sourceUrl) {
  for (const f of fees) {
    const existing = await prisma.fee.findFirst({
      where: { universityId, item: f.item },
    });
    const data = { ...f, universityId, sourceUrl };
    if (existing) {
      await prisma.fee.update({ where: { id: existing.id }, data });
    } else {
      await prisma.fee.create({ data });
    }
  }
}

async function upsertScholarship(universityId, s) {
  const existing = await prisma.scholarship.findFirst({
    where: { universityId, title: s.title },
  });
  const data = {
    ...s,
    universityId,
    details: JSON.stringify(s.details),
    eligiblePrograms: JSON.stringify(s.eligiblePrograms),
    status: s.status || 'active',
  };
  if (existing) {
    await prisma.scholarship.update({ where: { id: existing.id }, data });
  } else {
    await prisma.scholarship.create({ data });
  }
}

// ---------------------------------------------------------------- 1. SDUTCM
async function seedSdutcm() {
  const OFFICIAL = 'https://www.sdutcm.edu.cn';
  const DOCS = [
    'Valid passport and digital photograph',
    'High school certificate and academic transcripts',
    'Study plan (minimum 400 words)',
    'Foreigner Physical Examination Form',
    'Non-criminal record (police clearance certificate)',
    'Language proficiency certificate',
  ];
  const LANG_ELIG = [
    'High school graduation certificate and academic transcripts',
    'No CSCA exam required (Language with Bachelor pathway without CSCA)',
    'Study plan (minimum 400 words)',
    'Language proficiency certificate',
    'Valid passport, physical examination form, and non-criminal record',
  ];
  const BACH_ELIG = [
    'High school certificate and transcripts with minimum 60% academic score required for scholarship',
    'No CSCA exam required — progression from March 2027 Chinese language semester to September 2027 Bachelor',
    'Study plan (minimum 400 words)',
    'Language proficiency certificate',
    'Valid passport, physical examination form, and non-criminal record',
  ];

  const base = {
    name: 'Shandong University of Traditional Chinese Medicine',
    chineseName: '山东中医药大学',
    location: 'Jinan, Shandong, China',
    country: 'China',
    city: 'Jinan',
    province: 'Shandong',
    intake: 'March, September',
    degree: 'Language, Bachelor',
    taught: 'Chinese, English',
    rankingNational: 169,
    rankingCountry: 169,
    majors: 'Chinese Language, Computer Science and Technology',
    tuition: 'Language CNY 7,500 / semester (Twin Hostel CNY 750/sem); Bachelor after scholarship CNY 10,000 / year (Tuition + Hostel, No CSCA)',
    tuitionDetails: JSON.stringify([
      'Chinese Language Program (March – July 2027, 1 Semester): Tuition CNY 7,500 / semester',
      'Language Hostel Fee (Twin Room): CNY 750 / semester',
      'Application Fee: CNY 400 (one-off)',
      'Bachelor Program (September 2027 Intake, Computer Science & Technology): Tuition + Hostel = CNY 10,000 / year after scholarship (60% score required)',
    ]),
    documents: JSON.stringify(DOCS),
    deadlineApplication: 'March 2027 Intake Open (Language) · September 2027 Bachelor Progression',
    deadlineStartDate: 'March 2027 (Language) → September 2027 (Bachelor)',
    notes: JSON.stringify([
      'Shandong University of Traditional Chinese Medicine (山东中医药大学, SDUTCM) is a public university in Jinan, Shandong, ranked #8 in China among Traditional Chinese Medicine universities (#169 overall reference) by ShanghaiRanking 2026.',
      'March 2027 pathway: 1-semester Chinese Language Program (March – July 2027) progressing into the September 2027 Bachelor degree in Computer Science and Technology without CSCA.',
      'Chinese Language costs: Tuition CNY 7,500/semester, Twin Room Hostel CNY 750/semester, Application Fee CNY 400.',
      'September 2027 Bachelor costs after scholarship: Tuition + Hostel combined at CNY 10,000/year (minimum 60% academic score required).',
      'CSCA exam is not required for this Language + Bachelor progression pathway.',
    ]),
    badges: JSON.stringify([
      'No CSCA Exam',
      'March Intake',
      'Language + Bachelor',
      'Tuition + Hostel Package',
      'China TCM #8',
    ]),
    logo: '/images/universities/logos/shandong-university-of-traditional-chinese-medicine.webp',
    isActive: true,
    officialUrl: OFFICIAL,
    aliases: JSON.stringify([
      'SDUTCM',
      'Shandong University of Traditional Chinese Medicine',
      '山东中医药大学',
      'Shandong TCM University',
    ]),
    legacySlugs: JSON.stringify(['sdutcm']),
    relationshipType: 'authorized_representative',
    relationshipEvidenceUrl: OFFICIAL,
    verificationStatus: 'verified',
    recognitionAuthority: 'Shandong Provincial Department of Education & Ministry of Education of the PRC',
    recognitionSourceUrl: 'https://www.moe.gov.cn/',
    sourceUrls: JSON.stringify([
      OFFICIAL,
      'https://www.shanghairanking.com/universities/shandong-university-of-traditional-chinese-medicine',
    ]),
    lastVerifiedAt: now(),
  };

  const uni = await prisma.university.upsert({
    where: { slug: 'shandong-university-of-traditional-chinese-medicine' },
    update: base,
    create: { slug: 'shandong-university-of-traditional-chinese-medicine', ...base },
  });

  await upsertPrograms(uni.id, [
    {
      name: 'Chinese Language Program (March 2027 Pre-Bachelor Semester)',
      level: 'Language',
      subject: 'Chinese Language',
      languages: 'Chinese',
      duration: '1 semester (March – July 2027)',
      intakes: 'March',
      tuition: '7,500 CNY/Semester',
      tuitionAfterScholarship: '7,500 CNY/Semester (Twin hostel CNY 750/semester)',
      applicationDeadline: 'March 2027 Intake Open',
      eligibility: LANG_ELIG,
      sourceUrl: OFFICIAL,
    },
    {
      name: 'Computer Science and Technology',
      level: 'Bachelor',
      subject: 'Computer Science & Engineering',
      languages: 'English',
      duration: '4 years (September 2027 after March 2027 language semester)',
      intakes: 'March, September',
      tuition: '10,000 CNY/Year (Tuition + Hostel after scholarship)',
      tuitionAfterScholarship: '10,000 CNY/Year (Tuition + Hostel)',
      applicationDeadline: 'March 2027 Language → September 2027 Bachelor',
      eligibility: BACH_ELIG,
      sourceUrl: OFFICIAL,
    },
  ]);

  await upsertFees(
    uni.id,
    [
      { item: 'Chinese Language Tuition', cost: '7,500 CNY/Semester', notes: 'March – July 2027 (1 semester)' },
      { item: 'Language Hostel Fee (Twin Room)', cost: '750 CNY/Semester', notes: 'March – July 2027' },
      { item: 'Application Fee', cost: '400 CNY', notes: 'One-off application fee' },
      {
        item: 'Bachelor Tuition + Hostel (After Scholarship)',
        cost: '10,000 CNY/Year',
        notes: 'September 2027 intake (60% academic score required)',
      },
    ],
    OFFICIAL,
  );

  await upsertScholarship(uni.id, {
    title: 'SDUTCM Bachelor Scholarship (Tuition + Hostel Package, No CSCA)',
    type: 'Partial (Tuition + Accommodation Package)',
    details: [
      'Combined Bachelor Tuition + Hostel reduced to CNY 10,000 / year after scholarship',
      'Minimum 60% high school academic score required',
      'No CSCA exam required when progressing from the March 2027 Chinese Language semester',
    ],
    amount: 'Tuition + Hostel CNY 10,000 / year',
    condition: 'Minimum 60% score; progression from March 2027 Chinese language semester to September 2027 Computer Science and Technology.',
    eligiblePrograms: ['Computer Science and Technology'],
    coverage: 'Tuition and hostel bundled at CNY 10,000 / year',
    deadline: 'March 2027 Language → September 2027 Bachelor',
    sourceUrl: OFFICIAL,
  });

  console.log('✓ SDUTCM upserted.');

  return {
    slug: 'shandong-university-of-traditional-chinese-medicine',
    overview:
      'Shandong University of Traditional Chinese Medicine (SDUTCM) is a public university in Jinan, Shandong, ranked #8 in China among Traditional Chinese Medicine universities (#169 overall reference) by ShanghaiRanking 2026. For March 2027 it offers a Language + Bachelor progression pathway without CSCA: a 1-semester Chinese Language program (March–July 2027, CNY 7,500 tuition + CNY 750 twin room hostel) progressing into the September 2027 Bachelor in Computer Science and Technology at CNY 10,000/year (Tuition + Hostel after scholarship).',
    highlights: [
      {
        title: 'Language + Bachelor Without CSCA',
        description: 'Start Chinese language in March 2027 and progress into Computer Science & Technology in September 2027 with no CSCA exam.',
      },
      {
        title: 'Affordable Bundled Bachelor Cost',
        description: 'Tuition + Hostel combined at CNY 10,000/year after scholarship for students with 60%+ marks.',
      },
      {
        title: 'Low-Cost Jinan Campus Living',
        description: 'Twin-room hostel during the March–July 2027 language semester is CNY 750/semester; application fee CNY 400.',
      },
    ],
    programs: [
      {
        id: 'sdutcm-prog-language-2027',
        name: 'Chinese Language Program (March – July 2027)',
        level: 'Language',
        languages: ['Chinese'],
        duration: '1 semester (March – July 2027)',
        intake: 'March 2027',
        deadline: 'March 2027 Intake Open',
        qualifications: LANG_ELIG,
        languageRequirements: ['Language proficiency certificate', 'No CSCA required'],
        documents: DOCS,
        notes: ['Progresses directly into September 2027 Bachelor in Computer Science & Technology without CSCA'],
        fees: [
          { key: 'tuition', item: 'Language Tuition', amount: 7500, currency: 'CNY', period: 'semester', stage: 'in_china', displayAmount: 'CNY 7,500 / semester' },
          { key: 'housing', item: 'Twin Room Hostel', amount: 750, currency: 'CNY', period: 'semester', stage: 'in_china', displayAmount: 'CNY 750 / semester' },
          { key: 'application', item: 'Application Fee', amount: 400, currency: 'CNY', period: 'once', stage: 'pre_arrival', displayAmount: 'CNY 400' },
        ],
      },
      {
        id: 'sdutcm-prog-cs-bachelor-2027',
        name: 'Computer Science and Technology (Bachelor Progression)',
        level: 'Bachelor',
        languages: ['English'],
        duration: '4 years (from September 2027)',
        intake: 'September 2027 (via March 2027 Language)',
        deadline: 'March 2027 Language → September 2027 Bachelor',
        qualifications: BACH_ELIG,
        languageRequirements: ['Language proficiency certificate', 'No CSCA exam required'],
        documents: DOCS,
        notes: ['60% score required for the CNY 10,000/year Tuition + Hostel scholarship package'],
        fees: [
          { key: 'tuition_hostel', item: 'Tuition + Hostel (After Scholarship)', amount: 10000, currency: 'CNY', period: 'year', stage: 'in_china', displayAmount: 'CNY 10,000 / year' },
          { key: 'application', item: 'Application Fee', amount: 400, currency: 'CNY', period: 'once', stage: 'pre_arrival', displayAmount: 'CNY 400' },
        ],
      },
    ],
  };
}

// ---------------------------------------------------------------- 2. Panzhihua University
async function seedPanzhihua() {
  const OFFICIAL = 'https://www.pzhu.edu.cn';
  const DOCS = [
    'Application form',
    'Valid passport',
    'Digital passport photograph',
    'High school certificate and academic transcripts',
    'Police clearance certificate (non-criminal record)',
    'Foreigner Physical Examination report',
    'Bank statement (USD 7,500 equivalent)',
    'English proficiency (minimum 60% marks in high school English)',
    'Self-introduction video (2–3 minutes)',
  ];
  const ELIG = [
    'No nationality restriction (open to all international applicants)',
    'High school certificate and transcripts with minimum 60% marks in high school English',
    'CSCA exam is not required',
    'Bank statement showing USD 7,500 equivalent',
    '2–3 minute English self-introduction video',
    'After JW202 issuance, deposit CNY 9,500 (1st-year tuition + hostel + registration fee) directly to the university account within 10 days',
  ];

  const base = {
    name: 'Panzhihua University',
    chineseName: '攀枝花学院',
    location: 'Panzhihua, Sichuan, China',
    country: 'China',
    city: 'Panzhihua',
    province: 'Sichuan',
    intake: 'March, September',
    degree: 'Bachelor',
    taught: 'English',
    rankingNational: 394,
    rankingCountry: 394,
    majors: 'International Economics and Trade, Computer Science and Technology',
    tuition: 'CNY 9,000 / year (Tuition + Hostel after scholarship); Merit prizes up to CNY 5,000 / year',
    tuitionDetails: JSON.stringify([
      'After Scholarship — Tuition + Hostel: CNY 9,000 / year (Tuition CNY 6,000 + Hostel CNY 3,000)',
      '1st-Year Post-JW202 Deposit (Tuition + Hostel + Registration Fee): CNY 9,500 — payable directly to university account within 10 days after JW202 issuance',
      'Merit-Based Scholarships: 1st Prize CNY 5,000/yr · 2nd Prize CNY 3,000/yr · 3rd Prize CNY 1,000/yr · Individual Scholarship CNY 500',
      'Medical Insurance: CNY 1,000 / year; Residence Permit: CNY 400 / year',
    ]),
    documents: JSON.stringify(DOCS),
    deadlineApplication: 'March 2027 Direct Major Intake Open / September 2027 Intake',
    deadlineStartDate: 'March 2027 / September 2027',
    notes: JSON.stringify([
      'Panzhihua University (攀枝花学院, PZHU) is an accredited public university in Panzhihua, Sichuan, ranked #394 in China by ShanghaiRanking 2026.',
      'March 2027 Direct Major 4-year English-taught Bachelor in International Economics & Trade and Computer Science & Technology with no nationality restriction.',
      'After scholarship: combined Tuition + Hostel is CNY 9,000/year.',
      'Annual merit-based scholarships: 1st Prize CNY 5,000/year, 2nd Prize CNY 3,000/year, 3rd Prize CNY 1,000/year, and Individual Scholarship CNY 500.',
      'Payment rule: After JW202 issuance, students must deposit tuition + hostel + registration fees (CNY 9,500 for 1st year) directly to the university account within 10 days.',
      'Required proofs: Bank statement (USD 7,500 equivalent), minimum 60% marks in high school English, and 2–3 minute introduction video. No CSCA exam required.',
    ]),
    badges: JSON.stringify([
      'March Intake',
      'Direct Major Bachelor',
      'English Taught',
      'No CSCA Exam',
      'No Nationality Restriction',
      'Merit Scholarships',
    ]),
    logo: '/images/universities/logos/panzhihua-university.webp',
    isActive: true,
    officialUrl: OFFICIAL,
    aliases: JSON.stringify(['PZHU', 'Panzhihua University', 'Panzihua', 'Panzihua University', '攀枝花学院', 'Panzhihua']),
    legacySlugs: JSON.stringify(['pzhu', 'pzu']),
    relationshipType: 'authorized_representative',
    relationshipEvidenceUrl: OFFICIAL,
    recognitionAuthority: 'Sichuan Provincial Department of Education & Ministry of Education of the PRC',
    recognitionSourceUrl: 'https://www.moe.gov.cn/',
    sourceUrls: JSON.stringify([
      OFFICIAL,
      'https://gjc.pzhu.edu.cn/',
      'https://www.shanghairanking.com/universities/panzhihua-university',
    ]),
    verificationStatus: 'verified',
    lastVerifiedAt: now(),
  };

  const uni = await prisma.university.upsert({
    where: { slug: 'panzhihua-university' },
    update: base,
    create: { slug: 'panzhihua-university', ...base },
  });

  await upsertPrograms(uni.id, [
    {
      name: 'International Economics and Trade',
      level: 'Bachelor',
      subject: 'Business & International Trade',
      languages: 'English',
      duration: '4 years (Direct Major)',
      intakes: 'March, September',
      tuition: '9,000 CNY/Year (Tuition + Hostel after scholarship)',
      tuitionAfterScholarship: '9,000 CNY/Year (Tuition + Hostel)',
      applicationDeadline: 'March 2027 Direct Major Intake Open',
      eligibility: ELIG,
      sourceUrl: OFFICIAL,
    },
    {
      name: 'Computer Science and Technology',
      level: 'Bachelor',
      subject: 'Computer Science & Engineering',
      languages: 'English',
      duration: '4 years (Direct Major)',
      intakes: 'March, September',
      tuition: '9,000 CNY/Year (Tuition + Hostel after scholarship)',
      tuitionAfterScholarship: '9,000 CNY/Year (Tuition + Hostel)',
      applicationDeadline: 'March 2027 Direct Major Intake Open',
      eligibility: ELIG,
      sourceUrl: OFFICIAL,
    },
  ]);

  await upsertFees(
    uni.id,
    [
      {
        item: 'Tuition + Hostel (After Scholarship)',
        cost: '9,000 CNY/Year',
        notes: 'Combined annual tuition and on-campus hostel after scholarship',
      },
      {
        item: '1st-Year Deposit after JW202 (Tuition + Hostel + Registration)',
        cost: '9,500 CNY',
        notes: 'Must be deposited directly to the university account within 10 days after JW202 issuance',
      },
      { item: 'Registration Fee', cost: '500 CNY/Year', notes: 'Included in 1st-year CNY 9,500 deposit' },
      { item: 'Comprehensive Medical Insurance', cost: '1,000 CNY/Year' },
      { item: 'Residence Permit', cost: '400 CNY/Year' },
    ],
    OFFICIAL,
  );

  await upsertScholarship(uni.id, {
    title: 'Panzhihua University Bachelor Scholarship (March 2027)',
    type: 'Partial (Tuition + Hostel Package)',
    details: [
      'Reduces combined Tuition + Hostel to CNY 9,000 / year for all 4 years',
      'Direct major English-taught admission (March 2027) with no nationality restriction',
      '1st-year deposit of CNY 9,500 (tuition + hostel + registration) payable within 10 days after JW202',
    ],
    amount: 'Tuition + Hostel CNY 9,000 / year',
    condition: 'Minimum 60% marks in high school English; bank statement USD 7,500 equivalent; 2–3 min intro video.',
    eligiblePrograms: ['International Economics and Trade', 'Computer Science and Technology'],
    coverage: 'Annual Tuition + Hostel reduced to CNY 9,000 / year',
    deadline: 'March 2027 Intake Open',
    sourceUrl: OFFICIAL,
  });

  await upsertScholarship(uni.id, {
    title: 'Panzhihua University Merit-Based Scholarships',
    type: 'Merit Prize',
    details: [
      '1st Prize: CNY 5,000 / year',
      '2nd Prize: CNY 3,000 / year',
      '3rd Prize: CNY 1,000 / year',
      'Individual Scholarship: CNY 500',
    ],
    amount: 'CNY 500 – CNY 5,000 / year',
    condition: 'Awarded based on academic performance and university evaluation.',
    eligiblePrograms: ['International Economics and Trade', 'Computer Science and Technology'],
    coverage: 'Cash / merit award tiers (1st, 2nd, 3rd Prize & Individual)',
    deadline: 'Annual university assessment',
    sourceUrl: OFFICIAL,
  });

  console.log('✓ Panzhihua University updated.');

  return {
    slug: 'panzhihua-university',
    overview:
      'Panzhihua University (PZHU) is a public university in Panzhihua, Sichuan, ranked #394 in China by ShanghaiRanking 2026. For March 2027, it offers 4-year Direct Major English-taught Bachelor degrees in International Economics & Trade and Computer Science & Technology with no nationality restriction and no CSCA exam. After scholarship, Tuition + Hostel is CNY 9,000/year, with additional annual merit prizes up to CNY 5,000/year.',
    highlights: [
      {
        title: 'Direct Major March 2027 · No Nationality Restriction',
        description: '4-year English-taught Bachelor degrees in Computer Science and International Trade & Economy with no foundation year and no CSCA.',
      },
      {
        title: 'CNY 9,000/Year Tuition + Hostel + Merit Prizes',
        description: 'Combined Tuition + Hostel is CNY 9,000/year after scholarship, plus Merit 1st Prize (CNY 5,000), 2nd Prize (CNY 3,000), 3rd Prize (CNY 1,000), and Individual (CNY 500).',
      },
      {
        title: 'Clear 10-Day Post-JW202 Deposit Rule',
        description: 'After JW202 issuance, students deposit CNY 9,500 (1st-year tuition + hostel + registration fee) directly to the university account within 10 days.',
      },
    ],
    programs: [
      {
        id: 'panzhihua-prog-econ',
        name: 'International Economics and Trade',
        level: 'Bachelor',
        languages: ['English'],
        duration: '4 years (Direct Major)',
        intake: 'March 2027 / September 2027',
        deadline: 'March 2027 Intake Open',
        qualifications: ELIG,
        languageRequirements: ['English proficiency: minimum 60% marks in high school English', '2–3 minute introduction video'],
        documents: DOCS,
        notes: ['No nationality restriction', 'Deposit CNY 9,500 within 10 days after JW202'],
        fees: [
          { key: 'tuition_hostel', item: 'Tuition + Hostel (After Scholarship)', amount: 9000, currency: 'CNY', period: 'year', stage: 'in_china', displayAmount: 'CNY 9,000 / year' },
          { key: 'deposit', item: '1st-Year Deposit after JW202 (incl. Registration)', amount: 9500, currency: 'CNY', period: 'once', stage: 'pre_arrival', displayAmount: 'CNY 9,500 (within 10 days of JW202)' },
        ],
      },
      {
        id: 'panzhihua-prog-cs',
        name: 'Computer Science and Technology',
        level: 'Bachelor',
        languages: ['English'],
        duration: '4 years (Direct Major)',
        intake: 'March 2027 / September 2027',
        deadline: 'March 2027 Intake Open',
        qualifications: ELIG,
        languageRequirements: ['English proficiency: minimum 60% marks in high school English', '2–3 minute introduction video'],
        documents: DOCS,
        notes: ['No nationality restriction', 'Deposit CNY 9,500 within 10 days after JW202'],
        fees: [
          { key: 'tuition_hostel', item: 'Tuition + Hostel (After Scholarship)', amount: 9000, currency: 'CNY', period: 'year', stage: 'in_china', displayAmount: 'CNY 9,000 / year' },
          { key: 'deposit', item: '1st-Year Deposit after JW202 (incl. Registration)', amount: 9500, currency: 'CNY', period: 'once', stage: 'pre_arrival', displayAmount: 'CNY 9,500 (within 10 days of JW202)' },
        ],
      },
    ],
  };
}

// ---------------------------------------------------------------- 3. Seat Finished: SDUT & NJIT
async function markSeatsFinished() {
  const sdut = await prisma.university.findUnique({ where: { slug: 'shandong-university-of-technology' } });
  if (sdut) {
    const existingNotes = JSON.parse(sdut.notes || '[]');
    const seatNote = 'March 2027 Intake Status: Seat Finished. Applications for March 2027 are now closed; please contact EduExpress for September 2027 or open March 2027 alternatives.';
    const updatedNotes = [seatNote, ...existingNotes.filter(n => !String(n).includes('Seat Finished'))];
    const existingBadges = JSON.parse(sdut.badges || '[]').filter(b => b !== 'March Intake' && b !== 'March 2027 Seat Finished');
    await prisma.university.update({
      where: { id: sdut.id },
      data: {
        deadlineApplication: 'March 2027 Intake: Seat Finished · September 2027 Open',
        deadlineStartDate: 'September 2027 (March 2027 Seat Finished)',
        notes: JSON.stringify(updatedNotes),
        badges: JSON.stringify(['March 2027 Seat Finished', ...existingBadges]),
        lastVerifiedAt: now(),
      },
    });
    await prisma.program.updateMany({
      where: { universityId: sdut.id, intakes: { contains: 'March' } },
      data: { applicationDeadline: 'March 2027: Seat Finished' },
    });
    console.log('✓ SDUT marked as March 2027 Seat Finished.');
  }

  const closedMarchSlugs = [
    { slug: 'njit', name: 'NJIT', deadlineUpdate: null },
    { slug: 'shanghai-jiao-tong-university', name: 'SJTU', deadlineUpdate: null },
    { slug: 'huazhong-university-of-science-and-technology', name: 'HUST', deadlineUpdate: null },
    { slug: 'gzu', name: 'Guizhou University', deadlineUpdate: 'March 2027 Spring Language: Closed · 15 June 2027 (Fall Degree)' },
    { slug: 'hdu', name: 'Hangzhou Dianzi University', deadlineUpdate: null },
    { slug: 'civil-aviation-university-of-china', name: 'CAUC', deadlineUpdate: 'March 2027 Intake: Closed · September 2027 intake per university calendar' },
    { slug: 'lyu', name: 'Linyi University', deadlineUpdate: null },
  ];

  for (const item of closedMarchSlugs) {
    const uni = await prisma.university.findUnique({ where: { slug: item.slug } });
    if (!uni) continue;
    const existingNotes = JSON.parse(uni.notes || '[]');
    const seatNote = 'March 2027 Intake Status: Closed / Seat Finished. Applications remain open for September 2027 intake.';
    const updatedNotes = [
      seatNote,
      ...existingNotes.filter(n => !String(n).includes('Seat Finished') && !String(n).includes('March 2027 Intake Status')),
    ];
    await prisma.university.update({
      where: { id: uni.id },
      data: {
        ...(item.deadlineUpdate ? { deadlineApplication: item.deadlineUpdate } : {}),
        notes: JSON.stringify(updatedNotes),
        lastVerifiedAt: now(),
      },
    });
    await prisma.program.updateMany({
      where: { universityId: uni.id, intakes: { contains: 'March 2027' } },
      data: { applicationDeadline: 'March 2027: Closed (Seat Finished)' },
    });
    console.log(`✓ ${item.name} marked as March 2027 Closed / Seat Finished.`);
  }
}

async function main() {
  const sdutcmProfile = await seedSdutcm();
  const pzhuProfile = await seedPanzhihua();
  await markSeatsFinished();

  const record = await prisma.intakeCampaign.findUnique({ where: { slug: 'university-profile-details' } });
  if (record) {
    const parsed = JSON.parse(record.contentJson);
    parsed.universities = parsed.universities || [];
    for (const profile of [sdutcmProfile, pzhuProfile]) {
      const idx = parsed.universities.findIndex(u => u.slug === profile.slug);
      if (idx >= 0) parsed.universities[idx] = { ...parsed.universities[idx], ...profile };
      else parsed.universities.push(profile);
    }
    await prisma.intakeCampaign.update({
      where: { slug: 'university-profile-details' },
      data: { contentJson: JSON.stringify(parsed) },
    });
    console.log('✓ Updated university-profile-details for SDUTCM and Panzhihua University.');
  }
}

main()
  .catch(e => {
    console.error('Error syncing March 2027 SDUTCM/PZHU/Seat updates:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
