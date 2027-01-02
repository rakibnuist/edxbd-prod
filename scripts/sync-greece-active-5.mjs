/**
 * Authoritative, Idempotent Greece 5-University Sync (B2C + B2B).
 *
 * Enforces that ONLY the 5 active Greece partner institutions in
 * `data/greece-active-5.json` exist for Greece in BOTH:
 *   1. Main B2C database (`edxbd.db` / `DATABASE_URL`) — `country = 'Greece'`
 *   2. B2B Partner Portal database (`b2b-portal.db` / `B2B_DATABASE_URL`) — `destination.slug = 'greece'`
 *
 * Commercial Split (B2B):
 *   - EduExpress retains 30%
 *   - Partners receive 70% (€700–€1,050 EUR or $1,050 USD per student; 0 BDT service fee)
 *
 * Flags:
 *   --b2c-only   Sync main B2C DB only
 *   --b2b-only   Sync B2B Portal DB only
 *   (default)    Sync BOTH B2C and B2B databases
 */

import fs from 'node:fs';
import path from 'node:path';
import { PrismaClient as MainPrisma } from '@prisma/client';
import { PrismaClient as B2BPrisma } from '@eduexpress/b2b-prisma';

const DATA_PATH = path.resolve(process.cwd(), 'data/greece-active-5.json');

const LEGACY_REMOVED_GREECE_SLUGS = [
  'national-and-kapodistrian-university-of-athens',
  'aristotle-university-of-thessaloniki',
  'athens-university-of-economics-and-business',
  'national-technical-university-of-athens',
];

const GREECE_DESTINATION_PRICING = {
  showServiceCharge: false,
  showCommission: true,
  bdJw202Bdt: null,
  bdFullPackageBdt: null,
  bdServiceFeeBdt: 0,
  b2cReferenceBdt: null,
  includesAppFeesCount: null,
  serviceChargeLabel: '0 BDT EduExpress Service Charge (Commission-based destination)',
  serviceChargeTrigger: 'No B2B service fee',
  commissionShareMinPct: 70,
  commissionShareMaxPct: 70,
  commissionLabel: '$800–$1,800 USD/student (€700–€1,050 EUR / $1,050 USD per student)',
  commissionTrigger:
    'Cut & Pay on University of York Europe Campus & UOWM; 30-day post-enrolment settlement on Epsilon College, City Unity College & HAEC',
  usdSummary: 'Schengen EU · $800–$1,800 USD/student (€700–€1,050 EUR / $1,050 USD) · Zero B2B desk fee',
  partnerNotes:
    'Schengen EU destination. Currently active for 5 verified partner institutions: University of York Europe Campus, Epsilon College, City Unity College, University of Western Macedonia & Hellenic American College. Minimum passport validity 2.5 years.',
};

function resolveB2BUrl() {
  if (process.env.B2B_DATABASE_URL) return process.env.B2B_DATABASE_URL;
  const persistent = path.resolve(process.cwd(), 'prisma', 'data', 'b2b-portal.db');
  if (fs.existsSync(persistent)) return `file:${persistent}`;
  return `file:${path.resolve(process.cwd(), 'prisma', 'b2b-portal.db')}`;
}

async function syncMainB2C(mainPrisma, catalog) {
  const universities = catalog.universities;
  const allowedSlugs = new Set(universities.map((u) => u.slug));

  // 1. Remove ALL Greece universities not in our exact 5 active partners
  const existingGreece = await mainPrisma.university.findMany({
    where: { country: { in: ['Greece', 'greece'] } },
    select: { id: true, slug: true, name: true },
  });
  const toRemove = existingGreece.filter((u) => !allowedSlugs.has(u.slug));
  if (toRemove.length > 0) {
    console.log(
      `[B2C] Removing ${toRemove.length} non-partner Greece universities:`,
      toRemove.map((u) => u.slug)
    );
    await mainPrisma.university.deleteMany({
      where: { id: { in: toRemove.map((u) => u.id) } },
    });
  } else {
    console.log('[B2C] No non-partner Greece universities to remove.');
  }

  // 2. Clean stale Greece entries from IntakeCampaign (rankings + profile-details)
  const staleSlugSet = new Set([
    ...LEGACY_REMOVED_GREECE_SLUGS,
    ...toRemove.map((u) => u.slug),
  ]);
  for (const campSlug of ['university-rankings', 'university-profile-details']) {
    const rec = await mainPrisma.intakeCampaign.findUnique({ where: { slug: campSlug } });
    if (!rec) continue;
    try {
      const payload = JSON.parse(rec.contentJson);
      if (Array.isArray(payload.universities)) {
        const before = payload.universities.length;
        payload.universities = payload.universities.filter(
          (entry) => !staleSlugSet.has(entry.slug) && !allowedSlugs.has(entry.slug)
        );
        const removed = before - payload.universities.length;
        if (removed > 0) {
          await mainPrisma.intakeCampaign.update({
            where: { slug: campSlug },
            data: {
              contentJson: JSON.stringify(payload),
              lastReviewedAt: new Date('2027-01-02T00:00:00Z'),
            },
          });
          console.log(`[B2C] Cleaned ${removed} stale Greece entry(ies) from intakeCampaign(${campSlug}).`);
        }
      }
    } catch {
      // Ignore malformed campaign JSON
    }
  }

  // 3. Upsert the exact 5 active Greece partner universities
  let upserted = 0;
  let programsCreated = 0;
  for (const uni of universities) {
    const isPublic = /public/i.test(uni.institutionType);
    const recognitionAuthority = isPublic
      ? 'HAHE (Hellenic Authority for Higher Education — EU Bologna Process)'
      : uni.slug === 'hellenic-american-college'
        ? 'NECHE (USA) via Hellenic American University & Greek Ministry of Education License'
        : 'UK QAA Validated Partner Degree & Greek Ministry of Education License (Schengen EU)';

    const baseData = {
      name: uni.name,
      location: uni.location,
      country: 'Greece',
      city: uni.city,
      province: 'Greece (EU / Schengen)',
      intake: uni.intakes.join(', '),
      degree: uni.levels.join(', '),
      taught: uni.languages.join(', '),
      rankingWorld: uni.rankingWorld ?? null,
      rankingCountry: null,
      rankingNational: null,
      majors: uni.majors,
      tuition: uni.tuitionSummary,
      tuitionDetails: JSON.stringify(uni.tuitionDetails),
      documents: JSON.stringify(uni.documents),
      deadlineApplication: uni.deadlineApplication,
      deadlineStartDate: uni.intakes.join(', '),
      notes: JSON.stringify(uni.notes),
      badges: JSON.stringify(uni.badges),
      logo: uni.logo,
      isActive: true,
      officialUrl: uni.officialUrl,
      aliases: JSON.stringify(uni.aliases || [uni.name]),
      legacySlugs: JSON.stringify(uni.legacySlugs || []),
      relationshipType: 'partner_direct',
      recognitionAuthority,
      recognitionSourceUrl: isPublic ? 'https://www.ethaae.gr/en/' : uni.officialUrl,
      sourceUrls: JSON.stringify([uni.officialUrl, 'https://studyingreece.edu.gr/']),
      lastVerifiedAt: new Date('2027-01-02T00:00:00Z'),
      verificationExpiresAt: new Date('2028-01-02T00:00:00Z'),
      verificationStatus: 'verified',
    };

    const existing = await mainPrisma.university.findUnique({ where: { slug: uni.slug } });
    const record = existing
      ? await mainPrisma.university.update({ where: { id: existing.id }, data: baseData })
      : await mainPrisma.university.create({ data: { slug: uni.slug, ...baseData } });

    await mainPrisma.program.deleteMany({ where: { universityId: record.id } });
    await mainPrisma.fee.deleteMany({ where: { universityId: record.id } });
    await mainPrisma.scholarship.deleteMany({ where: { universityId: record.id } });

    for (const prog of uni.programs) {
      await mainPrisma.program.create({
        data: {
          universityId: record.id,
          level: prog.level,
          name: prog.name,
          subject: prog.subject || null,
          languages: 'English',
          duration: prog.duration || null,
          intakes: (prog.intakes || uni.intakes).join(', '),
          tuition: prog.tuition,
          tuitionAfterScholarship: prog.tuitionAfterScholarship || null,
          applicationDeadline: uni.deadlineApplication,
          eligibility: JSON.stringify(prog.eligibility || []),
          sourceUrl: uni.officialUrl,
          status: 'active',
        },
      });
      programsCreated += 1;
    }

    for (const fee of uni.fees || []) {
      await mainPrisma.fee.create({
        data: {
          universityId: record.id,
          item: fee.item,
          cost: fee.cost,
          notes: fee.notes || null,
          recipient: fee.recipient || uni.name,
          refundable: fee.refundable || 'conditional',
          validFor: '2027 Intakes',
          sourceUrl: uni.officialUrl,
        },
      });
    }

    for (const sch of uni.scholarships || []) {
      await mainPrisma.scholarship.create({
        data: {
          universityId: record.id,
          title: sch.title,
          type: sch.type || 'Partial Tuition Waiver',
          details: JSON.stringify([sch.coverage, sch.condition, sch.renewal].filter(Boolean)),
          amount: sch.amount || null,
          condition: sch.condition || null,
          eligiblePrograms: JSON.stringify(sch.eligiblePrograms || uni.levels),
          coverage: sch.coverage || null,
          renewal: sch.renewal || null,
          deadline: sch.deadline || null,
          sourceUrl: sch.sourceUrl || uni.officialUrl,
          status: 'active',
        },
      });
    }

    upserted += 1;
  }

  // 4. Refresh the published Greece/Croatia guide post so internal Greece university links never 404
  const greecePostSlug = 'low-tuition-schengen-universities-greece-croatia-bangladesh-2027';
  const existingPost = await mainPrisma.content.findUnique({ where: { slug: greecePostSlug } });
  if (existingPost) {
    await mainPrisma.content.update({
      where: { slug: greecePostSlug },
      data: {
        title:
          'Study in Schengen Europe from Bangladesh (2027): Greece (York Europe Campus, Epsilon, City Unity, UOWM & HAEC) & Croatia (Zagreb, Split, Rijeka)',
        metaTitle: 'Schengen Universities 2027: Greece & Croatia | EduExpress',
        metaDescription:
          'Compare our 5 active partner institutions in Greece (UK, US & public EU degrees) and Croatian public universities for Bangladeshi students in 2027.',
        excerpt:
          '2027 Schengen Europe guide for Bangladeshi students: our 5 active Greece partner institutions (University of York Europe Campus, Epsilon College, City Unity College, University of Western Macedonia & Hellenic American College) alongside Croatia state universities.',
        content: `<p class="lede">Many Bangladeshi students assume earning a UK, US, or European Union degree inside the Schengen Area requires EUR 20,000+ per year. In reality, <strong>Greece and Croatia—both full EU, Eurozone, and Schengen Area members—offer English-taught Bachelor’s and Master’s tracks starting from EUR 3,000 to EUR 7,900/year</strong>, including UK Russell Group degrees in Thessaloniki and tuition-after-visa options in Athens.</p>
<aside class="key-facts">
  <h2>Active Greece Partner Institutions &amp; Croatian State Universities in Our Directory</h2>
  <table><tbody>
    <tr><th>Country &amp; Institution</th><th>Degree / Standing</th><th>English-Taught Tracks &amp; Entry</th><th>Published Tuition</th></tr>
    <tr><td><strong>Greece: <a href="/universities/university-of-york-europe-campus">University of York Europe Campus</a></strong> (Thessaloniki)</td><td>UK Russell Group · THE #154 World</td><td>11 Bachelor’s &amp; 12 Master’s (Business, CS/AI, Psychology, LLM) · MOI OK</td><td>EUR 7,900 / yr (Deposit EUR 3,290)</td></tr>
    <tr><td><strong>Greece: <a href="/universities/epsilon-college-greece">Epsilon College</a></strong> (Athens &amp; Thessaloniki)</td><td>University of Northampton UK Degree</td><td>Foundation, 5 UG &amp; 7 PG (CS, Cyber, Business, MBA) · Tuition After Visa</td><td>EUR 6,000–7,000 / yr · EUR 7,500 PG</td></tr>
    <tr><td><strong>Greece: <a href="/universities/city-unity-college-greece">City Unity College</a></strong> (Athens)</td><td>Cardiff Met / UK Partner Degrees</td><td>Foundation, 4 UG &amp; 3 PG (Business, CS, Hospitality, LLM) · EUR 300 Deposit</td><td>EUR 6,000–6,500 / yr · EUR 11,000 PG</td></tr>
    <tr><td><strong>Greece: <a href="/universities/university-of-western-macedonia">University of Western Macedonia (UOWM)</a></strong> (Kozani)</td><td>HAHE Public State University</td><td>BSc in Economics &amp; Sustainable Development · 1-Day Offer TAT</td><td>EUR 7,000 / yr (Deposit EUR 1,000)</td></tr>
    <tr><td><strong>Greece: <a href="/universities/hellenic-american-college">Hellenic American College (HAEC)</a></strong> (Athens)</td><td>US-Accredited Degree (HAU)</td><td>6 UG &amp; 5 PG (Business, Engineering, Informatics, MBA) · 55% &amp; MOI OK</td><td>USD 10,313 / yr (UG) · USD 9,450 / yr (PG)</td></tr>
    <tr><td><strong>Croatia: <a href="/universities/university-of-zagreb">University of Zagreb</a></strong></td><td>QS #615 · Founded 1669</td><td>BSc/MSc Business &amp; Economics, Computing (FER), Engineering, Medicine</td><td>EUR 3,000 &ndash; 6,000 (Non-Med)</td></tr>
    <tr><td><strong>Croatia: <a href="/universities/university-of-split">University of Split</a></strong></td><td>Times Top 1000 · Adriatic Hub</td><td>MSc Electronics &amp; Computer Eng, Chemical Tech, Medicine</td><td>EUR 3,000 &ndash; 5,500 (Non-Med)</td></tr>
    <tr><td><strong>Croatia: <a href="/universities/university-of-rijeka">University of Rijeka</a></strong></td><td>YUFE European Alliance Member</td><td>BSc/MSc International Business, Biotechnology, Discrete Math, ICT</td><td>EUR 2,500 &ndash; 5,000</td></tr>
  </tbody></table>
</aside>
<h2>1. Visa &amp; e-Apostille Requirements from Bangladesh</h2>
<p>Both Greece and Croatia are contracting parties to the Hague Apostille Convention, meaning Bangladeshi academic certificates are authenticated via <a href="/document-attestation-apostille-bangladesh">MOFA Bangladesh e-Apostille</a>. Review full guides: <a href="/greece-student-visa-bangladesh">Greece Student Visa</a>, <a href="/greece-study-cost-bangladesh">Greece Study Cost</a>, <a href="/croatia-student-visa-bangladesh">Croatia Student Visa</a>, and <a href="/croatia-study-cost-bangladesh">Croatia Study Cost</a>.</p>`,
        lastVerifiedAt: new Date('2027-01-02T00:00:00Z'),
      },
    });
    console.log(`[B2C] Refreshed Greece/Croatia guide post (${greecePostSlug}) with 5 active Greece partner universities.`);
  }

  return { b2cRemoved: toRemove.length, b2cUpserted: upserted, b2cPrograms: programsCreated };
}

async function syncB2BPortal(b2bPrisma, catalog) {
  const universities = catalog.universities;
  const allowedSlugs = new Set(universities.map((u) => u.slug));

  // 1. Upsert Greece destination with exact 70% partner share pricing (30% retained by EduExpress)
  const destData = {
    name: 'Greece',
    region: 'Europe',
    status: 'ACTIVE',
    currencyCode: 'EUR',
    currencySymbol: '€',
    localPerUsd: 0.92,
    tagline: 'Schengen EU UK/US partner & public degrees — 5 verified institutions.',
    visaType: 'Greece National Type-D Student Visa',
    intakesJson: JSON.stringify(['October', 'March', 'May']),
    defaultCommercialModel: 'COMMISSIONABLE',
    showServiceCharge: false,
    showCommission: true,
    b2bPricingJson: JSON.stringify(GREECE_DESTINATION_PRICING),
    commercialSummary: GREECE_DESTINATION_PRICING.commissionLabel,
    displayOrder: 5,
  };

  const dest = await b2bPrisma.destination.upsert({
    where: { slug: 'greece' },
    create: { slug: 'greece', ...destData },
    update: destData,
  });

  // 2. Remove (or deactivate if referenced by an application) ALL non-partner Greece universities
  const existingGreece = await b2bPrisma.university.findMany({
    where: { destinationId: dest.id },
    include: { _count: { select: { applications: true } } },
  });

  let b2bRemoved = 0;
  let b2bDeactivated = 0;
  for (const u of existingGreece) {
    if (allowedSlugs.has(u.slug)) continue;
    if (u._count.applications > 0) {
      await b2bPrisma.university.update({
        where: { id: u.id },
        data: { isActive: false },
      });
      b2bDeactivated += 1;
      console.log(`[B2B] Deactivated legacy Greece university with applications: ${u.slug}`);
    } else {
      await b2bPrisma.university.delete({ where: { id: u.id } });
      b2bRemoved += 1;
      console.log(`[B2B] Removed non-partner Greece university: ${u.slug}`);
    }
  }

  // 3. Upsert the exact 5 active Greece partner universities + programs + fees
  let b2bUpserted = 0;
  let b2bPrograms = 0;

  for (const uni of universities) {
    const isPublic = /public/i.test(uni.institutionType);
    const uniQuickTags = [
      'ENGLISH_TAUGHT',
      'COMMISSION_ELIGIBLE',
      ...(uni.moiAccepted ? ['MOI_ACCEPTED'] : []),
      ...(uni.offerTatDays <= 12 ? ['FAST_OFFER_TAT'] : []),
      ...(uni.applicationFeeLocal === 0 ? ['APP_FEE_WAIVER'] : []),
      ...(isPublic ? ['PUBLIC_UNIVERSITY'] : []),
    ];

    const uniData = {
      destinationId: dest.id,
      name: uni.name,
      chineseName: null,
      city: uni.city,
      province: 'Greece (EU / Schengen)',
      institutionType: uni.institutionType,
      cscAgencyNumber: null,
      isCscDesignated: false,
      isMoeMbbsListed: false,
      rankingWorld: uni.rankingWorld ?? null,
      rankingNational: null,
      intakesJson: JSON.stringify(uni.intakes),
      levelsJson: JSON.stringify(uni.levels),
      languagesJson: JSON.stringify(uni.languages),
      tuitionSummary: uni.tuitionSummary,
      tuitionMinLocal: uni.tuitionMinLocal ?? null,
      tuitionMaxLocal: uni.tuitionMaxLocal ?? null,
      applicationFeeLocal: uni.applicationFeeLocal ?? 0,
      hostelMinLocal: null,
      depositLocal: uni.depositLocal ?? null,
      applicationDeadline: uni.deadlineApplication,
      officialUrl: uni.officialUrl,
      prospectusUrl: uni.officialUrl,
      recognitionAuthority: isPublic
        ? 'HAHE — Hellenic Authority for Higher Education (EU / Schengen)'
        : 'UK / US Validated Partner Degree · Licensed in Greece (EU / Schengen)',
      recognitionSourceUrl: isPublic ? 'https://www.ethaae.gr/en/' : uni.officialUrl,
      logo: uni.logo,
      badgesJson: JSON.stringify(uni.badges),
      notesJson: JSON.stringify(uni.notes),
      hasEnglishPrograms: true,
      hasScholarships: (uni.scholarships || []).length > 0,
      commercialModel: 'COMMISSIONABLE',
      isFeatured: true,
      isActive: true,
      minAcademicPercent: uni.minAcademicPercent,
      maxStudyGapYears: uni.maxStudyGapYears,
      minAge: 18,
      maxAge: 38,
      ieltsOverall: uni.ieltsOverall,
      ieltsMinBand: uni.ieltsMinBand,
      hskLevel: null,
      moiAccepted: uni.moiAccepted,
      cscaRequired: false,
      offerTatDays: uni.offerTatDays,
      jwTatDays: 30,
      quickTagsJson: JSON.stringify(uniQuickTags),
      commissionBasis: uni.commissionBasis,
      commissionAoaNote: uni.commissionAoaNote,
      commissionCoaNote: `Deposit: ${uni.depositDisplay} · Passport ≥ ${uni.passportValidityYears} yrs · MOI ${uni.moiAccepted ? 'Accepted' : 'Not Accepted'}`,
      commissionClawbackNote: uni.commissionClawbackNote,
      isIncreasedCommission: false,
      repContactName: 'EduExpress Europe & Greece B2B Desk',
      repContactEmail: 'info@eduexpressint.com',
      repContactWhatsapp: '+880 1983-333566',
    };

    const existing = await b2bPrisma.university.findUnique({ where: { slug: uni.slug } });
    const record = existing
      ? await b2bPrisma.university.update({ where: { id: existing.id }, data: uniData })
      : await b2bPrisma.university.create({ data: { slug: uni.slug, ...uniData } });

    const linkedApps = await b2bPrisma.application.findMany({
      where: { universityId: record.id, programId: { not: null } },
      select: { programId: true },
    });
    const protectedProgramIds = new Set(linkedApps.map((a) => a.programId).filter(Boolean));
    await b2bPrisma.program.deleteMany({
      where: {
        universityId: record.id,
        ...(protectedProgramIds.size > 0
          ? { id: { notIn: Array.from(protectedProgramIds) } }
          : {}),
      },
    });
    await b2bPrisma.universityFee.deleteMany({ where: { universityId: record.id } });
    await b2bPrisma.universityScholarship.deleteMany({ where: { universityId: record.id } });

    for (const prog of uni.programs) {
      const progTags = [
        'ENGLISH_TAUGHT',
        'COMMISSION_ELIGIBLE',
        ...(prog.moiAccepted ? ['MOI_ACCEPTED'] : []),
        ...(prog.offerTatDays <= 12 ? ['FAST_OFFER_TAT'] : []),
        ...(uni.applicationFeeLocal === 0 ? ['APP_FEE_WAIVER'] : []),
        ...(isPublic ? ['PUBLIC_UNIVERSITY'] : []),
        ...(prog.intakes?.includes('March') ? ['MARCH_INTAKE'] : []),
      ];

      const triggerText =
        uni.commissionTatLabel === 'Cut & Pay'
          ? 'Cut & Pay'
          : '30 Days Settlement';

      await b2bPrisma.program.create({
        data: {
          universityId: record.id,
          level: prog.level,
          name: prog.name,
          subject: prog.subject || null,
          languagesJson: JSON.stringify(['English']),
          duration: prog.duration || null,
          intakesJson: JSON.stringify(prog.intakes || uni.intakes),
          tuitionText: prog.tuition,
          tuitionMinLocal: prog.tuitionMinLocal ?? null,
          tuitionMaxLocal: prog.tuitionMaxLocal ?? null,
          tuitionAfterScholarship: prog.tuitionAfterScholarship || null,
          applicationFeeLocal: uni.applicationFeeLocal ?? 0,
          depositLocal: prog.depositLocal ?? null,
          applicationDeadline: uni.deadlineApplication,
          hasScholarship: false,
          eligibilityJson: JSON.stringify(prog.eligibility || []),
          sourceUrl: uni.officialUrl,
          isActive: true,
          minAcademicPercent: prog.minAcademicPercent ?? uni.minAcademicPercent,
          maxStudyGapYears: prog.maxStudyGapYears ?? uni.maxStudyGapYears,
          minAge: 18,
          maxAge: 38,
          ieltsOverall: prog.ieltsOverall ?? uni.ieltsOverall,
          ieltsMinBand: prog.ieltsMinBand ?? uni.ieltsMinBand,
          hskLevel: null,
          moiAccepted: prog.moiAccepted ?? uni.moiAccepted,
          cscaRequired: false,
          noInterviewRequired: false,
          appFeeWaiver: (uni.applicationFeeLocal ?? 0) === 0,
          offerTatDays: prog.offerTatDays ?? uni.offerTatDays,
          quickTagsJson: JSON.stringify(progTags),
          commercialModel: 'COMMISSIONABLE',
          b2bServiceFeeUsd: 0,
          serviceFeeTrigger: triggerText,
          b2bCommissionType: prog.b2bCommissionType ?? null,
          b2bCommissionValue: prog.b2bCommissionValue ?? null,
          commissionBasis: uni.commissionBasis,
          commissionAoaNote: uni.commissionAoaNote,
          commissionCoaNote: `Deposit: ${uni.depositDisplay} · Passport ≥ 2.5 yrs · MOI ${prog.moiAccepted ? 'Accepted' : 'Not Accepted'}`,
          commissionClawbackNote: uni.commissionClawbackNote,
          isIncreasedCommission: false,
          b2bNotes: prog.b2bNotes || null,
        },
      });
      b2bPrograms += 1;
    }

    for (const fee of (uni.fees || []).filter((f) => !/eduexpress/i.test(f.item))) {
      await b2bPrisma.universityFee.create({
        data: {
          universityId: record.id,
          item: fee.item,
          amountText: fee.cost,
          amountLocalMin: fee.amountLocalMin ?? null,
          amountLocalMax: fee.amountLocalMax ?? null,
          recipient: fee.recipient || uni.name,
          refundable: fee.refundable || 'conditional',
          notes: fee.notes || null,
        },
      });
    }

    b2bUpserted += 1;
  }

  return { b2bRemoved, b2bDeactivated, b2bUpserted, b2bPrograms };
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const b2cOnly = args.has('--b2c-only');
  const b2bOnly = args.has('--b2b-only');

  const catalog = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
  if (!Array.isArray(catalog.universities) || catalog.universities.length !== 5) {
    throw new Error(
      `Expected exactly 5 Greece universities in ${DATA_PATH}, found ${catalog.universities?.length}`
    );
  }

  const summary = {};
  if (!b2bOnly) {
    const mainPrisma = new MainPrisma();
    try {
      Object.assign(summary, await syncMainB2C(mainPrisma, catalog));
    } finally {
      await mainPrisma.$disconnect();
    }
  }

  if (!b2cOnly) {
    const b2bPrisma = new B2BPrisma({ datasources: { db: { url: resolveB2BUrl() } } });
    try {
      Object.assign(summary, await syncB2BPortal(b2bPrisma, catalog));
    } finally {
      await b2bPrisma.$disconnect();
    }
  }

  console.log('Greece 5-university sync completed:', JSON.stringify(summary, null, 2));
}

main().catch((err) => {
  console.error('Greece sync failed:', err);
  process.exit(1);
});
