export const B2B_WHATSAPP_DISPLAY = '+86 185 5062 9808';
export const B2B_WHATSAPP_E164 = '+8618550629808';
export const B2B_WHATSAPP_DIGITS = '8618550629808';

export const SITE_CONFIG = {
  brandName: 'EduExpress B2B Partner Desk',
  legalName: 'EduExpress International',
  domain: 'eduexpressint.com',
  portalDomain: 'eduexpressint.com/portal',
  tagline: 'Global Study Abroad Admissions & B2B Partner Network',
  email: 'info@eduexpressint.com',
  whatsappDisplay: B2B_WHATSAPP_DISPLAY,
  whatsappDigits: B2B_WHATSAPP_DIGITS,
  secondaryPhone: '+880 1983-333566',
  established: '2018',
  mandatoryDisclaimer:
    'EduExpress International provides admission and visa-application guidance under written service terms. Final admission, scholarship award, and visa issuance decisions rest solely with the respective universities and official embassy authorities.',
  strictExclusions:
    'EduExpress International operates strictly as an academic higher-education admissions & B2B recruitment network. We do not process work permits, job visas, tourist visas, or employment placement.',
};

export const APPLICATION_STATUSES = [
  { code: 'DRAFT', label: 'Draft', tone: 'slate' },
  { code: 'SUBMITTED', label: 'Submitted', tone: 'blue' },
  { code: 'PRE_SCREENING', label: 'Pre-Screening', tone: 'blue' },
  { code: 'DOCS_REQUIRED', label: 'Docs Required', tone: 'amber' },
  { code: 'SUBMITTED_TO_UNIVERSITY', label: 'At University', tone: 'indigo' },
  { code: 'CONDITIONAL_OFFER', label: 'Conditional Offer', tone: 'teal' },
  { code: 'DEPOSIT_PAID', label: 'Deposit Confirmed', tone: 'teal' },
  { code: 'OFFICIAL_OFFER_JW', label: 'Official Offer & JW201/202', tone: 'emerald' },
  { code: 'VISA_APPROVED', label: 'Visa Approved', tone: 'emerald' },
  { code: 'ENROLLED', label: 'Enrolled', tone: 'emerald' },
  { code: 'REJECTED', label: 'Unsuccessful', tone: 'red' },
  { code: 'WITHDRAWN', label: 'Withdrawn', tone: 'slate' },
] as const;

export const FUNDING_TRACKS = [
  { code: 'SELF_FUNDED', label: 'Self-Funded' },
  { code: 'UNIVERSITY_SCHOLARSHIP', label: 'University Merit Scholarship' },
  { code: 'PROVINCIAL_SCHOLARSHIP', label: 'Provincial / Municipal Scholarship' },
  { code: 'CSC_SCHOLARSHIP', label: 'Chinese Government Scholarship (CSC)' },
] as const;

export const COMMERCIAL_MODELS = {
  NET_SERVICE_FEE: {
    badge: 'Net Service Fee',
    short: 'Application Fee + B2B Processing Fee',
    explanation:
      'Standard model for Chinese public & scholarship tracks: university application fee plus EduExpress wholesale B2B processing fee apply. Partner agencies set their own student counseling margin.',
  },
  COMMISSIONABLE: {
    badge: 'Commission Eligible',
    short: 'Partner Commission on Enrollment',
    explanation:
      'Eligible self-funded program or commissionable destination: partner commission is credited upon verified student enrollment and full tuition settlement.',
  },
  HYBRID: {
    badge: 'Hybrid Terms',
    short: 'Program-Dependent Commercial Terms',
    explanation:
      'Commercial structure depends on funding track (self-funded commission vs. net-fee scholarship processing).',
  },
} as const;

export const DOCUMENT_TYPES = [
  { code: 'PASSPORT', label: 'Passport Biodata Page' },
  { code: 'DIPLOMA', label: 'Highest Diploma / Certificate' },
  { code: 'TRANSCRIPT', label: 'Academic Transcripts' },
  { code: 'LANGUAGE_CERT', label: 'English (IELTS/TOEFL/MOI) or HSK' },
  { code: 'PHYSICAL_EXAM', label: 'Foreigner Physical Examination Form' },
  { code: 'NON_CRIMINAL', label: 'Non-Criminal Record / Police Clearance' },
  { code: 'STUDY_PLAN', label: 'Study Plan / Research Proposal' },
  { code: 'RECOMMENDATION', label: 'Recommendation Letters (2)' },
  { code: 'BANK_STATEMENT', label: 'Financial Sponsor Statement' },
  { code: 'APOSTILLE', label: 'Hague Apostille / Legalization' },
  { code: 'OFFER_LETTER', label: 'University Offer / Admission Notice' },
  { code: 'JW_FORM', label: 'JW201 / JW202 / DQ Visa Form' },
  { code: 'OTHER', label: 'Supporting Document' },
] as const;
