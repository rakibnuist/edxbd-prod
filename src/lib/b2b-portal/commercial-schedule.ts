export const EDUEXPRESS_B2B_LAUNCH_DESTINATIONS: readonly string[] = [
  'China',
  'Malaysia',
  'Cyprus',
  'North Cyprus',
  'Greece',
] as const;

export const EDUEXPRESS_CORE_DESTINATIONS: readonly string[] = [
  'China',
  'Malaysia',
  'Cyprus',
  'Greece',
  'United Kingdom',
  'Hungary',
  'Finland',
  'South Korea',
  'Malta',
  'Georgia',
  'Croatia',
  'Thailand',
] as const;

export const EDUEXPRESS_ALL_B2B_DESTINATIONS: readonly string[] = [
  'China',
  'Malaysia',
  'Cyprus',
  'North Cyprus',
  'Greece',
  'United Kingdom',
  'Hungary',
  'Finland',
  'South Korea',
  'Malta',
  'Georgia',
  'Croatia',
  'Thailand',
] as const;

export const DEFAULT_ALL_DESTINATIONS_LABEL = EDUEXPRESS_B2B_LAUNCH_DESTINATIONS.join(', ');

export function formatDestinationsList(countries: string[]): string {
  const unique = Array.from(new Set(countries.map((c) => c.trim()).filter(Boolean)));
  return unique.join(', ');
}

export function parseDestinationsList(raw?: string | null): string[] {
  if (!raw || !raw.trim()) return [...EDUEXPRESS_B2B_LAUNCH_DESTINATIONS];
  const parts = raw
    .split(/[,;&]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const matched: string[] = [];
  for (const part of parts) {
    const low = part.toLowerCase();
    if (low === 'uk' || low === 'united kingdom') matched.push('United Kingdom');
    else if (low === 'europe') {
      matched.push('United Kingdom', 'Hungary', 'Finland', 'Cyprus', 'Malta', 'Georgia', 'Greece', 'Croatia');
    } else {
      const canonical = EDUEXPRESS_ALL_B2B_DESTINATIONS.find((c) => c.toLowerCase() === low);
      matched.push(canonical ?? part);
    }
  }
  return Array.from(new Set(matched));
}

export type CommercialProfile = 'BANGLADESH_BDT' | 'INTERNATIONAL_USD';

export type SelectedChinaPackage =
  | 'FLEXIBLE_PER_STUDENT'
  | 'JW202_PACKAGE'
  | 'FULL_PACKAGE'
  | 'LIVE_PORTAL_ANNEX';

export interface AgencyCommercialSchedule {
  profile: CommercialProfile;
  // Bangladesh Agency China Packages (BDT)
  chinaJw202Bdt: number;
  chinaFullPackageBdt: number;
  chinaIncludesAppFeesCount: number;
  // Commission-Based Countries (e.g., Malaysia, Cyprus, North Cyprus, Greece, eligible UK/EU universities)
  commissionShareMinPct: number;
  commissionShareMaxPct: number;
  commissionNegotiableNote: string;
  // Other Service-Charge Countries (where B2C is 1,00,000 BDT -> B2B offer is 60,000 BDT)
  otherCountriesB2cBdt: number;
  otherCountriesPartnerBdt: number;
  otherCountriesNote: string;
  // International USD wholesale baseline (for non-BD agencies)
  chinaStandardUsd: number;
  chinaSilverUsd: number;
  chinaGoldUsd: number;
  // Voluntary Withdrawal / Cancellation Penalties (MOU Section 7.4)
  cancellationPreAdmissionBdt: number;
  cancellationJw202Bdt: number;
  cancellationVisaBdt: number;
  // Governance
  portalGovernanceEnabled: boolean;
  effectiveLabel: string;
  customNote: string;
}

export interface DestinationPricingConfig {
  showServiceCharge: boolean;
  showCommission: boolean;
  // Bangladesh B2B rates (BDT)
  bdJw202Bdt: number | null;
  bdFullPackageBdt: number | null;
  bdServiceFeeBdt: number | null;
  b2cReferenceBdt: number | null;
  includesAppFeesCount: number | null;
  serviceChargeLabel: string;
  serviceChargeTrigger: string;
  // Commission sharing
  commissionShareMinPct: number | null;
  commissionShareMaxPct: number | null;
  commissionLabel: string;
  commissionTrigger: string;
  // International / additional partner notes
  usdSummary: string;
  partnerNotes: string;
}

/**
 * Formats numbers using Bangladesh/South-Asian comma grouping (e.g. 50000 -> 50,000; 100000 -> 1,00,000).
 */
export function formatBdtNumber(amount: number): string {
  const rounded = Math.round(amount);
  const negative = rounded < 0;
  const digits = String(Math.abs(rounded));
  if (digits.length <= 3) return `${negative ? '-' : ''}${digits}`;
  const lastThree = digits.slice(-3);
  const rest = digits.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${negative ? '-' : ''}${rest},${lastThree}`;
}

export function formatBdt(amount: number): string {
  return `${formatBdtNumber(amount)} BDT`;
}

export function isBangladeshCountry(country?: string | null): boolean {
  const norm = (country || '').trim().toLowerCase();
  if (!norm) return true; // Default to Bangladesh agency schedule when blank
  return norm === 'bd' || norm.includes('bangladesh') || norm.includes('dhaka') || norm.includes('chittagong') || norm.includes('chattogram') || norm.includes('sylhet');
}

export const PARTNER_COMMISSION_BAND = '$800–$1,800 USD/student';

const LEGACY_SHARE_PATTERN = /30%\s*[–-]\s*70%|70%\s*partner\s*(?:commission\s*)?share|commission\s+share|commission\s+split|partner\s+share/i;

function sanitizeCommercialText(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (!trimmed || LEGACY_SHARE_PATTERN.test(trimmed)) return fallback;
  return trimmed;
}

export function getDefaultCommercialSchedule(
  profile: CommercialProfile = 'BANGLADESH_BDT',
): AgencyCommercialSchedule {
  return {
    profile,
    chinaJw202Bdt: 50_000,
    chinaFullPackageBdt: 100_000,
    chinaIncludesAppFeesCount: 1,
    commissionShareMinPct: 30,
    commissionShareMaxPct: 70,
    commissionNegotiableNote:
      '$800–$1,800 USD/student partner commission depending on destination, university, and program (exact payout confirmed in Live Schedule A).',
    otherCountriesB2cBdt: 100_000,
    otherCountriesPartnerBdt: 60_000,
    otherCountriesNote:
      'For non-commissionable countries where standard retail service charge is 1,00,000 BDT, approved Bangladeshi B2B partners receive a discounted partner rate of 60,000 BDT.',
    chinaStandardUsd: 350,
    chinaSilverUsd: 300,
    chinaGoldUsd: 250,
    cancellationPreAdmissionBdt: 20_000,
    cancellationJw202Bdt: 30_000,
    cancellationVisaBdt: 50_000,
    portalGovernanceEnabled: true,
    effectiveLabel: '2026–2027 Intakes',
    customNote: '',
  };
}

export function getDefaultCommercialScheduleForCountry(
  country?: string | null,
): AgencyCommercialSchedule {
  return getDefaultCommercialSchedule(
    isBangladeshCountry(country) ? 'BANGLADESH_BDT' : 'INTERNATIONAL_USD',
  );
}

function asPositiveInt(val: unknown, fallback: number): number {
  const n = typeof val === 'number' ? val : Number(val);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : fallback;
}

function asNullableInt(val: unknown, fallback: number | null): number | null {
  if (val === null || val === '') return null;
  if (val === undefined) return fallback;
  const n = typeof val === 'number' ? val : Number(val);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : fallback;
}

export function parseAgencyCommercialSchedule(
  rawJson: string | null | undefined,
  country?: string | null,
): AgencyCommercialSchedule {
  const defaults = getDefaultCommercialScheduleForCountry(country);
  if (!rawJson) return defaults;
  try {
    const parsed = JSON.parse(rawJson) as Partial<AgencyCommercialSchedule>;
    if (!parsed || typeof parsed !== 'object') return defaults;
    return {
      profile:
        parsed.profile === 'INTERNATIONAL_USD' || parsed.profile === 'BANGLADESH_BDT'
          ? parsed.profile
          : defaults.profile,
      chinaJw202Bdt: asPositiveInt(parsed.chinaJw202Bdt, defaults.chinaJw202Bdt),
      chinaFullPackageBdt: asPositiveInt(parsed.chinaFullPackageBdt, defaults.chinaFullPackageBdt),
      chinaIncludesAppFeesCount: asPositiveInt(
        parsed.chinaIncludesAppFeesCount,
        defaults.chinaIncludesAppFeesCount,
      ),
      commissionShareMinPct: asPositiveInt(
        parsed.commissionShareMinPct,
        defaults.commissionShareMinPct,
      ),
      commissionShareMaxPct: asPositiveInt(
        parsed.commissionShareMaxPct,
        defaults.commissionShareMaxPct,
      ),
      commissionNegotiableNote: sanitizeCommercialText(
        parsed.commissionNegotiableNote,
        defaults.commissionNegotiableNote,
      ),
      otherCountriesB2cBdt: asPositiveInt(
        parsed.otherCountriesB2cBdt,
        defaults.otherCountriesB2cBdt,
      ),
      otherCountriesPartnerBdt: asPositiveInt(
        parsed.otherCountriesPartnerBdt,
        defaults.otherCountriesPartnerBdt,
      ),
      otherCountriesNote:
        typeof parsed.otherCountriesNote === 'string' && parsed.otherCountriesNote.trim()
          ? parsed.otherCountriesNote.trim()
          : defaults.otherCountriesNote,
      chinaStandardUsd: asPositiveInt(parsed.chinaStandardUsd, defaults.chinaStandardUsd),
      chinaSilverUsd: asPositiveInt(parsed.chinaSilverUsd, defaults.chinaSilverUsd),
      chinaGoldUsd: asPositiveInt(parsed.chinaGoldUsd, defaults.chinaGoldUsd),
      cancellationPreAdmissionBdt: asPositiveInt(
        parsed.cancellationPreAdmissionBdt,
        defaults.cancellationPreAdmissionBdt,
      ),
      cancellationJw202Bdt: asPositiveInt(
        parsed.cancellationJw202Bdt,
        defaults.cancellationJw202Bdt,
      ),
      cancellationVisaBdt: asPositiveInt(
        parsed.cancellationVisaBdt,
        defaults.cancellationVisaBdt,
      ),
      portalGovernanceEnabled:
        typeof parsed.portalGovernanceEnabled === 'boolean'
          ? parsed.portalGovernanceEnabled
          : defaults.portalGovernanceEnabled,
      effectiveLabel:
        typeof parsed.effectiveLabel === 'string' && parsed.effectiveLabel.trim()
          ? parsed.effectiveLabel.trim()
          : defaults.effectiveLabel,
      customNote: typeof parsed.customNote === 'string' ? parsed.customNote.trim() : '',
    };
  } catch {
    return defaults;
  }
}

export function formatSelectedPackageLabel(pkg?: string | null): string {
  switch (pkg) {
    case 'JW202_PACKAGE':
      return 'China JW202 Package (50,000 BDT)';
    case 'FULL_PACKAGE':
      return 'China Full Package (1,00,000 BDT)';
    case 'LIVE_PORTAL_ANNEX':
      return 'Governed by Live Portal Schedule A';
    case 'FLEXIBLE_PER_STUDENT':
    default:
      return 'Flexible Per-Student Selection (JW202 / Full / Commission Track)';
  }
}

export function getDefaultDestinationPricing(slug: string): DestinationPricingConfig {
  const key = slug.trim().toLowerCase();

  if (key === 'china') {
    return {
      showServiceCharge: true,
      showCommission: false,
      bdJw202Bdt: 50_000,
      bdFullPackageBdt: 100_000,
      bdServiceFeeBdt: null,
      b2cReferenceBdt: 200_000,
      includesAppFeesCount: 1,
      serviceChargeLabel:
        'JW202 Package: 50,000 BDT | Full Package: 1,00,000 BDT (Both include 1 university app fee)',
      serviceChargeTrigger:
        'JW202 Package due upon JW202 issuance; Full Package due after Visa approval before air ticket',
      commissionShareMinPct: null,
      commissionShareMaxPct: null,
      commissionLabel: 'Select self-funded programs only (by prior written confirmation)',
      commissionTrigger: 'After verified enrollment',
      usdSummary: 'USD $250–$350 wholesale processing (tier-based for international agencies)',
      partnerNotes:
        'Both Bangladeshi B2B packages include 1 university application fee. Additional university applications, official seat deposits, and university hostel/insurance remain separate pass-through items.',
    };
  }

  if (key === 'malaysia') {
    return {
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
      partnerNotes:
        'Student self-pays direct university fees, EMGS/eVAL, medical, SEV, and air ticket. Partner commission ($800–$1,800 USD/student) confirmed per university in Partner Portal.',
    };
  }

  if (key === 'cyprus') {
    return {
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
  }

  if (key === 'north-cyprus') {
    return {
      showServiceCharge: false,
      showCommission: true,
      bdJw202Bdt: null,
      bdFullPackageBdt: null,
      bdServiceFeeBdt: 0,
      b2cReferenceBdt: null,
      includesAppFeesCount: null,
      serviceChargeLabel: '0 BDT Service Charge on commissionable university tracks',
      serviceChargeTrigger: 'No B2B service fee',
      commissionShareMinPct: 30,
      commissionShareMaxPct: 70,
      commissionLabel: '$800–$1,800 USD/student',
      commissionTrigger: 'Payable after verified enrollment & full tuition settlement',
      usdSummary: 'YÖDAK · $800–$1,800 USD/student partner commission · Zero B2B desk fee',
      partnerNotes:
        'North Cyprus (TRNC · YÖDAK/YÖK accredited). Separate jurisdiction from EU Republic of Cyprus.',
    };
  }

  if (key === 'greece') {
    return {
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
  }

  if (key === 'uk' || key === 'united-kingdom') {
    return {
      showServiceCharge: true,
      showCommission: true,
      bdJw202Bdt: null,
      bdFullPackageBdt: null,
      bdServiceFeeBdt: 60_000,
      b2cReferenceBdt: 100_000,
      includesAppFeesCount: null,
      serviceChargeLabel: '60,000 BDT B2B Rate (vs 1,00,000 BDT B2C) on non-commissionable tracks',
      serviceChargeTrigger: 'Due upon UK Student Visa approval',
      commissionShareMinPct: 30,
      commissionShareMaxPct: 70,
      commissionLabel: '$800–$1,800 USD/student on partner UK universities',
      commissionTrigger: 'After verified UK university enrollment & CAS tuition settlement',
      usdSummary: 'Hybrid: $800–$1,800 USD/student on partner UK universities; 60,000 BDT on non-commission tracks',
      partnerNotes:
        'Commissionable UK universities carry zero B2B service fee and pay $800–$1,800 USD/student partner commission. Non-commissionable UK institutions use the 60,000 BDT B2B service charge.',
    };
  }

  // Other service-charge destinations (Hungary, Finland, South Korea, Malta, Georgia, Croatia, Thailand, etc.)
  return {
    showServiceCharge: true,
    showCommission: false,
    bdJw202Bdt: null,
    bdFullPackageBdt: null,
    bdServiceFeeBdt: 60_000,
    b2cReferenceBdt: 100_000,
    includesAppFeesCount: null,
    serviceChargeLabel: '60,000 BDT B2B Partner Fee (discounted from 1,00,000 BDT B2C)',
    serviceChargeTrigger: 'Due upon visa approval / written admission milestone',
    commissionShareMinPct: 30,
    commissionShareMaxPct: 70,
    commissionLabel: '$800–$1,800 USD/student (where university offers outbound partner commission)',
    commissionTrigger: 'After verified enrollment & tuition settlement',
    usdSummary: '60,000 BDT partner service charge (vs 1,00,000 BDT B2C) · $800–$1,800 USD/student where applicable',
    partnerNotes:
      'Student self-pays official university application fees, tuition, VFS/embassy fees, insurance, attestation, and air ticket.',
  };
}

export function parseDestinationPricingConfig(
  slug: string,
  rawJson: string | null | undefined,
  flags?: { showServiceCharge?: boolean; showCommission?: boolean },
): DestinationPricingConfig {
  const defaults = getDefaultDestinationPricing(slug);
  let parsed: Partial<DestinationPricingConfig> = {};
  if (rawJson) {
    try {
      const obj = JSON.parse(rawJson);
      if (obj && typeof obj === 'object') parsed = obj as Partial<DestinationPricingConfig>;
    } catch {
      parsed = {};
    }
  }

  return {
    showServiceCharge:
      flags?.showServiceCharge ??
      (typeof parsed.showServiceCharge === 'boolean'
        ? parsed.showServiceCharge
        : defaults.showServiceCharge),
    showCommission:
      flags?.showCommission ??
      (typeof parsed.showCommission === 'boolean'
        ? parsed.showCommission
        : defaults.showCommission),
    bdJw202Bdt: asNullableInt(parsed.bdJw202Bdt, defaults.bdJw202Bdt),
    bdFullPackageBdt: asNullableInt(parsed.bdFullPackageBdt, defaults.bdFullPackageBdt),
    bdServiceFeeBdt: asNullableInt(parsed.bdServiceFeeBdt, defaults.bdServiceFeeBdt),
    b2cReferenceBdt: asNullableInt(parsed.b2cReferenceBdt, defaults.b2cReferenceBdt),
    includesAppFeesCount: asNullableInt(
      parsed.includesAppFeesCount,
      defaults.includesAppFeesCount,
    ),
    serviceChargeLabel:
      typeof parsed.serviceChargeLabel === 'string' && parsed.serviceChargeLabel.trim()
        ? parsed.serviceChargeLabel.trim()
        : defaults.serviceChargeLabel,
    serviceChargeTrigger:
      typeof parsed.serviceChargeTrigger === 'string' && parsed.serviceChargeTrigger.trim()
        ? parsed.serviceChargeTrigger.trim()
        : defaults.serviceChargeTrigger,
    commissionShareMinPct: asNullableInt(
      parsed.commissionShareMinPct,
      defaults.commissionShareMinPct,
    ),
    commissionShareMaxPct: asNullableInt(
      parsed.commissionShareMaxPct,
      defaults.commissionShareMaxPct,
    ),
    commissionLabel: sanitizeCommercialText(parsed.commissionLabel, defaults.commissionLabel),
    commissionTrigger:
      typeof parsed.commissionTrigger === 'string' && parsed.commissionTrigger.trim()
        ? parsed.commissionTrigger.trim()
        : defaults.commissionTrigger,
    usdSummary: sanitizeCommercialText(parsed.usdSummary, defaults.usdSummary),
    partnerNotes: sanitizeCommercialText(parsed.partnerNotes, defaults.partnerNotes),
  };
}
