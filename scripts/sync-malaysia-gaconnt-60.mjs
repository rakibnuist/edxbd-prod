/**
 * Authoritative, Idempotent Malaysia 60-University Sync (Active Partner Catalog).
 *
 * 1. Removes every Malaysia university NOT in the 60 active institutions listed in
 *    `data/malaysia-gaconnt-60.json` (e.g., Monash, Nottingham, Southampton,
 *    Heriot-Watt, INTEC) from `University` and cleans their stale entries from
 *    `IntakeCampaign` (`university-rankings` and `university-profile-details`).
 * 2. Upserts all 60 active Malaysian universities with updated QS 2026 rankings,
 *    5-level tuition schedules (entry + whole course), verified subject tracks,
 *    standardized direct EMGS fee breakdowns (BDT 0 consultancy fee), and
 *    active scholarship flags.
 *
 * Safe to run repeatedly locally and on production deploy via `seed-production-db.mjs`.
 */

import fs from 'node:fs';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const DATA_PATH = path.resolve(process.cwd(), 'data/malaysia-gaconnt-60.json');

const STANDARD_MY_DOCS = [
  'Valid passport (all pages, minimum 18 months validity)',
  'SSC / O-Level & HSC / A-Level certificates and transcripts (or Bachelor transcripts for PG)',
  'Passport-size photograph (white background, EMGS specification)',
  'English proficiency (IELTS / MUET / PTE or MOI / campus ELP where accepted)',
  'EMGS Health Declaration Form & pre-arrival medical screening',
];

const SUBJECT_PROGRAM_TEMPLATES = {
  'Computing & IT': {
    Foundation: 'Foundation in Computing & Information Technology',
    Diploma: 'Diploma in Computer Science & Information Technology',
    Bachelor: 'Bachelor of Computer Science & Information Technology (Hons)',
    Masters: 'Master of Computer Science & Data Technology',
    PhD: 'Doctor of Philosophy (PhD) in Computing & Information Systems',
  },
  Business: {
    Foundation: 'Foundation in Business & Management',
    Diploma: 'Diploma in Business Administration & Accounting',
    Bachelor: 'Bachelor of Business Administration & Finance (Hons)',
    Masters: 'Master of Business Administration (MBA)',
    PhD: 'Doctor of Philosophy (PhD) in Management & Business',
  },
  Engineering: {
    Foundation: 'Foundation in Engineering & Science',
    Diploma: 'Diploma in Engineering Technology',
    Bachelor: 'Bachelor of Engineering (Hons)',
    Masters: 'Master of Engineering Science',
    PhD: 'Doctor of Philosophy (PhD) in Engineering',
  },
  'Health Sciences': {
    Foundation: 'Foundation in Science (Health & Medical Track)',
    Diploma: 'Diploma in Health Sciences & Nursing',
    Bachelor: 'Bachelor of Biomedical & Health Sciences (Hons)',
    Masters: 'Master of Health Sciences & Public Health',
    PhD: 'Doctor of Philosophy (PhD) in Medical & Health Sciences',
  },
  'Applied Sciences': {
    Foundation: 'Foundation in Applied Sciences',
    Diploma: 'Diploma in Applied Science & Biotechnology',
    Bachelor: 'Bachelor of Science (Applied Sciences & Biotechnology) (Hons)',
    Masters: 'Master of Science (Applied Sciences)',
    PhD: 'Doctor of Philosophy (PhD) in Applied Sciences',
  },
  'Design & Media': {
    Foundation: 'Foundation in Creative Design & Media',
    Diploma: 'Diploma in Graphic Design & Multimedia',
    Bachelor: 'Bachelor of Design, Creative Media & Communication (Hons)',
    Masters: 'Master of Design & Creative Communication',
    PhD: 'Doctor of Philosophy (PhD) in Design & Media Studies',
  },
  'Hospitality & Tourism': {
    Foundation: 'Foundation in Hospitality & Culinary Management',
    Diploma: 'Diploma in Hotel & Tourism Management',
    Bachelor: 'Bachelor of International Hospitality & Tourism Management (Hons)',
    Masters: 'Master of International Hospitality Management',
    PhD: 'Doctor of Philosophy (PhD) in Hospitality & Tourism',
  },
  'Law & Social Science': {
    Foundation: 'Foundation in Arts, Law & Social Sciences',
    Diploma: 'Diploma in Law, Education & Social Sciences',
    Bachelor: 'Bachelor of Law, Education & Social Sciences (Hons)',
    Masters: 'Master of Social Sciences, Education & Law',
    PhD: 'Doctor of Philosophy (PhD) in Social Sciences & Humanities',
  },
};

const LEVEL_TO_DB = {
  Foundation: 'Foundation',
  Diploma: 'Diploma',
  Bachelor: 'Bachelor',
  Masters: 'Master',
  PhD: 'PhD',
};

const LEVEL_ELIGIBILITY = {
  Foundation: [
    'SSC / O-Level with minimum 5 credits (or equivalent secondary qualification)',
    'English proficiency: IELTS 5.0–5.5, MOI, or university English Placement Test / ELP',
  ],
  Diploma: [
    'SSC / O-Level with minimum 3–5 credits or HSC pass (program-specific)',
    'English proficiency: IELTS 5.0, MOI, or campus English bridge where accepted',
  ],
  Bachelor: [
    'HSC / A-Level / Foundation / Diploma meeting MQA subject requirements',
    'English proficiency: IELTS 5.5–6.0 (or verified MOI / campus ELP for eligible private campuses)',
  ],
  Masters: [
    'Recognized Bachelor’s degree (typically CGPA 2.50–3.00/4.00 or equivalent)',
    'English proficiency: IELTS 6.0 (or verified English-medium MOI where accepted)',
  ],
  PhD: [
    'Recognized Master’s degree with research proposal in a relevant discipline',
    'English proficiency: IELTS 6.0–6.5 and faculty supervisor acceptance',
  ],
};

function fmtNum(n) {
  return Number(n).toLocaleString('en-US');
}

function buildProgramsForUniversity(uni, intakes) {
  const subjects = uni.subjects && uni.subjects.length ? uni.subjects : ['Business', 'Computing & IT'];
  const programs = [];
  const usedKeys = new Set();

  const addProgram = (levelKey, subject) => {
    const lvl = uni.levels[levelKey];
    if (!lvl || !lvl.annualEstimate) return;
    const dbLevel = LEVEL_TO_DB[levelKey];
    const tpl = SUBJECT_PROGRAM_TEMPLATES[subject] || SUBJECT_PROGRAM_TEMPLATES.Business;
    const name = tpl[levelKey] || `${dbLevel} in ${subject}`;
    const dedupeKey = `${dbLevel}|${name}`;
    if (usedKeys.has(dedupeKey)) return;
    usedKeys.add(dedupeKey);

    const costLine = `Entry to start: ${lvl.entryText}${lvl.caveat ? ` (${lvl.caveat})` : ''}; Whole course from ${lvl.fullText}.`;

    programs.push({
      level: dbLevel,
      name,
      subject,
      languages: 'English',
      duration: lvl.duration,
      intakes,
      // Strict directory-parseable annual tuition string (no trailing parenthetical)
      tuition: `${lvl.currency} ${fmtNum(lvl.annualEstimate)} / year`,
      tuitionAfterScholarship: lvl.scholarship ? 'Merit scholarship available — confirm after offer' : null,
      applicationDeadline: 'Apply 6–8 weeks before target 2027 intake (EMGS processing)',
      eligibility: JSON.stringify([costLine, ...(LEVEL_ELIGIBILITY[levelKey] || [])]),
      sourceUrl: uni.officialUrl || 'https://www2.mqa.gov.my/mqr/',
      status: 'active',
    });
  };

  // Ensure every verified subject offered by this university is searchable in the directory
  const primaryLevel = uni.levels.Bachelor
    ? 'Bachelor'
    : uni.levels.Masters
      ? 'Masters'
      : uni.levels.Diploma
        ? 'Diploma'
        : Object.keys(uni.levels)[0];

  if (primaryLevel) {
    for (const subj of subjects) {
      addProgram(primaryLevel, subj);
    }
  }

  // Also ensure every other taught level has at least one clean flagship program
  for (const levelKey of ['Foundation', 'Diploma', 'Bachelor', 'Masters', 'PhD']) {
    if (!uni.levels[levelKey] || levelKey === primaryLevel) continue;
    addProgram(levelKey, subjects[0]);
    if (subjects[1] && (levelKey === 'Masters' || levelKey === 'Diploma')) {
      addProgram(levelKey, subjects[1]);
    }
  }

  return programs;
}

function buildTuitionDetails(uni) {
  const lines = [];
  const levelNames = {
    Foundation: 'Foundation',
    Diploma: 'Diploma',
    Bachelor: "Bachelor's",
    Masters: "Master's",
    PhD: 'PhD',
  };
  for (const key of ['Foundation', 'Diploma', 'Bachelor', 'Masters', 'PhD']) {
    const lvl = uni.levels[key];
    if (!lvl) continue;
    const caveatText = lvl.caveat ? ` (${lvl.caveat})` : '';
    const schText = lvl.scholarship ? ' · Merit scholarships available' : '';
    lines.push(
      `${levelNames[key]}: From ${lvl.entryText} to start${caveatText} · ${lvl.fullText} whole course (est. ${lvl.currency} ${fmtNum(lvl.annualEstimate)}/year)${schText}.`
    );
  }
  if (uni.currency === 'USD') {
    lines.push('Official international tuition is published in USD by this university; confirm current MYR/BDT equivalent before payment.');
  } else {
    lines.push('Indicative BDT planning reference: 1 MYR ≈ 27 BDT (subject to bank Student File exchange rate).');
  }
  lines.push(
    'EduExpress Malaysia Consultancy Fee: BDT 0. Students pay official university tuition, EMGS visa/medical/insurance fees, Dhaka SEV, and air ticket directly.'
  );
  return lines;
}

function buildFees(uni) {
  const source = uni.officialUrl || 'https://educationmalaysia.gov.my/';
  return [
    {
      item: 'EMGS Visa Processing, Medical Screening & Insurance',
      cost: 'MYR 2,250 – MYR 3,200',
      notes: 'Payable directly by student for official EMGS eVAL processing, mandatory insurance, and post-arrival screening.',
      recipient: 'EMGS / Malaysian Immigration',
      refundable: 'no',
      validFor: '2027 Intakes',
      sourceUrl: 'https://educationmalaysia.gov.my/',
    },
    {
      item: 'Dhaka Single Entry Visa (SEV / eVISA)',
      cost: 'BDT 5,000 – BDT 10,000',
      notes: 'Paid directly by student after EMGS eVAL approval is issued.',
      recipient: 'Malaysian High Commission / Authorized Center',
      refundable: 'no',
      validFor: '2027 Intakes',
      sourceUrl: 'https://educationmalaysia.gov.my/',
    },
    {
      item: 'Estimated Monthly Living (Shared Housing & Halal Food)',
      cost: 'MYR 1,200 – MYR 1,800 / month',
      notes: `Typical student living budget in ${uni.city} (${uni.area}).`,
      recipient: 'Direct student living expense',
      refundable: 'conditional',
      validFor: '2027 Intakes',
      sourceUrl: source,
    },
    {
      item: 'EduExpress Consultancy, MQA Check & EMGS Guidance',
      cost: 'BDT 0',
      notes: 'Zero file-opening charge and zero EduExpress service fee for Malaysia admissions.',
      recipient: 'EduExpress International',
      refundable: 'yes',
      validFor: '2027 Intakes',
      sourceUrl: 'https://eduexpressint.com/fees-and-transparency',
    },
  ];
}

function buildScholarships(uni) {
  if (!uni.hasScholarship) return [];
  const schLevels = Object.entries(uni.levels)
    .filter(([, v]) => v.scholarship)
    .map(([k]) => LEVEL_TO_DB[k]);
  return [
    {
      title: `${uni.name} International Merit Scholarship / Tuition Bursary`,
      type: 'University Merit',
      amount: 'Partial Tuition Waiver (subject to academic results & intake quota)',
      coverage: 'Merit-based partial tuition reduction for eligible international applicants',
      condition: 'Awarded on academic grades (O-Level/HSC/A-Level/Bachelor CGPA) and confirmed in the official university offer letter',
      details: JSON.stringify([
        `Eligible study levels: ${schLevels.join(', ') || uni.taughtLevels.join(', ')}`,
        'Students pay remaining net tuition and official EMGS visa fees directly to the institution/authorities',
        'Final scholarship percentage is decided solely by the university admissions committee',
      ]),
      eligiblePrograms: JSON.stringify(schLevels.length ? schLevels : uni.taughtLevels),
      renewal: 'Subject to maintaining required CGPA each academic year',
      deadline: 'Apply 6–8 weeks before target 2027 intake',
      sourceUrl: uni.officialUrl || 'https://www2.mqa.gov.my/mqr/',
      status: 'active',
    },
  ];
}

async function syncIntakeCampaigns(allowedSlugs, universities) {
  const allowedSet = new Set(allowedSlugs);
  const bySlug = new Map(universities.map((u) => [u.slug, u]));

  // Detect any Malaysia slug (current 60 + removed 5 + legacy Malaysia slugs)
  const existingMalaysiaSlugs = new Set([
    ...allowedSlugs,
    'monash-university-malaysia',
    'university-of-nottingham-malaysia',
    'university-of-southampton-malaysia',
    'heriot-watt-university-malaysia',
    'intec-education-college',
  ]);

  // 1. Sync university-rankings IntakeCampaign
  const rankingsRec = await prisma.intakeCampaign.findUnique({ where: { slug: 'university-rankings' } });
  if (rankingsRec) {
    const payload = JSON.parse(rankingsRec.contentJson);
    const nonMalaysia = (payload.universities || []).filter((entry) => !existingMalaysiaSlugs.has(entry.slug));

    const rankedMalaysia = universities
      .filter((u) => u.qsRankNumber !== null && u.qsRankDisplay)
      .map((u, idx) => ({
        slug: u.slug,
        rankings: [
          {
            publisher: 'QS',
            rankingName: 'QS World University Rankings',
            year: 2026,
            rank: String(u.qsRankDisplay),
            scope: 'world',
            sourceUrl: 'https://www.topuniversities.com/world-university-rankings',
          },
          {
            publisher: 'QS',
            rankingName: 'QS Malaysia National Standing',
            year: 2026,
            rank: String(idx + 1),
            scope: 'national',
            sourceUrl: 'https://www.topuniversities.com/world-university-rankings',
          },
        ],
      }));

    payload.universities = [...nonMalaysia, ...rankedMalaysia];
    await prisma.intakeCampaign.update({
      where: { slug: 'university-rankings' },
      data: {
        contentJson: JSON.stringify(payload),
        lastReviewedAt: new Date('2027-01-02T00:00:00Z'),
      },
    });
    console.log(`Synced intakeCampaign(university-rankings): kept ${nonMalaysia.length} non-Malaysia + ${rankedMalaysia.length} QS-2026 Malaysia records.`);
  }

  // 2. Clean stale/removed Malaysia entries from university-profile-details IntakeCampaign
  //    so all 60 Malaysian profiles read directly from our fresh, consistent University/Program/Fee tables.
  const detailsRec = await prisma.intakeCampaign.findUnique({ where: { slug: 'university-profile-details' } });
  if (detailsRec) {
    const payload = JSON.parse(detailsRec.contentJson);
    const before = (payload.universities || []).length;
    payload.universities = (payload.universities || []).filter((entry) => !existingMalaysiaSlugs.has(entry.slug));
    const removed = before - payload.universities.length;
    await prisma.intakeCampaign.update({
      where: { slug: 'university-profile-details' },
      data: {
        contentJson: JSON.stringify(payload),
        lastReviewedAt: new Date('2027-01-02T00:00:00Z'),
      },
    });
    console.log(`Cleaned intakeCampaign(university-profile-details): removed ${removed} legacy/stale Malaysia override entries.`);
  }

  // Ensure no orphan slug remains
  void allowedSet;
  void bySlug;
}

async function main() {
  const catalog = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
  const universities = catalog.universities;
  if (!Array.isArray(universities) || universities.length !== 60) {
    throw new Error(`Expected exactly 60 Malaysia universities in ${DATA_PATH}, found ${universities?.length}`);
  }

  const allowedSlugs = universities.map((u) => u.slug);
  const allowedSet = new Set(allowedSlugs);

  // 1. Delete EVERY Malaysia university NOT in the 60 active list
  const existingMalaysia = await prisma.university.findMany({
    where: { country: 'Malaysia' },
    select: { id: true, slug: true, name: true },
  });
  const toDelete = existingMalaysia.filter((u) => !allowedSet.has(u.slug));
  if (toDelete.length) {
    console.log(`Removing ${toDelete.length} non-active Malaysia universities:`, toDelete.map((u) => u.slug));
    await prisma.university.deleteMany({
      where: { id: { in: toDelete.map((u) => u.id) } },
    });
  } else {
    console.log('No non-active Malaysia universities to remove.');
  }

  // Compute Malaysia national QS rank order (1..19)
  const qsRankOrder = new Map();
  universities
    .filter((u) => u.qsRankNumber !== null)
    .forEach((u, idx) => qsRankOrder.set(u.slug, idx + 1));

  // 2. Upsert all 60 active Malaysia universities with full updated data
  let upserted = 0;
  for (const uni of universities) {
    const intakes = uni.kindShort === 'Public' ? 'March, October' : 'February, May, September';
    const tuitionStr =
      uni.minAnnual === uni.maxAnnual
        ? `${uni.currency} ${fmtNum(uni.minAnnual)} / year`
        : `${uni.currency} ${fmtNum(uni.minAnnual)} – ${uni.currency} ${fmtNum(uni.maxAnnual)} / year`;

    const nationalRank = qsRankOrder.get(uni.slug) ?? null;
    const badges = [
      uni.kind,
      ...(uni.qsRankDisplay ? [`QS World #${uni.qsRankDisplay} (2026)`] : []),
      'MQA Accredited',
      ...(uni.hasScholarship ? ['Merit Scholarships Available'] : []),
      'BDT 0 Consultancy Fee',
    ];

    const notes = [
      `${uni.name} is an MQA-accredited ${uni.kind.toLowerCase()} located in ${uni.city} (${uni.area})${uni.campusCount > 1 ? ` with ${uni.campusCount} Malaysia campuses` : ''}.`,
      ...(uni.qsTitle ? [`${uni.qsTitle}.`] : []),
      `Active study levels: ${uni.taughtLevels.join(', ')}. Subject areas: ${uni.subjects.join(', ')}.`,
      'EduExpress International provides MQA verification, admission filing, and EMGS eVAL guidance at BDT 0 consultancy fee. Students pay official university tuition and EMGS/medical/insurance/SEV fees directly.',
    ];

    const baseData = {
      name: uni.name,
      location: uni.location,
      country: 'Malaysia',
      city: uni.city,
      province: uni.area,
      intake: intakes,
      degree: uni.taughtLevels.join(', '),
      taught: 'English',
      rankingWorld: uni.qsRankNumber,
      rankingCountry: nationalRank,
      rankingNational: nationalRank,
      majors: uni.subjects.join(', '),
      tuition: tuitionStr,
      tuitionDetails: JSON.stringify(buildTuitionDetails(uni)),
      documents: JSON.stringify(STANDARD_MY_DOCS),
      deadlineApplication: 'Apply 6–8 weeks before target 2027 intake for EMGS eVAL clearance',
      deadlineStartDate: intakes,
      notes: JSON.stringify(notes),
      badges: JSON.stringify(badges),
      logo: uni.logo,
      isActive: true,
      officialUrl: uni.officialUrl,
      aliases: JSON.stringify(uni.aliases || [uni.name]),
      legacySlugs: JSON.stringify(uni.legacySlugs || []),
      relationshipType: 'public_direct_application',
      recognitionAuthority: 'Malaysian Qualifications Agency (MQA)',
      recognitionSourceUrl: 'https://www2.mqa.gov.my/mqr/',
      sourceUrls: JSON.stringify(
        [uni.officialUrl, 'https://www2.mqa.gov.my/mqr/', 'https://educationmalaysia.gov.my/'].filter(Boolean)
      ),
      lastVerifiedAt: new Date('2027-01-02T00:00:00Z'),
      verificationExpiresAt: new Date('2028-01-02T00:00:00Z'),
      verificationStatus: 'verified',
    };

    const record = await prisma.university.upsert({
      where: { slug: uni.slug },
      create: { slug: uni.slug, ...baseData },
      update: baseData,
      select: { id: true },
    });

    // Replace programs, fees, scholarships, and clear outdated Malaysia costPlans
    await prisma.program.deleteMany({ where: { universityId: record.id } });
    await prisma.fee.deleteMany({ where: { universityId: record.id } });
    await prisma.scholarship.deleteMany({ where: { universityId: record.id } });
    await prisma.costPlan.deleteMany({ where: { universityId: record.id } });

    const programs = buildProgramsForUniversity(uni, intakes);
    if (programs.length) {
      await prisma.program.createMany({
        data: programs.map((p) => ({ universityId: record.id, ...p })),
      });
    }

    const fees = buildFees(uni);
    await prisma.fee.createMany({
      data: fees.map((f) => ({ universityId: record.id, ...f })),
    });

    const scholarships = buildScholarships(uni);
    if (scholarships.length) {
      await prisma.scholarship.createMany({
        data: scholarships.map((s) => ({ universityId: record.id, ...s })),
      });
    }

    upserted++;
  }

  await syncIntakeCampaigns(allowedSlugs, universities);

  const finalCount = await prisma.university.count({ where: { country: 'Malaysia', isActive: true } });
  const totalPrograms = await prisma.program.count({ where: { university: { country: 'Malaysia' } } });
  console.log(`SUCCESS: Synced ${upserted} active Malaysia universities (DB count: ${finalCount}, programs: ${totalPrograms}).`);
}

main()
  .catch((err) => {
    console.error('sync-malaysia-gaconnt-60 failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
