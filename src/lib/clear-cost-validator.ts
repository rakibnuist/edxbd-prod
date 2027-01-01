import {
  resolveDestinationPackage,
  type ClearCostDormitoryOption,
  type ClearCostLineItem,
  type ClearCostPackageTier,
  type ClearCostScholarshipTier,
} from './clear-cost-policy';
import type { ClearCostBlueprintData } from './clear-cost-blueprint-shared';

export interface ClearCostValidationIssue {
  code: string;
  severity: 'blocker' | 'warning';
  title: string;
  detail: string;
}

export interface ClearCostValidationReport {
  status: 'READY' | 'WARNINGS' | 'BLOCKED';
  readinessScore: number; // 0 - 100
  blockers: ClearCostValidationIssue[];
  warnings: ClearCostValidationIssue[];
  passedChecks: string[];
}

const GUANGDONG_CITIES_RE =
  /guangdong|guangzhou|shenzhen|zhuhai|dongguan|foshan|shantou|zhanjiang|huizhou|zhongshan|jiangmen/i;

export interface ValidateSheetInput {
  universityName: string;
  city?: string | null;
  country: string;
  degreeLevel?: string | null;
  programName?: string | null;
  packageTier?: ClearCostPackageTier;
  lineItems: ClearCostLineItem[];
  dormitoryOptions: ClearCostDormitoryOption[];
  scholarshipTiers: ClearCostScholarshipTier[];
  requiredDocuments: string[];
  noScholarshipConfirmed?: boolean;
  blueprintVerified?: boolean;
  hasBlueprint?: boolean;
}

/**
 * Automated Mistake-Prevention Guardrails run on every ClearCost Blueprint save
 * AND before every Counselor PDF generation / official sheet issuance.
 */
export function validateClearCostSheet(input: ValidateSheetInput): ClearCostValidationReport {
  const blockers: ClearCostValidationIssue[] = [];
  const warnings: ClearCostValidationIssue[] = [];
  const passedChecks: string[] = [];

  const isChina = input.country.toLowerCase().includes('china');
  const expectedPkg = resolveDestinationPackage(input.country);

  // 1. Package tier alignment check
  if (input.packageTier && input.packageTier !== expectedPkg.tier) {
    warnings.push({
      code: 'package_tier_mismatch',
      severity: 'warning',
      title: `Package tier differs from standard ${input.country} tier`,
      detail: `Standard EduExpress policy for ${input.country} is "${expectedPkg.label}" (${expectedPkg.priceLabel}). Confirm override before issuing.`,
    });
  } else {
    passedChecks.push(`Package locked to ${expectedPkg.label} (${expectedPkg.priceLabel})`);
  }

  // 2. Tuition presence check
  const tuitionItem = input.lineItems.find(
    (it) => !it.isDeduction && /tuition/i.test(it.item) && it.bucket === 'host_country_university',
  );
  if (!tuitionItem || tuitionItem.amount === null || tuitionItem.amount <= 0) {
    blockers.push({
      code: 'missing_tuition',
      severity: 'blocker',
      title: 'Missing base Annual Tuition Fee',
      detail: 'Enter the exact annual tuition amount before issuing a written ClearCost Sheet.',
    });
  } else {
    passedChecks.push(`Annual tuition set (${tuitionItem.currency} ${tuitionItem.amount.toLocaleString('en-US')})`);
  }

  // 3. Dormitory lowest-option + 2-Bed / 1-Bed visibility check
  const dormLine = input.lineItems.find(
    (it) => !it.isDeduction && /dorm|housing|accommodation|hostel/i.test(it.item),
  );
  if (isChina) {
    if (!dormLine || dormLine.amount === null) {
      warnings.push({
        code: 'missing_dormitory',
        severity: 'warning',
        title: 'Lowest campus dormitory fee missing',
        detail: 'Add the lowest campus dormitory fee / Year so the base total is accurate.',
      });
    } else {
      passedChecks.push('Calculated on lowest campus dormitory option');
    }

    const pricedRooms = input.dormitoryOptions.filter((d) => d.amount !== null && d.amount > 0);
    const hasTwoOrOneBed = input.dormitoryOptions.some((d) => /2[- ]?bed|twin|double|1[- ]?bed|single/i.test(d.label));
    if (!hasTwoOrOneBed) {
      warnings.push({
        code: 'missing_room_tiers',
        severity: 'warning',
        title: '2-Bed / 1-Bed room options not listed',
        detail: 'Always display 2-Bed and 1-Bed options alongside the lowest calculated room option.',
      });
    } else if (pricedRooms.length < 2) {
      warnings.push({
        code: 'unpriced_room_tiers',
        severity: 'warning',
        title: '2-Bed / 1-Bed room prices still need confirmation',
        detail: 'Add exact / Year amounts for 2-Bed and 1-Bed options in the University Blueprint when available.',
      });
    } else {
      passedChecks.push(`Dormitory tiers complete (${pricedRooms.length} priced room options)`);
    }
  }

  // 4. China: In-China Physical Check (Once Only) MUST be separate from Residence Permit (/ Year)
  if (isChina) {
    const mergedRow = input.lineItems.find(
      (it) => /medical|physical/i.test(it.item) && /residence\s+permit/i.test(it.item),
    );
    if (mergedRow) {
      blockers.push({
        code: 'merged_medical_residence',
        severity: 'blocker',
        title: 'In-China Physical Check is merged with Residence Permit',
        detail: 'Split into two separate rows: "In-China Physical Check (Once Only - 1st Year)" and "Residence Permit / Year".',
      });
    } else {
      const hasMedical = input.lineItems.some((it) => /medical|physical/i.test(it.item) && it.bucket === 'host_country_university');
      const hasResidence = input.lineItems.some((it) => /residence\s+permit/i.test(it.item));
      if (!hasMedical || !hasResidence) {
        warnings.push({
          code: 'missing_china_statutory',
          severity: 'warning',
          title: 'Missing In-China Physical Check or Residence Permit row',
          detail: 'China sheets should separately show In-China Physical Check (Once Only) and Residence Permit / Year.',
        });
      } else {
        passedChecks.push('Physical Check (Once Only) & Residence Permit (/ Year) separated');
      }
    }
  }

  // 5. Guangdong-only Notarization guardrail
  const hasNotarization = input.lineItems.some(
    (it) => /notari[sz]ation|attestation|courier/i.test(it.item) && (it.amount === null || it.amount > 0),
  );
  if (isChina && hasNotarization) {
    const locationText = `${input.universityName} ${input.city || ''}`;
    if (!GUANGDONG_CITIES_RE.test(locationText)) {
      warnings.push({
        code: 'non_guangdong_notarization',
        severity: 'warning',
        title: 'Notarization / Courier included on non-Guangdong university',
        detail: 'Document notarization & courier is only mandatory for select universities (mainly Guangdong Province). Remove unless officially required by this university.',
      });
    }
  } else if (isChina) {
    passedChecks.push('No unnecessary notarization/courier charge added');
  }

  // 6. Enrollment / Tuition Deposit double-counting check
  const hasCreditedDeposit = input.lineItems.some(
    (it) =>
      !it.isDeduction &&
      it.bucket === 'pre_departure_third_party' &&
      /deposit/i.test(it.item) &&
      (it.amount || 0) > 0 &&
      /credit|deduct|tuition/i.test(`${it.item} ${it.notes || ''}`),
  );
  const hasDeductionLine = input.lineItems.some((it) => Boolean(it.isDeduction));
  if (hasCreditedDeposit && !hasDeductionLine) {
    warnings.push({
      code: 'deposit_double_count_risk',
      severity: 'warning',
      title: 'Enrollment deposit may be double-counted with Tuition',
      detail: 'If the pre-visa deposit is credited toward 1st-year tuition, enable "Credited to Tuition" in the Blueprint so Stage 4 deducts it automatically.',
    });
  }

  // 7. Program-aligned Scholarships check (THE EXACT NJIT GAP!)
  if (input.scholarshipTiers.length === 0) {
    if (input.noScholarshipConfirmed) {
      passedChecks.push('Verified Self-Funded Track (no university scholarship confirmed)');
    } else {
      warnings.push({
        code: 'missing_scholarships',
        severity: 'warning',
        title: `No scholarship categories recorded for ${input.universityName}${input.degreeLevel ? ` (${input.degreeLevel})` : ''}`,
        detail: 'Add official Type A / B / C / Government scholarship tiers in ClearCost Studio (or mark "Verified Self-Funded Only") so students are not given incomplete scholarship info.',
      });
    }
  } else {
    const withMath = input.scholarshipTiers.filter((t) => t.netFirstYearUniversityCost !== null);
    const missingRenewal = input.scholarshipTiers.filter((t) => !t.renewalCondition?.trim());
    passedChecks.push(
      `${input.scholarshipTiers.length} scholarship tier${input.scholarshipTiers.length === 1 ? '' : 's'} calculated (${withMath.length} with exact Net Cost)`,
    );
    if (missingRenewal.length > 0) {
      warnings.push({
        code: 'missing_renewal_conditions',
        severity: 'warning',
        title: `${missingRenewal.length} scholarship tier(s) missing Continuation / Renewal Condition`,
        detail: 'Add each university’s exact condition to continue the scholarship from Year 2+ (GPA, class ranking, attendance, or exam pass rules) so families see it clearly on the PDF and website.',
      });
    } else {
      passedChecks.push('Continuation / renewal conditions documented for every scholarship');
    }
  }

  // 8. Required Documents checklist for Page 2
  if (input.requiredDocuments.length === 0) {
    warnings.push({
      code: 'missing_documents',
      severity: 'warning',
      title: 'Page 2 Required Documents checklist is empty',
      detail: 'Add the program-specific Required Documents checklist so Page 2 prints a complete student preparation guide.',
    });
  } else if (input.requiredDocuments.length < 4) {
    warnings.push({
      code: 'sparse_documents',
      severity: 'warning',
      title: `Only ${input.requiredDocuments.length} required document(s) listed`,
      detail: 'Verify that Passport, Transcripts/Certificates, Language proof, Medical & Police Clearance are included.',
    });
  } else {
    passedChecks.push(`Page 2 checklist ready (${input.requiredDocuments.length} required documents)`);
  }

  // 9. Blueprint verification guardrail
  if (input.hasBlueprint && input.blueprintVerified) {
    passedChecks.push('Powered by Admin-Verified ClearCost Blueprint');
  } else if (input.hasBlueprint && !input.blueprintVerified) {
    warnings.push({
      code: 'blueprint_unverified',
      severity: 'warning',
      title: 'University Blueprint is saved as Draft (Needs Review)',
      detail: 'Review all fees & scholarships in ClearCost Studio and click "Save & Mark Verified".',
    });
  } else {
    warnings.push({
      code: 'no_verified_blueprint',
      severity: 'warning',
      title: 'Using unverified catalog data (no ClearCost Blueprint yet)',
      detail: 'Create a Verified ClearCost Blueprint in ClearCost Studio once so every counselor generates this sheet with zero mistakes.',
    });
  }

  const penalty = blockers.length * 30 + warnings.length * 12;
  const readinessScore = Math.max(0, Math.min(100, 100 - penalty));
  const status = blockers.length > 0 ? 'BLOCKED' : warnings.length > 0 ? 'WARNINGS' : 'READY';

  return {
    status,
    readinessScore,
    blockers,
    warnings,
    passedChecks,
  };
}

/**
 * Convenience validator directly for a ClearCostBlueprintData record before saving.
 */
export function validateClearCostBlueprint(
  blueprint: ClearCostBlueprintData,
  compiled: {
    lineItems: ClearCostLineItem[];
    dormitoryOptions: ClearCostDormitoryOption[];
    scholarshipTiers: ClearCostScholarshipTier[];
    requiredDocuments: string[];
  },
): ClearCostValidationReport {
  return validateClearCostSheet({
    universityName: blueprint.universityName,
    city: blueprint.city,
    country: blueprint.country,
    degreeLevel: blueprint.degreeLevel,
    lineItems: compiled.lineItems,
    dormitoryOptions: compiled.dormitoryOptions,
    scholarshipTiers: compiled.scholarshipTiers,
    requiredDocuments: compiled.requiredDocuments,
    noScholarshipConfirmed: blueprint.noScholarshipConfirmed,
    hasBlueprint: true,
    blueprintVerified: blueprint.verificationStatus === 'VERIFIED',
  });
}
