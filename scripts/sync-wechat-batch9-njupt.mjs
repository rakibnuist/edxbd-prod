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

  const docs = [
    'NJUPT online application form (admission.njupt.edu.cn)',
    'Notarized highest diploma (or official expected-graduation / student status certificate)',
    'Academic transcripts (sealed by school/university)',
    'China Scholastic Competency Assessment (CSCA) transcript — mandatory for all Bachelor’s applicants (Math + Physics for Electronic Information Engineering & Computer Science; Math for Business Administration & E-Commerce)',
    'Language proficiency certificate (IELTS 5.5+ / TOEFL 72+ / Duolingo 100+ for general degrees; IELTS 6.0 / TOEFL 80 / Duolingo 120 for CSC Type B)',
    'Passport home page (valid for more than 1 year)',
    'Resume / CV',
    'Foreigner Physical Examination Form (valid within 6 months)',
    'Non-criminal record report (police clearance, valid within 6 months)',
    'Bank statement (over 2,500 USD)',
    'Award certificates (if any) & NJUPT Provisional Acceptance Letter (PhD CSC applicants)',
  ];

  const existingNotes = (() => {
    try {
      return JSON.parse(uni.notes || '[]');
    } catch {
      return [];
    }
  })();
  const cscaNote = 'Mandatory CSCA for all 2027 Bachelor’s applicants (self-funded & scholarship): Math + Physics for Electronic Information Engineering & Computer Science and Technology; Math for Business Administration & Electronic Commerce.';
  const updatedNotes = [cscaNote, ...existingNotes.filter(n => !String(n).includes('Mandatory CSCA'))];

  await prisma.university.update({
    where: { id: uni.id },
    data: {
      chineseName: '南京邮电大学',
      cscAgencyNumber: '10293',
      isCscDesignated: true,
      documents: JSON.stringify(docs),
      notes: JSON.stringify(updatedNotes),
      deadlineApplication: DEADLINE,
      lastVerifiedAt: new Date(),
    },
  });

  const programs = [
    { name: 'Electronic Information Engineering', level: 'Bachelor', subject: 'Electronic Engineering', languages: 'English', duration: '4 years', intakes: 'September', tuition: '18,000 CNY/Year', tuitionAfterScholarship: '18,000 CNY/Year', cscaReq: 'Mandatory CSCA subjects (English): Math + Physics' },
    { name: 'Computer Science and Technology', level: 'Bachelor', subject: 'Computer Science & Engineering', languages: 'English', duration: '4 years', intakes: 'September', tuition: '18,000 CNY/Year', tuitionAfterScholarship: '18,000 CNY/Year', cscaReq: 'Mandatory CSCA subjects (English): Math + Physics' },
    { name: 'Business Administration', level: 'Bachelor', subject: 'Business & Management', languages: 'English', duration: '4 years', intakes: 'September', tuition: '18,000 CNY/Year', tuitionAfterScholarship: '18,000 CNY/Year', cscaReq: 'Mandatory CSCA subject (English): Math' },
    { name: 'Electronic Commerce', level: 'Bachelor', subject: 'E-Commerce & Business', languages: 'English', duration: '4 years', intakes: 'September', tuition: '18,000 CNY/Year', tuitionAfterScholarship: '18,000 CNY/Year', cscaReq: 'Mandatory CSCA subject (English): Math' },
    { name: 'Electronic Information (MEng)', level: 'Master', subject: 'Electronic Engineering', languages: 'English', duration: '2 years', intakes: 'September', tuition: '22,000 CNY/Year', tuitionAfterScholarship: 'Full Waiver (CSC Type B)' },
    { name: 'Computer Technology (MEng)', level: 'Master', subject: 'Computer Science & Engineering', languages: 'English', duration: '2 years', intakes: 'September', tuition: '22,000 CNY/Year', tuitionAfterScholarship: 'Full Waiver (CSC Type B)' },
    { name: 'Artificial Intelligence (MEng)', level: 'Master', subject: 'Artificial Intelligence', languages: 'English', duration: '2 years', intakes: 'September', tuition: '22,000 CNY/Year', tuitionAfterScholarship: 'Full Waiver (CSC Type B)' },
    { name: 'Business Administration (MBA)', level: 'Master', subject: 'Business & Management', languages: 'English', duration: '2 years', intakes: 'September', tuition: '22,000 CNY/Year', tuitionAfterScholarship: 'Full Waiver (CSC Type B)' },
    { name: 'Information and Communication Engineering', level: 'PhD', subject: 'Information & Communication', languages: 'English, Chinese', duration: '4 years', intakes: 'September', tuition: '26,000 CNY/Year', tuitionAfterScholarship: 'Full Waiver (CSC Type B)' },
    { name: 'Cyberspace Security', level: 'PhD', subject: 'Cybersecurity', languages: 'Chinese', duration: '4 years', intakes: 'September', tuition: '26,000 CNY/Year', tuitionAfterScholarship: 'Full Waiver (CSC Type B)' },
    { name: 'Control Science and Engineering', level: 'PhD', subject: 'Automation & Control', languages: 'Chinese', duration: '4 years', intakes: 'September', tuition: '26,000 CNY/Year', tuitionAfterScholarship: 'Full Waiver (CSC Type B)' },
    { name: 'Optical Engineering', level: 'PhD', subject: 'Optics & Photonics', languages: 'Chinese', duration: '4 years', intakes: 'September', tuition: '26,000 CNY/Year', tuitionAfterScholarship: 'Full Waiver (CSC Type B)' },
  ];

  for (const { cscaReq, ...p } of programs) {
    const existing = await prisma.program.findFirst({ where: { universityId: uni.id, name: p.name, level: p.level } });
    const elig = JSON.stringify([
      p.level === 'Bachelor'
        ? 'High school diploma, under 25 years old'
        : p.level === 'Master'
        ? 'Bachelor degree holder, under 35 years old'
        : 'Master degree holder, under 40 years old',
      ...(cscaReq ? [cscaReq] : []),
      p.languages.includes('English')
        ? p.level === 'Bachelor'
          ? 'English-taught: IELTS 5.5 / TOEFL 72 / Duolingo 100'
          : 'English-taught: IELTS 6.0 / TOEFL 80 / Duolingo 120 (CSC Type B)'
        : 'Chinese-taught: HSK Level 5 or above',
      ...(p.level !== 'Bachelor' ? ['CSC Type B Agency Number: 10293'] : []),
    ]);
    const data = { ...p, universityId: uni.id, applicationDeadline: p.level === 'Bachelor' ? 'May 31, 2027' : DEADLINE, eligibility: elig, sourceUrl: OFFICIAL, status: 'active' };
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

  const record = await prisma.intakeCampaign.findUnique({ where: { slug: 'university-profile-details' } });
  if (record) {
    const parsed = JSON.parse(record.contentJson);
    parsed.universities = parsed.universities || [];
    const idx = parsed.universities.findIndex(u => u.slug === 'njupt');
    if (idx >= 0) {
      const prof = parsed.universities[idx];
      prof.programs = (prof.programs || []).map(prog => {
        if (String(prog.level).toLowerCase().includes('bachelor')) {
          const existingDocs = Array.isArray(prog.documents) ? prog.documents : [];
          const hasCsca = existingDocs.some(d => String(d).toLowerCase().includes('csca'));
          return {
            ...prog,
            documents: hasCsca
              ? existingDocs
              : [
                  ...existingDocs,
                  'China Scholastic Competency Assessment (CSCA) transcript (Mandatory: Math + Physics for Engineering/CS; Math for Business/E-Commerce)',
                ],
          };
        }
        return prog;
      });
      await prisma.intakeCampaign.update({
        where: { slug: 'university-profile-details' },
        data: { contentJson: JSON.stringify(parsed) },
      });
      console.log('✓ Updated university-profile-details for NJUPT Bachelor CSCA documents.');
    }
  }
}

main()
  .catch(e => {
    console.error('Error syncing NJUPT:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
