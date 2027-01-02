import fs from 'node:fs';
import path from 'node:path';
import { PrismaClient as MainPrisma } from '@prisma/client';
import { PrismaClient as B2BPrisma } from '@eduexpress/b2b-prisma';

function resolveB2BUrl() {
  if (process.env.B2B_DATABASE_URL) return process.env.B2B_DATABASE_URL;
  const persistent = path.resolve(process.cwd(), 'prisma', 'data', 'b2b-portal.db');
  if (fs.existsSync(persistent)) return `file:${persistent}`;
  return `file:${path.resolve(process.cwd(), 'prisma', 'b2b-portal.db')}`;
}

const DESTINATIONS = [
  {
    slug: 'china',
    name: 'China',
    region: 'Asia',
    currencyCode: 'CNY',
    currencySymbol: '¥',
    localPerUsd: 7.25,
    tagline: 'Flagship CSC, Provincial & English-taught degrees across 350+ universities.',
    visaType: 'X1 / X2 Student Visa (JW201 / JW202)',
    defaultCommercialModel: 'NET_SERVICE_FEE',
    showServiceCharge: true,
    showCommission: false,
    defaultStatus: 'ACTIVE',
    displayOrder: 1,
    pricing: {
      showServiceCharge: true,
      showCommission: false,
      bdJw202Bdt: 50000,
      bdFullPackageBdt: 100000,
      bdServiceFeeBdt: null,
      b2cReferenceBdt: 200000,
      includesAppFeesCount: 1,
      serviceChargeLabel: 'JW202 Package: 50,000 BDT | Full Package: 1,00,000 BDT (Both include 1 university app fee)',
      serviceChargeTrigger: 'JW202 Package due upon JW202 issuance; Full Package due after Visa approval before air ticket',
      commissionShareMinPct: null,
      commissionShareMaxPct: null,
      commissionLabel: 'Select self-funded programs only (by prior written confirmation)',
      commissionTrigger: 'After verified enrollment',
      usdSummary: 'USD $250–$350 wholesale processing (tier-based for international agencies)',
      partnerNotes: 'Both Bangladeshi B2B packages include 1 university application fee.',
    },
  },
  {
    slug: 'malaysia',
    name: 'Malaysia',
    region: 'Asia',
    currencyCode: 'MYR',
    currencySymbol: 'RM',
    localPerUsd: 4.45,
    tagline: 'Affordable English-taught private & branch campus degrees with EMGS eVAL.',
    visaType: 'EMGS eVAL + Single Entry Visa (SEV)',
    defaultCommercialModel: 'COMMISSIONABLE',
    showServiceCharge: false,
    showCommission: true,
    defaultStatus: 'ACTIVE',
    displayOrder: 2,
    pricing: {
      showServiceCharge: false,
      showCommission: true,
      bdJw202Bdt: null,
      bdFullPackageBdt: null,
      bdServiceFeeBdt: 0,
      b2cReferenceBdt: 0,
      includesAppFeesCount: null,
      serviceChargeLabel: '0 BDT EduExpress Service Charge (Commission-based destination)',
      serviceChargeTrigger: 'No B2B service fee',
      commissionShareMinPct: 30,
      commissionShareMaxPct: 70,
      commissionLabel: '$800–$1,800 USD/student',
      commissionTrigger: 'Payable after verified student enrollment & first-semester tuition clearance',
      usdSummary: '$800–$1,800 USD/student partner commission · Zero B2B desk fee',
      partnerNotes: 'Student self-pays direct university fees, EMGS/eVAL, medical, SEV, and air ticket.',
    },
  },
  {
    slug: 'cyprus',
    name: 'Cyprus (Republic of Cyprus)',
    region: 'Europe',
    currencyCode: 'EUR',
    currencySymbol: '€',
    localPerUsd: 0.92,
    tagline: 'EU Member State CYQAA-accredited degrees — 5 verified partner institutions.',
    visaType: 'Republic of Cyprus CRMD Entry Permit (Blue Slip)',
    defaultCommercialModel: 'COMMISSIONABLE',
    showServiceCharge: false,
    showCommission: true,
    defaultStatus: 'ACTIVE',
    displayOrder: 3,
    pricing: {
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
    },
  },
  {
    slug: 'north-cyprus',
    name: 'North Cyprus',
    region: 'Europe',
    currencyCode: 'EUR',
    currencySymbol: '€',
    localPerUsd: 0.92,
    tagline: 'YÖDAK-accredited programs with automatic 50%–75% tuition waivers.',
    visaType: 'TRNC Student Residence Permit',
    defaultCommercialModel: 'COMMISSIONABLE',
    showServiceCharge: false,
    showCommission: true,
    defaultStatus: 'ACTIVE',
    displayOrder: 4,
    pricing: {
      showServiceCharge: false,
      showCommission: true,
      bdJw202Bdt: null,
      bdFullPackageBdt: null,
      bdServiceFeeBdt: 0,
      b2cReferenceBdt: null,
      includesAppFeesCount: null,
      serviceChargeLabel: '0 BDT Service Charge on commissionable tracks',
      serviceChargeTrigger: 'No B2B service fee',
      commissionShareMinPct: 30,
      commissionShareMaxPct: 70,
      commissionLabel: '$800–$1,800 USD/student',
      commissionTrigger: 'Payable after verified enrollment & full tuition settlement',
      usdSummary: 'YÖDAK · $800–$1,800 USD/student partner commission · Zero B2B desk fee',
      partnerNotes: 'North Cyprus (TRNC · YÖDAK/YÖK accredited). Separate jurisdiction from EU Republic of Cyprus.',
    },
  },
  {
    slug: 'greece',
    name: 'Greece',
    region: 'Europe',
    currencyCode: 'EUR',
    currencySymbol: '€',
    localPerUsd: 0.92,
    tagline: 'Schengen EU UK/US partner & public degrees — 5 verified institutions.',
    visaType: 'Greece National Type-D Student Visa',
    defaultCommercialModel: 'COMMISSIONABLE',
    showServiceCharge: false,
    showCommission: true,
    defaultStatus: 'ACTIVE',
    displayOrder: 5,
    pricing: {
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
    },
  },
  {
    slug: 'united-kingdom',
    name: 'United Kingdom',
    region: 'Europe',
    currencyCode: 'GBP',
    currencySymbol: '£',
    localPerUsd: 0.79,
    tagline: 'Globally ranked UK Bachelor & 1-Year Master pathways with CAS support.',
    visaType: 'UK Student Route Visa (CAS)',
    defaultCommercialModel: 'HYBRID',
    showServiceCharge: true,
    showCommission: true,
    defaultStatus: 'COMING_SOON',
    displayOrder: 6,
    pricing: {
      showServiceCharge: true,
      showCommission: true,
      bdJw202Bdt: null,
      bdFullPackageBdt: null,
      bdServiceFeeBdt: 60000,
      b2cReferenceBdt: 100000,
      includesAppFeesCount: null,
      serviceChargeLabel: '60,000 BDT B2B Rate (vs 1,00,000 BDT B2C) on non-commissionable tracks',
      serviceChargeTrigger: 'Due upon UK Student Visa approval',
      commissionShareMinPct: 30,
      commissionShareMaxPct: 70,
      commissionLabel: '$800–$1,800 USD/student on partner UK universities',
      commissionTrigger: 'After verified UK university enrollment & CAS tuition settlement',
      usdSummary: 'Hybrid: $800–$1,800 USD/student on partner UK universities; 60,000 BDT B2B fee',
      partnerNotes: 'Commissionable UK universities carry zero B2B service fee.',
    },
  },
  ...[
    ['hungary', 'Hungary', 'Europe', 'EUR', '€', 0.92, 'Hungary Type-D Schengen Student Visa', 'NET_SERVICE_FEE', 7],
    ['finland', 'Finland', 'Europe', 'EUR', '€', 0.92, 'Finnish Student Residence Permit', 'NET_SERVICE_FEE', 8],
    ['south-korea', 'South Korea', 'Asia', 'KRW', '₩', 1380, 'South Korea D-2 / D-4 Student Visa', 'HYBRID', 9],
    ['malta', 'Malta', 'Europe', 'EUR', '€', 0.92, 'Malta Schengen National Student Visa', 'NET_SERVICE_FEE', 10],
    ['georgia', 'Georgia', 'Europe', 'USD', '$', 1, 'Georgia D3 Immigration Student Visa', 'NET_SERVICE_FEE', 11],
    ['croatia', 'Croatia', 'Europe', 'EUR', '€', 0.92, 'Croatia Long-Stay Student Visa', 'NET_SERVICE_FEE', 12],
    ['thailand', 'Thailand', 'Asia', 'THB', '฿', 35.5, 'Thailand Non-Immigrant ED Visa', 'HYBRID', 13],
  ].map(([slug, name, region, currencyCode, currencySymbol, localPerUsd, visaType, defaultCommercialModel, displayOrder]) => ({
    slug,
    name,
    region,
    currencyCode,
    currencySymbol,
    localPerUsd,
    tagline: `Verified English-taught higher-education admissions in ${name}.`,
    visaType,
    defaultCommercialModel,
    showServiceCharge: true,
    showCommission: defaultCommercialModel === 'HYBRID',
    defaultStatus: 'COMING_SOON',
    displayOrder,
    pricing: {
      showServiceCharge: true,
      showCommission: defaultCommercialModel === 'HYBRID',
      bdJw202Bdt: null,
      bdFullPackageBdt: null,
      bdServiceFeeBdt: 60000,
      b2cReferenceBdt: 100000,
      includesAppFeesCount: null,
      serviceChargeLabel: '60,000 BDT B2B Partner Fee (discounted from 1,00,000 BDT B2C)',
      serviceChargeTrigger: 'Due upon visa approval / written admission milestone',
      commissionShareMinPct: 30,
      commissionShareMaxPct: 70,
      commissionLabel: '$800–$1,800 USD/student (where university offers outbound partner commission)',
      commissionTrigger: 'After verified enrollment & tuition settlement',
      usdSummary: '60,000 BDT partner fee (vs 1,00,000 BDT B2C) · $800–$1,800 USD/student where applicable',
      partnerNotes: 'Student self-pays official university fees, VFS/embassy fees, insurance, and air ticket.',
    },
  })),
];

function countryNameToSlug(country) {
  const norm = String(country || '').trim().toLowerCase();
  if (norm === 'united kingdom' || norm === 'uk') return 'united-kingdom';
  if (norm === 'south korea' || norm === 'korea') return 'south-korea';
  if (norm === 'north cyprus' || norm === 'northern cyprus') return 'north-cyprus';
  return norm.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function splitCsv(val, fallback) {
  if (!val) return fallback;
  const items = String(val)
    .split(/[,;/|]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  return items.length > 0 ? Array.from(new Set(items)) : fallback;
}

function parseFirstNumber(text) {
  if (!text) return null;
  const m = String(text).replace(/,/g, '').match(/\d{3,7}/);
  if (!m) return null;
  const n = Number(m[0]);
  return Number.isFinite(n) ? n : null;
}

async function main() {
  const mainPrisma = new MainPrisma();
  const b2bPrisma = new B2BPrisma({ datasources: { db: { url: resolveB2BUrl() } } });

  try {
    let destinationsCreated = 0;
    let destinationsSeededPricing = 0;
    let universitiesImported = 0;
    let programsImported = 0;

    const destBySlug = new Map();

    for (const meta of DESTINATIONS) {
      const existing = await b2bPrisma.destination.findUnique({ where: { slug: meta.slug } });
      if (!existing) {
        const created = await b2bPrisma.destination.create({
          data: {
            slug: meta.slug,
            name: meta.name,
            region: meta.region,
            status: meta.defaultStatus,
            currencyCode: meta.currencyCode,
            currencySymbol: meta.currencySymbol,
            localPerUsd: meta.localPerUsd,
            tagline: meta.tagline,
            visaType: meta.visaType,
            defaultCommercialModel: meta.defaultCommercialModel,
            showServiceCharge: meta.showServiceCharge,
            showCommission: meta.showCommission,
            b2bPricingJson: JSON.stringify(meta.pricing),
            commercialSummary: meta.showCommission && !meta.showServiceCharge
              ? meta.pricing.commissionLabel
              : meta.pricing.serviceChargeLabel,
            displayOrder: meta.displayOrder,
          },
        });
        destinationsCreated += 1;
        destBySlug.set(meta.slug, created);
      } else {
        const legacyShareRegex = /30%\s*[–-]\s*70%|70%\s*partner\s*(?:commission\s*)?share|commission\s+share|commission\s+split|partner\s+share/i;
        const hasLegacyShare = legacyShareRegex.test(
          `${existing.b2bPricingJson || ''} ${existing.commercialSummary || ''}`,
        );
        if (!existing.b2bPricingJson || hasLegacyShare) {
          const updated = await b2bPrisma.destination.update({
            where: { id: existing.id },
            data: {
              showServiceCharge: meta.showServiceCharge,
              showCommission: meta.showCommission,
              b2bPricingJson: JSON.stringify(meta.pricing),
              defaultCommercialModel: meta.defaultCommercialModel,
              commercialSummary:
                meta.showCommission && !meta.showServiceCharge
                  ? meta.pricing.commissionLabel
                  : meta.pricing.serviceChargeLabel,
            },
          });
          destinationsSeededPricing += 1;
          destBySlug.set(meta.slug, updated);
        } else {
          destBySlug.set(meta.slug, existing);
        }
      }
    }

    // Scrub any legacy 30%-70% commission share text stored in PartnerAgreement or Agency JSON
    const legacyShareRegex = /30%\s*[–-]\s*70%|70%\s*partner\s*(?:commission\s*)?share|commission\s+share|commission\s+split|partner\s+share/i;
    const cleanCommissionNote =
      '$800–$1,800 USD/student partner commission depending on destination, university, and program (exact payout confirmed in Live Schedule A).';
    const agreements = await b2bPrisma.partnerAgreement.findMany({
      select: { id: true, commercialTermsJson: true },
    });
    for (const ag of agreements) {
      if (ag.commercialTermsJson && legacyShareRegex.test(ag.commercialTermsJson)) {
        try {
          const parsed = JSON.parse(ag.commercialTermsJson);
          parsed.commissionNegotiableNote = cleanCommissionNote;
          await b2bPrisma.partnerAgreement.update({
            where: { id: ag.id },
            data: { commercialTermsJson: JSON.stringify(parsed) },
          });
        } catch {
          // ignore invalid json
        }
      }
    }

    const [mainUnis, b2bUnis] = await Promise.all([
      mainPrisma.university.findMany({
        where: { isActive: true },
        include: {
          programs: { where: { status: 'active' } },
          scholarships: { where: { status: 'active' } },
        },
      }),
      b2bPrisma.university.findMany({
        select: { id: true, slug: true, _count: { select: { programs: true } } },
      }),
    ]);

    const existingMap = new Map(b2bUnis.map((u) => [u.slug, u]));

    for (const mu of mainUnis) {
      const destSlug = countryNameToSlug(mu.country);
      const dest = destBySlug.get(destSlug);
      if (!dest) continue;

      const levels = splitCsv(mu.degree, ['Bachelor', 'Master']);
      const languages = splitCsv(mu.taught, ['English']);
      const intakes = splitCsv(mu.intake, ['September']);
      const tuitionMin = parseFirstNumber(mu.tuition);

      const already = existingMap.get(mu.slug);
      if (already) {
        if (already._count.programs === 0 && mu.programs.length > 0) {
          for (const mp of mu.programs) {
            await b2bPrisma.program.create({
              data: {
                universityId: already.id,
                level: mp.level || levels[0] || 'Bachelor',
                name: mp.name,
                subject: mp.subject || null,
                languagesJson: JSON.stringify(splitCsv(mp.languages, languages)),
                duration: mp.duration || null,
                intakesJson: JSON.stringify(splitCsv(mp.intakes, intakes)),
                tuitionText: mp.tuition || mu.tuition || 'See fee schedule',
                tuitionMinLocal: parseFirstNumber(mp.tuition) ?? tuitionMin,
                tuitionAfterScholarship: mp.tuitionAfterScholarship || null,
                applicationDeadline: mp.applicationDeadline || mu.deadlineApplication || null,
                hasScholarship: Boolean(mp.tuitionAfterScholarship || mu.scholarships.length > 0),
                sourceUrl: mp.sourceUrl || mu.officialUrl || null,
                isActive: true,
                commercialModel: dest.defaultCommercialModel,
                b2bServiceFeeUsd: dest.defaultCommercialModel === 'COMMISSIONABLE' ? 0 : 350,
                serviceFeeTrigger:
                  destSlug === 'china'
                    ? 'Due on JW201/202'
                    : dest.defaultCommercialModel === 'COMMISSIONABLE'
                      ? 'After Enrolment'
                      : 'Due on Visa Approval',
              },
            });
            programsImported += 1;
          }
        }
        continue;
      }

      const createdUni = await b2bPrisma.university.create({
        data: {
          destinationId: dest.id,
          slug: mu.slug,
          name: mu.name,
          chineseName: mu.chineseName || null,
          city: mu.city || mu.location || mu.country,
          province: mu.province || null,
          cscAgencyNumber: mu.cscAgencyNumber || null,
          isCscDesignated: mu.isCscDesignated,
          isMoeMbbsListed: mu.isMoeMbbsListed,
          rankingWorld: mu.rankingWorld,
          rankingNational: mu.rankingNational,
          intakesJson: JSON.stringify(intakes),
          levelsJson: JSON.stringify(levels),
          languagesJson: JSON.stringify(languages),
          tuitionSummary: mu.tuition || 'See university fee schedule',
          tuitionMinLocal: tuitionMin,
          applicationDeadline: mu.deadlineApplication || null,
          officialUrl: mu.officialUrl || null,
          recognitionAuthority: mu.recognitionAuthority || null,
          recognitionSourceUrl: mu.recognitionSourceUrl || null,
          logo: mu.logo || null,
          badgesJson: mu.badges || '[]',
          notesJson: mu.notes || '[]',
          hasEnglishPrograms: languages.some((l) => l.toLowerCase().includes('english')),
          hasScholarships: mu.scholarships.length > 0,
          commercialModel: dest.defaultCommercialModel,
          isActive: true,
        },
      });
      universitiesImported += 1;

      if (mu.programs.length > 0) {
        for (const mp of mu.programs) {
          await b2bPrisma.program.create({
            data: {
              universityId: createdUni.id,
              level: mp.level || levels[0] || 'Bachelor',
              name: mp.name,
              subject: mp.subject || null,
              languagesJson: JSON.stringify(splitCsv(mp.languages, languages)),
              duration: mp.duration || null,
              intakesJson: JSON.stringify(splitCsv(mp.intakes, intakes)),
              tuitionText: mp.tuition || mu.tuition || 'See fee schedule',
              tuitionMinLocal: parseFirstNumber(mp.tuition) ?? tuitionMin,
              tuitionAfterScholarship: mp.tuitionAfterScholarship || null,
              applicationDeadline: mp.applicationDeadline || mu.deadlineApplication || null,
              hasScholarship: Boolean(mp.tuitionAfterScholarship || mu.scholarships.length > 0),
              sourceUrl: mp.sourceUrl || mu.officialUrl || null,
              isActive: true,
              commercialModel: dest.defaultCommercialModel,
              b2bServiceFeeUsd: dest.defaultCommercialModel === 'COMMISSIONABLE' ? 0 : 350,
              serviceFeeTrigger:
                destSlug === 'china'
                  ? 'Due on JW201/202'
                  : dest.defaultCommercialModel === 'COMMISSIONABLE'
                    ? 'After Enrolment'
                    : 'Due on Visa Approval',
            },
          });
          programsImported += 1;
        }
      } else {
        const majors = splitCsv(mu.majors, ['General Degree Programs']).slice(0, 4);
        for (const major of majors) {
          await b2bPrisma.program.create({
            data: {
              universityId: createdUni.id,
              level: levels[0] || 'Bachelor',
              name: major,
              subject: major,
              languagesJson: JSON.stringify(languages),
              intakesJson: JSON.stringify(intakes),
              tuitionText: mu.tuition || 'See university fee schedule',
              tuitionMinLocal: tuitionMin,
              hasScholarship: mu.scholarships.length > 0,
              sourceUrl: mu.officialUrl || null,
              isActive: true,
              commercialModel: dest.defaultCommercialModel,
              b2bServiceFeeUsd: dest.defaultCommercialModel === 'COMMISSIONABLE' ? 0 : 350,
              serviceFeeTrigger:
                destSlug === 'china'
                  ? 'Due on JW201/202'
                  : dest.defaultCommercialModel === 'COMMISSIONABLE'
                    ? 'After Enrolment'
                    : 'Due on Visa Approval',
            },
          });
          programsImported += 1;
        }
      }
    }

    console.log(
      JSON.stringify(
        {
          ok: true,
          destinationsCreated,
          destinationsSeededPricing,
          universitiesImported,
          programsImported,
        },
        null,
        2,
      ),
    );
  } finally {
    await mainPrisma.$disconnect();
    await b2bPrisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
