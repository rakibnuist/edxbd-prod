import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const OFFICIAL = 'https://www.njupt.edu.cn/en/';
const DEADLINE = 'February 28, 2027 (CSC Type B)';

async function main() {
  console.log('--- SYNCING WECHAT BATCH 9: NJUPT 2027 CSC HIGH-LEVEL POSTGRADUATE ---');
  const uni = await prisma.university.findUnique({ where: { slug: 'njupt' } });
  if (!uni) {
    console.warn('⚠ NJUPT (slug: njupt) not found in database.');
    return;
  }

  await prisma.university.update({
    where: { id: uni.id },
    data: {
      chineseName: '南京邮电大学',
      cscAgencyNumber: '10293',
      isCscDesignated: true,
      deadlineApplication: DEADLINE,
      lastVerifiedAt: new Date(),
    },
  });

  const programs = [
    { name: 'Electronic Information (MEng)', level: 'Master', subject: 'Electronic Engineering', languages: 'English', duration: '2 years', intakes: 'September', tuition: 'CNY 25,000 / year', tuitionAfterScholarship: 'Full Waiver (CSC Type B)' },
    { name: 'Computer Technology (MEng)', level: 'Master', subject: 'Computer Science & Engineering', languages: 'English', duration: '2 years', intakes: 'September', tuition: 'CNY 25,000 / year', tuitionAfterScholarship: 'Full Waiver (CSC Type B)' },
    { name: 'Artificial Intelligence (MEng)', level: 'Master', subject: 'Artificial Intelligence', languages: 'English', duration: '2 years', intakes: 'September', tuition: 'CNY 25,000 / year', tuitionAfterScholarship: 'Full Waiver (CSC Type B)' },
    { name: 'Business Administration (MBA)', level: 'Master', subject: 'Business & Management', languages: 'English', duration: '2 years', intakes: 'September', tuition: 'CNY 25,000 / year', tuitionAfterScholarship: 'Full Waiver (CSC Type B)' },
    { name: 'Information and Communication Engineering', level: 'PhD', subject: 'Information & Communication', languages: 'English, Chinese', duration: '4 years', intakes: 'September', tuition: 'CNY 32,000 / year', tuitionAfterScholarship: 'Full Waiver (CSC Type B)' },
    { name: 'Cyberspace Security', level: 'PhD', subject: 'Cybersecurity', languages: 'Chinese', duration: '4 years', intakes: 'September', tuition: 'CNY 32,000 / year', tuitionAfterScholarship: 'Full Waiver (CSC Type B)' },
    { name: 'Control Science and Engineering', level: 'PhD', subject: 'Automation & Control', languages: 'Chinese', duration: '4 years', intakes: 'September', tuition: 'CNY 32,000 / year', tuitionAfterScholarship: 'Full Waiver (CSC Type B)' },
    { name: 'Optical Engineering', level: 'PhD', subject: 'Optics & Photonics', languages: 'Chinese', duration: '4 years', intakes: 'September', tuition: 'CNY 32,000 / year', tuitionAfterScholarship: 'Full Waiver (CSC Type B)' },
  ];

  for (const p of programs) {
    const existing = await prisma.program.findFirst({ where: { universityId: uni.id, name: p.name, level: p.level } });
    const elig = JSON.stringify([
      p.level === 'Master' ? 'Bachelor degree holder, under 35 years old' : 'Master degree holder, under 40 years old',
      p.languages.includes('English') ? 'English-taught: IELTS 6.0 / TOEFL 80 / Duolingo 120' : 'Chinese-taught: HSK Level 5 or above',
      'CSC Type B Agency Number: 10293',
    ]);
    const data = { ...p, universityId: uni.id, applicationDeadline: DEADLINE, eligibility: elig, sourceUrl: OFFICIAL, status: 'active' };
    if (existing) await prisma.program.update({ where: { id: existing.id }, data });
    else await prisma.program.create({ data });
  }

  const fee = await prisma.fee.findFirst({ where: { universityId: uni.id, item: 'Application Fee (CSC Type B)' } });
  if (!fee) {
    await prisma.fee.create({
      data: {
        universityId: uni.id,
        item: 'Application Fee (CSC Type B)',
        cost: '800 CNY',
        notes: 'Non-refundable, payable inside NJUPT application portal',
        sourceUrl: OFFICIAL,
      },
    });
  }

  const scholTitle = 'NJUPT CSC High-Level Postgraduate Scholarship (Type B · Agency 10293)';
  const existingSchol = await prisma.scholarship.findFirst({ where: { universityId: uni.id, title: scholTitle } });
  const scholData = {
    universityId: uni.id,
    title: scholTitle,
    type: 'Full Scholarship (CSC Type B)',
    amount: 'Full Tuition + Dorm + Insurance + Stipend (3,000–3,500 CNY/mo)',
    condition: 'Dual-portal submission (campuschina.org Agency 10293 + admission.njupt.edu.cn). March 2027 interview.',
    coverage: 'Full tuition, on-campus accommodation, medical insurance, and monthly living stipend',
    deadline: DEADLINE,
    details: JSON.stringify([
      'Master’s (2 years, English-taught): Electronic Information, Computer Technology, AI, MBA',
      'PhD (4 years, English/Chinese): Info & Comm Eng, Electronic Info, Cyberspace Security, Control, Optics, Math, Physics, Management',
      'Application fee: 800 CNY (non-refundable)',
    ]),
    eligiblePrograms: JSON.stringify(programs.map(p => p.name)),
    sourceUrl: OFFICIAL,
    status: 'active',
  };
  if (existingSchol) await prisma.scholarship.update({ where: { id: existingSchol.id }, data: scholData });
  else await prisma.scholarship.create({ data: scholData });

  console.log('✓ NJUPT 2027 CSC High-Level Postgraduate data synced.');
}

main()
  .catch(e => {
    console.error('Error syncing NJUPT:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
