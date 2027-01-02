/**
 * Authoritative, Idempotent Republic of Cyprus 5-University Sync (B2C + B2B).
 *
 * Enforces that ONLY the 5 active Republic of Cyprus partner institutions in
 * `data/cyprus-active-5.json` exist for Cyprus in BOTH:
 *   1. Main B2C database (`edxbd.db` / `DATABASE_URL`) — `country = 'Cyprus'`
 *   2. B2B Partner Portal database (`b2b-portal.db` / `B2B_DATABASE_URL`) — `destination.slug = 'cyprus'`
 *
 * Commercial Split (B2B):
 *   - EduExpress retains 30%
 *   - Partners receive 70% (€1,050–€1,400 EUR Cut & Pay; 70% post-enrolment share for Frederick University)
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

const DATA_PATH = path.resolve(process.cwd(), 'data/cyprus-active-5.json');

const LEGACY_REMOVED_CYPRUS_SLUGS = [
  'university-of-cyprus',
  'cyprus-university-of-technology',
  'university-of-nicosia',
  'university-of-nicosia-unic',
  'european-university-cyprus',
  'european-university-cyprus-euc',
  'uclan-cyprus',
  'university-of-limassol-uol',
  'american-university-of-cyprus-aucy',
];

const CYPRUS_DESTINATION_PRICING = {
  showServiceCharge: false,
  showCommission: true,
  bdJw202Bdt: null,
  bdFullPackageBdt: null,
  bdServiceFeeBdt: 0,
  b2cReferenceBdt: null,
  includesAppFeesCount: null,
  serviceChargeLabel: '0 BDT Service Charge on commissionable university tracks',
  serviceChargeTrigger: 'No B2B service fee',
  commissionShareMinPct: 70,
  commissionShareMaxPct: 70,
  commissionLabel: '$800–$1,800 USD/student (€1,050–€1,400 EUR/student on Cut & Pay tracks)',
  commissionTrigger:
    'Cut & Pay on UoL, NUP, P.A. College & AUCY; claimed after verified enrolment on Frederick University',
  usdSummary: 'EU CYQAA · $800–$1,800 USD/student (€1,050–€1,400 EUR) · Zero B2B desk fee',
  partnerNotes:
    'Republic of Cyprus (EU Member State · CYQAA accredited). Currently active for 5 verified partner institutions: University of Limassol, Neapolis University Pafos, P.A. College, Frederick University & American University of Cyprus. Minimum passport validity 2.5 years; MOI not accepted.',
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

  // 1. Remove ALL Republic of Cyprus universities not in our exact 5 active partners
  const existingCyprus = await mainPrisma.university.findMany({
    where: { country: { in: ['Cyprus', 'cyprus'] } },
    select: { id: true, slug: true, name: true },
  });
  const toRemove = existingCyprus.filter((u) => !allowedSlugs.has(u.slug));
  if (toRemove.length > 0) {
    console.log(
      `[B2C] Removing ${toRemove.length} non-partner Cyprus universities:`,
      toRemove.map((u) => u.slug)
    );
    await mainPrisma.university.deleteMany({
      where: { id: { in: toRemove.map((u) => u.id) } },
    });
  } else {
    console.log('[B2C] No non-partner Cyprus universities to remove.');
  }

  // 2. Clean stale Cyprus entries from IntakeCampaign (rankings + profile-details)
  const staleSlugSet = new Set([
    ...LEGACY_REMOVED_CYPRUS_SLUGS,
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
          console.log(`[B2C] Cleaned ${removed} stale Cyprus entry(ies) from intakeCampaign(${campSlug}).`);
        }
      }
    } catch {
      // Ignore malformed campaign JSON
    }
  }

  // 3. Upsert the exact 5 active Cyprus partner universities
  let upserted = 0;
  let programsCreated = 0;
  for (const uni of universities) {
    const baseData = {
      name: uni.name,
      location: uni.location,
      country: 'Cyprus',
      city: uni.city,
      province: 'Republic of Cyprus (EU)',
      intake: uni.intakes.join(', '),
      degree: uni.levels.join(', '),
      taught: uni.languages.join(', '),
      rankingWorld: null,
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
      recognitionAuthority: 'CYQAA (Republic of Cyprus / EU Bologna Process)',
      recognitionSourceUrl: 'https://www.dipae.ac.cy/index.php/en/',
      sourceUrls: JSON.stringify([uni.officialUrl, 'https://www.dipae.ac.cy/index.php/en/']),
      lastVerifiedAt: new Date('2027-01-02T00:00:00Z'),
      verificationExpiresAt: new Date('2028-01-02T00:00:00Z'),
      verificationStatus: 'verified',
    };

    const existing = await mainPrisma.university.findUnique({ where: { slug: uni.slug } });
    const record = existing
      ? await mainPrisma.university.update({ where: { id: existing.id }, data: baseData })
      : await mainPrisma.university.create({ data: { slug: uni.slug, ...baseData } });

    // Refresh programs, fees & scholarships cleanly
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

  // 4. Refresh the published Cyprus EU guide post so internal university links never 404
  const cyprusPostSlug = 'study-in-cyprus-eu-universities-nicosia-ucy-euc-bangladesh-2027';
  const existingPost = await mainPrisma.content.findUnique({ where: { slug: cyprusPostSlug } });
  if (existingPost) {
    await mainPrisma.content.update({
      where: { slug: cyprusPostSlug },
      data: {
        title:
          'Study in Cyprus (Republic of Cyprus / EU) from Bangladesh 2027: University of Limassol, Neapolis, P.A. College, Frederick & AUCY Fees & Blue Slip Guide',
        metaTitle: 'Study in Cyprus (EU) 2027: 5 Partner Universities | EduExpress',
        metaDescription:
          'Study in the Republic of Cyprus (EU) from Bangladesh in 2027: University of Limassol, Neapolis University Pafos, P.A. College, Frederick University & AUCY tuition, deposits & visa.',
        excerpt:
          'Official 2027 guide to our 5 active CYQAA-accredited European Union partner institutions in the Republic of Cyprus for Bangladeshi students: University of Limassol (UoL), Neapolis University Pafos (NUP), P.A. College, Frederick University, and American University of Cyprus (AUCY).',
        content: `<p class="lede">When Bangladeshi students search for Cyprus, it is critical to distinguish between <strong>internationally recognized European Union institutions in the Republic of Cyprus (accredited by CYQAA)</strong> and unaccredited colleges outside EU jurisdiction. EduExpress currently processes applications for <strong>5 verified CYQAA-accredited partner institutions in the Republic of Cyprus (EU)</strong> where degrees carry full European Credit Transfer (ECTS) recognition.</p>
<aside class="key-facts">
  <h2>5 Active Republic of Cyprus (EU) Partner Universities in Our Directory</h2>
  <table><tbody>
    <tr><th>University &amp; City</th><th>Levels &amp; IELTS / Entry</th><th>Published Tuition (EUR)</th><th>Initial Deposit (Pre-Visa)</th></tr>
    <tr><td><strong><a href="/universities/university-of-limassol">University of Limassol (UoL)</a></strong> &middot; Limassol</td><td>Foundation, Bachelor &amp; Master &middot; 60% &middot; IELTS 4.0 (Fdn) / 5.0 (UG/PG)</td><td>EUR 5,500 (Fdn) &ndash; EUR 6,500 / yr (UG)</td><td>EUR 3,290 &ndash; 4,770</td></tr>
    <tr><td><strong><a href="/universities/neapolis-university-pafos">Neapolis University Pafos (NUP)</a></strong> &middot; Pafos</td><td>Foundation, Bachelor, Master &amp; Reading LLB/LLM &middot; 65%&ndash;70% &middot; IELTS 4.0 / 5.5</td><td>EUR 6,000 / yr (Fdn/UG) &middot; EUR 7,000 (PG) &middot; EUR 8,000 (LLB)</td><td>EUR 3,350 &ndash; 6,850</td></tr>
    <tr><td><strong><a href="/universities/pa-college-cyprus">P.A. College</a></strong> &middot; Larnaca</td><td>Bachelor (Hons) &middot; 60%&ndash;65% &middot; IELTS 5.0 (4.5 each) &middot; 45% Scholarship</td><td>EUR 5,000 Yr 1 (from EUR 9,300) &middot; EUR 4,000 / yr Yr 2+</td><td>EUR 3,400</td></tr>
    <tr><td><strong><a href="/universities/frederick-university-cyprus">Frederick University</a></strong> &middot; Nicosia</td><td>Bachelor &amp; Master (Engineering, CS, Design, MBA) &middot; 70% &middot; IELTS 6.0</td><td>EUR 6,500 / yr (UG) &middot; EUR 8,000 total (PG)</td><td>EUR 3,400</td></tr>
    <tr><td><strong><a href="/universities/american-university-of-cyprus">American University of Cyprus (AUCY)</a></strong> &middot; Larnaca</td><td>Bachelor (Business, Finance, CS, MIS) &middot; 55% &middot; IELTS 5.0</td><td>EUR 6,650 / yr</td><td>EUR 4,000</td></tr>
  </tbody></table>
</aside>
<h2>1. Blue Slip Entry Permit, Bank Solvency &amp; Attestation Checklist</h2>
<p>In the Republic of Cyprus, your university submits your attested and <a href="/document-attestation-apostille-bangladesh">e-Apostilled</a> academic file directly to the Civil Registry and Migration Department (CRMD) in Nicosia to issue your Entry Permit ("Blue Slip"). Note that MOI is not accepted across our 5 active Cyprus partners and passports must hold at least 2.5 years of validity. Review full solvency (EUR 7,000+ bank balance) and medical rules in our <a href="/cyprus-student-visa-bangladesh">Cyprus Student Visa Guide</a> and <a href="/cyprus-study-cost-bangladesh">Cyprus Cost Guide</a>.</p>`,
        lastVerifiedAt: new Date('2027-01-02T00:00:00Z'),
      },
    });
    console.log(`[B2C] Refreshed Cyprus guide post (${cyprusPostSlug}) with 5 active partner universities.`);
  }

  return { b2cRemoved: toRemove.length, b2cUpserted: upserted, b2cPrograms: programsCreated };
}

async function syncB2BPortal(b2bPrisma, catalog) {
  const universities = catalog.universities;
  const allowedSlugs = new Set(universities.map((u) => u.slug));

  // 1. Upsert Cyprus destination with exact 70% partner share pricing (30% retained by EduExpress)
  const destData = {
    name: 'Cyprus (Republic of Cyprus)',
    region: 'Europe',
    status: 'ACTIVE',
    currencyCode: 'EUR',
    currencySymbol: '€',
    localPerUsd: 0.92,
    tagline: 'EU Member State CYQAA-accredited degrees — 5 verified partner institutions.',
    visaType: 'Republic of Cyprus CRMD Entry Permit (Blue Slip)',
    intakesJson: JSON.stringify(['October', 'February']),
    defaultCommercialModel: 'COMMISSIONABLE',
    showServiceCharge: false,
    showCommission: true,
    b2bPricingJson: JSON.stringify(CYPRUS_DESTINATION_PRICING),
    commercialSummary: CYPRUS_DESTINATION_PRICING.commissionLabel,
    displayOrder: 3,
  };

  const dest = await b2bPrisma.destination.upsert({
    where: { slug: 'cyprus' },
    create: { slug: 'cyprus', ...destData },
    update: destData,
  });

  // 2. Remove (or deactivate if referenced by an application) ALL non-partner Cyprus universities
  const existingCyprus = await b2bPrisma.university.findMany({
    where: { destinationId: dest.id },
    include: { _count: { select: { applications: true } } },
  });

  let b2bRemoved = 0;
  let b2bDeactivated = 0;
  for (const u of existingCyprus) {
    if (allowedSlugs.has(u.slug)) continue;
    if (u._count.applications > 0) {
      await b2bPrisma.university.update({
        where: { id: u.id },
        data: { isActive: false },
      });
      b2bDeactivated += 1;
      console.log(`[B2B] Deactivated legacy Cyprus university with applications: ${u.slug}`);
    } else {
      await b2bPrisma.university.delete({ where: { id: u.id } });
      b2bRemoved += 1;
      console.log(`[B2B] Removed non-partner Cyprus university: ${u.slug}`);
    }
  }

  // 3. Upsert the exact 5 active Cyprus partner universities + programs + fees + scholarships
  let b2bUpserted = 0;
  let b2bPrograms = 0;

  for (const uni of universities) {
    const uniQuickTags = [
      'ENGLISH_TAUGHT',
      'COMMISSION_ELIGIBLE',
      ...(uni.offerTatDays <= 12 ? ['FAST_OFFER_TAT'] : []),
      ...((uni.scholarships || []).length > 0 ? ['SCHOLARSHIP'] : []),
    ];

    const uniData = {
      destinationId: dest.id,
      name: uni.name,
      chineseName: null,
      city: uni.city,
      province: 'Republic of Cyprus (EU)',
      institutionType: uni.institutionType,
      cscAgencyNumber: null,
      isCscDesignated: false,
      isMoeMbbsListed: false,
      rankingWorld: null,
      rankingNational: null,
      intakesJson: JSON.stringify(uni.intakes),
      levelsJson: JSON.stringify(uni.levels),
      languagesJson: JSON.stringify(uni.languages),
      tuitionSummary: uni.tuitionSummary,
      tuitionMinLocal: uni.tuitionMinLocal,
      tuitionMaxLocal: uni.tuitionMaxLocal,
      applicationFeeLocal: 0,
      hostelMinLocal: null,
      depositLocal: uni.depositLocal,
      applicationDeadline: uni.deadlineApplication,
      officialUrl: uni.officialUrl,
      prospectusUrl: uni.officialUrl,
      recognitionAuthority: 'CYQAA — Cyprus Agency of Quality Assurance (EU / ECTS)',
      recognitionSourceUrl: 'https://www.dipae.ac.cy/index.php/en/',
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
      maxAge: 35,
      ieltsOverall: uni.ieltsOverall,
      ieltsMinBand: uni.ieltsMinBand,
      hskLevel: null,
      moiAccepted: false,
      cscaRequired: false,
      offerTatDays: uni.offerTatDays,
      jwTatDays: 30,
      quickTagsJson: JSON.stringify(uniQuickTags),
      commissionBasis: uni.commissionBasis,
      commissionAoaNote: uni.commissionAoaNote,
      commissionCoaNote: `Passport validity ≥ ${uni.passportValidityYears} years · MOI Not Accepted · Study gap accepted`,
      commissionClawbackNote: uni.commissionClawbackNote,
      isIncreasedCommission: false,
      repContactName: 'EduExpress Europe & Cyprus B2B Desk',
      repContactEmail: 'info@eduexpressint.com',
      repContactWhatsapp: '+880 1983-333566',
    };

    const existing = await b2bPrisma.university.findUnique({ where: { slug: uni.slug } });
    const record = existing
      ? await b2bPrisma.university.update({ where: { id: existing.id }, data: uniData })
      : await b2bPrisma.university.create({ data: { slug: uni.slug, ...uniData } });

    // Safely refresh programs (preserve any program linked to an existing application)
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
        ...(prog.offerTatDays <= 12 ? ['FAST_OFFER_TAT'] : []),
        ...(prog.tuitionAfterScholarship || (uni.scholarships || []).length > 0 ? ['SCHOLARSHIP'] : []),
      ];

      const triggerText =
        uni.commissionTatLabel === 'Cut & Pay'
          ? 'Cut & Pay'
          : 'Claimed after verified enrolment';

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
          applicationFeeLocal: 0,
          depositLocal: prog.depositLocal ?? uni.depositLocal,
          applicationDeadline: uni.deadlineApplication,
          hasScholarship: Boolean(prog.tuitionAfterScholarship || (uni.scholarships || []).length > 0),
          eligibilityJson: JSON.stringify(prog.eligibility || []),
          sourceUrl: uni.officialUrl,
          isActive: true,
          minAcademicPercent: prog.minAcademicPercent ?? uni.minAcademicPercent,
          maxStudyGapYears: uni.maxStudyGapYears,
          minAge: 18,
          maxAge: 35,
          ieltsOverall: prog.ieltsOverall ?? uni.ieltsOverall,
          ieltsMinBand: prog.ieltsMinBand ?? uni.ieltsMinBand,
          hskLevel: null,
          moiAccepted: false,
          cscaRequired: false,
          noInterviewRequired: false,
          appFeeWaiver: true,
          offerTatDays: prog.offerTatDays ?? uni.offerTatDays,
          quickTagsJson: JSON.stringify(progTags),
          commercialModel: 'COMMISSIONABLE',
          b2bServiceFeeUsd: 0,
          serviceFeeTrigger: triggerText,
          b2bCommissionType: prog.b2bCommissionType ?? null,
          b2bCommissionValue: prog.b2bCommissionValue ?? null,
          commissionBasis: uni.commissionBasis,
          commissionAoaNote: uni.commissionAoaNote,
          commissionCoaNote: `Deposit: EUR ${(prog.depositLocal ?? uni.depositLocal).toLocaleString()} · Passport ≥ 2.5 yrs · MOI Not Accepted`,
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

    for (const sch of uni.scholarships || []) {
      await b2bPrisma.universityScholarship.create({
        data: {
          universityId: record.id,
          title: sch.title,
          type: sch.type || 'Partial Tuition Waiver',
          amountText: sch.amount || null,
          coverage: sch.coverage || null,
          condition: sch.condition || null,
          renewal: sch.renewal || null,
          deadline: sch.deadline || null,
          sourceUrl: sch.sourceUrl || uni.officialUrl,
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
      `Expected exactly 5 Cyprus universities in ${DATA_PATH}, found ${catalog.universities?.length}`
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

  console.log('Cyprus 5-university sync completed:', JSON.stringify(summary, null, 2));
}

main().catch((err) => {
  console.error('Cyprus sync failed:', err);
  process.exit(1);
});
