import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

// Resolve extensionless TypeScript relative imports inside src/ when running directly under Node 24
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (
      (specifier.startsWith('./') || specifier.startsWith('../')) &&
      context.parentURL?.startsWith('file://') &&
      !path.extname(specifier)
    ) {
      const parentDir = path.dirname(fileURLToPath(context.parentURL));
      const candidateTs = path.resolve(parentDir, `${specifier}.ts`);
      if (fs.existsSync(candidateTs)) {
        return { url: pathToFileURL(candidateTs).href, shortCircuit: true };
      }
    }
    return nextResolve(specifier, context);
  },
});

const {
  formatBdt,
  formatBdtNumber,
  getDefaultCommercialScheduleForCountry,
  getDefaultDestinationPricing,
  parseAgencyCommercialSchedule,
  parseDestinationPricingConfig,
} = await import('../src/lib/b2b-portal/commercial-schedule.ts');

const {
  buildSignedAgreementPdf,
  MOU_LEGAL_CLAUSES,
  signAgreementDownloadToken,
  verifyAgreementDownloadToken,
} = await import('../src/lib/b2b-portal/agreement-pdf.ts');

const {
  formatCommissionAmount,
  formatCommissionShareRange,
  commissionToUsd,
} = await import('../src/lib/b2b-portal/currency.ts');

const { buildLiveScheduleAPdf } = await import('../src/lib/b2b-portal/schedule-a-pdf.ts');
const { buildCertificateOfAgentshipPdf } = await import('../src/lib/b2b-portal/certificate-pdf.ts');

test('BDT formatting uses Bangladesh comma grouping cleanly', () => {
  assert.equal(formatBdtNumber(50000), '50,000');
  assert.equal(formatBdtNumber(60000), '60,000');
  assert.equal(formatBdtNumber(100000), '1,00,000');
  assert.equal(formatBdt(100000), '1,00,000 BDT');
  assert.equal(formatBdt(50000), '50,000 BDT');
});

test('Bangladesh agency commercial schedule matches approved B2B rates', () => {
  const bd = getDefaultCommercialScheduleForCountry('Bangladesh');
  assert.equal(bd.profile, 'BANGLADESH_BDT');
  assert.equal(bd.chinaJw202Bdt, 50000);
  assert.equal(bd.chinaFullPackageBdt, 100000);
  assert.equal(bd.chinaIncludesAppFeesCount, 1);
  assert.equal(bd.commissionShareMinPct, 30);
  assert.equal(bd.commissionShareMaxPct, 70);
  assert.equal(bd.otherCountriesB2cBdt, 100000);
  assert.equal(bd.otherCountriesPartnerBdt, 60000);
  assert.equal(bd.cancellationPreAdmissionBdt, 20000);
  assert.equal(bd.cancellationJw202Bdt, 30000);
  assert.equal(bd.cancellationVisaBdt, 50000);
  assert.equal(bd.portalGovernanceEnabled, true);

  const intl = getDefaultCommercialScheduleForCountry('Pakistan');
  assert.equal(intl.profile, 'INTERNATIONAL_USD');
  assert.equal(intl.chinaStandardUsd, 350);
  assert.equal(intl.commissionShareMinPct, 30);
  assert.equal(intl.commissionShareMaxPct, 70);
});

test('Custom agency commercial schedule overrides merge safely', () => {
  const merged = parseAgencyCommercialSchedule(
    JSON.stringify({
      chinaJw202Bdt: 45000,
      commissionShareMinPct: 40,
      commissionShareMaxPct: 65,
      customNote: 'Chittagong gold partner tier rate',
    }),
    'Bangladesh',
  );
  assert.equal(merged.chinaJw202Bdt, 45000);
  assert.equal(merged.chinaFullPackageBdt, 100000);
  assert.equal(merged.commissionShareMinPct, 40);
  assert.equal(merged.commissionShareMaxPct, 65);
  assert.equal(merged.customNote, 'Chittagong gold partner tier rate');
});

test('Country-wise pricing defaults and visibility flags work per destination', () => {
  const china = getDefaultDestinationPricing('china');
  assert.equal(china.showServiceCharge, true);
  assert.equal(china.showCommission, false);
  assert.equal(china.bdJw202Bdt, 50000);
  assert.equal(china.bdFullPackageBdt, 100000);
  assert.equal(china.includesAppFeesCount, 1);

  const malaysia = getDefaultDestinationPricing('malaysia');
  assert.equal(malaysia.showServiceCharge, false);
  assert.equal(malaysia.showCommission, true);
  assert.equal(malaysia.commissionShareMinPct, 30);
  assert.equal(malaysia.commissionShareMaxPct, 70);

  const greece = getDefaultDestinationPricing('greece');
  assert.equal(greece.showServiceCharge, false);
  assert.equal(greece.showCommission, true);
  assert.equal(greece.bdServiceFeeBdt, 0);
  assert.equal(greece.commissionShareMinPct, 70);
  assert.equal(greece.commissionShareMaxPct, 70);
  assert.equal(formatCommissionAmount(1050, 'FIXED_EUR'), '€1,050 EUR');
  assert.equal(formatCommissionAmount(700, 'FIXED_EUR'), '€700 EUR');
  assert.equal(formatCommissionAmount(1050, 'FIXED_USD'), '$1,050 USD');
  assert.equal(commissionToUsd(1050, 'FIXED_USD', 0.92), 1050);
  assert.equal(commissionToUsd(700, 'FIXED_EUR', 0.92), 761);

  const cyprus = getDefaultDestinationPricing('cyprus');
  assert.equal(cyprus.showServiceCharge, false);
  assert.equal(cyprus.showCommission, true);
  assert.equal(cyprus.bdServiceFeeBdt, 0);
  assert.equal(cyprus.commissionShareMinPct, 70);
  assert.equal(cyprus.commissionShareMaxPct, 70);
  assert.equal(formatCommissionAmount(1400, 'FIXED_EUR'), '€1,400 EUR');
  assert.equal(formatCommissionAmount(1050, 'FIXED_EUR'), '€1,050 EUR');
  assert.equal(formatCommissionAmount(1295, 'FIXED_EUR'), '€1,295 EUR');
  assert.equal(formatCommissionShareRange(70, 70), '$800–$1,800 USD/student');
  assert.equal(formatCommissionShareRange(30, 70), '$800–$1,800 USD/student');
  assert.equal(commissionToUsd(1400, 'FIXED_EUR', 0.92), 1522);

  // Verify NO destination default exposes legacy 30%-70% or percentage share text
  for (const slug of ['china', 'malaysia', 'cyprus', 'north-cyprus', 'greece', 'united-kingdom', 'hungary']) {
    const cfg = getDefaultDestinationPricing(slug);
    const joined = `${cfg.commissionLabel} ${cfg.usdSummary} ${cfg.partnerNotes}`;
    assert.ok(!/30%\s*[–-]\s*70%|commission share|partner share/i.test(joined), `Unexpected share wording in ${slug}: ${joined}`);
  }
  assert.ok(malaysia.commissionLabel.includes('$800–$1,800 USD/student'));
  assert.ok(greece.commissionLabel.includes('$800–$1,800 USD/student'));
  assert.ok(cyprus.commissionLabel.includes('$800–$1,800 USD/student'));

  const uk = getDefaultDestinationPricing('united-kingdom');
  assert.equal(uk.showServiceCharge, true);
  assert.equal(uk.showCommission, true);
  assert.equal(uk.bdServiceFeeBdt, 60000);

  const hungary = getDefaultDestinationPricing('hungary');
  assert.equal(hungary.showServiceCharge, true);
  assert.equal(hungary.showCommission, false);
  assert.equal(hungary.bdServiceFeeBdt, 60000);
  assert.equal(hungary.b2cReferenceBdt, 100000);

  const overridden = parseDestinationPricingConfig('hungary', JSON.stringify({ bdServiceFeeBdt: 55000 }), {
    showServiceCharge: true,
    showCommission: true,
  });
  assert.equal(overridden.showCommission, true);
  assert.equal(overridden.bdServiceFeeBdt, 55000);
});

test('17-section MOU PDF builds cleanly for embedded Schedule A and Live Portal Annex modes', async () => {
  assert.ok(MOU_LEGAL_CLAUSES.length >= 6);

  const bdBytes = await buildSignedAgreementPdf({
    agreementNo: 'AGR-2027-0991',
    version: '2027.2',
    legalName: 'SIG Overseas Chittagong',
    partnerDescription: 'A Sister Concern of Well Group',
    ownerName: 'Md. Example Director',
    contactName: 'Md. Example Director',
    contactEmail: 'partner@sigoverseas.example',
    contactPhone: '+8801711000000',
    country: 'Bangladesh',
    address: 'GEC Circle, Chattogram, Bangladesh',
    recruitmentCountries: 'China, Malaysia, Europe',
    territorialScope: 'Non-Exclusive Academic Recruitment',
    annualGoal: 40,
    tradeLicenseNumber: 'TRAD/CCC/12345',
    bankSnapshot: 'LOCAL_BANK · SIG Overseas · City Bank (1234567890)',
    serviceTrack: 'Bangladesh Partner Desk',
    selectedPackage: 'FLEXIBLE_PER_STUDENT',
    includeCommercialSchedule: true,
    signedByName: 'Md. Example Director',
    signatoryTitle: 'Managing Director',
    signedAt: new Date('2027-01-02T06:00:00Z'),
    signedIp: '103.10.20.30',
    status: 'APPROVED',
    approvedByName: 'Abdullah Al Rakib',
    approvedAt: new Date('2027-01-02T08:00:00Z'),
  });

  const bdHeader = Buffer.from(bdBytes.slice(0, 5)).toString('ascii');
  assert.equal(bdHeader, '%PDF-');
  assert.ok(bdBytes.length > 6000, `Expected multi-page institutional MOU PDF, got ${bdBytes.length} bytes`);

  const livePortalAnnexBytes = await buildSignedAgreementPdf({
    agreementNo: 'AGR-2027-0992',
    version: '2027.2',
    legalName: 'Global Edu Links',
    ownerName: 'Jane Partner',
    contactName: 'Jane Partner',
    country: 'Pakistan',
    address: 'Lahore, Pakistan',
    recruitmentCountries: 'China, Cyprus, Malaysia',
    bankSnapshot: 'SWIFT · Global Edu Links',
    includeCommercialSchedule: false,
    status: 'SENT',
  });

  assert.equal(Buffer.from(livePortalAnnexBytes.slice(0, 5)).toString('ascii'), '%PDF-');
  assert.ok(livePortalAnnexBytes.length > 4000);

  const token = signAgreementDownloadToken('AGR-2027-0991');
  assert.equal(verifyAgreementDownloadToken('AGR-2027-0991', token), true);
  assert.equal(verifyAgreementDownloadToken('AGR-2027-0992', token), false);
});

test('Dedicated /portal/login route and /api/catalog endpoint are properly wired', () => {
  const nextConfig = fs.readFileSync(path.join(process.cwd(), 'next.config.ts'), 'utf8');
  assert.ok(
    !nextConfig.includes("source: '/portal/login'"),
    'next.config.ts must not redirect /portal/login away to /login',
  );

  const portalLoginPath = path.join(process.cwd(), 'src/app/portal/login/page.tsx');
  assert.ok(fs.existsSync(portalLoginPath), 'src/app/portal/login/page.tsx must exist');
  const portalLoginSrc = fs.readFileSync(portalLoginPath, 'utf8');
  assert.ok(portalLoginSrc.includes('/api/portal/auth/login'));

  const staffAuthRoute = fs.readFileSync(
    path.join(process.cwd(), 'src/app/api/auth/login/route.ts'),
    'utf8',
  );
  assert.ok(staffAuthRoute.includes('/portal/login'));

  const catalogRoute = path.join(process.cwd(), 'src/app/api/catalog/route.ts');
  assert.ok(fs.existsSync(catalogRoute), 'src/app/api/catalog/route.ts must exist');
});

test('Live Schedule A Rate Card PDF and Certificate of Agentship PDF build cleanly', async () => {
  const schedule = getDefaultCommercialScheduleForCountry('Bangladesh');
  const rateCardBytes = await buildLiveScheduleAPdf({
    agencyName: 'Higher Study Guideline',
    agencyCode: 'EE-BD-102',
    agencyCountry: 'Bangladesh',
    agencyTier: 'GOLD',
    schedule,
    destinations: [
      {
        slug: 'china',
        name: 'China',
        currencyCode: 'CNY',
        showServiceCharge: true,
        showCommission: false,
        uniCount: 354,
        pricing: getDefaultDestinationPricing('china'),
      },
      {
        slug: 'malaysia',
        name: 'Malaysia',
        currencyCode: 'MYR',
        showServiceCharge: false,
        showCommission: true,
        uniCount: 60,
        pricing: getDefaultDestinationPricing('malaysia'),
      },
    ],
  });
  assert.equal(Buffer.from(rateCardBytes.slice(0, 5)).toString('ascii'), '%PDF-');
  assert.ok(rateCardBytes.length > 5000);

  const certBytes = await buildCertificateOfAgentshipPdf({
    certificateCode: 'EE-CERT-2027-DEMO99',
    certificateTitle: 'Certificate of Agentship',
    agencyLegalName: 'Higher Study Guideline',
    agencyCode: 'EE-BD-102',
    city: 'Dhaka',
    country: 'Bangladesh',
    authorizedDestinations: 'China, Malaysia, UK & Europe',
    partnerTier: 'GOLD',
    validFrom: new Date('2027-01-02T00:00:00Z'),
    validUntil: new Date('2028-01-02T00:00:00Z'),
    status: 'ACTIVE',
    customNote: 'Recognized for ethical student counseling & ClearCost transparency.',
  });
  assert.equal(Buffer.from(certBytes.slice(0, 5)).toString('ascii'), '%PDF-');
  assert.ok(certBytes.length > 10000);
});
