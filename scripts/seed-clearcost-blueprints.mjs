import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const CANONICAL_CSCA_REQUIREMENT =
  'MANDATORY FOR CHINA UNDERGRADUATE ADMISSION: Valid CSCA score report required (academic entrance exam; official csca.cn fee CNY 450 for 1 subject / CNY 700 for 2+ subjects). Open your BDT 0 China file with EduExpress for FREE CSCA Master Pro on cscamaster.com (CNY 99 value: 155 mock papers, 21 official 2025-2026 past papers & 2,867 drills).';

const VERIFIED_BLUEPRINTS = [
  {
    universitySlug: 'njupt',
    universityName: 'Nanjing University of Posts and Telecommunications',
    city: 'Nanjing',
    country: 'China',
    degreeLevel: 'Bachelor',
    studyCurrency: 'CNY',
    tuitionPerYear: 18000,
    tuitionNotes:
      'Standard annual tuition CNY 18,000/yr (100% waived in 1st year under NJUPT International Scholarship).',
    applicationFeeAmount: 800,
    applicationFeeNotes: null,
    enrollmentDepositAmount: null,
    enrollmentDepositCreditedToTuition: true,
    enrollmentDepositRefundable: true,
    enrollmentDepositNotes: null,
    dormitoryDepositAmount: null,
    dormitoryDepositRefundable: true,
    insurancePerYear: 800,
    inChinaMedicalOnce: 430,
    residencePermitPerYear: 400,
    requiresGuangdongNotarization: false,
    notarizationEstimateAmount: null,
    otherMandatoryFeesJson: JSON.stringify([]),
    dormitoryOptionsJson: JSON.stringify([
      {
        label: 'Standard Shared Dormitory',
        amount: 1500,
        currency: 'CNY',
        periodLabel: '/ Year',
        isCalculatedLowest: true,
      },
      {
        label: '2-Bed Twin Room',
        amount: null,
        currency: 'CNY',
        periodLabel: '/ Year',
        displayAmount: 'Available (confirm tier)',
        isCalculatedLowest: false,
      },
      {
        label: '1-Bed Single Room',
        amount: null,
        currency: 'CNY',
        periodLabel: '/ Year',
        displayAmount: 'Available (higher tier)',
        isCalculatedLowest: false,
      },
    ]),
    scholarshipRulesJson: JSON.stringify([
      {
        id: 'njupt-yr1-free',
        category: '1st Year Free',
        title: 'NJUPT International',
        tuitionWaiverType: 'percent',
        tuitionWaiverValue: 100,
        waivesDorm: false,
        waivesInsurance: false,
        stipend: null,
        autoApplyFirstYear: true,
        renewalCondition:
          '1st Year is 100% Tuition Free (CNY 0 tuition). From 2nd Year, annual ranking review applies: Top 50% stay 100% Tuition Free (~CNY 2,700/yr dorm+ins+RP); Next 30% pay CNY 6,000/yr tuition; Last 20% pay CNY 11,500/yr tuition. Must pass all courses without backlog, maintain >=85% attendance, and uphold clean university conduct.',
        notes: '1st Year: 100% Tuition Free (CNY 0 tuition payable in 1st Year).',
      },
      {
        id: 'njupt-nanjing-govt',
        category: 'Nanjing Govt',
        title: 'Annual Merit Reward',
        tuitionWaiverType: 'fixed',
        tuitionWaiverValue: 10000,
        waivesDorm: false,
        waivesInsurance: false,
        stipend: null,
        autoApplyFirstYear: false,
        renewalCondition:
          'Competitive annual municipal merit review for top-performing NJUPT international students; requires high annual GPA, >=85% class attendance, zero failed courses, and no disciplinary record.',
        notes: 'CNY 10,000 one-time annual reward for top performing students.',
      },
    ]),
    noScholarshipConfirmed: false,
    requiredDocumentsJson: JSON.stringify([
      'Valid Passport (bio-data page, minimum 12+ months validity)',
      'Recent Passport-size Digital Photo (white background)',
      'SSC / O-Level & HSC / A-Level Certificates and Official Transcripts',
      'English Proficiency Proof (IELTS 5.5 / DET 95 / EFSET / MOI)',
      'Valid CSCA Score Report (China Undergraduate Admission Requirement)',
      'Foreigner Physical Examination Form (completed within 6 months)',
      'Police Clearance / Non-Criminal Record Certificate',
      'Study Plan / Personal Statement & Sponsor Bank Statement',
    ]),
    programRequirementsJson: JSON.stringify([
      'Age Limit: 18-25 years (Non-Chinese citizen in good health)',
      'Academic Minimum: High School Diploma / HSC with strong GPA',
      'English Proficiency: IELTS 5.5 / DET 95 / EFSET / MOI Acceptable',
      'Program Duration & Medium: 4 Years (Full-Time English-Taught)',
    ]),
    cscaRequirement: CANONICAL_CSCA_REQUIREMENT,
    applicableProgramsJson: JSON.stringify([]),
    counselorNotesJson: JSON.stringify([]),
    verificationStatus: 'VERIFIED',
    verifiedBy: 'Abdullah Al Rakib',
    sourceSummary:
      'NJUPT official fee & scholarship schedule confirmed (1st Year 100% Tuition Free; Year 2+ tiered GPA renewal).',
  },
  {
    universitySlug: 'hitsz',
    universityName: 'Harbin Institute of Technology, Shenzhen',
    city: 'Shenzhen',
    country: 'China',
    degreeLevel: 'Bachelor',
    studyCurrency: 'CNY',
    tuitionPerYear: 30000,
    tuitionNotes:
      'Standard undergraduate tuition CNY 30,000/yr across English-taught programs (waived 70%-100% under HITSZ Entrance Scholarships).',
    applicationFeeAmount: 400,
    applicationFeeNotes: null,
    enrollmentDepositAmount: null,
    enrollmentDepositCreditedToTuition: true,
    enrollmentDepositRefundable: true,
    enrollmentDepositNotes: null,
    dormitoryDepositAmount: 1000,
    dormitoryDepositRefundable: true,
    insurancePerYear: 800,
    inChinaMedicalOnce: 500,
    residencePermitPerYear: 400,
    requiresGuangdongNotarization: false,
    notarizationEstimateAmount: null,
    otherMandatoryFeesJson: JSON.stringify([]),
    dormitoryOptionsJson: JSON.stringify([
      {
        label: '4-Bed Shared (CNY 240/mo)',
        amount: 2880,
        currency: 'CNY',
        periodLabel: '/ Year',
        isCalculatedLowest: true,
      },
      {
        label: '2-Bed Twin Room (~CNY 500/mo)',
        amount: 6000,
        currency: 'CNY',
        periodLabel: '/ Year',
        isCalculatedLowest: false,
      },
      {
        label: '1-Bed Single (CNY 1,000/mo)',
        amount: 12000,
        currency: 'CNY',
        periodLabel: '/ Year',
        isCalculatedLowest: false,
      },
    ]),
    scholarshipRulesJson: JSON.stringify([
      {
        id: 'hitsz-major',
        category: 'Major Award',
        title: 'HITSZ Entrance',
        tuitionWaiverType: 'percent',
        tuitionWaiverValue: 100,
        waivesDorm: false,
        waivesInsurance: false,
        stipend: 'CNY 1,000 / Month',
        autoApplyFirstYear: false,
        renewalCondition:
          'Subject to mandatory HITSZ Annual Review (late spring) based on GPA, credits earned, class ranking, >=85% attendance & clean conduct. Year 2+ funding is evaluated annually under HITSZ Scholarship tiers (First Class CNY 30,000 / Second Class CNY 15,000 / Third Class CNY 6,000) or Shenzhen Universiade (CNY 35,000/yr) / Guangdong Govt (CNY 10,000/yr) awards.',
        notes: '100% Tuition Waiver + CNY 1,000/month living allowance (10 months/yr = CNY 10,000/yr).',
      },
      {
        id: 'hitsz-first',
        category: 'First Award',
        title: 'HITSZ Entrance',
        tuitionWaiverType: 'percent',
        tuitionWaiverValue: 100,
        waivesDorm: false,
        waivesInsurance: false,
        stipend: null,
        autoApplyFirstYear: false,
        renewalCondition:
          'Mandatory HITSZ Annual Review (GPA, passing all compulsory courses, >=85% attendance & campus conduct). Students may maintain, upgrade, or be adjusted across HITSZ First/Second/Third Class scholarships from Year 2 onward.',
        notes: '100% Tuition Waiver (CNY 30,000/yr waived).',
      },
      {
        id: 'hitsz-second',
        category: 'Second Award',
        title: 'Pay CNY 6,000/Yr',
        tuitionWaiverType: 'percent',
        tuitionWaiverValue: 80,
        waivesDorm: false,
        waivesInsurance: false,
        stipend: null,
        autoApplyFirstYear: false,
        renewalCondition:
          'Annual academic & attendance review (>=85% attendance, pass all required modules without backlog). High GPA students can upgrade to First Class (CNY 30,000/yr) or municipal scholarships in Year 2+.',
        notes: '80% Tuition Waiver (student pays CNY 6,000/yr tuition).',
      },
      {
        id: 'hitsz-third',
        category: 'Third Award',
        title: 'Pay CNY 9,000/Yr',
        tuitionWaiverType: 'percent',
        tuitionWaiverValue: 70,
        waivesDorm: false,
        waivesInsurance: false,
        stipend: null,
        autoApplyFirstYear: false,
        renewalCondition:
          'Annual academic & conduct review (>=85% attendance, pass all courses with no disciplinary warnings). Strong academic performance can upgrade the award tier in subsequent years.',
        notes: '70% Tuition Waiver (student pays CNY 9,000/yr tuition).',
      },
    ]),
    noScholarshipConfirmed: false,
    requiredDocumentsJson: JSON.stringify([
      'Valid Passport (bio-data page, minimum 12+ months validity)',
      'Recent Passport-size Digital Photo (white background)',
      'SSC / O-Level & HSC / A-Level Certificates and Transcripts (HSC 4.50+ / 75%+)',
      'Valid CSCA Score Report (Mandatory for HITSZ Undergraduate Admission)',
      'English Proficiency Proof (IELTS 5.5 / DET 95 / EFSET / MOI)',
      'Foreigner Physical Examination Form (completed within 6 months)',
      'Police Clearance / Non-Criminal Record Certificate',
      'Study Plan / Personal Statement & Sponsor Bank Statement (Age 18-25)',
    ]),
    programRequirementsJson: JSON.stringify([
      'Age Limit: 18-25 years (Non-Chinese citizen in good health)',
      'Academic Minimum: HSC GPA 4.50+ / 75%+ (Strong Math & Physics for CS/Eng)',
      'English Proficiency: IELTS 5.5 / DET 95 / EFSET / MOI Acceptable',
      'Program Duration & Medium: 4 Years (Full-Time English-Taught)',
      'Interview / Selection: Online academic evaluation & merit quota review',
      'Application Deadline: May 20 (subject to scholarship seat quota)',
    ]),
    cscaRequirement: CANONICAL_CSCA_REQUIREMENT,
    applicableProgramsJson: JSON.stringify([]),
    counselorNotesJson: JSON.stringify([
      'Shenzhen / Guangdong Note: Confirm whether hard-copy notarization/courier is required for your intake before shipping documents. On-campus housing is first-come, first-served (CNY 240-1,000/month).',
    ]),
    verificationStatus: 'VERIFIED',
    verifiedBy: 'Abdullah Al Rakib',
    sourceSummary: 'HITSZ International Undergraduate Prospectus (hitsz.edu.cn) + EduExpress verified catalog.',
  },
];

async function main() {
  for (const bp of VERIFIED_BLUEPRINTS) {
    const uni = await prisma.university.findUnique({
      where: { slug: bp.universitySlug },
      select: { id: true },
    });
    const existing = await prisma.clearCostBlueprint.findUnique({
      where: {
        universitySlug_degreeLevel: {
          universitySlug: bp.universitySlug,
          degreeLevel: bp.degreeLevel,
        },
      },
    });

    if (!existing) {
      await prisma.clearCostBlueprint.create({
        data: {
          ...bp,
          universityId: uni?.id ?? null,
          verifiedAt: new Date(),
        },
      });
      console.log(`[ClearCost Seed] Created Verified Blueprint: ${bp.universitySlug} (${bp.degreeLevel})`);
    } else if (existing.cscaRequirement && /cscmaster\.com/i.test(existing.cscaRequirement)) {
      await prisma.clearCostBlueprint.update({
        where: { id: existing.id },
        data: {
          cscaRequirement: CANONICAL_CSCA_REQUIREMENT,
          universityId: existing.universityId ?? uni?.id ?? null,
        },
      });
      console.log(`[ClearCost Seed] Upgraded CSCA Master Pro copy on: ${bp.universitySlug} (${bp.degreeLevel})`);
    } else {
      console.log(`[ClearCost Seed] Preserved existing Blueprint: ${bp.universitySlug} (${bp.degreeLevel})`);
    }
  }

  // Upgrade any remaining blueprints that still carry the legacy cscmaster.com typo
  const legacyRows = await prisma.clearCostBlueprint.findMany({
    where: {
      cscaRequirement: {
        contains: 'cscmaster.com',
      },
    },
    select: { id: true, universitySlug: true, degreeLevel: true },
  });
  for (const row of legacyRows) {
    await prisma.clearCostBlueprint.update({
      where: { id: row.id },
      data: { cscaRequirement: CANONICAL_CSCA_REQUIREMENT },
    });
    console.log(`[ClearCost Seed] Upgraded CSCA Master Pro copy on: ${row.universitySlug} (${row.degreeLevel})`);
  }
}

main()
  .catch((err) => {
    console.error('[ClearCost Seed] Failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
