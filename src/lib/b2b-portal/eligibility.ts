export type CriterionStatus =
  | 'MEETS'
  | 'JUST_SHORT'
  | 'DOES_NOT_MEET'
  | 'NOT_PROVIDED'
  | 'NOT_RECORDED';

export type EligibilityVerdict = 'QUALIFIES' | 'NEAR_MISS' | 'NOT_ELIGIBLE';

export interface StudentEligibilityInput {
  lastAcademicLevel?: string; // HIGH_SCHOOL | DIPLOMA | BACHELOR | MASTER
  academicPercent?: number | null;
  studyGapYears?: number | null;
  jobExperienceYears?: number | null;
  passportValidityMonths?: number | null;
  age?: number | null;
  nationality?: string;
  englishTest?: string; // IELTS | TOEFL | PTE | DUOLINGO | MOI | NONE
  englishOverall?: number | null;
  englishBands?: {
    reading?: number | null;
    writing?: number | null;
    listening?: number | null;
    speaking?: number | null;
  };
  hskLevel?: string; // NONE | HSK3 | HSK4 | HSK5 | HSK6
}

export interface ProgramEligibilityProfile {
  level: string;
  languages: string[];
  minAcademicPercent: number | null;
  maxStudyGapYears: number | null;
  minAge: number | null;
  maxAge: number | null;
  ieltsOverall: number | null;
  ieltsMinBand: number | null;
  hskLevel: string | null;
  moiAccepted: boolean;
  cscaRequired: boolean;
  tuitionMinLocal: number | null;
}

export interface CriterionEvaluation {
  key: string;
  label: string;
  requirement: string;
  studentValue: string;
  status: CriterionStatus;
}

export interface EligibilityEvaluation {
  verdict: EligibilityVerdict;
  criteria: CriterionEvaluation[];
  score: number; // Higher = cleaner match
}

export const QUICK_FILTER_CHIPS = [
  { id: 'ENGLISH_TAUGHT', label: 'English-Taught' },
  { id: 'CSC_ELIGIBLE', label: 'CSC Designated' },
  { id: 'MOE_MBBS', label: 'MOE MBBS Listed' },
  { id: 'MOI_ACCEPTED', label: 'MOI Accepted' },
  { id: 'NO_INTERVIEW', label: 'No Interview Required' },
  { id: 'UNDER_3000_USD', label: 'Under $3,000 USD/yr' },
  { id: 'MARCH_INTAKE', label: 'March Intake Open' },
  { id: 'COMMISSION_ELIGIBLE', label: 'Commission Eligible' },
  { id: 'FAST_OFFER_TAT', label: 'Faster Offer TAT (≤12d)' },
  { id: 'APP_FEE_WAIVER', label: 'App Fee Waiver' },
  { id: 'PUBLIC_UNIVERSITY', label: 'Public University' },
  { id: 'SCHOLARSHIP', label: 'Scholarship Available' },
] as const;

const LEVEL_RANK: Record<string, number> = {
  HIGH_SCHOOL: 1,
  DIPLOMA: 2,
  BACHELOR: 3,
  MASTER: 4,
};

function requiredPrevLevelRank(targetLevel: string): { rank: number; label: string } {
  const l = targetLevel.toLowerCase();
  if (l.includes('phd') || l.includes('doctor')) return { rank: 4, label: "At least Master's" };
  if (l.includes('master')) return { rank: 3, label: "At least Bachelor's" };
  if (l.includes('language') || l.includes('foundation')) return { rank: 1, label: 'At least High School' };
  return { rank: 1, label: 'At least High School' };
}

function normalizeEnglishToIelts(test: string, score: number): number {
  const t = test.toUpperCase();
  if (t === 'IELTS') return score;
  if (t === 'TOEFL') {
    if (score >= 94) return 7.0;
    if (score >= 79) return 6.5;
    if (score >= 60) return 6.0;
    if (score >= 46) return 5.5;
    return 5.0;
  }
  if (t === 'PTE') {
    if (score >= 65) return 7.0;
    if (score >= 58) return 6.5;
    if (score >= 50) return 6.0;
    if (score >= 42) return 5.5;
    return 5.0;
  }
  if (t === 'DUOLINGO') {
    if (score >= 120) return 7.0;
    if (score >= 105) return 6.5;
    if (score >= 95) return 6.0;
    if (score >= 85) return 5.5;
    return 5.0;
  }
  return score;
}

/**
 * QE-Group-inspired deterministic matcher:
 * "Leave anything unknown blank — it is reported, not guessed."
 */
export function evaluateProgramEligibility(
  student: StudentEligibilityInput,
  program: ProgramEligibilityProfile
): EligibilityEvaluation {
  const criteria: CriterionEvaluation[] = [];
  let hardFails = 0;
  let nearMisses = 0;
  let meetsCount = 0;

  // 1. Academic Level
  const reqLevel = requiredPrevLevelRank(program.level);
  if (!student.lastAcademicLevel) {
    criteria.push({
      key: 'level',
      label: 'Last Academic Level',
      requirement: reqLevel.label,
      studentValue: 'Not provided',
      status: 'NOT_PROVIDED',
    });
  } else {
    const sRank = LEVEL_RANK[student.lastAcademicLevel.toUpperCase()] ?? 1;
    if (sRank >= reqLevel.rank) {
      meetsCount += 1;
      criteria.push({
        key: 'level',
        label: 'Last Academic Level',
        requirement: reqLevel.label,
        studentValue: student.lastAcademicLevel.replace(/_/g, ' '),
        status: 'MEETS',
      });
    } else if (reqLevel.rank - sRank === 1 && program.level.toLowerCase() === 'bachelor') {
      nearMisses += 1;
      criteria.push({
        key: 'level',
        label: 'Last Academic Level',
        requirement: reqLevel.label,
        studentValue: student.lastAcademicLevel.replace(/_/g, ' '),
        status: 'JUST_SHORT',
      });
    } else {
      hardFails += 1;
      criteria.push({
        key: 'level',
        label: 'Last Academic Level',
        requirement: reqLevel.label,
        studentValue: student.lastAcademicLevel.replace(/_/g, ' '),
        status: 'DOES_NOT_MEET',
      });
    }
  }

  // 2. Academic Percentage / Score
  if (program.minAcademicPercent == null) {
    criteria.push({
      key: 'academic',
      label: 'Academic Score (%)',
      requirement: 'Not specified',
      studentValue: student.academicPercent != null ? `${student.academicPercent}%` : 'Not provided',
      status: 'NOT_RECORDED',
    });
  } else if (student.academicPercent == null || Number.isNaN(student.academicPercent)) {
    criteria.push({
      key: 'academic',
      label: 'Academic Score (%)',
      requirement: `At least ${program.minAcademicPercent}%`,
      studentValue: 'Not provided',
      status: 'NOT_PROVIDED',
    });
  } else if (student.academicPercent >= program.minAcademicPercent) {
    meetsCount += 1;
    criteria.push({
      key: 'academic',
      label: 'Academic Score (%)',
      requirement: `At least ${program.minAcademicPercent}%`,
      studentValue: `${student.academicPercent}%`,
      status: 'MEETS',
    });
  } else if (program.minAcademicPercent - student.academicPercent <= 5) {
    nearMisses += 1;
    criteria.push({
      key: 'academic',
      label: 'Academic Score (%)',
      requirement: `At least ${program.minAcademicPercent}%`,
      studentValue: `${student.academicPercent}%`,
      status: 'JUST_SHORT',
    });
  } else {
    hardFails += 1;
    criteria.push({
      key: 'academic',
      label: 'Academic Score (%)',
      requirement: `At least ${program.minAcademicPercent}%`,
      studentValue: `${student.academicPercent}%`,
      status: 'DOES_NOT_MEET',
    });
  }

  // 3. Study Gap
  if (program.maxStudyGapYears == null) {
    criteria.push({
      key: 'gap',
      label: 'Study Gap',
      requirement: 'Flexible',
      studentValue: student.studyGapYears != null ? `${student.studyGapYears} yrs` : 'Not provided',
      status: 'NOT_RECORDED',
    });
  } else if (student.studyGapYears == null || Number.isNaN(student.studyGapYears)) {
    criteria.push({
      key: 'gap',
      label: 'Study Gap',
      requirement: `At most ${program.maxStudyGapYears} years`,
      studentValue: 'Not provided',
      status: 'NOT_PROVIDED',
    });
  } else if (student.studyGapYears <= program.maxStudyGapYears) {
    meetsCount += 1;
    criteria.push({
      key: 'gap',
      label: 'Study Gap',
      requirement: `At most ${program.maxStudyGapYears} years`,
      studentValue: `${student.studyGapYears} yrs`,
      status: 'MEETS',
    });
  } else if (student.studyGapYears - program.maxStudyGapYears <= 2) {
    nearMisses += 1;
    criteria.push({
      key: 'gap',
      label: 'Study Gap',
      requirement: `At most ${program.maxStudyGapYears} years`,
      studentValue: `${student.studyGapYears} yrs`,
      status: 'JUST_SHORT',
    });
  } else {
    hardFails += 1;
    criteria.push({
      key: 'gap',
      label: 'Study Gap',
      requirement: `At most ${program.maxStudyGapYears} years`,
      studentValue: `${student.studyGapYears} yrs`,
      status: 'DOES_NOT_MEET',
    });
  }

  // 4. Passport Validity (China X1/X2 requires >= 12 months validity recommended)
  const reqPassportMonths = 12;
  if (student.passportValidityMonths == null || Number.isNaN(student.passportValidityMonths)) {
    criteria.push({
      key: 'passport',
      label: 'Passport Validity',
      requirement: `At least ${reqPassportMonths} months`,
      studentValue: 'Not provided',
      status: 'NOT_PROVIDED',
    });
  } else if (student.passportValidityMonths >= reqPassportMonths) {
    meetsCount += 1;
    criteria.push({
      key: 'passport',
      label: 'Passport Validity',
      requirement: `At least ${reqPassportMonths} months`,
      studentValue: `${student.passportValidityMonths} months`,
      status: 'MEETS',
    });
  } else if (student.passportValidityMonths >= 6) {
    nearMisses += 1;
    criteria.push({
      key: 'passport',
      label: 'Passport Validity',
      requirement: `At least ${reqPassportMonths} months`,
      studentValue: `${student.passportValidityMonths} months (renew soon)`,
      status: 'JUST_SHORT',
    });
  } else {
    hardFails += 1;
    criteria.push({
      key: 'passport',
      label: 'Passport Validity',
      requirement: `At least ${reqPassportMonths} months`,
      studentValue: `${student.passportValidityMonths} months`,
      status: 'DOES_NOT_MEET',
    });
  }

  // 5. Language Proficiency (English IELTS/TOEFL/PTE/Duolingo/MOI or Chinese HSK)
  const isEnglish = program.languages.includes('English');
  const reqIelts = program.ieltsOverall ?? 5.5;
  const reqBand = program.ieltsMinBand ?? Math.max(4.5, reqIelts - 0.5);

  if (isEnglish) {
    const reqLabel = program.moiAccepted
      ? `IELTS ${reqIelts} (min ${reqBand}) or MOI`
      : `IELTS ${reqIelts} (min ${reqBand}) — Test required`;

    if (!student.englishTest) {
      criteria.push({
        key: 'language',
        label: 'English Proficiency',
        requirement: reqLabel,
        studentValue: 'Not provided',
        status: 'NOT_PROVIDED',
      });
    } else if (student.englishTest === 'MOI') {
      if (program.moiAccepted) {
        meetsCount += 1;
        criteria.push({
          key: 'language',
          label: 'English Proficiency',
          requirement: reqLabel,
          studentValue: 'MOI Certificate',
          status: 'MEETS',
        });
      } else {
        nearMisses += 1;
        criteria.push({
          key: 'language',
          label: 'English Proficiency',
          requirement: reqLabel,
          studentValue: 'MOI only (test preferred)',
          status: 'JUST_SHORT',
        });
      }
    } else if (student.englishTest === 'NONE') {
      if (program.level.toLowerCase() === 'language') {
        meetsCount += 1;
        criteria.push({
          key: 'language',
          label: 'English Proficiency',
          requirement: 'Not required for Language track',
          studentValue: 'None',
          status: 'MEETS',
        });
      } else {
        hardFails += 1;
        criteria.push({
          key: 'language',
          label: 'English Proficiency',
          requirement: reqLabel,
          studentValue: 'No proof yet',
          status: 'DOES_NOT_MEET',
        });
      }
    } else if (student.englishOverall != null && !Number.isNaN(student.englishOverall)) {
      const equiv = normalizeEnglishToIelts(student.englishTest, student.englishOverall);
      const bands = [
        student.englishBands?.reading,
        student.englishBands?.writing,
        student.englishBands?.listening,
        student.englishBands?.speaking,
      ].filter((v): v is number => v != null && !Number.isNaN(v));
      const minStudentBand = bands.length > 0 ? Math.min(...bands) : null;
      const bandFails =
        student.englishTest === 'IELTS' && minStudentBand != null && minStudentBand < reqBand;

      if (equiv >= reqIelts && !bandFails) {
        meetsCount += 1;
        criteria.push({
          key: 'language',
          label: 'English Proficiency',
          requirement: reqLabel,
          studentValue: `${student.englishTest} ${student.englishOverall}`,
          status: 'MEETS',
        });
      } else if (reqIelts - equiv <= 0.5 || (equiv >= reqIelts && bandFails)) {
        nearMisses += 1;
        criteria.push({
          key: 'language',
          label: 'English Proficiency',
          requirement: reqLabel,
          studentValue: `${student.englishTest} ${student.englishOverall}`,
          status: 'JUST_SHORT',
        });
      } else {
        hardFails += 1;
        criteria.push({
          key: 'language',
          label: 'English Proficiency',
          requirement: reqLabel,
          studentValue: `${student.englishTest} ${student.englishOverall}`,
          status: 'DOES_NOT_MEET',
        });
      }
    } else {
      criteria.push({
        key: 'language',
        label: 'English Proficiency',
        requirement: reqLabel,
        studentValue: `${student.englishTest} (score blank)`,
        status: 'NOT_PROVIDED',
      });
    }
  } else {
    criteria.push({
      key: 'language',
      label: 'Chinese Proficiency',
      requirement: program.hskLevel || 'HSK 4',
      studentValue: student.hskLevel || 'Not provided',
      status: student.hskLevel && student.hskLevel !== 'NONE' ? 'MEETS' : 'NOT_PROVIDED',
    });
  }

  // 6. Age (China degree visa ceiling check)
  if (program.maxAge != null && student.age != null && !Number.isNaN(student.age)) {
    const minA = program.minAge ?? 18;
    if (student.age >= minA && student.age <= program.maxAge) {
      meetsCount += 1;
      criteria.push({
        key: 'age',
        label: 'Age Window',
        requirement: `${minA}–${program.maxAge} years`,
        studentValue: `${student.age} years`,
        status: 'MEETS',
      });
    } else if (student.age - program.maxAge <= 3) {
      nearMisses += 1;
      criteria.push({
        key: 'age',
        label: 'Age Window',
        requirement: `${minA}–${program.maxAge} years`,
        studentValue: `${student.age} years`,
        status: 'JUST_SHORT',
      });
    } else {
      hardFails += 1;
      criteria.push({
        key: 'age',
        label: 'Age Window',
        requirement: `${minA}–${program.maxAge} years`,
        studentValue: `${student.age} years`,
        status: 'DOES_NOT_MEET',
      });
    }
  }

  let verdict: EligibilityVerdict = 'QUALIFIES';
  if (hardFails > 0) verdict = 'NOT_ELIGIBLE';
  else if (nearMisses > 0) verdict = 'NEAR_MISS';

  const score =
    (verdict === 'QUALIFIES' ? 1000 : verdict === 'NEAR_MISS' ? 500 : 100) +
    meetsCount * 20 -
    nearMisses * 15 -
    hardFails * 50;

  return { verdict, criteria, score };
}
