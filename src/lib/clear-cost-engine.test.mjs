import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import test from 'node:test';
import ts from 'typescript';
import { PDFDocument } from 'pdf-lib';

const transpile = async (relPath, replacements = {}) => {
  const source = await readFile(new URL(relPath, import.meta.url), 'utf8');
  let { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  });
  for (const [specifier, target] of Object.entries(replacements)) {
    outputText = outputText.replaceAll(specifier, target);
  }
  return outputText;
};

const dataUrl = (code) => `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`;

const policyUrl = dataUrl(await transpile('./clear-cost-policy.ts'));
const policyMod = await import(policyUrl);
const blueprintSharedUrl = dataUrl(
  await transpile('./clear-cost-blueprint-shared.ts', {
    "'./clear-cost-policy'": `'${policyUrl}'`,
  }),
);
const blueprintSharedMod = await import(blueprintSharedUrl);
const validatorUrl = dataUrl(
  await transpile('./clear-cost-validator.ts', {
    "'./clear-cost-policy'": `'${policyUrl}'`,
    "'./clear-cost-blueprint-shared'": `'${blueprintSharedUrl}'`,
  }),
);
const validatorMod = await import(validatorUrl);
const scholViewUrl = dataUrl(await transpile('./university-scholarship-view.ts'));
const builderMod = await import(
  dataUrl(
    await transpile('./clear-cost-program-builder.ts', {
      "'./clear-cost-policy'": `'${policyUrl}'`,
      "'./university-scholarship-view'": `'${scholViewUrl}'`,
      "'./clear-cost-blueprint-shared'": `'${blueprintSharedUrl}'`,
    }),
  ),
);
const pdfLibUrl = import.meta.resolve('pdf-lib');
const qrcodeUrl = import.meta.resolve('qrcode');
const pdfMod = await import(
  dataUrl(
    await transpile('./clear-cost-pdf.ts', {
      "'./clear-cost-policy'": `'${policyUrl}'`,
      "'pdf-lib'": `'${pdfLibUrl}'`,
      "'qrcode'": `'${qrcodeUrl}'`,
    }),
  ),
);

const {
  applyScholarshipTierToLineItems,
  buildEduExpressServiceLineItems,
  calculateSheetTotals,
  maskStudentNameForPublicRegistry,
  resolveDestinationPackage,
} = policyMod;
const { buildAlignedProgramClearCostData } = builderMod;
const { compileBlueprintToClearCost } = blueprintSharedMod;
const { validateClearCostBlueprint, validateClearCostSheet } = validatorMod;
const { buildClearCostComparisonPdf, buildClearCostPdf, sanitizePdfText } = pdfMod;

test('resolveDestinationPackage enforces the three canonical EduExpress package tiers and China 1st-app inclusion', () => {
  const china = resolveDestinationPackage('China');
  assert.equal(china.tier, 'CHINA_2L');
  assert.equal(china.serviceFeeBdt, 200_000);
  assert.equal(china.fileOpeningFeeBdt, 0);
  assert.equal(china.supportsProtectionOptions, true);
  assert.ok(china.includedItems.some((item) => /One University Application Fee/i.test(item)));
  assert.ok(china.excludedItems.some((item) => /Tuition Deposit/i.test(item)));

  for (const country of ['United Kingdom', 'UK', 'Malaysia', 'malaysia']) {
    const pkg = resolveDestinationPackage(country);
    assert.equal(pkg.tier, 'FREE_UK_MY', `Expected FREE_UK_MY for ${country}`);
    assert.equal(pkg.serviceFeeBdt, 0);
  }

  for (const country of ['North Cyprus', 'Northern Cyprus', 'Cyprus', 'Hungary', 'Finland', 'Malta', 'Georgia', 'Greece', 'Croatia']) {
    const pkg = resolveDestinationPackage(country);
    assert.equal(pkg.tier, 'EUROPE_1L', `Expected EUROPE_1L for ${country}`);
    assert.equal(pkg.serviceFeeBdt, 100_000);
  }
});

test('China Option B splits BDT 15,000 refundable deposit from BDT 185,000 post-visa balance without double-converting BDT', () => {
  const chinaPkg = resolveDestinationPackage('China');
  const serviceLines = buildEduExpressServiceLineItems(chinaPkg, 'OPTION_B_15K_DEPOSIT');
  const totals = calculateSheetTotals(
    [
      {
        id: 'tuition',
        bucket: 'host_country_university',
        item: 'Annual Tuition',
        amount: 20_000,
        currency: 'CNY',
        recipient: 'NUIST',
        dueStage: 'on_arrival',
        refundStatus: 'conditional_university',
      },
      ...serviceLines,
    ],
    'CNY',
    17.5,
  );

  assert.equal(totals.byBucket.eduexpress_service.BDT, 200_000);
  assert.equal(totals.grandTotalsByCurrency.CNY, 20_000);
  assert.equal(totals.grandTotalsByCurrency.BDT, 200_000);
  // 20,000 * 17.5 = 350,000 + 200,000 BDT (never multiplied by 17.5!) = 550,000 BDT
  assert.equal(totals.grandTotalBdtEquivalent, 550_000);

  const appStage = totals.byStage.find((s) => s.stage === 'at_application');
  const postVisaStage = totals.byStage.find((s) => s.stage === 'post_visa');
  assert.equal(appStage?.totalsByCurrency.BDT, 15_000);
  assert.equal(postVisaStage?.totalsByCurrency.BDT, 185_000);
});

test('maskStudentNameForPublicRegistry protects student PII while preserving initials', () => {
  assert.equal(maskStudentNameForPublicRegistry('Md. Tariqul Islam'), 'M** T**** I****');
  assert.equal(maskStudentNameForPublicRegistry(''), 'Verified Applicant');
});

test('buildClearCostPdf produces valid 1-page Public Preview PDF and 2-page Official Issued PDF with QR & logo', async () => {
  const chinaPkg = resolveDestinationPackage('China');
  const baseLineItems = [
    {
      id: 'app',
      bucket: 'pre_departure_third_party',
      item: 'University Application Fee',
      amount: 600,
      currency: 'CNY',
      recipient: 'NUIST',
      dueStage: 'at_application',
      refundStatus: 'non_refundable',
    },
    {
      id: 'tuition',
      bucket: 'host_country_university',
      item: 'First-Year Tuition (Bachelor CS)',
      amount: 20_000,
      currency: 'CNY',
      recipient: 'NUIST',
      dueStage: 'on_arrival',
      refundStatus: 'conditional_university',
    },
    ...buildEduExpressServiceLineItems(chinaPkg, 'OPTION_A_DOCS'),
  ];

  const previewBytes = await buildClearCostPdf({
    mode: 'public_preview',
    status: 'PREVIEW',
    sheetCode: 'CCS-EST-20270101',
    version: 1,
    issuedAt: '2027-01-01T00:00:00.000Z',
    verifyUrl: 'https://eduexpressint.com/universities/nuist#clear-cost',
    universityName: 'Nanjing University of Information Science & Technology',
    city: 'Nanjing',
    country: 'China',
    programName: 'Computer Science & Technology',
    degreeLevel: 'Bachelor',
    intake: 'September 2027',
    recognitionAuthority: 'MOE China',
    packageTier: 'CHINA_2L',
    packageTitle: chinaPkg.label,
    serviceFeeBdt: chinaPkg.serviceFeeBdt,
    paymentProtectionOption: 'OPTION_A_DOCS',
    studyCurrency: 'CNY',
    fxRateToBdt: 17.5,
    fxRateDate: '2027-01-01',
    lineItems: baseLineItems,
    counselorName: 'Dhanmondi Admissions Desk',
  });

  const previewDoc = await PDFDocument.load(previewBytes);
  assert.equal(previewDoc.getPageCount(), 1);
  assert.ok(previewBytes.length > 5_000);

  const officialBytes = await buildClearCostPdf({
    mode: 'official_issued',
    status: 'ACKNOWLEDGED',
    sheetCode: 'CCS-2027-0001-V1',
    version: 1,
    issuedAt: '2027-01-01T00:00:00.000Z',
    validUntil: '2027-01-22T00:00:00.000Z',
    verifyUrl: 'https://eduexpressint.com/verify-cost/CCS-2027-0001-V1',
    studentName: 'Md. Tariqul Islam',
    leadRef: 'EDX-2027-011',
    universityName: 'Nanjing University of Information Science & Technology',
    city: 'Nanjing',
    country: 'China',
    programName: 'Computer Science & Technology',
    degreeLevel: 'Bachelor',
    intake: 'September 2027',
    recognitionAuthority: 'MOE China',
    packageTier: 'CHINA_2L',
    packageTitle: chinaPkg.label,
    serviceFeeBdt: chinaPkg.serviceFeeBdt,
    paymentProtectionOption: 'OPTION_A_DOCS',
    studyCurrency: 'CNY',
    fxRateToBdt: 17.5,
    fxRateDate: '2027-01-01',
    lineItems: baseLineItems,
    counselorName: 'Shamoyla Narmin',
    counselorRole: 'Consultant Officer',
    counselorPhone: '+880 1983-333566',
    acknowledgment: {
      acknowledgedAt: '2027-01-01T12:00:00.000Z',
      acknowledgedByName: 'Md. Tariqul Islam',
      acknowledgedRelation: 'Student',
      acknowledgedIp: '103.120.1.1',
    },
  });

  const officialDoc = await PDFDocument.load(officialBytes);
  assert.equal(officialDoc.getPageCount(), 2);
  assert.ok(officialBytes.length > 8_000);
});

test('buildClearCostComparisonPdf produces a valid 1-page side-by-side comparison PDF', async () => {
  const bytes = await buildClearCostComparisonPdf({
    bdtRate: 17.5,
    compareUrl: 'https://eduexpressint.com/compare-costs',
    programs: [
      {
        universityName: 'NUIST',
        universitySlug: 'nuist',
        city: 'Nanjing',
        country: 'China',
        programName: 'Computer Science',
        level: 'Bachelor',
        tuitionLabel: 'CNY 20,000 / year',
        fees: [{ label: 'Accommodation', value: 'CNY 4,000 / year' }],
        firstYearTotalCny: 24_000,
        partialCny: 24_000,
        unclearItems: [],
        missingItems: [],
      },
      {
        universityName: 'Sichuan University',
        universitySlug: 'sichuan-university',
        city: 'Chengdu',
        country: 'China',
        programName: 'Software Engineering',
        level: 'Bachelor',
        tuitionLabel: 'CNY 22,000 / year',
        fees: [{ label: 'Accommodation', value: 'CNY 5,000 / year' }],
        firstYearTotalCny: 27_000,
        partialCny: 27_000,
        unclearItems: [],
        missingItems: [],
      },
    ],
  });

  const doc = await PDFDocument.load(bytes);
  assert.equal(doc.getPageCount(), 1);
  assert.ok(bytes.length > 4_000);
});

test('buildAlignedProgramClearCostData aligns lowest dorm range, program-only scholarships, stipends, and Page 2 required documents', async () => {
  const aligned = buildAlignedProgramClearCostData({
    universityName: 'NUIST',
    country: 'China',
    program: {
      id: 'nuist-bachelor-cs',
      name: 'Computer Science and Technology',
      level: 'Bachelor',
      languages: ['English'],
      duration: '4 years',
      qualifications: [],
      languageRequirements: [],
      documents: ['Passport photo-page copy', 'Valid CSCA certificate', 'Foreigner Physical Examination Form'],
      notes: [],
      fees: [
        { key: 'application', item: 'Application fee', currency: 'CNY', period: 'oneoff', stage: 'before_china', amount: 500 },
        { key: 'tuition', item: 'Bachelor tuition', currency: 'CNY', period: 'year', stage: 'in_china', amount: 15000 },
        { key: 'housing', item: 'Twin-room accommodation', currency: 'CNY', period: 'year', stage: 'in_china', displayAmount: 'CNY 2,500-3,000 / year' },
        { key: 'housing', item: 'Single-room accommodation', currency: 'CNY', period: 'year', stage: 'in_china', amount: 4000, optional: true },
        { key: 'insurance', item: 'Student insurance', currency: 'CNY', period: 'year', stage: 'in_china', amount: 600 },
        { key: 'medical', item: 'Medical check-up', currency: 'CNY', period: 'oneoff', stage: 'in_china', amount: 526 },
        { key: 'residence', item: 'Residence permit', currency: 'CNY', period: 'year', stage: 'in_china', amount: 400 },
        { key: 'other', item: 'Refundable room deposit', currency: 'CNY', period: 'oneoff', stage: 'in_china', amount: 200 },
      ],
    },
    scholarshipOptions: [
      {
        id: 'csc-bilateral',
        title: 'Chinese Government Scholarship (CSC) — Bilateral route',
        type: 'Government',
        levels: ['Bachelor', 'Master', 'PhD'],
        coverage: ['Full-award benefits: tuition, accommodation and comprehensive medical insurance.'],
        conditions: [],
        renewal: [],
        documents: [],
        applicationSteps: [],
        status: 'open',
        notes: [],
        stipend: 'Bachelor CNY 2,500/month; Master CNY 3,000/month; PhD CNY 3,500/month',
      },
      {
        id: 'phd-only',
        title: 'PhD Only Fellowship',
        type: 'University',
        levels: ['PhD'],
        coverage: ['100% tuition'],
        conditions: [],
        renewal: [],
        documents: [],
        applicationSteps: [],
        status: 'open',
        notes: [],
      },
      {
        id: 'silk-road-excluded',
        title: 'Silk Road Restricted',
        type: 'Government',
        levels: ['Bachelor'],
        coverage: ['100% tuition'],
        conditions: ['Bangladesh is not on this list.'],
        renewal: [],
        documents: [],
        applicationSteps: [],
        status: 'open',
        notes: [],
      },
    ],
  });

  // Lowest dorm parsed from range string = 2500, and both Twin + Single shown in dormitoryOptions
  assert.equal(aligned.dormitoryOptions.length, 2);
  assert.equal(aligned.dormitoryOptions[0].amount, 2500);
  assert.equal(aligned.dormitoryOptions[0].isCalculatedLowest, true);
  assert.equal(aligned.dormitoryOptions[1].amount, 4000);

  // Refundable deposit detected as refundable_deductible
  const depositRow = aligned.lineItems.find((i) => /Refundable room deposit/i.test(i.item));
  assert.equal(depositRow?.refundStatus, 'refundable_deductible');

  // Strictly matches Bachelor CSC Bilateral only (excludes PhD-only and Bangladesh-excluded)
  // Net annual university cost excludes refundable room deposit: Physical Check (526) + Residence Permit (400) = 926
  assert.equal(aligned.scholarshipTiers.length, 1);
  assert.equal(aligned.scholarshipTiers[0].stipend, 'CNY 2,500 / Month');
  assert.equal(aligned.scholarshipTiers[0].netFirstYearUniversityCost, 926);

  // Program-specific documents preserved; Public Instant Guide stays strictly 1 page (no Bucket C / Page 2 reserved for Official Counselor Dossier)
  assert.equal(aligned.requiredDocuments.length, 3);
  const chinaPkg = resolveDestinationPackage('China');
  const pdfWithDocs = await buildClearCostPdf({
    mode: 'public_preview',
    status: 'PREVIEW',
    sheetCode: 'CCS-UNI-DOCS',
    version: 1,
    issuedAt: '2027-01-01T00:00:00.000Z',
    verifyUrl: 'https://eduexpressint.com/universities/nuist#clear-cost',
    studentName: 'Sample Public Student',
    universityName: 'NUIST',
    country: 'China',
    programName: 'Computer Science and Technology',
    degreeLevel: 'Bachelor',
    intake: 'September 2027',
    packageTier: 'CHINA_2L',
    packageTitle: chinaPkg.label,
    serviceFeeBdt: 0,
    paymentProtectionOption: 'OPTION_A_DOCS',
    studyCurrency: 'CNY',
    fxRateToBdt: 17.5,
    lineItems: aligned.lineItems,
    dormitoryOptions: aligned.dormitoryOptions,
    scholarshipTiers: aligned.scholarshipTiers,
    requiredDocuments: aligned.requiredDocuments,
    counselorName: 'Dhanmondi Admissions Desk',
  });
  const docWithDocs = await PDFDocument.load(pdfWithDocs);
  assert.equal(docWithDocs.getPageCount(), 1);
});

test('compileBlueprintToClearCost prevents Enrollment Deposit double-counting and auto-calculates Scholarship Tiers', () => {
  const blueprint = {
    universitySlug: 'njit',
    universityName: 'Nanjing Institute of Technology',
    city: 'Nanjing',
    country: 'China',
    degreeLevel: 'Master',
    studyCurrency: 'CNY',
    tuitionPerYear: 20_000,
    applicationFeeAmount: 400,
    enrollmentDepositAmount: 5_000,
    enrollmentDepositCreditedToTuition: true,
    enrollmentDepositRefundable: true,
    dormitoryDepositAmount: 800,
    dormitoryDepositRefundable: true,
    insurancePerYear: 800,
    inChinaMedicalOnce: 400,
    residencePermitPerYear: 400,
    requiresGuangdongNotarization: false,
    notarizationEstimateAmount: null,
    otherMandatoryFees: [],
    dormitoryOptions: [
      { label: '4-Bed Shared Room', amount: 2_000, currency: 'CNY', periodLabel: '/ Year' },
      { label: '2-Bed Twin Room', amount: 4_800, currency: 'CNY', periodLabel: '/ Year' },
      { label: '1-Bed Single Room', amount: 9_600, currency: 'CNY', periodLabel: '/ Year' },
    ],
    scholarshipRules: [
      {
        id: 'type-a',
        category: 'Type A',
        title: 'Full Master Scholarship',
        tuitionWaiverType: 'percent',
        tuitionWaiverValue: 100,
        waivesDorm: true,
        waivesInsurance: false,
        stipend: 'CNY 1,500 / Month',
        renewalCondition: 'Maintain GPA >= 3.2, >= 90% attendance, and pass all annual exams with no disciplinary record.',
      },
      {
        id: 'type-b',
        category: 'Type B',
        title: 'Tuition Waiver',
        tuitionWaiverType: 'percent',
        tuitionWaiverValue: 100,
        waivesDorm: false,
        waivesInsurance: false,
        stipend: null,
        renewalCondition: 'Pass all courses without backlog and maintain >= 85% attendance in annual university review.',
      },
      {
        id: 'type-c',
        category: 'Type C',
        title: 'Partial Tuition',
        tuitionWaiverType: 'percent',
        tuitionWaiverValue: 50,
        waivesDorm: false,
        waivesInsurance: false,
        stipend: null,
        renewalCondition: 'Pass all required credits and follow campus conduct rules during annual review.',
      },
    ],
    noScholarshipConfirmed: false,
    requiredDocuments: [
      'Valid Passport',
      'Bachelor Certificate & Transcripts',
      'Two Recommendation Letters',
      'Study Plan / Research Proposal',
      'Foreigner Physical Examination Form',
      'Non-Criminal Record Certificate',
    ],
    applicablePrograms: [],
    counselorNotes: [],
    verificationStatus: 'VERIFIED',
  };

  const compiled = compileBlueprintToClearCost(blueprint);
  const chinaPkg = resolveDestinationPackage('China');
  const totals = calculateSheetTotals(
    [...compiled.lineItems, ...buildEduExpressServiceLineItems(chinaPkg, 'OPTION_A_DOCS')],
    'CNY',
    17.5,
  );

  // Stage 2 (After Offer) = CNY 5,000 Enrollment Deposit
  const stage2 = totals.byStage.find((s) => s.stage === 'after_offer');
  assert.equal(stage2?.totalsByCurrency.CNY, 5_000);

  // Stage 4 (On Arrival) = 20,000 - 5,000 (credit!) + 2,000 (lowest dorm) + 800 (dorm dep) + 800 (ins) + 400 (med) + 400 (res) = 19,400
  const stage4 = totals.byStage.find((s) => s.stage === 'on_arrival');
  assert.equal(stage4?.totalsByCurrency.CNY, 19_400);

  // Grand CNY total = 5,000 + 19,400 = 24,400 (NEVER 29,400 double-counted!)
  assert.equal(totals.grandTotalsByCurrency.CNY, 24_400);
  assert.equal(totals.grandTotalsByCurrency.BDT, 200_000);

  // Dormitory auto-picked lowest (2,000) while preserving 2-Bed (4,800) & 1-Bed (9,600)
  assert.equal(compiled.lowestDormAmount, 2_000);
  assert.equal(compiled.dormitoryOptions.length, 3);
  assert.equal(compiled.dormitoryOptions[0].isCalculatedLowest, true);

  // Gross annual university base (excluding refundable dorm dep) = 20,000 + 2,000 + 800 + 400 + 400 = 23,600
  assert.equal(compiled.grossAnnualUniversityTotal, 23_600);
  // Type A (100% tuition + Free dorm + Stipend) => 23,600 - 20,000 - 2,000 = 1,600
  assert.equal(compiled.scholarshipTiers[0].category, 'Type A');
  assert.equal(compiled.scholarshipTiers[0].stipend, 'CNY 1,500 / Month');
  assert.equal(compiled.scholarshipTiers[0].netFirstYearUniversityCost, 1_600);
  // Type B (100% tuition) => 23,600 - 20,000 = 3,600
  assert.equal(compiled.scholarshipTiers[1].category, 'Type B');
  assert.equal(compiled.scholarshipTiers[1].netFirstYearUniversityCost, 3_600);
  // Type C (50% tuition) => 23,600 - 10,000 = 13,600
  assert.equal(compiled.scholarshipTiers[2].category, 'Type C');
  assert.equal(compiled.scholarshipTiers[2].netFirstYearUniversityCost, 13_600);

  // Guardrail check MUST pass 100% READY with 0 blockers & 0 warnings
  const report = validateClearCostBlueprint(blueprint, compiled);
  assert.equal(report.status, 'READY');
  assert.equal(report.readinessScore, 100);
  assert.equal(report.blockers.length, 0);
  assert.equal(report.warnings.length, 0);
});

test('validateClearCostSheet catches missing scholarships, unverified drafts, and merged medical/residence errors', () => {
  const report = validateClearCostSheet({
    universityName: 'Nanjing Institute of Technology',
    city: 'Nanjing',
    country: 'China',
    degreeLevel: 'Master',
    packageTier: 'CHINA_2L',
    lineItems: [
      {
        id: 'tuition',
        bucket: 'host_country_university',
        item: 'Annual Tuition / Year',
        amount: 20_000,
        currency: 'CNY',
        recipient: 'NJIT',
        dueStage: 'on_arrival',
        refundStatus: 'conditional_university',
      },
      {
        id: 'bad-merged',
        bucket: 'host_country_university',
        item: 'Physical Check & Residence Permit',
        amount: 800,
        currency: 'CNY',
        recipient: 'PSB',
        dueStage: 'on_arrival',
        refundStatus: 'non_refundable',
      },
    ],
    dormitoryOptions: [],
    scholarshipTiers: [],
    requiredDocuments: [],
    hasBlueprint: false,
    blueprintVerified: false,
  });

  assert.equal(report.status, 'BLOCKED');
  assert.ok(report.blockers.some((b) => b.code === 'merged_medical_residence'));
  assert.ok(report.warnings.some((w) => w.code === 'missing_scholarships'));
  assert.ok(report.warnings.some((w) => w.code === 'no_verified_blueprint'));
  assert.ok(report.warnings.some((w) => w.code === 'missing_documents'));
});

test('buildAlignedProgramClearCostData gives Verified Blueprint #1 priority over catalog fallback', () => {
  const aligned = buildAlignedProgramClearCostData({
    universityName: 'NJIT',
    country: 'China',
    program: {
      id: 'njit-m-me',
      name: 'Mechanical Engineering',
      level: 'Master',
      languages: ['English'],
      duration: '3 years',
      qualifications: [],
      languageRequirements: [],
      documents: ['Passport'],
      notes: [],
      fees: [{ key: 'tuition', item: 'Old Catalog Tuition', currency: 'CNY', period: 'year', stage: 'in_china', amount: 18_000 }],
    },
    scholarshipOptions: [],
    blueprints: [
      {
        universitySlug: 'njit',
        universityName: 'Nanjing Institute of Technology',
        city: 'Nanjing',
        country: 'China',
        degreeLevel: 'Master',
        studyCurrency: 'CNY',
        tuitionPerYear: 20_000,
        applicationFeeAmount: 400,
        enrollmentDepositAmount: null,
        enrollmentDepositCreditedToTuition: true,
        enrollmentDepositRefundable: true,
        dormitoryDepositAmount: 800,
        dormitoryDepositRefundable: true,
        insurancePerYear: 800,
        inChinaMedicalOnce: 400,
        residencePermitPerYear: 400,
        requiresGuangdongNotarization: false,
        notarizationEstimateAmount: null,
        otherMandatoryFees: [],
        dormitoryOptions: [
          { label: '4-Bed Shared Room', amount: 2_000, currency: 'CNY', periodLabel: '/ Year' },
          { label: '2-Bed Twin Room', amount: 4_800, currency: 'CNY', periodLabel: '/ Year' },
        ],
        scholarshipRules: [
          {
            id: 'r1',
            category: 'Type A',
            tuitionWaiverType: 'percent',
            tuitionWaiverValue: 100,
            waivesDorm: true,
            waivesInsurance: false,
            stipend: 'CNY 1,500 / Month',
          },
        ],
        noScholarshipConfirmed: false,
        requiredDocuments: ['Passport', 'Bachelor Degree', '2 Rec Letters', 'Study Plan'],
        applicablePrograms: [],
        counselorNotes: [],
        verificationStatus: 'VERIFIED',
      },
    ],
  });

  assert.equal(aligned.sourceMode, 'verified_blueprint');
  assert.equal(aligned.scholarshipTiers.length, 1);
  assert.equal(aligned.scholarshipTiers[0].category, 'Type A');
  const tuitionRow = aligned.lineItems.find((l) => /Tuition/i.test(l.item));
  assert.equal(tuitionRow?.amount, 20_000);
});

test('applyScholarshipTierToLineItems recalculates Bucket B, Stage 4 Arrival Payable, and Grand Total for both Target & Confirmed Scholarships', async () => {
  const chinaPkg = resolveDestinationPackage('China');
  const baseItems = [
    {
      id: 'app',
      bucket: 'pre_departure_third_party',
      item: 'University Application Fee (1st Safe Option)',
      amount: 0,
      currency: 'BDT',
      displayAmount: 'Included (BDT 0)',
      recipient: 'Included in China Package',
      dueStage: 'at_application',
      refundStatus: 'bdt_zero_pre_visa',
    },
    {
      id: 'tuition',
      bucket: 'host_country_university',
      item: 'Tuition / Year',
      amount: 18_000,
      currency: 'CNY',
      recipient: 'NJUPT',
      dueStage: 'on_arrival',
      refundStatus: 'conditional_university',
    },
    {
      id: 'dorm',
      bucket: 'host_country_university',
      item: 'Campus Dormitory - Lowest Option (Hostel Fee) / Year',
      amount: 1_500,
      currency: 'CNY',
      recipient: 'NJUPT',
      dueStage: 'on_arrival',
      refundStatus: 'conditional_university',
    },
    {
      id: 'ins',
      bucket: 'host_country_university',
      item: 'Insurance Fee / Year',
      amount: 800,
      currency: 'CNY',
      recipient: 'Approved Provider',
      dueStage: 'on_arrival',
      refundStatus: 'non_refundable',
    },
    {
      id: 'med',
      bucket: 'host_country_university',
      item: 'In-China Physical Check (Once Only - 1st Year)',
      amount: 430,
      currency: 'CNY',
      recipient: 'Medical Center',
      dueStage: 'on_arrival',
      refundStatus: 'non_refundable',
    },
    {
      id: 'res',
      bucket: 'host_country_university',
      item: 'Residence Permit / Year',
      amount: 400,
      currency: 'CNY',
      recipient: 'PSB',
      dueStage: 'on_arrival',
      refundStatus: 'non_refundable',
    },
  ];

  // Case 1: NJUPT 100% Tuition Free (Target Marketing Scenario)
  const targetApplied = applyScholarshipTierToLineItems({
    baseLineItems: baseItems,
    tier: {
      category: 'NJUPT International',
      title: 'Tiered',
      tuitionCoverage: '100% Tuition Waiver',
      dormCoverage: 'Self-paid (lowest)',
      insuranceCoverage: 'Self-paid',
      stipend: null,
      netFirstYearUniversityCost: 3_130,
      currency: 'CNY',
    },
    confirmed: false,
    studyCurrency: 'CNY',
  });

  assert.equal(targetApplied.waiverAmount, 18_000);
  const totalsTarget = calculateSheetTotals(
    [...targetApplied.lineItems, ...buildEduExpressServiceLineItems(chinaPkg, 'OPTION_A_DOCS')],
    'CNY',
    17.5,
  );
  // Bucket B drops from CNY 21,130 -> CNY 3,130!
  assert.equal(totalsTarget.byBucket.host_country_university.CNY, 3_130);
  assert.equal(totalsTarget.grandTotalsByCurrency.CNY, 3_130);
  assert.equal(totalsTarget.grandTotalsByCurrency.BDT, 200_000);
  // 3,130 * 17.5 = 54,775 + 200,000 = 254,775 BDT!
  assert.equal(totalsTarget.grandTotalBdtEquivalent, 254_775);

  // Case 2: Confirmed Full Scholarship + Free Dorm + Monthly Stipend
  const fullConfirmed = applyScholarshipTierToLineItems({
    baseLineItems: baseItems,
    tier: {
      category: 'CSC Full Award',
      tuitionCoverage: '100% Tuition Waiver',
      dormCoverage: 'Free Dormitory',
      insuranceCoverage: 'Covered',
      stipend: 'CNY 2,500 / Month',
      netFirstYearUniversityCost: 830,
      currency: 'CNY',
    },
    confirmed: true,
    studyCurrency: 'CNY',
  });

  assert.equal(fullConfirmed.waiverAmount, 20_300); // 18000 + 1500 + 800
  assert.equal(fullConfirmed.stipend, 'CNY 2,500 / Month');
  const totalsConfirmed = calculateSheetTotals(
    [...fullConfirmed.lineItems, ...buildEduExpressServiceLineItems(chinaPkg, 'OPTION_A_DOCS')],
    'CNY',
    17.5,
  );
  // Only Physical Check (430) + Residence Permit (400) = CNY 830!
  assert.equal(totalsConfirmed.byBucket.host_country_university.CNY, 830);

  // Confirm PDF still fits cleanly on 2 pages with applied scholarship + stipend banner
  const pdfBytes = await buildClearCostPdf({
    mode: 'official_issued',
    status: 'ISSUED',
    sheetCode: 'CCS-2027-SCHOL-TEST',
    version: 1,
    issuedAt: '2027-01-02T00:00:00.000Z',
    validUntil: '2027-01-23T00:00:00.000Z',
    verifyUrl: 'https://eduexpressint.com/universities/njupt#clear-cost',
    studentName: 'Sample Scholarship Student',
    universityName: 'Nanjing University of Posts and Telecommunications',
    city: 'Nanjing',
    country: 'China',
    programName: 'Computer Science and Technology',
    degreeLevel: 'Bachelor',
    intake: 'September 2027',
    packageTier: 'CHINA_2L',
    packageTitle: chinaPkg.label,
    serviceFeeBdt: 200_000,
    paymentProtectionOption: 'OPTION_A_DOCS',
    studyCurrency: 'CNY',
    fxRateToBdt: 17.5,
    scholarshipTitle: fullConfirmed.scholarshipTitle,
    scholarshipConfirmed: true,
    scholarshipNote: fullConfirmed.scholarshipNote,
    lineItems: [...fullConfirmed.lineItems, ...buildEduExpressServiceLineItems(chinaPkg, 'OPTION_A_DOCS')],
    scholarshipTiers: [
      {
        category: 'CSC Full Award',
        tuitionCoverage: '100% Tuition Waiver',
        dormCoverage: 'Free Dormitory',
        insuranceCoverage: 'Covered',
        stipend: 'CNY 2,500 / Month',
        netFirstYearUniversityCost: 830,
        currency: 'CNY',
        renewalCondition: 'Annual CSC academic & conduct review; pass all compulsory courses with >= 85% attendance.',
      },
    ],
    requiredDocuments: ['Passport', 'HSC Certificate', 'CSCA Score Report', 'Physical Exam Form'],
    counselorName: 'Shamoyla Narmin',
  });
  const doc = await PDFDocument.load(pdfBytes);
  assert.equal(doc.getPageCount(), 2);
});

test('sanitizePdfText strips ugly ASCII (TM) and normalizes cscmaster.com -> cscamaster.com, and CSCA default includes CSCA Master Pro data', () => {
  assert.equal(sanitizePdfText('ClearCost™ Written Schedule'), 'ClearCost Written Schedule');
  assert.equal(sanitizePdfText('Practice on cscmaster.com'), 'Practice on cscamaster.com');
  assert.ok(blueprintSharedMod.DEFAULT_CHINA_CSCA_REQUIREMENT.includes('cscamaster.com'));
  assert.ok(blueprintSharedMod.DEFAULT_CHINA_CSCA_REQUIREMENT.includes('155 mock papers'));
  assert.ok(blueprintSharedMod.DEFAULT_CHINA_CSCA_REQUIREMENT.includes('21 official 2025-2026 past papers'));
  assert.ok(blueprintSharedMod.DEFAULT_CHINA_CSCA_REQUIREMENT.includes('2,867 drills'));
  assert.ok(blueprintSharedMod.DEFAULT_CHINA_CSCA_REQUIREMENT.includes('CNY 450'));
  assert.ok(blueprintSharedMod.DEFAULT_CHINA_CSCA_REQUIREMENT.includes('CNY 700'));
});
