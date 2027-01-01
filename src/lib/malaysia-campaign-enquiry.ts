import { isMetaMarchCampaignAttribution, normalizeMarchPhoneInput } from './march-campaign-enquiry';

export const malaysiaAcademicLevels = [
  'HSC / A-Level completed (2025 / 2026)',
  'HSC / A-Level completed (2024 or earlier)',
  'O-Level / SSC completed (Foundation / Diploma)',
  'Bachelor’s completed (for Master’s / MBA)',
  'Parent / Guardian applying for child',
] as const;

export const malaysiaTargetDegrees = [
  'Bachelor’s Degree (3–4 Yrs)',
  'UK / Australian Dual Degree',
  'Foundation / Diploma (After O-Level / SSC)',
  'Master’s / MBA (1–2 Yrs)',
  'MBBS / Pharmacy / Healthcare',
] as const;

export const malaysiaEnglishReadiness = [
  'IELTS 5.5–6.5+ / PTE / TOEFL',
  'English Medium (O/A-Level) / MOI Letter',
  'No IELTS yet — need MOI or Campus ELP check',
  'Planning to sit IELTS before intake',
] as const;

export const malaysiaBudgetTiers = [
  'Public & Value MQA Tier (MYR 12,000–22,000/yr)',
  'Premier Private & UK/AU Dual Tier (MYR 22,000–36,000/yr)',
  'Top Private & Dual-Degree / International Campuses (MYR 28,000–45,000/yr)',
  'Compare best-fit MQA universities & scholarships',
] as const;

export const malaysiaCounselingModes = [
  'WhatsApp / Phone Call (Online)',
  'Dhanmondi Office Consultation (In-Person)',
] as const;

export type MalaysiaEnquiryFields = {
  academicLevel: string;
  targetDegree: string;
  gpaResult: string;
  englishStatus: string;
  budgetTier: string;
  counselingMode: string;
  name: string;
  phone: string;
  email: string;
  consent: boolean;
  companyWebsite: string;
};

export type MalaysiaEnquiryErrors = Partial<Record<keyof MalaysiaEnquiryFields, string>>;

export const emptyMalaysiaEnquiry: MalaysiaEnquiryFields = {
  academicLevel: '',
  targetDegree: '',
  gpaResult: '',
  englishStatus: '',
  budgetTier: '',
  counselingMode: 'WhatsApp / Phone Call (Online)',
  name: '',
  phone: '',
  email: '',
  consent: false,
  companyWebsite: '',
};

export function normalizeMalaysiaPhoneInput(raw: string): string {
  return normalizeMarchPhoneInput(raw);
}

export function validateMalaysiaStep1(fields: MalaysiaEnquiryFields): MalaysiaEnquiryErrors {
  const errors: MalaysiaEnquiryErrors = {};
  if (!malaysiaAcademicLevels.includes(fields.academicLevel as (typeof malaysiaAcademicLevels)[number])) {
    errors.academicLevel = 'Select your academic background (or Parent / Guardian).';
  }
  if (!malaysiaTargetDegrees.includes(fields.targetDegree as (typeof malaysiaTargetDegrees)[number])) {
    errors.targetDegree = 'Select your target degree or pathway in Malaysia.';
  }
  if (fields.gpaResult.trim().length < 2) {
    errors.gpaResult = 'Enter your GPA, O/A-Level grades, or CGPA (e.g., HSC 4.50 or 5 O-Levels).';
  }
  if (!malaysiaEnglishReadiness.includes(fields.englishStatus as (typeof malaysiaEnglishReadiness)[number])) {
    errors.englishStatus = 'Select your current English / IELTS / MOI status.';
  }
  return errors;
}

export function validateMalaysiaEnquiry(
  fields: MalaysiaEnquiryFields,
  options?: { allowEmptyEmail?: boolean },
): MalaysiaEnquiryErrors {
  const errors: MalaysiaEnquiryErrors = { ...validateMalaysiaStep1(fields) };
  if (fields.name.trim().length < 2) {
    errors.name = 'Enter the student or guardian full name.';
  }
  const cleanPhone = normalizeMalaysiaPhoneInput(fields.phone);
  const digits = cleanPhone.replace(/\D/g, '');
  if (!/^\+?[\d\s().-]+$/.test(cleanPhone) || digits.length < 10 || digits.length > 15) {
    errors.phone = 'Enter a valid Bangladesh phone or WhatsApp number (e.g., 017XXXXXXXX).';
  }
  const trimmedEmail = fields.email.trim();
  if ((!options?.allowEmptyEmail || trimmedEmail.length > 0) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
    errors.email = 'Enter a valid email address, or leave blank if you prefer WhatsApp.';
  }
  if (!fields.consent) {
    errors.consent = 'Please confirm privacy consent so our Malaysia admissions team can contact you.';
  }
  return errors;
}

export function malaysiaEnquiryPayload(
  fields: MalaysiaEnquiryFields,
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
  const cleanPhone = normalizeMalaysiaPhoneInput(fields.phone);
  const cleanEmail = fields.email.trim().toLowerCase();
  const email = cleanEmail || `no-email+${cleanPhone.replace(/\D/g, '')}@leads.eduexpressint.com`;
  const selectedUniversity = context.university?.trim();
  const programLabel = selectedUniversity
    ? `${fields.targetDegree || 'Study in Malaysia'} — ${selectedUniversity}`
    : `${fields.targetDegree || 'Study in Malaysia'} — 2027 Intake`;
  const isPaidMeta = isMetaMarchCampaignAttribution(context);

  return {
    name: fields.name.trim(),
    phone: cleanPhone,
    email,
    country: 'Malaysia',
    program: programLabel,
    message: [
      'Study in Malaysia 2027 Assessment Request (BDT 0 Consultancy).',
      `Qualification: ${fields.academicLevel}.`,
      `Target Degree: ${fields.targetDegree}.`,
      `Results: ${fields.gpaResult.trim()}.`,
      `English / MOI: ${fields.englishStatus}.`,
      fields.budgetTier && `Preferred Tier: ${fields.budgetTier}.`,
      selectedUniversity &&
        `Shortlisted University: ${selectedUniversity}${context.programNote ? ` (${context.programNote})` : ''}.`,
      `Preferred Counseling Mode: ${fields.counselingMode || 'WhatsApp / Phone Call (Online)'}.`,
      'Requested: MQA university shortlist, itemized RM + BDT ClearCost Sheet, scholarship check, and EMGS eVAL roadmap.',
    ]
      .filter(Boolean)
      .join('\n'),
    notes: [
      'Campaign: Malaysia 2027 (English Landing · BDT 0 Consultancy)',
      `Target: ${fields.targetDegree}`,
      `Mode: ${fields.counselingMode || 'Online'}`,
      selectedUniversity && `Selected Uni: ${selectedUniversity}`,
    ]
      .filter(Boolean)
      .join(' | '),
    source: isPaidMeta ? 'meta_malaysia_2027' : 'malaysia_2027_landing',
    leadType: 'campaign_assessment',
    destinationInterest: 'malaysia',
    assessment: {
      academicLevel: fields.academicLevel,
      academicResults: fields.gpaResult.trim(),
      subject: fields.targetDegree || 'Malaysia MQA Degree',
      budget: fields.budgetTier || 'Compare best-fit MQA universities & scholarships',
      intake: '2027 Intake (Feb/Mar · May/Jun · Sep/Oct)',
      language: fields.englishStatus,
      careerGoal: `Study in Malaysia — ${fields.targetDegree || 'MQA Accredited Pathway'}`,
      preferredCountries: ['malaysia'],
    },
    consent: fields.consent,
    consentTimestamp: context.consentTimestamp,
    consentPolicyVersion: '2026-10-11',
    landingPage: '/malaysia-2027-intake',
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
