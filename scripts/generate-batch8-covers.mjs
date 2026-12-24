import sharp from 'sharp';
import path from 'node:path';
import fs from 'node:fs';

const rootDir = process.cwd();
const coversDir = path.join(rootDir, 'public/updates/covers');
const logosDir = path.join(rootDir, 'public/images/universities/logos');
const eduLogoPath = path.join(rootDir, 'public/logo.png');

if (!fs.existsSync(coversDir)) {
  fs.mkdirSync(coversDir, { recursive: true });
}

function escapeXml(unsafe) {
  return String(unsafe).replace(/[<>&"']/g, (c) => {
    switch (c) {
      case '<': return '&lt;';
      case '>': return '&gt;';
      case '&': return '&amp;';
      case '"': return '&quot;';
      case "'": return '&apos;';
    }
  });
}

const posters = [
  {
    baseName: 'guangxi-normal-university-asean-full-scholarship-guide-2027',
    uniLogo: 'guangxi-normal-university.webp',
    category: 'SCHOLARSHIPS',
    categoryBg: '#1b7a57',
    accent: '#0f4a42',
    eyebrow: 'GUILIN, GUANGXI  ·  CSC AGENCY 10602',
    titleLines: ['Guangxi Normal', 'University (GXNU)'],
    subtitle: '2027–2028 Guangxi Gov ASEAN Full Scholarship',
    infoLine1: 'UG / Master / PhD  ·  English AI, Physics & Chemistry',
    infoLine2: 'HSK 4/5 & CSCA (UG)  ·  ASEAN Nationals Only',
    deadlineLabel: 'APPLICATION DEADLINE',
    deadline: '31 May 2027  ·  gxnu.liuguanbao.com',
    zhName: '广西师范大学',
    cityCode: 'GXNU  ·  GUILIN',
    badgeText: 'CSC 10602',
  },
  {
    baseName: 'shanghai-university-csc-silk-road-scholarship-guide-2027',
    uniLogo: 'shanghai-university.webp',
    category: 'SCHOLARSHIPS',
    categoryBg: '#b87503',
    accent: '#9a6000',
    eyebrow: 'SHANGHAI  ·  CSC AGENCY 10280',
    titleLines: ['Shanghai University (SHU)'],
    subtitle: '2027 CSC Silk Road Postgraduate Program',
    infoLine1: 'Cultural Heritage, Communication & Design (7 Tracks)',
    infoLine2: '10 Belt & Road Countries  ·  Direct Application Only',
    deadlineLabel: 'APPLICATION DEADLINE',
    deadline: '30 April 2027  ·  Dual Portal (Type B)',
    zhName: '上海大学',
    cityCode: 'SHU  ·  SHANGHAI',
    badgeText: 'CSC TYPE B · 10280',
  },
  {
    baseName: 'south-china-normal-university-master-chinese-language-education-2027',
    uniLogo: 'south-china-normal-university.webp',
    category: 'ADMISSIONS',
    categoryBg: '#0f4a42',
    accent: '#0c5c52',
    eyebrow: 'GUANGZHOU, GUANGDONG  ·  CSC AGENCY 10574',
    titleLines: ['South China Normal', 'University (SCNU)'],
    subtitle: '2027 MA International Chinese Language Education',
    infoLine1: '2 Years  ·  29,000 CNY/yr  ·  Dorm 1,000 CNY/mo',
    infoLine2: 'HSK 5 ≥ 180  ·  CGS, CIS & GD Province Grants',
    deadlineLabel: 'APPLICATION WINDOW',
    deadline: '1 Jan – 10 June 2027  ·  Beijing Time',
    zhName: '华南师范大学',
    cityCode: 'SCNU  ·  GUANGZHOU',
    badgeText: 'CSC 10574',
  },
  {
    baseName: 'china-pharmaceutical-university-undergraduate-admissions-guide-2027',
    uniLogo: 'cpu.webp',
    category: 'ADMISSIONS',
    categoryBg: '#0d7a6e',
    accent: '#0c6057',
    eyebrow: 'NANJING, JIANGSU  ·  CSC AGENCY 10316',
    titleLines: ['China Pharmaceutical', 'University (CPU)'],
    subtitle: '2027 Undergraduate Prospectus (Sept Intake)',
    infoLine1: 'English Pharmacy, Clinical Pharm & Cosmetic Science',
    infoLine2: '19,000–25,000 CNY/yr  ·  Official CSCA Matrix',
    deadlineLabel: 'APPLICATION DEADLINE',
    deadline: 'June 2027  ·  admission.cpu.edu.cn',
    zhName: '中国药科大学',
    cityCode: 'CPU  ·  NANJING',
    badgeText: 'NO. 1 PHARMACY',
  },
  {
    baseName: 'china-pharmaceutical-university-march-2027-chinese-language-program',
    uniLogo: 'cpu.webp',
    category: 'LANGUAGE',
    categoryBg: '#1b7a57',
    accent: '#0f5c43',
    eyebrow: 'JIANGNING CAMPUS, NANJING  ·  MARCH 2027',
    titleLines: ['China Pharmaceutical', 'University (CPU)'],
    subtitle: 'March 2027 Chinese Language Program (5 Mos)',
    infoLine1: '7,000 RMB Tuition  ·  2,500 RMB Dorm  ·  400 RMB Fee',
    infoLine2: 'Small Classes  ·  On-Campus Study  ·  X2 Visa Route',
    deadlineLabel: 'STRICT DEADLINE',
    deadline: '20 January 2027  ·  March–July 2027',
    zhName: '中国药科大学',
    cityCode: 'CPU  ·  NANJING',
    badgeText: 'MARCH 2027 INTAKE',
  },
  {
    baseName: 'china-pharmaceutical-university-csc-high-level-postgraduate-guide-2027',
    uniLogo: 'cpu.webp',
    category: 'SCHOLARSHIPS',
    categoryBg: '#b87503',
    accent: '#9a6000',
    eyebrow: 'NANJING, JIANGSU  ·  CSC TYPE B · 10316',
    titleLines: ['China Pharmaceutical', 'University (CPU)'],
    subtitle: '2027 CSC High-Level Postgraduate Scholarship',
    infoLine1: 'Master & PhD Full Funding  ·  Tuition, Dorm & Stipend',
    infoLine2: 'IELTS 6.5 / TOEFL 90 / HSK 4  ·  4-Stage Timeline',
    deadlineLabel: 'KEY DEADLINES',
    deadline: 'CPU: 28 Feb 2027  ·  CSC Portal: 15 Mar 2027',
    zhName: '中国药科大学',
    cityCode: 'CPU  ·  NANJING',
    badgeText: 'CSC TYPE B · 10316',
  },
  {
    baseName: 'shandong-university-master-admissions-scholarships-guide-2027',
    uniLogo: 'shandong-university.webp',
    category: 'ADMISSIONS',
    categoryBg: '#8b1e24',
    accent: '#7a191f',
    eyebrow: 'JINAN, SHANDONG  ·  PROJECT 985 · CSC 10422',
    titleLines: ['Shandong University (SDU)'],
    subtitle: '2027 International Master’s Admissions Guide',
    infoLine1: 'IELTS 6.0 / TOEFL 80 (C296)  ·  HSK 6 ≥ 180',
    infoLine2: '400 RMB Post-Pre-Admission  ·  6 Scholarship Tracks',
    deadlineLabel: 'KEY DEADLINES',
    deadline: 'CSC Type B: 6 Feb 2027  ·  Self-Financed: 31 May',
    zhName: '山东大学',
    cityCode: 'SDU  ·  JINAN',
    badgeText: 'PROJECT 985 · 10422',
  },
  {
    baseName: 'shandong-university-bachelor-admissions-csca-guide-2027',
    uniLogo: 'shandong-university.webp',
    category: 'ADMISSIONS',
    categoryBg: '#8b1e24',
    accent: '#7a191f',
    eyebrow: 'JINAN, SHANDONG  ·  PROJECT 985 · CSC 10422',
    titleLines: ['Shandong University (SDU)'],
    subtitle: '2027 International Bachelor’s & CSCA Guide',
    infoLine1: 'Mandatory CSCA Report  ·  HSK 5 ≥ 180 / IELTS 6.0',
    infoLine2: 'MoE Letter [2020] No. 12  ·  400 RMB Fee',
    deadlineLabel: 'KEY DEADLINES',
    deadline: 'CSC Type B: 6 Feb 2027  ·  Self-Financed: 31 May',
    zhName: '山东大学',
    cityCode: 'SDU  ·  JINAN',
    badgeText: 'PROJECT 985 · 10422',
  },
  {
    baseName: 'shandong-university-doctoral-phd-admissions-scholarships-guide-2027',
    uniLogo: 'shandong-university.webp',
    category: 'ADMISSIONS',
    categoryBg: '#8b1e24',
    accent: '#7a191f',
    eyebrow: 'JINAN, SHANDONG  ·  PROJECT 985 · CSC 10422',
    titleLines: ['Shandong University (SDU)'],
    subtitle: '2027 Doctoral (PhD) & Scholarship Guide',
    infoLine1: 'CSC Type B & China Studies Program (CSP)',
    infoLine2: 'HSK 6 ≥ 210 / IELTS 6.0  ·  Dual UG+PG Transcripts',
    deadlineLabel: 'KEY DEADLINES',
    deadline: 'CSC: 6 Feb  ·  CSP: 28 Feb  ·  Self-Financed: 31 May',
    zhName: '山东大学',
    cityCode: 'SDU  ·  JINAN',
    badgeText: 'PROJECT 985 · 10422',
  },
  {
    baseName: 'dalian-university-of-foreign-languages-undergraduate-admissions-guide-2027',
    uniLogo: 'dalian-university-of-foreign-languages.webp',
    cropCircleTop: true,
    category: 'ADMISSIONS',
    categoryBg: '#124e87',
    accent: '#104476',
    eyebrow: 'DALIAN, LIAONING  ·  CSC AGENCY 10172',
    titleLines: ['Dalian Univ of Foreign', 'Languages (DUFL)'],
    subtitle: '2027 Undergraduate Admission Brochure',
    infoLine1: '21,400 RMB/yr  ·  30+ Majors (Languages, Business, CS)',
    infoLine2: 'CSCA: Humanities Chinese & Math (Taken in Chinese)',
    deadlineLabel: 'APPLICATION WINDOW',
    deadline: '15 Oct 2026 – End of May 2027  ·  dlufl.17gz.org',
    zhName: '大连外国语大学',
    cityCode: 'DUFL  ·  DALIAN',
    badgeText: 'CSC 10172',
  },
  {
    baseName: 'shanghai-university-easyapply-admissions-faq-guide-2027',
    uniLogo: 'shanghai-university.webp',
    category: 'GUIDES',
    categoryBg: '#0c3733',
    accent: '#0f4a42',
    eyebrow: 'SHANGHAI  ·  SHU EASYAPPLY 2027–2028',
    titleLines: ['Shanghai University (SHU)'],
    subtitle: '118 Official Admissions FAQs & SLA Timelines',
    infoLine1: '500 CNY Fee  ·  14d Feedback  ·  7d Interview Notice',
    infoLine2: 'Degree (Q1–Q89) & Non-Degree (Q90–Q117) Handbook',
    deadlineLabel: 'PORTAL & TUITION WINDOW',
    deadline: '20 Working Days Prepayment  ·  apply.shu.edu.cn',
    zhName: '上海大学',
    cityCode: 'SHU  ·  SHANGHAI',
    badgeText: '118 OFFICIAL FAQS',
  },
  {
    baseName: 'dalian-university-of-foreign-languages-chinese-language-program-guide-2027',
    uniLogo: 'dalian-university-of-foreign-languages.webp',
    cropCircleTop: true,
    category: 'LANGUAGE',
    categoryBg: '#1b7a57',
    accent: '#0f5c43',
    eyebrow: 'DALIAN, LIAONING  ·  SCHOOL OF CHINESE STUDIES',
    titleLines: ['Dalian Univ of Foreign', 'Languages (DUFL)'],
    subtitle: '2027 Chinese Language Study (1 Wk – 2 Yrs)',
    infoLine1: '9,750 RMB/sem  ·  17,900 RMB/yr  ·  Dorms fr. 4,500',
    infoLine2: '9 Small-Class Levels  ·  X2 (≤1 Sem) / X1 (>1 Sem)',
    deadlineLabel: 'INTAKES & DEADLINES',
    deadline: 'March: End of Dec  ·  Sept: Mid-June 2027',
    zhName: '大连外国语大学',
    cityCode: 'DUFL  ·  DALIAN',
    badgeText: 'MARCH & SEPT 2027',
  },
];

// Pre-resize EduExpress International full-color logo once
const eduLogoBuf = await sharp(eduLogoPath)
  .resize({ height: 50, fit: 'inside' })
  .png()
  .toBuffer();
const eduLogoMeta = await sharp(eduLogoBuf).metadata();

async function prepareUniLogo(filename, cropCircleTop = false) {
  const fullPath = path.join(logosDir, filename);
  let img = sharp(fullPath).ensureAlpha();
  if (cropCircleTop) {
    // DUFL file includes calligraphy wordmark below the circular emblem — extract top circular emblem cleanly
    const meta = await img.metadata();
    const cropH = Math.round(meta.height * 0.77);
    img = sharp(fullPath)
      .ensureAlpha()
      .extract({ left: 0, top: 0, width: meta.width, height: cropH })
      .trim({ threshold: 10 });
  }
  return img
    .resize(176, 176, { fit: 'inside', withoutEnlargement: false })
    .png()
    .toBuffer();
}

async function generateCover(poster) {
  const width = 1200;
  const height = 630;
  const isTwoLine = poster.titleLines.length === 2;

  const titleSvg = isTwoLine
    ? `
      <text x="64" y="210" font-family="Lato, Arial, sans-serif" font-size="42" font-weight="900" fill="#101f1b" letter-spacing="-0.5">${escapeXml(poster.titleLines[0])}</text>
      <text x="64" y="256" font-family="Lato, Arial, sans-serif" font-size="42" font-weight="900" fill="#101f1b" letter-spacing="-0.5">${escapeXml(poster.titleLines[1])}</text>
    `
    : `
      <text x="64" y="226" font-family="Lato, Arial, sans-serif" font-size="43" font-weight="900" fill="#101f1b" letter-spacing="-0.5">${escapeXml(poster.titleLines[0])}</text>
    `;

  const subtitleY = isTwoLine ? 304 : 284;
  const ruleY = isTwoLine ? 330 : 316;
  const info1Y = isTwoLine ? 366 : 356;
  const info2Y = isTwoLine ? 398 : 390;

  const dividerX = 64 + (eduLogoMeta.width || 178) + 22;
  const badgeX = dividerX + 22;
  const badgeW = Math.max(134, poster.category.length * 11 + 32);

  const svg = `
  <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="rightPanel" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#0c3733"/>
        <stop offset="55%" stop-color="#0f4a42"/>
        <stop offset="100%" stop-color="#092926"/>
      </linearGradient>
      <filter id="cardShadow" x="-15%" y="-15%" width="130%" height="130%">
        <feDropShadow dx="0" dy="10" stdDeviation="16" flood-color="#041715" flood-opacity="0.35"/>
      </filter>
    </defs>

    <!-- Left crisp near-white editorial surface -->
    <rect x="0" y="0" width="830" height="${height}" fill="#fbfbf8"/>
    <rect x="0" y="0" width="830" height="6" fill="#0c3733"/>
    <rect x="0" y="0" width="220" height="6" fill="#e9a21b"/>

    <!-- Subtle grid hairline accents on left surface -->
    <line x1="64" y1="118" x2="766" y2="118" stroke="#e4e4dc" stroke-width="1"/>

    <!-- Logo separator & category pill -->
    <line x1="${dividerX}" y1="48" x2="${dividerX}" y2="94" stroke="#d5d5ca" stroke-width="1.5"/>
    <rect x="${badgeX}" y="53" width="${badgeW}" height="34" rx="6" fill="${poster.categoryBg}"/>
    <text x="${badgeX + badgeW / 2}" y="75" font-family="Lato, Arial, sans-serif" font-size="13" font-weight="800" fill="#ffffff" letter-spacing="1.4" text-anchor="middle">${escapeXml(poster.category)}</text>

    <rect x="${badgeX + badgeW + 10}" y="53" width="114" height="34" rx="6" fill="#ffffff" stroke="#d5d5ca" stroke-width="1.2"/>
    <text x="${badgeX + badgeW + 67}" y="75" font-family="Lato, Arial, sans-serif" font-size="12" font-weight="700" fill="#48564f" letter-spacing="1" text-anchor="middle">2027 INTAKE</text>

    <!-- Eyebrow location + agency -->
    <text x="64" y="156" font-family="Lato, Arial, sans-serif" font-size="14" font-weight="800" fill="#0f4a42" letter-spacing="1.6">${escapeXml(poster.eyebrow)}</text>

    <!-- University headline -->
    ${titleSvg}

    <!-- Program subtitle -->
    <text x="64" y="${subtitleY}" font-family="Lato, Arial, sans-serif" font-size="25" font-weight="700" fill="${poster.accent}">${escapeXml(poster.subtitle)}</text>

    <!-- Thin rule -->
    <rect x="64" y="${ruleY}" width="72" height="3" rx="1.5" fill="#e9a21b"/>

    <!-- Key verified highlights -->
    <text x="64" y="${info1Y}" font-family="Lato, Arial, sans-serif" font-size="19" font-weight="600" fill="#32403a">${escapeXml(poster.infoLine1)}</text>
    <text x="64" y="${info2Y}" font-family="Lato, Arial, sans-serif" font-size="18" font-weight="500" fill="#55635d">${escapeXml(poster.infoLine2)}</text>

    <!-- Deadline card -->
    <rect x="64" y="458" width="702" height="92" rx="12" fill="#ffffff" stroke="#e4e4dc" stroke-width="1.5"/>
    <rect x="64" y="458" width="6" height="92" rx="3" fill="#e9a21b"/>
    <text x="92" y="490" font-family="Lato, Arial, sans-serif" font-size="12" font-weight="800" fill="#6b7770" letter-spacing="1.6">${escapeXml(poster.deadlineLabel)}</text>
    <text x="92" y="526" font-family="Lato, Arial, sans-serif" font-size="22" font-weight="800" fill="#101f1b">${escapeXml(poster.deadline)}</text>

    <!-- Footer line -->
    <text x="64" y="592" font-family="Lato, Arial, sans-serif" font-size="14" font-weight="700" fill="#0c3733">eduexpressint.com</text>
    <text x="196" y="592" font-family="Lato, Arial, sans-serif" font-size="14" font-weight="400" fill="#6b7770">·  Verified Official University Notice  ·  Clear Costs in Writing</text>

    <!-- Right deep petrol-green University Crest Panel -->
    <rect x="830" y="0" width="370" height="${height}" fill="url(#rightPanel)"/>
    <rect x="828" y="0" width="4" height="${height}" fill="#e9a21b"/>

    <!-- Subtle concentric geometric rings -->
    <circle cx="1015" cy="250" r="195" fill="none" stroke="#ffffff" stroke-width="1" opacity="0.06"/>
    <circle cx="1015" cy="250" r="158" fill="none" stroke="#ffffff" stroke-width="1" opacity="0.1"/>
    <circle cx="1015" cy="250" r="134" fill="none" stroke="#e9a21b" stroke-width="2" opacity="0.55"/>

    <!-- Crisp white circular medallion for university crest -->
    <circle cx="1015" cy="250" r="122" fill="#ffffff" filter="url(#cardShadow)"/>

    <!-- Chinese university name & metadata below medallion -->
    <text x="1015" y="432" font-family="FZHei-B01, 'Droid Sans Fallback', sans-serif" font-size="28" font-weight="700" fill="#ffffff" text-anchor="middle">${escapeXml(poster.zhName)}</text>
    <text x="1015" y="466" font-family="Lato, Arial, sans-serif" font-size="14" font-weight="700" fill="#cfe0dc" letter-spacing="2" text-anchor="middle">${escapeXml(poster.cityCode)}</text>

    <!-- Highlight pill -->
    <rect x="900" y="498" width="230" height="36" rx="18" fill="rgba(255,255,255,0.12)" stroke="rgba(233,162,27,0.55)" stroke-width="1.2"/>
    <text x="1015" y="521" font-family="Lato, Arial, sans-serif" font-size="13" font-weight="800" fill="#f7d381" letter-spacing="1.2" text-anchor="middle">${escapeXml(poster.badgeText)}</text>

    <!-- Tiny official mark -->
    <text x="1015" y="592" font-family="Lato, Arial, sans-serif" font-size="12" font-weight="600" fill="#9fbab3" letter-spacing="1.5" text-anchor="middle">OFFICIAL INSTITUTION</text>
  </svg>
  `;

  const uniBuf = await prepareUniLogo(poster.uniLogo, poster.cropCircleTop);
  const uniMeta = await sharp(uniBuf).metadata();

  const uniLeft = Math.round(1015 - (uniMeta.width || 160) / 2);
  const uniTop = Math.round(250 - (uniMeta.height || 160) / 2);

  const composited = sharp(Buffer.from(svg)).composite([
    { input: eduLogoBuf, left: 64, top: 46 },
    { input: uniBuf, left: uniLeft, top: uniTop },
  ]);

  const jpgPath = path.join(coversDir, `${poster.baseName}.jpg`);
  const webpPath = path.join(coversDir, `${poster.baseName}.webp`);

  await composited.clone().jpeg({ quality: 92 }).toFile(jpgPath);
  await composited.clone().webp({ quality: 92 }).toFile(webpPath);

  console.log(`Generated: ${poster.baseName}.{jpg,webp}`);
}

async function run() {
  for (const poster of posters) {
    await generateCover(poster);
  }
  console.log(`All ${posters.length * 2} redesigned Batch 8 cover files generated successfully!`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
