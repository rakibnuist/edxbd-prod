import sharp from 'sharp';
import path from 'node:path';
import fs from 'node:fs';

const rootDir = process.cwd();
const coversDir = path.join(rootDir, 'public/updates/covers');

if (!fs.existsSync(coversDir)) {
  fs.mkdirSync(coversDir, { recursive: true });
}

function escapeXml(unsafe) {
  return unsafe.replace(/[<>&"']/g, (c) => {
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
    category: 'SCHOLARSHIPS',
    title: 'Guangxi Normal University (GXNU)',
    subtitle: '2027–2028 Guangxi Gov ASEAN Full Scholarship',
    info: 'Guilin · UG / Master / PhD · English AI, Physics & Chem · CSCA Required (UG)',
    deadline: 'Deadline: 31 May 2027 · ASEAN Nationals Only',
    primaryColor: '#10b981',
    badgeColor: '#059669',
  },
  {
    baseName: 'shanghai-university-csc-silk-road-scholarship-guide-2027',
    category: 'SCHOLARSHIPS',
    title: 'Shanghai University (SHU · 10280)',
    subtitle: '2027 CSC Silk Road Postgraduate Program',
    info: 'Heritage, Communication & Design · 7 Master/PhD Tracks · 10 Countries',
    deadline: 'Deadline: 30 April 2027 · Direct Application Only',
    primaryColor: '#f59e0b',
    badgeColor: '#d97706',
  },
  {
    baseName: 'south-china-normal-university-master-chinese-language-education-2027',
    category: 'ADMISSIONS',
    title: 'South China Normal University',
    subtitle: '2027 MA International Chinese Language Education',
    info: 'Guangzhou · 2 Years · 29,000 CNY/yr · HSK 5 ≥ 180 · CGS/CIS/GD Grants',
    deadline: 'Window: 1 Jan – 10 June 2027 (Beijing Time)',
    primaryColor: '#0ea5e9',
    badgeColor: '#0284c7',
  },
  {
    baseName: 'china-pharmaceutical-university-undergraduate-admissions-guide-2027',
    category: 'ADMISSIONS',
    title: 'China Pharmaceutical University',
    subtitle: '2027 Undergraduate Prospectus (Sept Intake)',
    info: 'Nanjing · Pharmacy, Clinical Pharm, Cosmetic Sci · CSCA Matrix · 19–25k CNY',
    deadline: 'Deadline: June 2027 · Agency No. 10316',
    primaryColor: '#14b8a6',
    badgeColor: '#0d9488',
  },
  {
    baseName: 'china-pharmaceutical-university-march-2027-chinese-language-program',
    category: 'LANGUAGE',
    title: 'China Pharmaceutical University',
    subtitle: 'March 2027 Chinese Language Program (5 Mos)',
    info: 'Jiangning Campus, Nanjing · 7,000 RMB Tuition · 2,500 RMB Dorm · X2 Visa',
    deadline: 'Deadline: 20 January 2027 · March–July 2027',
    primaryColor: '#10b981',
    badgeColor: '#059669',
  },
  {
    baseName: 'china-pharmaceutical-university-csc-high-level-postgraduate-guide-2027',
    category: 'SCHOLARSHIPS',
    title: 'China Pharmaceutical University',
    subtitle: '2027 CSC High-Level Postgraduate (Type B)',
    info: 'Agency 10316 · Master & PhD · IELTS 6.5 / TOEFL 90 / HSK 4 · Full Funding',
    deadline: 'CPU: 28 Feb 2027 · CSC Portal: 15 Mar 2027',
    primaryColor: '#f59e0b',
    badgeColor: '#d97706',
  },
  {
    baseName: 'shandong-university-master-admissions-scholarships-guide-2027',
    category: 'ADMISSIONS',
    title: 'Shandong University (SDU · 985)',
    subtitle: '2027 International Master’s Admissions Guide',
    info: 'Agency 10422 · Jinan · IELTS 6.0 / HSK 6 ≥ 180 · 400 RMB Post-Pre-Admission',
    deadline: 'CSC Type B: 6 Feb 2027 · Self-Financed: 31 May 2027',
    primaryColor: '#6366f1',
    badgeColor: '#4f46e5',
  },
  {
    baseName: 'shandong-university-bachelor-admissions-csca-guide-2027',
    category: 'ADMISSIONS',
    title: 'Shandong University (SDU · 985)',
    subtitle: '2027 International Bachelor’s & CSCA Guide',
    info: 'Mandatory CSCA Report · HSK 5 ≥ 180 / IELTS 6.0 · MoE No. 12 Rules',
    deadline: 'CSC Type B: 6 Feb 2027 · Self-Financed: 31 May 2027',
    primaryColor: '#0ea5e9',
    badgeColor: '#0284c7',
  },
  {
    baseName: 'shandong-university-doctoral-phd-admissions-scholarships-guide-2027',
    category: 'ADMISSIONS',
    title: 'Shandong University (SDU · 985)',
    subtitle: '2027 Doctoral (PhD) & Scholarship Guide',
    info: 'CSC 10422 · China Studies Program · HSK 6 ≥ 210 / IELTS 6.0 · Dual Transcripts',
    deadline: 'CSC: 6 Feb · CSP: 28 Feb · Self-Financed: 31 May 2027',
    primaryColor: '#8b5cf6',
    badgeColor: '#7c3aed',
  },
  {
    baseName: 'dalian-university-of-foreign-languages-undergraduate-admissions-guide-2027',
    category: 'ADMISSIONS',
    title: 'Dalian Univ of Foreign Languages',
    subtitle: '2027 Undergraduate Admission Brochure',
    info: 'CSC 10172 · 21,400 RMB/yr · CSCA Math & Humanities Chinese (in Chinese)',
    deadline: 'Window: 15 Oct 2026 – End of May 2027',
    primaryColor: '#06b6d4',
    badgeColor: '#0891b2',
  },
  {
    baseName: 'shanghai-university-easyapply-admissions-faq-guide-2027',
    category: 'GUIDES',
    title: 'Shanghai University EasyApply',
    subtitle: '2027–2028 Handbook: 118 Official FAQs',
    info: '500 CNY Fee · 14d Feedback · 7d Interview Notice · 20d Tuition Window',
    deadline: 'Degree (Q1–Q89) & Non-Degree (Q90–Q117) · apply.shu.edu.cn',
    primaryColor: '#3b82f6',
    badgeColor: '#2563eb',
  },
  {
    baseName: 'dalian-university-of-foreign-languages-chinese-language-program-guide-2027',
    category: 'LANGUAGE',
    title: 'Dalian Univ of Foreign Languages',
    subtitle: '2027 Chinese Language Study (1 Wk – 2 Yrs)',
    info: '9 Small-Class Levels · 9,750 RMB/sem · 17,900 RMB/yr · X1 & X2 Visas',
    deadline: 'March Intake: End of Dec · Sept Intake: Mid-June 2027',
    primaryColor: '#10b981',
    badgeColor: '#059669',
  },
];

async function generateCover(poster) {
  const width = 1200;
  const height = 630;

  const svg = `
  <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#091428"/>
        <stop offset="50%" stop-color="#0f2142"/>
        <stop offset="100%" stop-color="#081020"/>
      </linearGradient>
      <linearGradient id="cardGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="rgba(255, 255, 255, 0.08)"/>
        <stop offset="100%" stop-color="rgba(255, 255, 255, 0.02)"/>
      </linearGradient>
      <linearGradient id="accentGrad" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="${poster.primaryColor}"/>
        <stop offset="100%" stop-color="#38bdf8"/>
      </linearGradient>
    </defs>

    <rect width="${width}" height="${height}" fill="url(#bgGrad)"/>
    <circle cx="1050" cy="120" r="320" fill="${poster.primaryColor}" opacity="0.12" filter="blur(60px)"/>
    <circle cx="150" cy="520" r="280" fill="#38bdf8" opacity="0.08" filter="blur(50px)"/>

    <rect x="50" y="50" width="1100" height="530" rx="24" fill="url(#cardGrad)" stroke="rgba(255, 255, 255, 0.12)" stroke-width="1.5"/>

    <g transform="translate(90, 95)">
      <rect width="190" height="36" rx="18" fill="${poster.badgeColor}" opacity="0.9"/>
      <text x="95" y="23" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="14" font-weight="700" fill="#ffffff" letter-spacing="1.5" text-anchor="middle">
        ${escapeXml(poster.category)}
      </text>
    </g>

    <g transform="translate(300, 95)">
      <rect width="180" height="36" rx="18" fill="rgba(255, 255, 255, 0.1)" stroke="rgba(255, 255, 255, 0.2)" stroke-width="1"/>
      <text x="90" y="23" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="14" font-weight="600" fill="#e2e8f0" letter-spacing="1" text-anchor="middle">
        2027 ADMISSIONS
      </text>
    </g>

    <text x="90" y="215" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="44" font-weight="800" fill="#ffffff">
      ${escapeXml(poster.title)}
    </text>

    <text x="90" y="280" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="29" font-weight="600" fill="url(#accentGrad)">
      ${escapeXml(poster.subtitle)}
    </text>

    <text x="90" y="340" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="20" font-weight="400" fill="#cbd5e1">
      ${escapeXml(poster.info)}
    </text>

    <rect x="90" y="380" width="1020" height="1" fill="rgba(255, 255, 255, 0.12)"/>

    <g transform="translate(90, 420)">
      <rect width="1020" height="75" rx="14" fill="rgba(0, 0, 0, 0.35)" stroke="rgba(255, 255, 255, 0.08)" stroke-width="1"/>
      <text x="35" y="45" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="20" font-weight="600" fill="#f8fafc">
        ${escapeXml(poster.deadline)}
      </text>
    </g>

    <g transform="translate(90, 530)">
      <text x="0" y="0" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="16" font-weight="600" fill="#94a3b8">
        EduExpress International · Verified Institutional Admissions &amp; Official CSC Circular Data
      </text>
    </g>
  </svg>
  `;

  const jpgPath = path.join(coversDir, `${poster.baseName}.jpg`);
  const webpPath = path.join(coversDir, `${poster.baseName}.webp`);

  await sharp(Buffer.from(svg)).jpeg({ quality: 90 }).toFile(jpgPath);
  await sharp(Buffer.from(svg)).webp({ quality: 90 }).toFile(webpPath);

  console.log(`Generated: ${path.basename(jpgPath)} & ${path.basename(webpPath)}`);
}

async function run() {
  for (const poster of posters) {
    await generateCover(poster);
  }
  console.log(`All ${posters.length * 2} Batch 8 cover files generated successfully!`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
