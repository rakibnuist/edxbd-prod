import { isMetaMarchCampaignAttribution, normalizeMarchPhoneInput } from './march-campaign-enquiry';

export const mbbsAcademicLevels = [
  'HSC Science completed (2025 / 2026)',
  'HSC Science completed (2024 or earlier)',
  'A-Level Science (Biology, Chemistry, Physics)',
  'HSC / A-Level Science Candidate',
  'Parent / Guardian applying for child',
] as const;

export const mbbsBiologyGrades = [
  'A+ (GP 5.00)',
  'A (GP 4.00)',
  'A- (GP 3.50)',
  'A-Level Biology (A* / A / B / C)',
  'Below 3.50 / Not sure yet',
] as const;

export const mbbsEnglishReadiness = [
  'IELTS 6.0+ / Duolingo 100+ / TOEFL 80+',
  'English Medium / English Version (MOI)',
  'Planning to sit IELTS / Duolingo + CSCA',
  'Need guidance on English & CSCA prep',
] as const;

export const mbbsBudgetTiers = [
  'Budget MOE-45 Tier (CNY 24,000–26,000/yr tuition)',
  'Flagship Provincial & 211 Tier (CNY 30,000–35,000/yr)',
  'Scholarship-Focused MOE-45 Options',
  'Compare all verified MOE-45 universities',
] as const;

export const mbbsCounselingModes = [
  'WhatsApp / Phone Call (Online)',
  'Dhanmondi Office Consultation (In-Person)',
] as const;

export type MbbsEnquiryFields = {
  academicLevel: string;
  gpaResult: string;
  biologyGrade: string;
  englishStatus: string;
  budgetTier: string;
  counselingMode: string;
  name: string;
  phone: string;
  email: string;
  consent: boolean;
  companyWebsite: string;
};

export type MbbsEnquiryErrors = Partial<Record<keyof MbbsEnquiryFields, string>>;

export const emptyMbbsEnquiry: MbbsEnquiryFields = {
  academicLevel: '',
  gpaResult: '',
  biologyGrade: '',
  englishStatus: '',
  budgetTier: '',
  counselingMode: 'WhatsApp / Phone Call (Online)',
  name: '',
  phone: '',
  email: '',
  consent: false,
  companyWebsite: '',
};

export function normalizeMbbsPhoneInput(raw: string): string {
  return normalizeMarchPhoneInput(raw);
}

export function hasBmdcBiologyCaution(biologyGrade: string): boolean {
  return biologyGrade === 'Below 3.50 / Not sure yet';
}

export function validateMbbsStep1(fields: MbbsEnquiryFields): MbbsEnquiryErrors {
  const errors: MbbsEnquiryErrors = {};
  if (!mbbsAcademicLevels.includes(fields.academicLevel as (typeof mbbsAcademicLevels)[number])) {
    errors.academicLevel = 'Select your academic background (or Parent / Guardian).';
  }
  if (fields.gpaResult.trim().length < 2) {
    errors.gpaResult = 'Enter your SSC & HSC GPA or A-Level grades (e.g., SSC 5.00, HSC 4.83).';
  }
  if (!mbbsBiologyGrades.includes(fields.biologyGrade as (typeof mbbsBiologyGrades)[number])) {
    errors.biologyGrade = 'Select your HSC / A-Level Biology grade for BMDC RQE screening.';
  }
  if (!mbbsEnglishReadiness.includes(fields.englishStatus as (typeof mbbsEnglishReadiness)[number])) {
    errors.englishStatus = 'Select your current English & CSCA readiness.';
  }
  return errors;
}

export function validateMbbsEnquiry(
  fields: MbbsEnquiryFields,
  options?: { allowEmptyEmail?: boolean },
): MbbsEnquiryErrors {
  const errors: MbbsEnquiryErrors = { ...validateMbbsStep1(fields) };
  if (fields.name.trim().length < 2) {
    errors.name = 'Enter the student or guardian full name.';
  }
  const cleanPhone = normalizeMbbsPhoneInput(fields.phone);
  const digits = cleanPhone.replace(/\D/g, '');
  if (!/^\+?[\d\s().-]+$/.test(cleanPhone) || digits.length < 10 || digits.length > 15) {
    errors.phone = 'Enter a valid Bangladesh phone or WhatsApp number (e.g., 017XXXXXXXX).';
  }
  const trimmedEmail = fields.email.trim();
  if ((!options?.allowEmptyEmail || trimmedEmail.length > 0) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
    errors.email = 'Enter a valid email address, or leave blank if you prefer WhatsApp.';
  }
  if (!fields.consent) {
    errors.consent = 'Please confirm privacy consent so our China medical counseling team can contact you.';
  }
  return errors;
}

export function mbbsEnquiryPayload(
  fields: MbbsEnquiryFields,
  context: {
    university?: string;
    programNote?: string;
    consentTimestamp: string;
    utm: Record<string, string>;
    trackingConsent: boolean;
    eventId: string;
    metaFbc?: string;
    metaFbp?: string;
    metaExternalId?: string;
    metaEventSourceUrl?: string;
  },
) {
  const cleanPhone = normalizeMbbsPhoneInput(fields.phone);
  const cleanEmail = fields.email.trim().toLowerCase();
  const email = cleanEmail || `no-email+${cleanPhone.replace(/\D/g, '')}@leads.eduexpressint.com`;
  const selectedUniversity = context.university?.trim();
  const programLabel = selectedUniversity
    ? `Clinical Medicine (MBBS) — ${selectedUniversity}`
    : 'Clinical Medicine (MBBS) — September 2027';
  const combinedResult = `${fields.gpaResult.trim()} · Biology: ${fields.biologyGrade}`;
  const isPaidMeta = isMetaMarchCampaignAttribution(context);

  return {
    name: fields.name.trim(),
    phone: cleanPhone,
    email,
    country: 'China',
    program: programLabel,
    message: [
      'China MBBS September 2027 Assessment Request.',
      `Qualification: ${fields.academicLevel}.`,
      `Results: ${combinedResult}.`,
      `English & CSCA: ${fields.englishStatus}.`,
      fields.budgetTier && `Preferred Tier: ${fields.budgetTier}.`,
      selectedUniversity && `Shortlisted University: ${selectedUniversity}${context.programNote ? ` (${context.programNote})` : ''}.`,
      `Preferred Counseling Mode: ${fields.counselingMode || 'WhatsApp / Phone Call (Online)'}.`,
      'Requested: MOE-45 university shortlist, BMDC RQE eligibility review, CSCA plan, and written ClearCost Sheet.',
    ]
      .filter(Boolean)
      .join('\n'),
    notes: [
      'Campaign: China MBBS Sep 2027 (English Landing)',
      `Biology: ${fields.biologyGrade}`,
      `Mode: ${fields.counselingMode || 'Online'}`,
      selectedUniversity && `Selected Uni: ${selectedUniversity}`,
    ]
      .filter(Boolean)
      .join(' | '),
    source: isPaidMeta ? 'meta_china_mbbs_2027' : 'china_mbbs_2027_landing',
    leadType: 'campaign_assessment',
    destinationInterest: 'china',
    assessment: {
      academicLevel: fields.academicLevel,
      academicResults: combinedResult,
      subject: 'Clinical Medicine (MBBS)',
      budget: fields.budgetTier || 'Compare all verified MOE-45 universities',
      intake: 'September 2027',
      language: fields.englishStatus,
      careerGoal: 'MBBS in China (MOE-45 & BMDC RQE pathway)',
      preferredCountries: ['china'],
    },
    consent: fields.consent,
    consentTimestamp: context.consentTimestamp,
    consentPolicyVersion: '2026-10-11',
    landingPage: '/china-mbbs-2027-intake',
    utm: context.utm,
    trackingConsent: context.trackingConsent,
    metaEventId: context.eventId,
    companyWebsite: fields.companyWebsite,
    ...(context.metaFbc ? { metaFbc: context.metaFbc } : {}),
    ...(context.metaFbp ? { metaFbp: context.metaFbp } : {}),
    ...(context.metaExternalId ? { metaExternalId: context.metaExternalId } : {}),
    ...(context.metaEventSourceUrl ? { metaEventSourceUrl: context.metaEventSourceUrl } : {}),
  };
}
