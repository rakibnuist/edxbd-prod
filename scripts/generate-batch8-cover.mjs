import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const outDir = path.join(process.cwd(), 'public/updates/covers');
fs.mkdirSync(outDir, { recursive: true });

const slug = 'njupt-csc-high-level-postgraduate-scholarship-guide-2027';
const svg = `
<svg width="1200" height="630" viewBox="0 0 1200 630" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#061a2b"/>
      <stop offset="55%" stop-color="#0b2b45"/>
      <stop offset="100%" stop-color="#12436b"/>
    </linearGradient>
    <radialGradient id="glow" cx="85%" cy="18%" r="45%">
      <stop offset="0%" stop-color="#a3e635" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="#a3e635" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect width="1200" height="630" fill="url(#glow)"/>
  <rect x="64" y="64" width="330" height="40" rx="20" fill="#a3e635" fill-opacity="0.16" stroke="#a3e635" stroke-opacity="0.45"/>
  <text x="84" y="90" font-family="Arial, sans-serif" font-size="16" font-weight="700" fill="#a3e635" letter-spacing="1.2">CSC TYPE B · AGENCY 10293</text>
  <text x="64" y="185" font-family="Arial, sans-serif" font-size="48" font-weight="900" fill="#ffffff">NJUPT 2027 CSC High-Level</text>
  <text x="64" y="245" font-family="Arial, sans-serif" font-size="48" font-weight="900" fill="#a3e635">Postgraduate Scholarship</text>
  <text x="64" y="310" font-family="Arial, sans-serif" font-size="24" font-weight="600" fill="#cbd5e1">Nanjing University of Posts and Telecommunications (南京邮电大学)</text>
  <rect x="64" y="365" width="1072" height="1" fill="#ffffff" fill-opacity="0.15"/>
  <text x="64" y="425" font-family="Arial, sans-serif" font-size="22" font-weight="700" fill="#ffffff">• Master’s (2 Yrs, English): AI, CS, Electronic Info, MBA</text>
  <text x="64" y="465" font-family="Arial, sans-serif" font-size="22" font-weight="700" fill="#ffffff">• PhD (4 Yrs, Eng/Chi): Info &amp; Comm Eng, Cyber Security, Optics, Control</text>
  <text x="64" y="505" font-family="Arial, sans-serif" font-size="22" font-weight="700" fill="#a3e635">• Deadline: February 28, 2027 · Full Tuition + Dorm + Stipend</text>
  <text x="64" y="575" font-family="Arial, sans-serif" font-size="18" font-weight="700" fill="#94a3b8">EDUEXPRESS INTERNATIONAL · EVIDENCE-FIRST ADMISSIONS</text>
</svg>`;

const jpgPath = path.join(outDir, `${slug}.jpg`);
const webpPath = path.join(outDir, `${slug}.webp`);

await sharp(Buffer.from(svg)).jpeg({ quality: 90 }).toFile(jpgPath);
await sharp(Buffer.from(svg)).webp({ quality: 90 }).toFile(webpPath);

console.log('✓ Generated cover:', jpgPath, 'and', webpPath);
