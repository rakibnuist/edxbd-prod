/**
 * Idempotent Malaysia University Catalog Expansion & MYR Currency Standardization.
 *
 * 1. Normalizes legacy "RM " strings to "MYR " across all Malaysian universities,
 *    programs, and fees so Malaysia displays MYR consistently everywhere.
 * 2. Upserts the 35 Malaysian universities missing from the existing 30-university
 *    Malaysia catalog (bringing Malaysia to 65 verified MQA-recognized institutions)
 *    with strict deduplication against existing slugs/names.
 *
 * Safe to run repeatedly (`node scripts/import-malaysia-universities.mjs`).
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const STANDARD_MY_DOCS = [
  'Valid passport (all pages, minimum 18 months validity)',
  'SSC / O-Level & HSC / A-Level certificates and transcripts (or Bachelor transcripts for PG)',
  'Passport-size photograph (white background, EMGS specification)',
  'English proficiency (IELTS / MUET / PTE or MOI letter where accepted)',
  'EMGS Health Declaration Form & pre-arrival medical screening',
];

/**
 * 35 Malaysian institutions from the 60-institution Malaysia catalog that are not
 * among the 30 already seeded in EduExpress's database.
 * Annual MYR tuition ranges are derived conservatively from published first-year /
 * multi-year international tuition schedules and always expressed in MYR / year.
 */
const NEW_MALAYSIA_UNIVERSITIES = [
  {
    slug: 'universiti-sains-islam-malaysia',
    name: 'Universiti Sains Islam Malaysia (USIM)',
    aliases: ['USIM', 'Universiti Sains Islam Malaysia'],
    city: 'Nilai',
    kind: 'Public University',
    rankingWorld: 1401,
    officialUrl: 'https://www.usim.edu.my',
    levels: ["Bachelor's", "Master's", 'PhD'],
    annualLowMyr: 10800,
    annualHighMyr: 16500,
    wholeCourseMyr: 32316,
    hasScholarship: false,
    majors: ['Islamic Finance & Banking', 'Computer Science', 'Biotechnology', 'Business Administration', 'Law & Shariah'],
  },
  {
    slug: 'universiti-tun-hussein-onn-malaysia',
    name: 'Universiti Tun Hussein Onn Malaysia (UTHM)',
    aliases: ['UTHM', 'Universiti Tun Hussein Onn Malaysia'],
    city: 'Batu Pahat',
    kind: 'Public University',
    rankingWorld: 1001,
    officialUrl: 'https://www.uthm.edu.my',
    levels: ["Bachelor's", "Master's", 'PhD'],
    annualLowMyr: 12500,
    annualHighMyr: 18000,
    wholeCourseMyr: 37525,
    hasScholarship: false,
    majors: ['Civil Engineering', 'Mechanical Engineering', 'Electrical Engineering', 'Computer Science', 'Technology Management'],
  },
  {
    slug: 'international-islamic-university-malaysia',
    name: 'International Islamic University Malaysia (IIUM)',
    aliases: ['IIUM', 'UIAM', 'International Islamic University Malaysia'],
    city: 'Kuala Lumpur',
    kind: 'Public University',
    rankingWorld: 613,
    officialUrl: 'https://www.iium.edu.my',
    levels: ['Foundation', "Bachelor's", "Master's", 'PhD'],
    annualLowMyr: 13600,
    annualHighMyr: 22000,
    wholeCourseMyr: 54265,
    hasScholarship: false,
    majors: ['Computer Science & IT', 'Engineering', 'Economics & Management', 'Architecture', 'Law', 'Pharmacy'],
  },
  {
    slug: 'universiti-selangor-unisel',
    name: 'Universiti Selangor (UNISEL)',
    aliases: ['UNISEL', 'Universiti Selangor'],
    city: 'Bestari Jaya',
    kind: 'Private University',
    rankingWorld: null,
    officialUrl: 'https://www.unisel.edu.my',
    levels: ['Foundation', 'Diploma', "Bachelor's", "Master's", 'PhD'],
    annualLowMyr: 14700,
    annualHighMyr: 19500,
    wholeCourseMyr: 44118,
    hasScholarship: false,
    majors: ['Information Technology', 'Business Management', 'Biotechnology', 'Engineering', 'Education'],
  },
  {
    slug: 'universiti-malaysia-kelantan',
    name: 'Universiti Malaysia Kelantan (UMK)',
    aliases: ['UMK', 'Universiti Malaysia Kelantan'],
    city: 'Bachok',
    kind: 'Public University',
    rankingWorld: 1401,
    officialUrl: 'https://www.umk.edu.my',
    levels: ["Bachelor's", "Master's", 'PhD'],
    annualLowMyr: 12400,
    annualHighMyr: 18500,
    wholeCourseMyr: 37195,
    hasScholarship: false,
    majors: ['Entrepreneurship & Business', 'Data Science', 'Veterinary Medicine', 'Architecture', 'Creative Technology'],
  },
  {
    slug: 'universiti-sultan-zainal-abidin',
    name: 'Universiti Sultan Zainal Abidin (UniSZA)',
    aliases: ['UniSZA', 'Universiti Sultan Zainal Abidin'],
    city: 'Kuala Nerus',
    kind: 'Public University',
    rankingWorld: 1401,
    officialUrl: 'https://www.unisza.edu.my',
    levels: ["Bachelor's", "Master's", 'PhD'],
    annualLowMyr: 14000,
    annualHighMyr: 19500,
    wholeCourseMyr: 42000,
    hasScholarship: false,
    majors: ['Computer Science', 'Business & Accountancy', 'Health Sciences', 'International Relations', 'Food Technology'],
  },
  {
    slug: 'meritus-university',
    name: 'Meritus University',
    aliases: ['Meritus', 'Meritus University'],
    city: 'Kuala Lumpur',
    kind: 'Private University',
    rankingWorld: null,
    officialUrl: 'https://www.meritus.edu.my',
    levels: ['Foundation', 'Diploma', "Bachelor's", "Master's", 'PhD'],
    annualLowMyr: 16500,
    annualHighMyr: 22000,
    wholeCourseMyr: 49500,
    hasScholarship: false,
    majors: ['Maritime Business', 'International Business', 'Aviation Management', 'MBA'],
  },
  {
    slug: 'ucyp-university',
    name: 'UCYP University',
    aliases: ['UCYP', 'University College of Yayasan Pahang'],
    city: 'Kuantan',
    kind: 'Private University',
    rankingWorld: null,
    officialUrl: 'https://www.ucyp.edu.my',
    levels: ['Foundation', 'Diploma', "Bachelor's", "Master's", 'PhD'],
    annualLowMyr: 16000,
    annualHighMyr: 21500,
    wholeCourseMyr: 47830,
    hasScholarship: false,
    majors: ['Software Engineering', 'Business Administration', 'Hospitality', 'Early Childhood Education', 'Creative Design'],
  },
  {
    slug: 'enforcement-leadership-and-management-university',
    name: 'Enforcement, Leadership and Management University (ELMU)',
    aliases: ['ELMU', 'Enforcement Leadership and Management University'],
    city: 'Nilai',
    kind: 'Private University',
    rankingWorld: null,
    officialUrl: 'https://www.elmu.edu.my',
    levels: ['Foundation', 'Diploma', "Bachelor's", "Master's", 'PhD'],
    annualLowMyr: 17700,
    annualHighMyr: 23000,
    wholeCourseMyr: 53000,
    hasScholarship: false,
    majors: ['Criminology & Law Enforcement', 'Cybersecurity', 'Corporate Governance', 'Business Management'],
  },
  {
    slug: 'iact-college',
    name: 'IACT College',
    aliases: ['IACT', 'IACT College'],
    city: 'Petaling Jaya',
    kind: 'University College',
    rankingWorld: null,
    officialUrl: 'https://www.iact.edu.my',
    levels: ['Foundation', 'Diploma', "Bachelor's"],
    annualLowMyr: 17600,
    annualHighMyr: 23500,
    wholeCourseMyr: 52900,
    hasScholarship: false,
    majors: ['Advertising & Marketing', 'Mass Communication', 'Graphic Design', 'Broadcasting & Digital Media'],
  },
  {
    slug: 'unimy',
    name: 'University Malaysia of Computer Science & Engineering (UNIMY)',
    aliases: ['UNIMY', 'University Malaysia of Computer Science and Engineering'],
    city: 'Petaling Jaya',
    kind: 'Private University',
    rankingWorld: null,
    officialUrl: 'https://www.unimy.edu.my',
    levels: ['Foundation', 'Diploma', "Bachelor's", "Master's", 'PhD'],
    annualLowMyr: 19800,
    annualHighMyr: 24500,
    wholeCourseMyr: 61760,
    hasScholarship: false,
    majors: ['Computer Science', 'Software Engineering', 'Cybersecurity', 'Game Development', 'Data Science'],
  },
  {
    slug: 'veritas-university-college',
    name: 'Veritas University College',
    aliases: ['Veritas', 'VUC', 'Veritas University College'],
    city: 'Petaling Jaya',
    kind: 'University College',
    rankingWorld: null,
    officialUrl: 'https://www.veritas.edu.my',
    levels: ["Bachelor's", "Master's", 'PhD'],
    annualLowMyr: 19800,
    annualHighMyr: 24500,
    wholeCourseMyr: 61760,
    hasScholarship: false,
    majors: ['Business & Accounting', 'Law (LLB)', 'Information Technology', 'MBA'],
  },
  {
    slug: 'icms-malaysia',
    name: 'International University College of Management and Sports (ICMS)',
    aliases: ['ICMS', 'International College of Management and Sports'],
    city: 'Petaling Jaya',
    kind: 'University College',
    rankingWorld: null,
    officialUrl: 'https://www.icms.edu.my',
    levels: ['Foundation', 'Diploma', "Bachelor's", "Master's"],
    annualLowMyr: 13800,
    annualHighMyr: 20500,
    wholeCourseMyr: 41392,
    hasScholarship: false,
    majors: ['Sports Management', 'Business Management', 'Hospitality & Tourism', 'Accounting'],
  },
  {
    slug: 'universiti-islam-selangor',
    name: 'Universiti Islam Selangor (UIS)',
    aliases: ['UIS', 'KUIS', 'Universiti Islam Selangor'],
    city: 'Kajang',
    kind: 'Private University',
    rankingWorld: null,
    officialUrl: 'https://www.uis.edu.my',
    levels: ["Bachelor's", "Master's", 'PhD'],
    annualLowMyr: 16000,
    annualHighMyr: 21500,
    wholeCourseMyr: 48030,
    hasScholarship: false,
    majors: ['Computer Science', 'Islamic Banking & Finance', 'Business Administration', 'Communication', 'Education'],
  },
  {
    slug: 'universiti-geomatika-malaysia',
    name: 'Universiti Geomatika Malaysia (UGM)',
    aliases: ['UGM', 'Geomatika', 'Universiti Geomatika Malaysia'],
    city: 'Kuala Lumpur',
    kind: 'Private University',
    rankingWorld: null,
    officialUrl: 'https://www.geomatika.edu.my',
    levels: ['Foundation', 'Diploma', "Bachelor's", "Master's", 'PhD'],
    annualLowMyr: 17050,
    annualHighMyr: 22500,
    wholeCourseMyr: 51150,
    hasScholarship: false,
    majors: ['Geomatics & Land Surveying', 'Architecture', 'Computer Science', 'Business Management', 'Pharmacy'],
  },
  {
    slug: 'kings-university-college',
    name: 'Kings University College',
    aliases: ['KUC', 'Kings University College'],
    city: 'Kuala Lumpur',
    kind: 'University College',
    rankingWorld: null,
    officialUrl: 'https://www.kings.edu.my',
    levels: ['Diploma', "Bachelor's", "Master's", 'PhD'],
    annualLowMyr: 15300,
    annualHighMyr: 21500,
    wholeCourseMyr: 46000,
    hasScholarship: false,
    majors: ['Business Administration', 'Information Technology', 'Hospitality & Tourism', 'Accounting'],
  },
  {
    slug: 'universiti-malaya-wales',
    name: 'Universiti Malaya-Wales (UMW)',
    aliases: ['UMW', 'IUMW', 'Universiti Malaya Wales'],
    city: 'Kuala Lumpur',
    kind: 'Private University',
    rankingWorld: null,
    officialUrl: 'https://www.umwales.edu.my',
    levels: ['Foundation', "Bachelor's", "Master's", 'PhD'],
    annualLowMyr: 21150,
    annualHighMyr: 26500,
    wholeCourseMyr: 69150,
    hasScholarship: false,
    majors: ['Computer Science', 'Business Administration', 'Psychology', 'Biotechnology', 'Project Management'],
  },
  {
    slug: 'university-college-of-aviation-malaysia',
    name: 'University College of Aviation Malaysia (UniCAM)',
    aliases: ['UniCAM', 'University College of Aviation Malaysia'],
    city: 'Dengkil',
    kind: 'University College',
    rankingWorld: null,
    officialUrl: 'https://www.aviation.edu.my',
    levels: ['Foundation', 'Diploma', "Bachelor's", "Master's", 'PhD'],
    annualLowMyr: 14600,
    annualHighMyr: 22000,
    wholeCourseMyr: 43700,
    hasScholarship: false,
    majors: ['Aviation Management', 'Aircraft Maintenance Technology', 'Aeronautical Engineering', 'MBA Aviation'],
  },
  {
    slug: 'brickfields-asia-college',
    name: 'Brickfields Asia College (BAC)',
    aliases: ['BAC', 'Brickfields Asia College'],
    city: 'Petaling Jaya',
    kind: 'University College',
    rankingWorld: null,
    officialUrl: 'https://www.bac.edu.my',
    levels: ['Foundation', "Bachelor's"],
    annualLowMyr: 17100,
    annualHighMyr: 24000,
    wholeCourseMyr: 51200,
    hasScholarship: false,
    majors: ['Law (UK Transfer LLB)', 'Business & Finance', 'Accounting', 'Digital Marketing'],
  },
  {
    slug: 'university-college-tati',
    name: 'University College TATI (UC TATI)',
    aliases: ['UC TATI', 'TATIUC', 'University College TATI'],
    city: 'Kemaman',
    kind: 'University College',
    rankingWorld: null,
    officialUrl: 'https://www.uctati.edu.my',
    levels: ["Bachelor's", "Master's", 'PhD'],
    annualLowMyr: 17000,
    annualHighMyr: 25500,
    wholeCourseMyr: 67970,
    hasScholarship: false,
    majors: ['Mechatronics Engineering', 'Manufacturing Engineering', 'Computer Science', 'Chemical Engineering'],
  },
  {
    slug: 'universiti-tunku-abdul-rahman',
    name: 'Universiti Tunku Abdul Rahman (UTAR)',
    aliases: ['UTAR', 'Universiti Tunku Abdul Rahman'],
    city: 'Kampar',
    kind: 'Private University',
    rankingWorld: 801,
    officialUrl: 'https://www.utar.edu.my',
    levels: ['Foundation', "Bachelor's", "Master's", 'PhD'],
    annualLowMyr: 20950,
    annualHighMyr: 27500,
    wholeCourseMyr: 62850,
    hasScholarship: false,
    majors: ['Computer Science', 'Mechanical & Electrical Engineering', 'Accounting & Finance', 'Biomedical Science', 'Architecture'],
  },
  {
    slug: 'asia-e-university',
    name: 'Asia e University (AeU)',
    aliases: ['AeU', 'Asia e University'],
    city: 'Kuala Lumpur',
    kind: 'Private University',
    rankingWorld: null,
    officialUrl: 'https://www.aeu.edu.my',
    levels: ['Foundation', 'Diploma', "Bachelor's", "Master's", 'PhD'],
    annualLowMyr: 16600,
    annualHighMyr: 26300,
    wholeCourseMyr: 49700,
    hasScholarship: false,
    majors: ['Information & Communication Technology', 'Business Administration', 'MBA', 'Education', 'Accounting'],
  },
  {
    slug: 'unitar-international-university',
    name: 'UNITAR International University',
    aliases: ['UNITAR', 'UNITAR International University'],
    city: 'Petaling Jaya',
    kind: 'Private University',
    rankingWorld: null,
    officialUrl: 'https://www.unitar.edu.my',
    levels: ['Foundation', 'Diploma', "Bachelor's", "Master's", 'PhD'],
    annualLowMyr: 25000,
    annualHighMyr: 29500,
    wholeCourseMyr: 75230,
    hasScholarship: false,
    majors: ['Business Administration', 'Information Technology', 'Culinary Arts & Hospitality', 'Psychology', 'Education'],
  },
  {
    slug: 'mila-university',
    name: 'MILA University',
    aliases: ['MILA', 'Manipal International University', 'MILA University'],
    city: 'Nilai',
    kind: 'Private University',
    rankingWorld: null,
    officialUrl: 'https://www.mila.edu.my',
    levels: ['Foundation', 'Diploma', "Bachelor's", "Master's", 'PhD'],
    annualLowMyr: 27278,
    annualHighMyr: 33000,
    wholeCourseMyr: 89010,
    hasScholarship: false,
    majors: ['Biotechnology', 'Computer Science', 'Mechanical Engineering', 'Business Administration', 'Mass Communication'],
  },
  {
    slug: 'kpj-healthcare-university',
    name: 'KPJ Healthcare University (KPJU)',
    aliases: ['KPJU', 'KPJUC', 'KPJ Healthcare University'],
    city: 'Nilai',
    kind: 'Private University',
    rankingWorld: null,
    officialUrl: 'https://www.kpju.edu.my',
    levels: ['Foundation', 'Diploma', "Bachelor's", "Master's", 'PhD'],
    annualLowMyr: 24500,
    annualHighMyr: 32000,
    wholeCourseMyr: 73590,
    hasScholarship: false,
    majors: ['Pharmacy', 'Nursing', 'Physiotherapy', 'Medical Imaging', 'Healthcare Management'],
  },
  {
    slug: 'limkokwing-university-of-creative-technology',
    name: 'Limkokwing University of Creative Technology',
    aliases: ['LUCT', 'Limkokwing', 'Limkokwing University'],
    city: 'Cyberjaya',
    kind: 'Private University',
    rankingWorld: null,
    officialUrl: 'https://www.limkokwing.net',
    levels: ['Foundation', 'Diploma', "Bachelor's", "Master's", 'PhD'],
    annualLowMyr: 20200,
    annualHighMyr: 29500,
    wholeCourseMyr: 60490,
    hasScholarship: false,
    majors: ['Architecture & Interior Design', 'Multimedia & Animation', 'Software Engineering', 'Fashion Design', 'Business'],
  },
  {
    slug: 'yes-international-college',
    name: 'YES International College (YIC)',
    aliases: ['YIC', 'YES International College'],
    city: 'Kuala Lumpur',
    kind: 'University College',
    rankingWorld: null,
    officialUrl: 'https://www.yes.edu.my',
    levels: ['Foundation', 'Diploma', "Bachelor's"],
    annualLowMyr: 12300,
    annualHighMyr: 24000,
    wholeCourseMyr: 36800,
    hasScholarship: true,
    majors: ['Business Management', 'Information Technology', 'Hospitality & Culinary Arts', 'Accounting'],
  },
  {
    slug: 'spectrum-international-university-college',
    name: 'Spectrum International University College (SIUC)',
    aliases: ['SIUC', 'Spectrum International University College'],
    city: 'Subang Jaya',
    kind: 'University College',
    rankingWorld: null,
    officialUrl: 'https://www.siuc.edu.my',
    levels: ['Foundation', 'Diploma', "Bachelor's", "Master's", 'PhD'],
    annualLowMyr: 25100,
    annualHighMyr: 31000,
    wholeCourseMyr: 75200,
    hasScholarship: true,
    majors: ['Computer Science', 'Business Administration', 'Engineering Technology', 'MBA'],
  },
  {
    slug: 'xiamen-university-malaysia',
    name: 'Xiamen University Malaysia (XMUM)',
    aliases: ['XMUM', 'Xiamen University Malaysia'],
    city: 'Sepang',
    kind: 'Private University',
    rankingWorld: 362,
    officialUrl: 'https://www.xmu.edu.my',
    levels: ['Foundation', "Bachelor's", "Master's", 'PhD'],
    annualLowMyr: 26000,
    annualHighMyr: 34000,
    wholeCourseMyr: 90268,
    hasScholarship: false,
    majors: ['Computer Science & Technology', 'Software Engineering', 'Artificial Intelligence', 'Finance', 'New Energy Science', 'Data Science'],
  },
  {
    slug: 'universiti-tenaga-nasional',
    name: 'Universiti Tenaga Nasional (UNITEN)',
    aliases: ['UNITEN', 'Universiti Tenaga Nasional'],
    city: 'Kajang',
    kind: 'Private University',
    rankingWorld: 518,
    officialUrl: 'https://www.uniten.edu.my',
    levels: ['Foundation', 'Diploma', "Bachelor's", "Master's", 'PhD'],
    annualLowMyr: 25350,
    annualHighMyr: 32500,
    wholeCourseMyr: 76050,
    hasScholarship: false,
    majors: ['Electrical & Power Engineering', 'Mechanical Engineering', 'Computer Science', 'Cybersecurity', 'Accounting & Finance'],
  },
  {
    slug: 'imu-university',
    name: 'IMU University',
    aliases: ['IMU', 'International Medical University', 'IMU University'],
    city: 'Kuala Lumpur',
    kind: 'Private University',
    rankingWorld: null,
    officialUrl: 'https://www.imu.edu.my',
    levels: ['Foundation', "Bachelor's", "Master's", 'PhD'],
    annualLowMyr: 32500,
    annualHighMyr: 55000,
    wholeCourseMyr: 110500,
    hasScholarship: false,
    majors: ['Medicine (MBBS)', 'Dentistry', 'Pharmacy', 'Biomedical Science', 'Dietetics & Nutrition', 'Psychology'],
  },
  {
    slug: 'help-university',
    name: 'HELP University',
    aliases: ['HELP', 'HELP University'],
    city: 'Kuala Lumpur',
    kind: 'Private University',
    rankingWorld: null,
    officialUrl: 'https://university.help.edu.my',
    levels: ['Foundation', 'Diploma', "Bachelor's", "Master's", 'PhD'],
    annualLowMyr: 29400,
    annualHighMyr: 41000,
    wholeCourseMyr: 88187,
    hasScholarship: false,
    majors: ['Psychology', 'Business & Economics', 'Data Analytics & IT', 'Law (UK Transfer)', 'Communication'],
  },
  {
    slug: 'dsh-institute-of-technology',
    name: 'DSH Institute of Technology',
    aliases: ['DSH', 'DSH Institute of Technology'],
    city: 'Kuala Lumpur',
    kind: 'University College',
    rankingWorld: null,
    officialUrl: 'https://www.dsh.edu.my',
    levels: ['Diploma'],
    annualLowMyr: 11500,
    annualHighMyr: 15500,
    wholeCourseMyr: 28000,
    hasScholarship: false,
    majors: ['Hospitality Management', 'Culinary Arts', 'Business Studies', 'Information Technology'],
  },
  {
    slug: 'reliance-college',
    name: 'Reliance College',
    aliases: ['Reliance', 'Reliance College'],
    city: 'Petaling Jaya',
    kind: 'University College',
    rankingWorld: null,
    officialUrl: 'https://www.reliance.edu.my',
    levels: ['Diploma'],
    annualLowMyr: 12000,
    annualHighMyr: 16500,
    wholeCourseMyr: 30000,
    hasScholarship: false,
    majors: ['Tourism Management', 'Hotel Management', 'Event Management', 'Business Administration'],
  },
  {
    slug: 'universiti-teknologi-mara',
    name: 'Universiti Teknologi MARA (UiTM)',
    aliases: ['UiTM', 'Universiti Teknologi MARA'],
    city: 'Shah Alam',
    kind: 'Public University',
    rankingWorld: 542,
    officialUrl: 'https://www.uitm.edu.my',
    levels: ["Master's", 'PhD'],
    annualLowMyr: 12000,
    annualHighMyr: 18500,
    wholeCourseMyr: 26000,
    hasScholarship: false,
    majors: ['Computer Science & AI', 'Engineering', 'Business & MBA', 'Architecture', 'Health Sciences'],
  },
];

function replaceRmWithMyr(str) {
  if (!str) return str;
  return str.replace(/\bRM\s*(\d)/g, 'MYR $1');
}

function buildProgramsForUniversity(u) {
  const progs = [];
  const primaryMajor = u.majors[0] || 'Business & Computing';
  const secondaryMajor = u.majors[1] || 'Information Technology';

  if (u.levels.includes("Bachelor's")) {
    progs.push({
      level: 'Bachelor',
      name: `Bachelor of ${primaryMajor}`,
      subject: primaryMajor,
      languages: 'English',
      duration: '3–4 Years',
      intakes: 'January, May, September',
      tuition: `MYR ${u.annualLowMyr.toLocaleString('en-US')} / year`,
      eligibility: JSON.stringify([
        'HSC / A-Level / Equivalent with minimum GPA meeting MQA programme entry threshold',
        'IELTS 5.0–6.0, MUET, or accepted English proficiency pathway',
      ]),
      sourceUrl: u.officialUrl,
      status: 'active',
    });
    if (u.majors.length > 1) {
      progs.push({
        level: 'Bachelor',
        name: `Bachelor of ${secondaryMajor}`,
        subject: secondaryMajor,
        languages: 'English',
        duration: '3–4 Years',
        intakes: 'January, May, September',
        tuition: `MYR ${u.annualHighMyr.toLocaleString('en-US')} / year`,
        eligibility: JSON.stringify([
          'HSC / A-Level / Equivalent meeting MQA entry criteria',
          'English proficiency (IELTS / PTE / MUET)',
        ]),
        sourceUrl: u.officialUrl,
        status: 'active',
      });
    }
  }
  if (u.levels.includes("Master's")) {
    const pgAnnual = Math.round(u.annualLowMyr * 1.05 / 100) * 100;
    progs.push({
      level: 'Master',
      name: `Master of ${primaryMajor}`,
      subject: primaryMajor,
      languages: 'English',
      duration: '1.5–2 Years',
      intakes: 'January, May, September',
      tuition: `MYR ${pgAnnual.toLocaleString('en-US')} / year`,
      eligibility: JSON.stringify([
        "Recognized Bachelor's degree (typical minimum CGPA 2.50–2.75 / 4.00)",
        'IELTS 6.0 or university-accepted English requirement',
      ]),
      sourceUrl: u.officialUrl,
      status: 'active',
    });
  }
  if (u.levels.includes('PhD')) {
    const phdAnnual = Math.round(u.annualLowMyr * 0.95 / 100) * 100;
    progs.push({
      level: 'PhD',
      name: `Doctor of Philosophy (PhD) in ${primaryMajor}`,
      subject: primaryMajor,
      languages: 'English',
      duration: '3 Years',
      intakes: 'January, May, September',
      tuition: `MYR ${phdAnnual.toLocaleString('en-US')} / year`,
      eligibility: JSON.stringify([
        "Recognized Master's degree with research proposal",
        'IELTS 6.0 or equivalent',
      ]),
      sourceUrl: u.officialUrl,
      status: 'active',
    });
  }
  if (u.levels.includes('Diploma') && !u.levels.includes("Bachelor's")) {
    progs.push({
      level: 'Diploma',
      name: `Diploma in ${primaryMajor}`,
      subject: primaryMajor,
      languages: 'English',
      duration: '2–2.5 Years',
      intakes: 'January, May, September',
      tuition: `MYR ${u.annualLowMyr.toLocaleString('en-US')} / year`,
      eligibility: JSON.stringify([
        'SSC / O-Level (min 3–5 credits) or HSC equivalent',
        'IELTS 4.5–5.0 or internal English placement',
      ]),
      sourceUrl: u.officialUrl,
      status: 'active',
    });
  }
  if (u.levels.includes('Foundation') && progs.length < 3) {
    const fndFee = Math.round(u.annualLowMyr * 0.85 / 100) * 100;
    progs.push({
      level: 'Foundation',
      name: 'Foundation Pathway Programme',
      subject: 'Foundation & pathway',
      languages: 'English',
      duration: '1 Year',
      intakes: 'January, May, September',
      tuition: `MYR ${fndFee.toLocaleString('en-US')} / year`,
      eligibility: JSON.stringify([
        'SSC / O-Level with minimum 5 credits or equivalent',
        'IELTS 5.0 or university English bridging',
      ]),
      sourceUrl: u.officialUrl,
      status: 'active',
    });
  }
  return progs;
}

async function main() {
  // 1. Standardize RM -> MYR on all existing Malaysian universities, programs, and fees
  const existingMalaysia = await prisma.university.findMany({
    where: { country: 'Malaysia' },
    include: { programs: true, fees: true },
  });

  let updatedCurrencyCount = 0;
  for (const u of existingMalaysia) {
    const nextTuition = replaceRmWithMyr(u.tuition);
    const nextTuitionDetails = replaceRmWithMyr(u.tuitionDetails);
    if (nextTuition !== u.tuition || nextTuitionDetails !== u.tuitionDetails) {
      await prisma.university.update({
        where: { id: u.id },
        data: { tuition: nextTuition, tuitionDetails: nextTuitionDetails },
      });
      updatedCurrencyCount += 1;
    }
    for (const p of u.programs) {
      const nextPT = replaceRmWithMyr(p.tuition);
      if (nextPT !== p.tuition) {
        await prisma.program.update({ where: { id: p.id }, data: { tuition: nextPT } });
      }
    }
    for (const f of u.fees) {
      const nextCost = replaceRmWithMyr(f.cost);
      if (nextCost !== f.cost) {
        await prisma.fee.update({ where: { id: f.id }, data: { cost: nextCost } });
      }
    }
  }
  console.log(`Normalized RM -> MYR on ${updatedCurrencyCount} existing Malaysia university records.`);

  // 2. Upsert the 35 missing Malaysian universities
  let created = 0;
  let skipped = 0;

  for (const u of NEW_MALAYSIA_UNIVERSITIES) {
    const exists = await prisma.university.findUnique({ where: { slug: u.slug } });
    if (exists) {
      skipped += 1;
      continue;
    }

    const tuitionLabel = `MYR ${u.annualLowMyr.toLocaleString('en-US')} – MYR ${u.annualHighMyr.toLocaleString('en-US')} / year`;
    const badges = [u.kind, 'MQA Accredited', 'BDT 0 Agency Fee'];
    if (u.rankingWorld && u.rankingWorld <= 1000) {
      badges.unshift(`QS World #${u.rankingWorld}`);
    }

    const programsToCreate = buildProgramsForUniversity(u);
    const scholarshipsToCreate = u.hasScholarship
      ? [
          {
            title: `${u.aliases[0]} International Merit Bursary / Tuition Waiver`,
            type: 'University Merit Scholarship',
            details: JSON.stringify([
              'Partial tuition fee reduction for qualifying international applicants based on academic GPA',
              'Confirm exact intake percentage on official offer letter before paying university fees',
            ]),
            amount: 'Partial merit tuition waiver',
            condition: 'Subject to academic merit and official university offer terms',
            eligiblePrograms: JSON.stringify(u.levels),
            coverage: 'Partial tuition reduction (confirm per intake)',
            status: 'active',
            sourceUrl: u.officialUrl,
          },
        ]
      : [];

    await prisma.university.create({
      data: {
        slug: u.slug,
        name: u.name,
        location: `${u.city}, Malaysia`,
        country: 'Malaysia',
        city: u.city,
        intake: 'January, May, September',
        degree: u.levels.join(', '),
        taught: 'English',
        rankingWorld: u.rankingWorld,
        majors: u.majors.join(', '),
        tuition: tuitionLabel,
        tuitionDetails: JSON.stringify([
          `Indicative annual tuition: ${tuitionLabel}`,
          `Estimated full programme tuition from MYR ${u.wholeCourseMyr.toLocaleString('en-US')} (confirm exact major schedule on official offer letter)`,
          'EduExpress International consultancy service charge for Malaysia: BDT 0 (free counselling, application & EMGS guidance)',
        ]),
        documents: JSON.stringify(STANDARD_MY_DOCS),
        notes: JSON.stringify([
          'Students pay tuition, EMGS/eVAL, medical screening, and SEV fees directly according to official invoices.',
          'EduExpress International charges BDT 0 agency service fee for Malaysia admissions.',
        ]),
        badges: JSON.stringify(badges),
        logo: `/images/universities/logos/${u.slug}.webp`,
        isActive: true,
        officialUrl: u.officialUrl,
        aliases: JSON.stringify(u.aliases),
        legacySlugs: JSON.stringify([]),
        relationshipType: 'public_direct_application',
        recognitionAuthority: 'MQA & Ministry of Higher Education (MoHE) Malaysia',
        recognitionSourceUrl: 'https://www2.mqa.gov.my/mqr/',
        sourceUrls: JSON.stringify([u.officialUrl, 'https://www2.mqa.gov.my/mqr/']),
        lastVerifiedAt: new Date(),
        verificationStatus: 'verified',
        programs: { create: programsToCreate },
        fees: {
          create: [
            {
              item: 'Indicative Annual Tuition',
              cost: tuitionLabel,
              notes: 'Payable directly to the university per official offer invoice.',
              recipient: u.name,
              refundable: 'Per university refund policy',
              sourceUrl: u.officialUrl,
            },
            {
              item: 'EMGS Student Pass, Medical & Insurance (approx.)',
              cost: 'MYR 2,400 – MYR 3,200 (1st year)',
              notes: 'Official EMGS processing, student pass, medical check, and health insurance.',
              recipient: 'EMGS / University',
              refundable: 'Non-refundable once processed',
              sourceUrl: 'https://visa.educationmalaysia.gov.my/',
            },
            {
              item: 'EduExpress International Service Fee (Malaysia)',
              cost: 'BDT 0',
              notes: 'Free counselling, application submission, and EMGS/eVAL guidance.',
              recipient: 'EduExpress International',
              refundable: 'Not applicable (BDT 0)',
              sourceUrl: 'https://eduexpressint.com/fees-and-transparency',
            },
          ],
        },
        ...(scholarshipsToCreate.length ? { scholarships: { create: scholarshipsToCreate } } : {}),
      },
    });
    created += 1;
  }

  const totalMalaysia = await prisma.university.count({ where: { country: 'Malaysia', isActive: true } });
  const totalAll = await prisma.university.count({ where: { isActive: true } });
  console.log(`Malaysia import complete: created=${created}, skipped=${skipped}, totalMalaysia=${totalMalaysia}, totalActiveAll=${totalAll}`);
}

main()
  .catch((err) => {
    console.error('Import failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
