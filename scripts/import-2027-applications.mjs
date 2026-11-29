import crypto from 'node:crypto';
import { PrismaClient } from '@prisma/client';

export function normalizeDegreeCategory(degree, program) {
  const d = String(degree || '').trim().toLowerCase();
  const p = String(program || '').trim().toLowerCase();

  if (p.includes('mbbs') || d.includes('mbbs') || p.includes('medicine')) return 'MBBS';
  if (d.includes('phd') || d.includes('ph.d') || d.includes('doctor')) return 'PhD';
  if (d.includes('master') || d.includes('mastars') || d.includes('postgrad')) return 'Masters';
  if (d.includes('bachelor') || d.includes('undergrad') || d.includes('bsc') || d.includes('bba') || d.includes('ba')) return 'Bachelor';
  if (d.includes('language') || p.includes('chinese language') || d === 'language') return 'Language';
  if (d.includes('foundation') || d.includes('pathway')) return 'Foundation';
  if (d.includes('diploma')) return 'Diploma';
  return 'Bachelor';
}

export function getDocsForProgram(country, degree, program) {
  const c = String(country || '').trim().toLowerCase();
  const cat = normalizeDegreeCategory(degree, program);

  // 1. Malaysia (EMGS standard)
  if (c === 'malaysia') {
    if (cat === 'PhD') {
      return [
        'Passport (All Pages)',
        'Passport-size Photo (Blue/White Background)',
        'Master\'s Degree Certificate & Transcript',
        'Bachelor\'s Degree Certificate & Transcript',
        'Research Proposal',
        'Two Academic Recommendation Letters',
        'Curriculum Vitae (CV)',
        'IELTS / MOI Certificate',
        'Medical Health Declaration',
      ];
    }
    if (cat === 'Masters') {
      return [
        'Passport (All Pages)',
        'Passport-size Photo (Blue/White Background)',
        'Bachelor\'s Degree Certificate & Transcript',
        'SSC & HSC Certificates',
        'Two Academic Recommendation Letters',
        'Statement of Purpose (SOP)',
        'Curriculum Vitae (CV)',
        'IELTS / MOI Certificate',
        'Medical Health Declaration',
      ];
    }
    if (cat === 'Foundation' || cat === 'Language') {
      return [
        'Passport (All Pages)',
        'Passport-size Photo (Blue/White Background)',
        'SSC Certificate & Marksheet',
        'HSC Certificate (if available)',
        'Medical Health Declaration',
        'IELTS / MOI Certificate',
        'CV',
      ];
    }
    return [
      'Passport (All Pages)',
      'Passport-size Photo (Blue/White Background)',
      'HSC Certificate & Marksheet',
      'SSC Certificate & Marksheet',
      'IELTS / MOI Certificate',
      'Medical Health Declaration',
      'Curriculum Vitae (CV)',
    ];
  }

  // 2. Europe
  const isEurope = [
    'hungary', 'finland', 'greece', 'malta', 'cyprus', 'georgia', 'croatia', 'uk',
  ].includes(c);

  if (isEurope) {
    if (cat === 'PhD') {
      return [
        'Passport',
        'Passport-size Photo',
        'Master\'s Certificate & Transcript',
        'Bachelor\'s Certificate & Transcript',
        'Research Proposal / Study Plan',
        'Two Recommendation Letters',
        'Curriculum Vitae (CV)',
        'IELTS Score / MOI Certificate',
        'Bank Statement & Solvency',
        'Health Insurance',
      ];
    }
    if (cat === 'Masters') {
      return [
        'Passport',
        'Passport-size Photo',
        'Bachelor\'s Certificate & Transcript',
        'SSC & HSC Certificates & Marksheets',
        'Two Recommendation Letters',
        'Statement of Purpose (SOP)',
        'Curriculum Vitae (CV)',
        'IELTS Score / MOI Certificate',
        'Bank Statement & Solvency',
        'Health Insurance',
      ];
    }
    return [
      'Passport',
      'Passport-size Photo',
      'HSC Certificate & Marksheet',
      'SSC Certificate & Marksheet',
      'Statement of Purpose (SOP)',
      'Recommendation Letter',
      'Curriculum Vitae (CV)',
      'IELTS Score / MOI Certificate',
      'Bank Statement & Solvency',
      'Health Insurance',
    ];
  }

  // 3. China & Default
  if (cat === 'PhD') {
    return [
      'Passport',
      'Passport-size Photo',
      'Master\'s Degree Certificate',
      'Master\'s Degree Transcript',
      'Bachelor\'s Degree Certificate',
      'Bachelor\'s Degree Transcript',
      'Two Recommendation Letters',
      'Research Proposal / Study Plan',
      'Curriculum Vitae (CV)',
      'Academic Publications / Papers',
      'English Medium Certificate (MOI)',
      'Police Clearance Certificate',
      'Foreigner Physical Examination (Medical)',
      'Bank Solvency Statement',
    ];
  }

  if (cat === 'Masters') {
    return [
      'Passport',
      'Passport-size Photo',
      'Bachelor\'s Degree Certificate',
      'Bachelor\'s Degree Transcript',
      'SSC & HSC Certificates',
      'Two Recommendation Letters',
      'Statement of Purpose (SOP)',
      'Curriculum Vitae (CV)',
      'English Medium Certificate (MOI)',
      'Police Clearance Certificate',
      'Foreigner Physical Examination (Medical)',
      'Bank Solvency Statement',
    ];
  }

  if (cat === 'MBBS') {
    return [
      'Passport',
      'Passport-size Photo',
      'HSC Certificate (Pre-Medical Science)',
      'HSC Marksheet (Biology, Physics, Chem)',
      'SSC Certificate',
      'SSC Marksheet',
      'English Medium Certificate (MOI)',
      'Recommendation Letter',
      'Statement of Purpose (SOP)',
      'Police Clearance Certificate',
      'Foreigner Physical Examination (Medical)',
      'Bank Solvency Statement',
      'Financial Guarantee Affidavit',
    ];
  }

  if (cat === 'Language') {
    return [
      'Passport',
      'Passport-size Photo',
      'Highest Academic Certificate',
      'Highest Academic Marksheet',
      'Statement of Purpose / Study Plan',
      'Police Clearance Certificate',
      'Foreigner Physical Examination (Medical)',
      'Bank Solvency Statement',
      'NID / Birth Certificate',
    ];
  }

  if (cat === 'Foundation' || cat === 'Diploma') {
    return [
      'Passport',
      'Passport-size Photo',
      'SSC Certificate',
      'SSC Marksheet',
      'HSC Certificate & Marksheet',
      'Statement of Purpose / Study Plan',
      'Police Clearance Certificate',
      'Foreigner Physical Examination (Medical)',
      'Bank Solvency Statement',
      'NID / Birth Certificate',
    ];
  }

  // Bachelor / Default Undergraduate
  return [
    'Passport',
    'Passport-size Photo',
    'HSC Certificate',
    'HSC Marksheet',
    'SSC Certificate',
    'SSC Marksheet',
    'English Medium Certificate (MOI)',
    'Recommendation Letter',
    'Statement of Purpose (SOP)',
    'Police Clearance Certificate',
    'Foreigner Physical Examination (Medical)',
    'Bank Solvency Statement',
    'NID / Birth Certificate',
  ];
}

// All 36 student records extracted from the 3 tabs (CHINA, MALAYSIA, EUROPE)
// of Google Sheet 1S4Vn0FFAcc9zFDAoc7ZmVyuAVrezjMgFAEXKJa8sqOo, including embedded Drive folder URLs.
export const RECORDS_2027 = [
  // ── TAB 1: CHINA (29 records) ──
  {
    country: 'China',
    remark: 'EduExpress',
    name: 'AHMED SHAFKAT',
    nationality: 'Bangladesh',
    passport: 'A18896456',
    intake: 'March 2027',
    degree: 'PhD',
    program: 'Computer Science & Technology (CST)',
    sheetStatus: 'Applied',
    stage: 'submitted',
    university: null,
    notes: 'Applications count: 2 (Sheet App 3: 2.0)',
    reference: 'AFSANA',
    driveLink: 'https://drive.google.com/drive/folders/1oJ7IHYLOoMLdWau4uQPDXthLMn4b5hB6?usp=sharing',
  },
  {
    country: 'China',
    remark: 'Agent',
    name: 'SADIKUL ISLAM',
    nationality: 'Bangladesh',
    passport: 'A22563167',
    intake: 'September 2027',
    degree: 'Masters',
    program: null,
    sheetStatus: 'Documents Pending',
    stage: 'documents',
    university: 'NJIT',
    notes: 'Pending docs: Recommendation letter, Picture',
    reference: 'BheUni',
    driveLink: 'https://drive.google.com/drive/folders/1ODSlliOBLp48lmZ-RbQ0POPuJ5Mw4iPZ?usp=sharing',
  },
  {
    country: 'China',
    remark: 'EduExpress',
    name: 'KANTA DASH',
    nationality: 'Bangladesh',
    passport: 'A20002225',
    intake: 'March 2027',
    degree: 'Masters',
    program: 'Accounting & Finance',
    sheetStatus: 'Offer Received',
    stage: 'admitted',
    university: 'NJIT',
    notes: 'NJIT (Accounting) — Offer Received',
    reference: 'MUKTA',
    driveLink: 'https://drive.google.com/drive/folders/1h9rDSuv1D6gveFnOtTGHd3XbeOxS0rKW?usp=sharing',
  },
  {
    country: 'China',
    remark: 'EduExpress',
    name: 'MD MA AAB SHAH',
    nationality: 'Bangladesh',
    passport: 'A09696108',
    intake: 'September 2027',
    degree: 'Bachelor',
    program: 'Mechanical, CST',
    sheetStatus: 'Documents Pending',
    stage: 'documents',
    university: null,
    notes: 'Preferred track: CST / Mechanical',
    reference: 'SAKIB',
    driveLink: 'https://drive.google.com/drive/folders/19hq-NkDOQk5EZ5Mjg556TCRVlfnAmBmL?usp=sharing',
  },
  {
    country: 'China',
    remark: 'Agent',
    name: 'MOHAMMAD ARAB AYAAN',
    nationality: 'Bangladesh',
    passport: 'A16774245',
    intake: 'March 2027',
    degree: 'Foundation',
    program: 'Mechanical',
    sheetStatus: 'Enrolled',
    stage: 'fly',
    university: 'Harbin Institute of Technology',
    notes: 'HIT — Enrolled (March 2027 Foundation + Mechanical)',
    reference: 'BheUni',
    driveLink: 'https://drive.google.com/drive/folders/10e1iPae9bGVpqrINIzqCHgUMUG65yiqS?usp=sharing',
  },
  {
    country: 'China',
    remark: 'EduExpress',
    name: 'MD EMRAN BHUIYAN',
    nationality: 'Bangladesh',
    passport: 'A03374033',
    intake: 'March 2027',
    degree: 'Masters',
    program: 'Resource & Environment',
    sheetStatus: 'Applied',
    stage: 'submitted',
    university: 'NJIT',
    notes: 'Applied: NJIT (Resource & Environment)',
    reference: 'MUKTA',
    driveLink: 'https://drive.google.com/drive/folders/1XJ7mYU8gk9aHTX8xzm8czXaw8bKqumez?usp=sharing',
  },
  {
    country: 'China',
    remark: 'EduExpress',
    name: 'MINHAJ AHMED',
    nationality: 'Bangladesh',
    passport: 'A22433434',
    intake: 'March 2027',
    degree: 'Masters',
    program: 'Social Work',
    sheetStatus: 'Rejected',
    stage: 'application_withdraw',
    university: 'NJIT',
    notes: 'NJIT (Social Work) — Application Rejected',
    reference: 'MUKTA',
    driveLink: 'https://drive.google.com/drive/folders/1MKIu5gVqBG4vmGvYRPz5YdB4LhEO9g8M?usp=sharing',
  },
  {
    country: 'China',
    remark: 'EduExpress',
    name: 'H. M. ASIF AHAMED',
    nationality: 'Bangladesh',
    passport: 'B00003026',
    intake: 'March 2027',
    degree: 'Masters',
    program: 'Electrical Engineering',
    sheetStatus: 'Applied',
    stage: 'submitted',
    university: 'NJIT',
    notes: 'Applied: NJIT (Electrical Engineering)',
    reference: 'MUKTA',
    driveLink: 'https://drive.google.com/drive/folders/1kF_t2J0XLPTFUOgT0sgpnMsIjo1WfDS1?usp=sharing',
  },
  {
    country: 'China',
    remark: 'EduExpress',
    name: 'ROKEYA ISLAM MIRA',
    nationality: 'Bangladesh',
    passport: 'A17103835',
    intake: 'September 2027',
    degree: 'L+Bachelor',
    program: 'Business Administration',
    sheetStatus: 'Ready',
    stage: 'ready',
    university: null,
    notes: 'L+ Major (Business Administration) — Documents Ready',
    reference: 'AFSANA',
    driveLink: 'https://drive.google.com/drive/folders/1VfGHpd-IiMB3jwqPsM7JbaSYkdI1TiIS?usp=sharing',
  },
  {
    country: 'China',
    remark: 'EduExpress',
    name: 'MD AMIRUL ISLAM',
    nationality: 'Bangladesh',
    passport: 'A08749445',
    intake: 'September 2027',
    degree: 'PhD',
    program: 'Petroleum Engineering',
    sheetStatus: 'Documents Pending',
    stage: 'documents',
    university: 'CUPB / NUIST',
    notes: 'Targets: CUPB (Petroleum), NUIST (Meteorology), Green Energy | Pending: Bank, Medical, Police, Pic, Publications, LOR, NID, Work',
    reference: 'MUKTA',
    driveLink: 'https://drive.google.com/drive/folders/1pDSdQ7fJRp_8b--VBfnqm2q6XTStnggo?usp=sharing',
  },
  {
    country: 'China',
    remark: 'EduExpress',
    name: 'RABEYA AKTER AKHI',
    nationality: 'Bangladesh',
    passport: 'A09992757',
    intake: 'March 2027',
    degree: 'Masters',
    program: 'Social Work',
    sheetStatus: 'Applied',
    stage: 'submitted',
    university: 'NJIT',
    notes: 'Applied: NJIT (Social Work)',
    reference: 'MUKTA',
    driveLink: 'https://drive.google.com/drive/folders/1zIdg3Afo9kw8Pw7-IpXylJraJN-0cTgq?usp=sharing',
  },
  {
    country: 'China',
    remark: 'EduExpress',
    name: 'ABU HAYAT MAJUMDER',
    nationality: 'Bangladesh',
    passport: 'A13095735',
    intake: 'March 2027',
    degree: 'Masters',
    program: 'Accounting & Finance',
    sheetStatus: 'Withdrawn',
    stage: 'application_withdraw',
    university: 'NJIT',
    notes: 'Withdrawn (March 2027 · NJIT)',
    reference: 'AFSANA',
    driveLink: 'https://drive.google.com/drive/folders/1lIP0LYXUGQTXJCrRhGcGxNEsihtNmJPt?usp=sharing',
  },
  {
    country: 'China',
    remark: 'Agent',
    name: 'SHEIKH TAMZID ISLAM',
    nationality: 'Bangladesh',
    passport: 'A08748642',
    intake: 'March 2027',
    degree: 'Masters',
    program: 'Design',
    sheetStatus: 'Applied',
    stage: 'submitted',
    university: 'NJIT',
    notes: 'Applied: NJIT (Design)',
    reference: 'SAKIB',
    driveLink: 'https://drive.google.com/drive/folders/1Ha5WC-NMYQBoY6VjiQ1lxrBrt6jp3THM?usp=sharing',
  },
  {
    country: 'China',
    remark: 'EduExpress',
    name: 'SHUHEL AHAMMED',
    nationality: 'Bangladesh',
    passport: 'A01560151',
    intake: 'September 2027',
    degree: 'PhD',
    program: 'GIS',
    sheetStatus: 'Documents Pending',
    stage: 'documents',
    university: null,
    notes: 'Receive Acceptance Letter',
    reference: 'MUKTA',
    driveLink: 'https://drive.google.com/drive/folders/1KBcG_U9_ROcCJtALLvhoWnzFeqFMLj6i?usp=sharing',
  },
  {
    country: 'China',
    remark: 'EduExpress',
    name: 'Md. Arsad Ihsan',
    nationality: 'Bangladesh',
    passport: null,
    intake: 'March 2027',
    degree: 'Language',
    program: 'Chinese Language',
    sheetStatus: 'Documents Pending',
    stage: 'documents',
    university: null,
    notes: 'Preference: Tuition + Hostel 5000 | Pending: Pic, Passport, Medical, Bank, Police | Physical: 5.5, 57kg',
    bloodGroup: 'O+',
    reference: 'AFSANA',
    driveLink: 'https://drive.google.com/drive/folders/1yvqKXzSGy9ERZyX_1oNngAQgmfULHOFY?usp=sharing',
  },
  {
    country: 'China',
    remark: 'EduExpress',
    name: 'ALBEENA SHAHADAT',
    nationality: 'Bangladesh',
    passport: 'A21995111',
    intake: 'September 2027',
    degree: 'Bachelor',
    program: 'Data Science',
    sheetStatus: 'Ready',
    stage: 'ready',
    university: null,
    notes: 'Preference: Ranking university + Full free scholarship',
    reference: 'MUKTA',
    driveLink: 'https://drive.google.com/drive/folders/1ng463VgS9JZrvpz4CL1xNGot6l9jKRbg?usp=sharing',
  },
  {
    country: 'China',
    remark: 'EduExpress',
    name: 'SAYEM HASNAT',
    nationality: 'Bangladesh',
    passport: null,
    intake: 'March 2027',
    degree: 'Language',
    program: 'Trade and Economics',
    sheetStatus: 'Documents Pending',
    stage: 'documents',
    university: null,
    notes: 'Pending docs: Police clearance, Bank statement',
    reference: 'AFSANA',
    driveLink: 'https://drive.google.com/drive/folders/1Ctw6B7pMONJr0qJ4FxfDvu5QOEp-ne6N?usp=sharing',
  },
  {
    country: 'China',
    remark: 'EduExpress',
    name: 'BISWAMVER BARMAN',
    nationality: 'Bangladesh',
    passport: 'A22781085',
    intake: 'March 2027',
    degree: 'L+Bachelor',
    program: 'Computer Science & Technology (CST)',
    sheetStatus: 'Documents Pending',
    stage: 'documents',
    university: 'Harbin Institute of Technology',
    notes: 'Pending docs: Bank, Medical',
    reference: 'Meta',
    driveLink: 'https://drive.google.com/drive/folders/1ql5sNgnX6q9h1G4OeFBrcaUMMCfbIbhQ?usp=sharing',
  },
  {
    country: 'China',
    remark: 'Agent',
    name: 'FARJANA RAHMAN',
    nationality: 'Bangladesh',
    passport: 'A21608621',
    intake: 'March 2027',
    degree: 'Masters',
    program: 'Textile / Material Engineering',
    sheetStatus: 'Applied',
    stage: 'submitted',
    university: 'NJIT',
    notes: 'Applied: NJIT (Material / Textile)',
    reference: 'Taufiq (Agent)',
    driveLink: 'https://drive.google.com/drive/folders/1BVCG7v6dpQ9Z-LKbbd1GCpDaVCakZvSE?usp=sharing',
  },
  {
    country: 'China',
    remark: 'Agent',
    name: 'MAHINUR',
    nationality: 'Bangladesh',
    passport: 'A22036544',
    intake: 'March 2027',
    degree: 'Bachelor',
    program: 'Bioengineering',
    sheetStatus: 'Ready',
    stage: 'ready',
    university: 'Changchun University of Science and Technology',
    notes: 'Documents Ready for Changchun (Bio Eng)',
    reference: 'BheUni',
    driveLink: 'https://drive.google.com/drive/folders/1wacvp49cUbSQg0XOd7z4XJ8UPyIjfu9x?usp=sharing',
  },
  {
    country: 'China',
    remark: 'EduExpress',
    name: 'MANIK',
    nationality: 'Bangladesh',
    passport: 'A11271221',
    intake: 'March 2027',
    degree: 'Masters',
    program: 'Accounting & Finance',
    sheetStatus: 'Applied',
    stage: 'submitted',
    university: 'NJIT',
    notes: 'Applied: NJIT (Accounting & Finance)',
    reference: 'MUKTA',
    driveLink: 'https://drive.google.com/drive/folders/1lIAh3ZAnPmUVzQp0CYFicuTVXfkWThjG?usp=sharing',
  },
  {
    country: 'China',
    remark: 'EduExpress',
    name: 'TASIN FERDOUS SAMI',
    nationality: 'Bangladesh',
    passport: 'A21832962',
    intake: 'March 2027',
    degree: 'L+Bachelor',
    program: 'Logistics Management',
    sheetStatus: 'Documents Pending',
    stage: 'documents',
    university: null,
    notes: 'L+ Major (Logistics) — Documents Pending',
    reference: 'AFSANA',
    driveLink: 'https://drive.google.com/drive/folders/1B2_8p53j9Cw8CglYbfJ5gC0n344rHPJu?usp=sharing',
  },
  {
    country: 'China',
    remark: 'Agent',
    name: 'TASRIFUL AHASAN',
    nationality: 'Bangladesh',
    passport: 'A21957707',
    intake: 'March 2027',
    degree: 'L+Bachelor',
    program: 'General / Open Major',
    sheetStatus: 'Offer Received',
    stage: 'admitted',
    university: 'Changchun University of Science and Technology',
    notes: 'Offer Received: Changchun University of Science and Technology | L- sonali bank',
    reference: 'AZFAR',
    driveLink: 'https://drive.google.com/drive/folders/1-PyRw3CuBnaAwGT8R_9LZ5a7GeRP-B-t?usp=sharing',
  },
  {
    country: 'China',
    remark: 'EduExpress',
    name: 'MUMTAHANA ELAHI MOU',
    nationality: 'Bangladesh',
    passport: 'A04727207',
    intake: 'March 2027',
    degree: 'PhD',
    program: 'Design',
    sheetStatus: 'Documents Pending',
    stage: 'documents',
    university: null,
    notes: 'Target: Business, Design | Physical: 5\'5", 63 kg, Blood: A-',
    bloodGroup: 'A-',
    reference: 'AFSANA',
    driveLink: 'https://drive.google.com/drive/folders/1K-ZTxm3zv1aTglacDB2QGIO6BXDMi2Tg?usp=sharing',
  },
  {
    country: 'China',
    remark: 'EduExpress',
    name: 'MD MAHMUDUL HASAN ARIF',
    nationality: 'Bangladesh',
    passport: 'A18591286',
    intake: 'March 2027',
    degree: 'L+Bachelor',
    program: 'Tourism & Hospitality',
    sheetStatus: 'Documents Pending',
    stage: 'documents',
    university: null,
    notes: 'L+ Major (Tourism & Hospitality) — Documents Pending',
    reference: 'MUKTA',
    driveLink: 'https://drive.google.com/drive/folders/1cMVdfF4SazmMmqVwB2bSQHQ8USblOfHe?usp=sharing',
  },
  {
    country: 'China',
    remark: 'EduExpress',
    name: 'MD RAHIM UDDIN',
    nationality: 'Bangladesh',
    passport: 'A11218540',
    intake: 'March 2027',
    degree: 'Masters',
    program: 'Accounting & Finance',
    sheetStatus: 'Ready',
    stage: 'ready',
    university: 'NJIT',
    notes: 'Documents Ready for NJIT (Accounting & Finance)',
    reference: 'AFSANA',
    driveLink: 'https://drive.google.com/drive/folders/1xItBQa3MiqarQ9fsd8qGNxm8QNjbSUqd?usp=sharing',
  },
  {
    country: 'China',
    remark: 'EduExpress',
    name: 'MD AMIMUL AHSAN',
    nationality: 'Bangladesh',
    passport: 'A08073640',
    intake: 'March 2027',
    degree: 'Masters',
    program: 'Social Work',
    sheetStatus: 'Documents Pending',
    stage: 'documents',
    university: 'NJIT',
    notes: 'Target: NJIT (Social Work) | Pending: bank, police, LOR, MOI',
    reference: 'N/A',
    driveLink: 'https://drive.google.com/drive/folders/1PZP9IkmNtd8zs1tGKJDAMJyLLCmRwqre?usp=sharing',
  },
  {
    country: 'China',
    remark: 'EduExpress',
    name: 'Moshiur Rahman Bhuiyan',
    nationality: 'Bangladesh',
    passport: 'A03660455',
    intake: 'March 2027',
    degree: 'Masters',
    program: 'Accounting & Finance',
    sheetStatus: 'Documents Pending',
    stage: 'documents',
    university: 'Guangzhou University',
    notes: 'Target: Guangzhou (L+Masters, Accounting & Finance) | Pending: bank, medical, police, LOR | Physical: 5\'10", 68 kg, Blood: A+',
    bloodGroup: 'A+',
    reference: 'MUKTA',
    driveLink: 'https://drive.google.com/drive/folders/1DPgL234N-zQCTMoqyOQYd0SMENfXX0Tt?usp=drive_link',
  },
  {
    country: 'China',
    remark: 'EduExpress',
    name: 'Samia Islam',
    nationality: 'Bangladesh',
    passport: 'A04233611',
    intake: 'March 2027',
    degree: 'Masters',
    program: 'Accounting & Finance',
    sheetStatus: 'Documents Pending',
    stage: 'documents',
    university: 'Guangzhou University',
    notes: 'Target: Guangzhou (L+Masters, Accounting & Finance) | Pending: bank, medical, police, LOR | Physical: 5\'2", 64 kg, Blood: O-',
    bloodGroup: 'O-',
    reference: 'MUKTA',
    driveLink: 'https://drive.google.com/drive/folders/1z4W79HWKABkFHND7jm81V-0-g3FWJ6-1?usp=drive_link',
  },

  // ── TAB 2: MALAYSIA (4 records) ──
  {
    country: 'Malaysia',
    remark: 'EduExpress',
    name: 'KM WAHID SAEEM',
    nationality: 'Bangladesh',
    passport: 'A10058495',
    intake: 'January 2027',
    degree: 'Foundation',
    program: 'Foundation',
    sheetStatus: 'Given',
    stage: 'submitted',
    university: 'INTI International University',
    notes: 'Status in Malaysia sheet: Given (INTI)',
    reference: 'AFSANA',
    driveLink: 'https://drive.google.com/drive/folders/1Vu8lGqCfdEHKMkfHc0fne76MIBtWSDSY?usp=sharing',
  },
  {
    country: 'Malaysia',
    remark: 'EduExpress',
    name: 'ANAF NUR ARONNO',
    nationality: 'Bangladesh',
    passport: 'A09998253',
    intake: 'January 2027',
    degree: 'Foundation',
    program: 'Foundation',
    sheetStatus: 'Withdrawn',
    stage: 'application_withdraw',
    university: 'INTI International University (Subang)',
    notes: 'Withdrawn (INTI Subang)',
    reference: 'AFSANA',
    driveLink: 'https://drive.google.com/drive/folders/1qKYbu5ktFgpIagkFehAnA8zrwN1xYtOB?usp=sharing',
  },
  {
    country: 'Malaysia',
    remark: 'EduExpress',
    name: 'MD NUR E ALAM SIDDIQUI',
    nationality: 'Bangladesh',
    passport: 'A19030142',
    intake: 'January 2027',
    degree: 'Masters',
    program: 'Automation',
    sheetStatus: 'Withdrawn',
    stage: 'application_withdraw',
    university: null,
    notes: 'Naiamul working — Withdrawn',
    reference: 'MUKTA',
    driveLink: 'https://drive.google.com/drive/folders/18ymbG84iiKZ3cTonJ0QHZrQZdLH1SbGm?usp=sharing',
  },
  {
    country: 'Malaysia',
    remark: 'EduExpress',
    name: 'MD. SANSABIL',
    nationality: 'Bangladesh',
    passport: 'A07695340',
    intake: 'January 2027',
    degree: 'Masters',
    program: 'Business Administration',
    sheetStatus: 'Given',
    stage: 'submitted',
    university: 'UniSZA (Universiti Sultan Zainal Abidin)',
    notes: 'Status in Malaysia sheet: Given (UNIZA)',
    reference: 'MUKTA',
    driveLink: 'https://drive.google.com/drive/folders/1630Tfpe3l5OAgLn1VGrsIhEbJQm4Re1Y?usp=sharing',
  },

  // ── TAB 3: EUROPE (3 records) ──
  {
    country: 'Hungary',
    remark: 'Agent',
    name: 'RUPAM SAHA',
    nationality: 'Bangladesh',
    passport: 'A22534921',
    intake: 'January 2027',
    degree: 'Foundation',
    program: 'Economics',
    sheetStatus: 'Applied',
    stage: 'submitted',
    university: null,
    notes: 'Application 2 contact: jahanalam179@gmail.com',
    reference: 'Pranto Vai',
    driveLink: 'https://drive.google.com/drive/folders/1CrhH3C1OMZwSIgUrUbI9dgYOQ4kNbqpJ?usp=sharing',
  },
  {
    country: 'Greece',
    remark: 'Agent',
    name: 'Mehedi Hasan',
    nationality: 'Bangladesh',
    passport: 'A21740495',
    intake: 'January 2027',
    degree: 'Masters',
    program: null,
    sheetStatus: 'Applied',
    stage: 'submitted',
    university: 'Epsilon College, Greece',
    notes: 'Applied via QE Group portal (Epsilon College, Greece · Dec 2026 / Jan 2027 cohort)',
    reference: 'Agent',
    driveLink: 'https://drive.google.com/drive/folders/1Mqflbq4V6isCspAtghiNHN7a87AiqodR?usp=sharing',
  },
  {
    country: 'Finland',
    remark: 'EduExpress',
    name: 'ANJUMAN ARA MUKTA',
    nationality: 'Bangladesh',
    passport: 'A14931163',
    intake: 'September 2027',
    degree: 'Masters',
    program: 'Business Administration',
    sheetStatus: 'Applied',
    stage: 'submitted',
    university: null,
    notes: 'Finland Master of Business Administration (September 2027)',
    reference: 'MUKTA',
    driveLink: 'https://drive.google.com/drive/folders/1f7Tb_syPCk7MpMJYAJ4QbLVmaUzIEqGs?usp=sharing',
  },
];

function deriveStatus(stage, sheetStatus) {
  if (sheetStatus === 'Rejected') return 'closed';
  switch (stage) {
    case 'fly':
      return 'enrolled';
    case 'admitted':
      return 'admission_received';
    case 'submitted':
      return 'application_submitted';
    case 'application_withdraw':
    case 'documents_withdraw':
      return 'closed';
    case 'ready':
      return 'application_started';
    default:
      return 'application_started';
  }
}

function mapUniStatus(stage, sheetStatus) {
  if (sheetStatus === 'Rejected') return 'rejected';
  if (stage === 'fly' || sheetStatus === 'Enrolled') return 'admitted';
  if (stage === 'admitted' || sheetStatus === 'Offer Received') return 'admitted';
  if (stage === 'submitted' || sheetStatus === 'Applied') return 'submitted';
  if (stage === 'ready' || sheetStatus === 'Ready') return 'ready';
  return 'documents';
}

function normalizeName(s) {
  return String(s || '').trim().replace(/\s+/g, ' ').toLowerCase();
}

function generatePublicToken() {
  return crypto.randomBytes(12).toString('hex');
}

async function main() {
  const prisma = new PrismaClient();
  try {
    const employees = await prisma.employee.findMany({ where: { active: true } });
    const empByKeyword = {
      AFSANA: employees.find((e) => e.name.toLowerCase().includes('afsana')) || null,
      MUKTA: employees.find((e) => e.name.toLowerCase().includes('mukta')) || null,
      SAKIB: employees.find((e) => e.name.toLowerCase().includes('sakib')) || null,
    };

    // Preload all leads
    const allLeads = await prisma.lead.findMany({
      select: {
        id: true,
        leadRef: true,
        name: true,
        passport: true,
        country: true,
        assessIntake: true,
        publicToken: true,
        isApplication: true,
      },
    });

    // Determine highest sequential LEAD-04XX number
    let maxRefNum = 445;
    for (const a of allLeads) {
      const m = String(a.leadRef || '').match(/(?:LEAD|APP)-(\d+)/i);
      if (m) {
        const n = Number.parseInt(m[1], 10);
        if (Number.isFinite(n) && n > maxRefNum) maxRefNum = n;
      }
    }

    let createdCount = 0;
    let updatedCount = 0;
    let docsCreatedCount = 0;
    let uniAppsCreatedCount = 0;

    for (const rec of RECORDS_2027) {
      const refUpper = String(rec.reference || '').trim().toUpperCase();
      const matchedEmp = empByKeyword[refUpper] || null;
      const channelType = rec.remark === 'Agent' ? 'B2B' : 'B2C';
      const source = rec.remark === 'Agent' ? 'B2B' : 'In-House';
      const status = deriveStatus(rec.stage, rec.sheetStatus);

      // Match lead by passport or normalized name + country, prioritizing existing applications
      const existing =
        allLeads.find((a) => {
          if (!a.isApplication) return false;
          if (rec.passport && a.passport && a.passport.toUpperCase() === rec.passport.toUpperCase()) {
            return true;
          }
          return normalizeName(a.name) === normalizeName(rec.name) && a.country.toLowerCase() === rec.country.toLowerCase();
        }) ||
        allLeads.find((a) => {
          if (rec.passport && a.passport && a.passport.toUpperCase() === rec.passport.toUpperCase()) {
            return true;
          }
          return normalizeName(a.name) === normalizeName(rec.name) && a.country.toLowerCase() === rec.country.toLowerCase();
        });

      let leadId;
      let leadRef;

      if (existing) {
        leadRef = existing.leadRef || `LEAD-${String(++maxRefNum).padStart(4, '0')}`;
        const updated = await prisma.lead.update({
          where: { id: existing.id },
          data: {
            leadRef,
            isApplication: true,
            name: rec.name,
            country: rec.country,
            destinationInterest: rec.country.toLowerCase(),
            nationality: rec.nationality,
            passport: rec.passport,
            assessIntake: rec.intake,
            degree: rec.degree,
            program: rec.program,
            assessSubject: rec.program,
            university: rec.university,
            applicationStage: rec.stage,
            status,
            channelType,
            source,
            leadMarket: 'Bangladesh',
            referrer: rec.reference,
            assignedEmployeeId: matchedEmp?.id || undefined,
            assignedTo: matchedEmp?.name || undefined,
            driveLink: rec.driveLink,
            applicationNotes: rec.notes,
            bloodGroup: rec.bloodGroup || undefined,
            embassyStatus: 'Pending',
            hardcopyStatus: 'Pending',
            publicToken: existing.publicToken || generatePublicToken(),
            publicEnabled: true,
          },
        });
        leadId = updated.id;
        updatedCount++;
      } else {
        leadRef = `LEAD-${String(++maxRefNum).padStart(4, '0')}`;
        const email = `${leadRef.toLowerCase().replace(/[^a-z0-9]/g, '')}@student.eduexpressint.com`;
        const created = await prisma.lead.create({
          data: {
            leadRef,
            isApplication: true,
            leadType: 'application',
            name: rec.name,
            email,
            phone: '—',
            country: rec.country,
            destinationInterest: rec.country.toLowerCase(),
            nationality: rec.nationality,
            passport: rec.passport,
            assessIntake: rec.intake,
            degree: rec.degree,
            program: rec.program,
            assessSubject: rec.program,
            university: rec.university,
            applicationStage: rec.stage,
            status,
            channelType,
            source,
            leadMarket: 'Bangladesh',
            referrer: rec.reference,
            assignedEmployeeId: matchedEmp?.id || null,
            assignedTo: matchedEmp?.name || null,
            driveLink: rec.driveLink,
            applicationNotes: rec.notes,
            bloodGroup: rec.bloodGroup || null,
            embassyStatus: 'Pending',
            hardcopyStatus: 'Pending',
            publicToken: generatePublicToken(),
            publicEnabled: true,
            consentTimestamp: new Date(),
            consentPolicyVersion: 'google_sheet_2027_import',
          },
        });
        leadId = created.id;
        allLeads.push({
          id: created.id,
          leadRef: created.leadRef,
          name: created.name,
          passport: created.passport,
          country: created.country,
          assessIntake: created.assessIntake,
          publicToken: created.publicToken,
          isApplication: true,
        });
        createdCount++;
      }

      // Ensure program document checklist exists
      const existingDocs = await prisma.leadDocument.findMany({
        where: { leadId },
        select: { id: true, docType: true, status: true, fileUrl: true, studentUploadedUrl: true, notes: true, updatedBy: true },
      });
      const templateDocs = getDocsForProgram(rec.country, rec.degree, rec.program);
      const templateSet = new Set(templateDocs.map((d) => d.toLowerCase()));

      // Clean up obsolete auto-generated docs not in the program template
      for (const d of existingDocs) {
        if (!templateSet.has(d.docType.toLowerCase()) && !d.fileUrl && !d.studentUploadedUrl && !d.notes) {
          if (d.updatedBy === '2027-sheet-sync' || d.status === 'pending') {
            await prisma.leadDocument.delete({ where: { id: d.id } });
          }
        }
      }

      // Re-fetch remaining docs after cleanup
      const activeDocs = await prisma.leadDocument.findMany({
        where: { leadId },
        select: { id: true, docType: true, status: true },
      });
      const activeDocMap = new Map(activeDocs.map((d) => [d.docType.toLowerCase(), d]));

      for (const docType of templateDocs) {
        const initialStatus =
          docType === 'Passport' && rec.passport
            ? 'received'
            : rec.stage === 'ready' || rec.stage === 'submitted' || rec.stage === 'admitted' || rec.stage === 'fly'
              ? 'received'
              : 'pending';
        const found = activeDocMap.get(docType.toLowerCase());
        if (!found) {
          await prisma.leadDocument.create({
            data: {
              leadId,
              docType,
              status: initialStatus,
              updatedBy: '2027-sheet-sync',
            },
          });
          docsCreatedCount++;
        } else if (found.status === 'pending' && initialStatus === 'received') {
          await prisma.leadDocument.update({
            where: { id: found.id },
            data: { status: 'received' },
          });
        }
      }

      // Ensure university application row exists if university specified
      if (rec.university) {
        const uniStatus = mapUniStatus(rec.stage, rec.sheetStatus);
        const existingUni = await prisma.leadUniversityApp.findFirst({
          where: { leadId, university: rec.university },
        });
        if (!existingUni) {
          await prisma.leadUniversityApp.create({
            data: {
              leadId,
              university: rec.university,
              program: rec.program,
              status: uniStatus,
              notes: rec.notes,
              updatedBy: '2027-sheet-sync',
            },
          });
          uniAppsCreatedCount++;
        } else if (existingUni.status !== uniStatus || existingUni.program !== rec.program || existingUni.notes !== rec.notes) {
          await prisma.leadUniversityApp.update({
            where: { id: existingUni.id },
            data: { status: uniStatus, program: rec.program, notes: rec.notes },
          });
        }
      }
    }

    const totalAppsNow = await prisma.lead.count({ where: { isApplication: true } });
    const byIntake = await prisma.lead.groupBy({
      by: ['assessIntake'],
      where: { isApplication: true },
      _count: { id: true },
    });

    console.log(
      JSON.stringify(
        {
          sheetRecordsProcessed: RECORDS_2027.length,
          createdCount,
          updatedCount,
          docsCreatedCount,
          uniAppsCreatedCount,
          totalAppsNow,
          byIntake,
        },
        null,
        2,
      ),
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error('[import-2027] Fatal error:', err);
  process.exit(1);
});
