#!/usr/bin/env node
/**
 * Builds the 12-slide 16:9 vector PDF presentation for SlideShare (and press/OSF/Dataverse):
 *   open-data/dist/EduExpress_Bangladesh_Study_Abroad_Cost_Scholarship_Benchmark_2027_SlideShare.pdf
 *
 * Uses EduExpress International's "near-white clear desk" brand system (.agents/skills/eduexpress/SKILL.md),
 * self-hosted Archivo typography (public/fonts/archivo-latin.woff2), real logo (public/logo.png),
 * inline SVG charts, and real clickable PDF hyperlinks to https://eduexpressint.com/...
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, 'open-data', 'dist');
const HTML_PATH = path.join(OUT_DIR, 'slideshare-deck-2027.html');
const PDF_PATH = path.join(
  OUT_DIR,
  'EduExpress_Bangladesh_Study_Abroad_Cost_Scholarship_Benchmark_2027_SlideShare.pdf',
);

const CHROME_CANDIDATES = [
  '/home/rakib/.cache/ms-playwright/chromium-1254/chrome-linux64/chrome',
  '/snap/bin/brave',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/usr/bin/google-chrome',
];

const chromeBin = CHROME_CANDIDATES.find((p) => fs.existsSync(p));
if (!chromeBin) {
  throw new Error('No headless Chromium/Brave binary found for PDF generation.');
}

const archivoB64 = fs
  .readFileSync(path.join(ROOT, 'public', 'fonts', 'archivo-latin.woff2'))
  .toString('base64');
const logoB64 = fs.readFileSync(path.join(ROOT, 'public', 'logo.png')).toString('base64');

const TOTAL_SLIDES = 12;

function slideChrome(num, sectionLabel, sourceLabel, sourceHref, bodyHtml) {
  const numStr = String(num).padStart(2, '0');
  return `
  <section class="slide">
    <header class="s-header">
      <div class="s-pill">${sectionLabel}</div>
      <div class="s-brand">
        <img src="data:image/png;base64,${logoB64}" alt="EduExpress International" class="s-logo" />
        <span>EduExpress International &middot; Dhaka</span>
      </div>
    </header>
    <main class="s-body">
      ${bodyHtml}
    </main>
    <footer class="s-footer">
      <div class="f-left">
        <span>Open Benchmark (CC BY 4.0) &middot; Verified 29 Nov 2026 &middot;</span>
        <a href="${sourceHref}">${sourceLabel}</a>
      </div>
      <div class="f-right">${numStr} / ${TOTAL_SLIDES}</div>
    </footer>
  </section>`;
}

// Horizontal bar chart SVG for Slide 2 (12 active countries)
function countryCoverageSvg() {
  const rows = [
    { name: 'China (Flagship)', count: 354, color: '#0c3733', note: '93 cities · 306/306 CSC' },
    { name: 'Malaysia (Wave 1)', count: 15, color: '#0f4a42', note: 'BDT 0 consultancy fee' },
    { name: 'United Kingdom (Wave 1)', count: 8, color: '#0f4a42', note: 'BDT 0 consultancy fee' },
    { name: 'Finland (Wave 1)', count: 6, color: '#1b7a57', note: 'English STEM & Business' },
    { name: 'Hungary (Wave 1)', count: 6, color: '#1b7a57', note: 'Stipendium Hungaricum' },
    { name: 'South Korea (Wave 1)', count: 6, color: '#1b7a57', note: 'GKS & D-2 pathways' },
    { name: 'Cyprus, Georgia, Greece, Thailand', count: 16, color: '#e9a21b', note: '4 universities each' },
    { name: 'Croatia & Malta', count: 6, color: '#6b7770', note: '3 universities each' },
  ];
  const barMax = 290;
  // Use sqrt scale so China doesn't crush 15/8/6 into unreadable slivers, clearly labeled
  const scale = (v) => Math.max(18, Math.round((Math.sqrt(v) / Math.sqrt(354)) * barMax));

  let y = 14;
  const items = rows
    .map((r) => {
      const w = scale(r.count);
      const line = `
        <text x="0" y="${y + 13}" font-size="12.5" font-weight="600" fill="#101f1b">${r.name}</text>
        <rect x="225" y="${y}" width="${barMax}" height="18" rx="4" fill="#f1f1ea" />
        <rect x="225" y="${y}" width="${w}" height="18" rx="4" fill="${r.color}" />
        <text x="${225 + w + 8}" y="${y + 13}" font-size="12.5" font-weight="700" fill="#0c3733">${r.count}</text>
        <text x="565" y="${y + 13}" font-size="11.5" fill="#48564f">${r.note}</text>
      `;
      y += 33;
      return line;
    })
    .join('');

  return `<svg viewBox="0 0 740 278" width="100%" height="260" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Verified universities across 12 destinations">${items}</svg>`;
}

// Quartile range SVG chart for Slide 4 (Explicit single-year China CNY tuition)
function chinaQuartileSvg() {
  const rows = [
    { label: 'Chinese-Taught Bachelor', n: 192, min: 12000, q1: 15000, med: 16000, q3: 20000 },
    { label: 'English-Taught Bachelor', n: 525, min: 4900, q1: 16000, med: 18000, q3: 24000 },
    { label: 'All Explicit Programs', n: 1559, min: 4900, q1: 16000, med: 19800, q3: 25000 },
    { label: "Master's Programs", n: 342, min: 8000, q1: 20000, med: 22000, q3: 27000 },
    { label: 'PhD Programs', n: 254, min: 10000, q1: 24000, med: 28000, q3: 34000 },
  ];
  const x0 = 215;
  const plotW = 460;
  const maxCny = 40000;
  const xOf = (cny) => x0 + Math.round((Math.min(cny, maxCny) / maxCny) * plotW);

  const ticks = [0, 10000, 20000, 30000, 40000]
    .map((t) => {
      const tx = xOf(t);
      return `
        <line x1="${tx}" y1="16" x2="${tx}" y2="230" stroke="#e4e4dc" stroke-width="1" stroke-dasharray="${t === 0 ? 'none' : '3,3'}" />
        <text x="${tx}" y="250" text-anchor="middle" font-size="11" fill="#6b7770">CNY ${(t / 1000).toFixed(0)}k</text>
      `;
    })
    .join('');

  let y = 30;
  const bars = rows
    .map((r, idx) => {
      const xMin = xOf(r.min);
      const xQ1 = xOf(r.q1);
      const xMed = xOf(r.med);
      const xQ3 = xOf(r.q3);
      const highlight = idx === 1;
      const g = `
        <text x="0" y="${y + 14}" font-size="12.5" font-weight="${highlight ? '700' : '600'}" fill="#101f1b">${r.label}</text>
        <text x="0" y="${y + 28}" font-size="10.5" fill="#6b7770">n = ${r.n.toLocaleString()} explicit rows</text>
        <line x1="${xMin}" y1="${y + 14}" x2="${xQ3 + 22}" y2="${y + 14}" stroke="#9aa7a0" stroke-width="2" />
        <circle cx="${xMin}" cy="${y + 14}" r="3.5" fill="#6b7770" />
        <rect x="${xQ1}" y="${y + 3}" width="${Math.max(12, xQ3 - xQ1)}" height="22" rx="4" fill="${highlight ? '#0c3733' : '#1b7a57'}" fill-opacity="${highlight ? '0.92' : '0.24'}" stroke="${highlight ? '#0c3733' : '#1b7a57'}" stroke-width="1.5" />
        <line x1="${xMed}" y1="${y + 1}" x2="${xMed}" y2="${y + 27}" stroke="#e9a21b" stroke-width="3.5" />
        <text x="${xQ3 + 30}" y="${y + 18}" font-size="12" font-weight="700" fill="#0c3733">Median CNY ${r.med.toLocaleString()}</text>
      `;
      y += 42;
      return g;
    })
    .join('');

  return `<svg viewBox="0 0 850 264" width="100%" height="245" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="China explicit annual CNY tuition quartiles">${ticks}${bars}</svg>`;
}

// Top 10 Chinese Cities SVG bar chart for Slide 5
function topCitiesSvg() {
  const cities = [
    ['Beijing', 45],
    ['Shanghai', 26],
    ['Nanjing', 19],
    ['Wuhan', 15],
    ['Tianjin', 13],
    ['Guangzhou', 11],
    ['Hangzhou', 11],
    ['Shenyang', 11],
    ['Chengdu', 9],
    ['Harbin', 9],
  ];
  let y = 10;
  const maxW = 240;
  const items = cities
    .map(([city, cnt], i) => {
      const w = Math.round((cnt / 45) * maxW);
      const row = `
        <text x="0" y="${y + 13}" font-size="12" font-weight="600" fill="#101f1b">${city}</text>
        <rect x="92" y="${y + 1}" width="${maxW}" height="15" rx="3" fill="#f1f1ea" />
        <rect x="92" y="${y + 1}" width="${w}" height="15" rx="3" fill="${i < 3 ? '#0c3733' : '#1b7a57'}" />
        <text x="${92 + w + 8}" y="${y + 13}" font-size="12" font-weight="700" fill="#0c3733">${cnt}</text>
      `;
      y += 24;
      return row;
    })
    .join('');
  return `<svg viewBox="0 0 380 256" width="100%" height="248" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Top 10 Chinese cities in catalog">${items}</svg>`;
}

const slidesHtml = [
  // SLIDE 1 — COVER
  `
  <section class="slide slide-cover">
    <div class="cover-top">
      <div class="cover-brand">
        <img src="data:image/png;base64,${logoB64}" alt="EduExpress International" class="cover-logo" />
        <div>
          <div class="cover-org">EduExpress International</div>
          <div class="cover-suborg">Evidence-First Education Consultancy &middot; Dhanmondi, Dhaka &middot; Est. 2018</div>
        </div>
      </div>
      <div class="cover-badge">OPEN DATA BENCHMARK &middot; CC BY 4.0</div>
    </div>

    <div class="cover-main">
      <div class="cover-kicker">BANGLADESH OUTBOUND HIGHER EDUCATION &middot; 2027 EDITION</div>
      <h1>Bangladesh Study Abroad Cost &amp; Scholarship Benchmark</h1>
      <p class="cover-lead">
        Line-by-line institutional tuition, separated arrival &amp; living fees, Bangladesh Bank Student File rules,
        and official recognition checks across <strong>417 verified universities</strong> and <strong>32 global destinations</strong>.
      </p>

      <div class="cover-kpis">
        <div class="ckpi">
          <div class="ckpi-val">417</div>
          <div class="ckpi-lbl">Verified Active Universities<br/><span>12 active destinations</span></div>
        </div>
        <div class="ckpi">
          <div class="ckpi-val">354</div>
          <div class="ckpi-lbl">Chinese Universities<br/><span>93 cities &middot; 306/306 CSC</span></div>
        </div>
        <div class="ckpi">
          <div class="ckpi-val">2,008</div>
          <div class="ckpi-lbl">Structured Programs<br/><span>1,627 itemized fee rows</span></div>
        </div>
        <div class="ckpi">
          <div class="ckpi-val">32</div>
          <div class="ckpi-lbl">Global Matrix Countries<br/><span>748 university + 54 national awards</span></div>
        </div>
      </div>
    </div>

    <div class="cover-footer">
      <div>
        <strong>Better education. Clear costs. Written proof.</strong> &nbsp;&middot;&nbsp;
        <a href="https://eduexpressint.com/bangladesh-study-abroad-market">eduexpressint.com/bangladesh-study-abroad-market</a>
      </div>
      <div>
        Zenodo DOI: <a href="https://doi.org/10.5281/zenodo.24553975">10.5281/zenodo.24553975</a> &nbsp;&middot;&nbsp; 29 Nov 2026
      </div>
    </div>
  </section>`,

  // SLIDE 2 — EXECUTIVE SNAPSHOT
  slideChrome(
    2,
    'LIVE CATALOG OVERVIEW',
    'eduexpressint.com/bangladesh-study-abroad-market.json',
    'https://eduexpressint.com/bangladesh-study-abroad-market.json',
    `
    <h2>One verified catalog — 417 universities across 12 active countries</h2>
    <p class="lead">Unlike opaque agency brochures, every record separates university tuition from living, hostel, insurance, and visa charges and links directly to official sources.</p>
    <div class="grid-4 mt-16">
      <div class="card stat-card"><div class="stat-num">417</div><div class="stat-lbl">Verified Active Universities</div><div class="stat-note">100% with official source links</div></div>
      <div class="card stat-card"><div class="stat-num">2,008</div><div class="stat-lbl">Degree &amp; Language Programs</div><div class="stat-note">1,785 in China alone</div></div>
      <div class="card stat-card"><div class="stat-num">1,627</div><div class="stat-lbl">Itemized Non-Tuition Rows</div><div class="stat-note">Dorm, insurance, medical, EMGS</div></div>
      <div class="card stat-card"><div class="stat-num">802</div><div class="stat-lbl">Total Scholarship Tracks</div><div class="stat-note">748 university + 54 flagship national</div></div>
    </div>
    <div class="card mt-18">
      <div class="card-title">Verified Active Universities by Destination (12 Active Countries · Visual Scale: &radic;n)</div>
      ${countryCoverageSvg()}
    </div>
    `,
  ),

  // SLIDE 3 — MACRO SHIFT
  slideChrome(
    3,
    'MARKET FUNDAMENTALS · 2027',
    'eduexpressint.com/bangladesh-study-abroad-market',
    'https://eduexpressint.com/bangladesh-study-abroad-market',
    `
    <h2>Why Bangladeshi families are shifting beyond the Western "Big 4"</h2>
    <p class="lead">Currency pressure and tighter 2027 Western post-study immigration rules have made predictable, cost-verified Asian and European pathways the central choice for middle-income families.</p>
    <div class="grid-2 mt-18">
      <div class="card">
        <div class="tag tag-clay">MACRO &amp; FX PRESSURE</div>
        <h3>~30% BDT depreciation in under 3 years</h3>
        <p class="body-p">With ~8.7–8.8% inflation and AD bank USD spreads, Bangladeshi parents reject bundled "package estimates" and audit 4-year total cost of ownership line by line before committing.</p>
        <ul class="bullet">
          <li><strong>50,000+</strong> tertiary Bangladeshi students abroad (OECD baseline)</li>
          <li><strong>~100,000</strong> broader annual outbound estimate across all study levels</li>
          <li><strong>~12,700</strong> Bangladeshi students in the UK (HESA 2024–25)</li>
        </ul>
      </div>
      <div class="card">
        <div class="tag tag-petrol">2027 POLICY TIGHTENING</div>
        <h3>Stricter Western visa &amp; work thresholds</h3>
        <p class="body-p">Policy changes across traditional English-speaking hubs are accelerating interest in China, Malaysia, Hungary, South Korea, and Finland.</p>
        <ul class="bullet">
          <li><strong>UK Graduate Route:</strong> reduced to <strong>18 months</strong> for most non-PhD applicants from 1 January 2027</li>
          <li><strong>Canada &amp; Australia:</strong> federal permit caps and higher liquid solvency hurdles</li>
          <li><strong>Decision unit:</strong> 49% of Bangladesh is under age 24; guardians co-decide ~50% of enrollments</li>
        </ul>
      </div>
    </div>
    <div class="callout mt-16">
      <strong>Governance gap in Dhaka:</strong> Roughly 429 education consultancies operate across Bangladesh (~61% in Dhaka), yet almost none publish verifiable, date-stamped fee tables before capturing a lead.
      Explore the full interactive report at <a href="https://eduexpressint.com/bangladesh-study-abroad-market">eduexpressint.com/bangladesh-study-abroad-market</a>.
    </div>
    `,
  ),

  // SLIDE 4 — CHINA TUITION QUARTILES
  slideChrome(
    4,
    'CHINA FLAGSHIP BENCHMARK',
    'eduexpressint.com/china-study-report-bangladesh',
    'https://eduexpressint.com/china-study-report-bangladesh',
    `
    <h2>China annual tuition quartiles — 1,559 explicit single-year CNY rows</h2>
    <p class="lead">Strict methodology: quartiles include <strong>only</strong> verified programs stating one explicit annual CNY fee—never averaged ranges, never mixed with hostel fees, and never converted with synthetic FX.</p>
    <div class="card mt-14">
      <div class="card-title">Interquartile Tuition Spread (Q1 to Q3) &amp; Median (Gold Marker) — Before Scholarship Waivers</div>
      ${chinaQuartileSvg()}
    </div>
    <table class="data-table mt-12">
      <thead>
        <tr>
          <th>Program Category</th>
          <th class="num">Explicit Rows</th>
          <th class="num">Min (CNY)</th>
          <th class="num">Q1 — 25th</th>
          <th class="num">Median — 50th</th>
          <th class="num">Q3 — 75th</th>
          <th class="num">Max (CNY)</th>
        </tr>
      </thead>
      <tbody>
        <tr><td><strong>All Explicit China Programs</strong></td><td class="num">1,559</td><td class="num">4,900</td><td class="num">16,000</td><td class="num hl">19,800</td><td class="num">25,000</td><td class="num">350,000</td></tr>
        <tr class="row-tint"><td><strong>English-Taught Bachelor</strong></td><td class="num">525</td><td class="num">4,900</td><td class="num">16,000</td><td class="num hl">18,000</td><td class="num">24,000</td><td class="num">350,000</td></tr>
        <tr><td>Chinese-Taught Bachelor</td><td class="num">192</td><td class="num">12,000</td><td class="num">15,000</td><td class="num hl">16,000</td><td class="num">20,000</td><td class="num">52,000</td></tr>
        <tr><td>Master's Programs</td><td class="num">342</td><td class="num">8,000</td><td class="num">20,000</td><td class="num hl">22,000</td><td class="num">27,000</td><td class="num">120,000</td></tr>
        <tr><td>PhD Programs</td><td class="num">254</td><td class="num">10,000</td><td class="num">24,000</td><td class="num hl">28,000</td><td class="num">34,000</td><td class="num">130,000</td></tr>
      </tbody>
    </table>
    `,
  ),

  // SLIDE 5 — CHINA ARRIVAL FEES & TOP CITIES
  slideChrome(
    5,
    'NON-TUITION FEES & CITY COVERAGE',
    'eduexpressint.com/china-study-report.json',
    'https://eduexpressint.com/china-study-report.json',
    `
    <h2>Separated arrival fees &amp; 93-city Chinese university coverage</h2>
    <p class="lead">Mandatory arrival charges are published separately from tuition so students on "100% tuition waiver" scholarships still budget accurately for dormitory, insurance, health verification, and residence permits.</p>
    <div class="grid-2-asym mt-16">
      <div class="card">
        <div class="card-title">Verified Non-Tuition Fee Benchmarks (CNY)</div>
        <table class="data-table compact mt-10">
          <thead>
            <tr><th>Fee Item</th><th class="num">Rows</th><th class="num">Min</th><th class="num">Median</th><th class="num">Max</th></tr>
          </thead>
          <tbody>
            <tr><td><strong>University application fee</strong> (one-off)</td><td class="num">135</td><td class="num">0</td><td class="num hl">500</td><td class="num">1,000</td></tr>
            <tr><td><strong>On-campus dormitory</strong> (annual)</td><td class="num">80</td><td class="num">1,000</td><td class="num hl">5,000</td><td class="num">19,200</td></tr>
            <tr><td><strong>Medical insurance</strong> (annual)</td><td class="num">335</td><td class="num">200</td><td class="num hl">800</td><td class="num">1,000</td></tr>
            <tr><td><strong>China health check</strong> (arrival)</td><td class="num">24</td><td class="num">340</td><td class="num hl">400</td><td class="num">550</td></tr>
            <tr><td><strong>Residence permit</strong> (X1 conversion)</td><td class="num">334</td><td class="num">400</td><td class="num hl">400</td><td class="num">800</td></tr>
          </tbody>
        </table>
        <div class="mini-note mt-14">
          <strong>354 verified Chinese universities</strong> &middot; <strong>335</strong> offer English-taught programs &middot; <strong>50</strong> MoE MBBS-listed &middot; <strong>306/306</strong> CSC-designated institutions indexed in our live directory (<a href="https://eduexpressint.com/china-universities">eduexpressint.com/china-universities</a>).
        </div>
      </div>
      <div class="card">
        <div class="card-title">Top 10 Chinese Cities by Verified Universities</div>
        <div class="mt-8">${topCitiesSvg()}</div>
      </div>
    </div>
    `,
  ),

  // SLIDE 6 — DHAKA PRIVATE VS CHINA & MALAYSIA ROI
  slideChrome(
    6,
    'DOMESTIC VS. ABROAD ROI',
    'eduexpressint.com/bangladesh-vs-china-bachelor-study',
    'https://eduexpressint.com/bangladesh-vs-china-bachelor-study',
    `
    <h2>Dhaka Category-A private universities vs. China &amp; Malaysia Bachelor tracks</h2>
    <p class="lead">Fair comparison requires separating academic tuition from housing, food, and travel on both sides—and accounting for post-O-Level / SSC time savings.</p>
    <div class="grid-3 mt-16">
      <div class="card">
        <div class="tag tag-muted">DHAKA PRIVATE BASELINE</div>
        <h3>4-Year BBA / CSE Tuition</h3>
        <div class="big-metric">BDT 9.17L – 14.30L</div>
        <p class="small-p">Published 4-year academic tuition &amp; institutional fees alone (EWU ~9.17–10.03L, NSU ~10.56–12.00L, AIUB ~10.80–14.30L).</p>
        <ul class="bullet mt-10">
          <li>Dhaka housing, meals &amp; commute borne separately</li>
          <li>English-medium students also pay 2 yrs of A-Level school/exam costs (~BDT 4.8L–15L+)</li>
        </ul>
      </div>
      <div class="card card-accent">
        <div class="tag tag-jade">CHINA BACHELOR TRACK</div>
        <h3>Public Ranked Universities</h3>
        <div class="big-metric">CNY 18,000 / yr</div>
        <p class="small-p">Median English-taught Bachelor tuition across 525 explicit rows before 50%–100% University, Provincial, or CSC scholarships.</p>
        <ul class="bullet mt-10">
          <li>Dorm median CNY 5,000/yr; insurance CNY 800/yr</li>
          <li>Post-SSC/O-Level 3+2 diploma-to-degree pathway available (with MoE under-18 guardian rules)</li>
          <li>BDT 0 EduExpress service fee before China visa approval</li>
        </ul>
      </div>
      <div class="card">
        <div class="tag tag-petrol">MALAYSIA FAST-TRACK</div>
        <h3>Post-O-Level &amp; Branch Campuses</h3>
        <div class="big-metric">MYR 15k – 45k / yr</div>
        <p class="small-p">Public &amp; private universities (UK/AU branch campuses MYR 45k–75k/yr); 1-year Foundation + 3-year Bachelor after 5 O-Level credits.</p>
        <ul class="bullet mt-10">
          <li>Completes Bachelor in 4 years total, bypassing 2 yrs of Dhaka A-Levels</li>
          <li><strong>BDT 0</strong> EduExpress consultancy service fee</li>
          <li>Student pays tuition, EMGS, medical &amp; travel directly</li>
        </ul>
      </div>
    </div>
    <div class="callout mt-16">
      Run side-by-side itemized first-year calculations with no signup required:
      <a href="https://eduexpressint.com/compare-costs">eduexpressint.com/compare-costs</a> &nbsp;&middot;&nbsp;
      Full ROI guide: <a href="https://eduexpressint.com/bangladesh-vs-china-bachelor-study">eduexpressint.com/bangladesh-vs-china-bachelor-study</a>
    </div>
    `,
  ),

  // SLIDE 7 — 12-COUNTRY DESTINATION MATRIX
  slideChrome(
    7,
    'GLOBAL BENCHMARK MATRIX',
    'eduexpressint.com/bangladesh-study-abroad-market',
    'https://eduexpressint.com/bangladesh-study-abroad-market',
    `
    <h2>12 active destinations — indicative tuition &amp; statutory visa proof (2026/27)</h2>
    <p class="lead">Part of our 32-country outbound matrix separating published tuition bands from embassy-mandated financial proof thresholds.</p>
    <table class="data-table compact mt-12">
      <thead>
        <tr>
          <th style="width:15%">Destination</th>
          <th style="width:11%">Tier</th>
          <th style="width:27%">Indicative Annual Tuition</th>
          <th style="width:47%">Statutory Visa Financial Proof / Compliance Threshold</th>
        </tr>
      </thead>
      <tbody>
        <tr class="row-tint"><td><strong>China</strong></td><td>Flagship</td><td>CNY 14,000 – 45,000 / yr</td><td>USD 2,500+ bank balance benchmark at CVASC Dhaka (self-funded X1/X2; waived for full CSC)</td></tr>
        <tr><td><strong>Malaysia</strong></td><td>Wave 1</td><td>MYR 15,000 – 45,000 / yr*</td><td>EMGS Student Pass + eVAL + medical + insurance paid upfront (no blocked living account)</td></tr>
        <tr><td><strong>United Kingdom</strong></td><td>Wave 1</td><td>GBP 13,000 – 26,000 / yr</td><td>UKVI 28-day funds: unpaid 1st-yr CAS tuition + GBP 1,529–1,570/mo (London) or 1,171–1,203/mo (outside) &times; 9 mo + IHS</td></tr>
        <tr><td><strong>Hungary</strong></td><td>Wave 1</td><td>EUR 3,000 – 8,000 / yr</td><td>Self-funded D-visa tuition receipt + living/housing proof; waived via Letter of Award for Stipendium Hungaricum</td></tr>
        <tr><td><strong>South Korea</strong></td><td>Wave 1</td><td>USD 4,000 – 10,000 / yr</td><td>D-2 visa bank solvency typically USD 16,000 – 20,000 equivalent (waived for full GKS scholars)</td></tr>
        <tr><td><strong>Finland</strong></td><td>Wave 1</td><td>EUR 8,000 – 16,000 / yr</td><td>Migri statutory living funds: EUR 800/month (EUR 9,600/yr) liquid personal bank balance + tuition receipt</td></tr>
        <tr><td><strong>Georgia &amp; Cyprus</strong></td><td>Wave 2</td><td>USD 4k–7k / EUR 4k–9k</td><td>Georgia: WDOMS/BMDC check for MBBS. Cyprus: strictly verify Republic of Cyprus (EU) vs Northern Cyprus jurisdiction</td></tr>
        <tr><td><strong>Malta, Greece, Croatia, Thailand</strong></td><td>Wave 2–3</td><td>EUR 4k–12k / USD 3k–7k</td><td>Verified institutional recognition &amp; national D-visa solvency; academic degree pathways only (no work-visa shortcuts)</td></tr>
      </tbody>
    </table>
    <div class="mini-note mt-10">*UK/Australian branch campuses in Malaysia typically range MYR 45,000–75,000/yr. Full 32-country CSV (incl. USA, Canada, Australia, Germany, Japan, Netherlands &amp; 14 more) in Zenodo archive <a href="https://doi.org/10.5281/zenodo.24553975">10.5281/zenodo.24553975</a>.</div>
    `,
  ),

  // SLIDE 8 — STUDENT FILE VS CHINA PAYMENT
  slideChrome(
    8,
    'BANKING & REMITTANCE RULES',
    'eduexpressint.com/bangladesh-study-abroad-market',
    'https://eduexpressint.com/bangladesh-study-abroad-market',
    `
    <h2>Bangladesh Bank "Student File" rules vs. China payment pathways</h2>
    <p class="lead">Foreign-exchange documentation is one of the biggest hidden bottlenecks for Bangladeshi families. Knowing when an AD bank Student File is legally required prevents offer expiry.</p>
    <div class="grid-2 mt-16">
      <div class="card">
        <div class="tag tag-clay">AD BANK STUDENT FILE REQUIRED</div>
        <h3>Advance Tuition Wire Destinations</h3>
        <p class="small-p">Applies to Malaysia (EMGS/tuition wire), UK, Finland, self-funded Europe, USA, Canada, and Australia under Bangladesh Bank's <em>Guidelines for Foreign Exchange Transactions (GFET)</em>.</p>
        <ul class="bullet mt-12">
          <li>Must open at one Authorized Dealer (AD) commercial bank branch (single-branch lock)</li>
          <li>Requires official Offer Letter, institutional fee estimate, transcripts, valid passport/visa, sponsor financials &amp; TM form</li>
          <li>Bank file opening/annual renewal fee typically <strong>BDT 5,000–6,000 + VAT + SWIFT wire charges</strong></li>
          <li>Disbursement capped to 1 academic year at a time per verified university invoice</li>
        </ul>
      </div>
      <div class="card card-accent">
        <div class="tag tag-jade">SIMPLIFIED CHINA PAYMENT FLOW</div>
        <h3>Why Most China Routes Avoid Bank Wire Friction</h3>
        <p class="small-p">For Bangladeshi guardians, China's scholarship and registration-week fee structure removes advance international bank file delays in two primary tracks:</p>
        <ul class="bullet mt-12">
          <li><strong>Full CSC / Type A &amp; B Scholars:</strong> Tuition and on-campus dormitory are 100% waived plus monthly cash stipend (CNY 2,500–3,500/mo)—zero tuition remittance from Bangladesh</li>
          <li><strong>Partial / Provincial Waiver Tracks:</strong> Remaining net tuition or hostel fees are commonly paid directly on campus during registration week (cash, UnionPay, or university cashier)</li>
          <li><strong>Arrival &amp; Living Funds:</strong> Handled via standard passport foreign-currency endorsement and dual-currency cards, then Alipay/WeChat Pay on campus</li>
        </ul>
      </div>
    </div>
    <div class="callout mt-14">
      <strong>Parent planning tip:</strong> Always verify exact bank remittance wording before paying seat deposits. Read the bilingual guide in Bengali at <a href="https://eduexpressint.com/bn/bangladesh-study-abroad-market">eduexpressint.com/bn/bangladesh-study-abroad-market</a>.
    </div>
    `,
  ),

  // SLIDE 9 — SCHOLARSHIPS & CSCA 2027
  slideChrome(
    9,
    'SCHOLARSHIPS & CSCA EXAM',
    'eduexpressint.com/csc-scholarship-bangladesh',
    'https://eduexpressint.com/csc-scholarship-bangladesh',
    `
    <h2>Scholarship funding tiers &amp; the 2027 CSCA exam shift</h2>
    <p class="lead">Across our dataset, <strong>748 university scholarship tracks</strong> and <strong>54 national flagship awards</strong> are structured with explicit coverage rules—separating tuition waivers from living stipends.</p>
    <div class="grid-2 mt-16">
      <div class="card">
        <div class="tag tag-petrol">MAJOR NATIONAL &amp; CHINA AWARDS</div>
        <h3>Verified Funding Structures</h3>
        <table class="data-table compact mt-10">
          <thead><tr><th>Scholarship Track</th><th>Published Coverage</th></tr></thead>
          <tbody>
            <tr><td><strong>CSC Type A / B</strong><br/><span class="muted">306/306 universities mapped</span></td><td>100% tuition + dorm + CNY 800/yr insurance + monthly stipend: <strong>CNY 2,500</strong> (Bachelor), <strong>3,000</strong> (Master), <strong>3,500</strong> (PhD)</td></tr>
            <tr><td><strong>Provincial / Municipal</strong><br/><span class="muted">Shanghai, Jiangsu, Hubei, Anhui</span></td><td>CNY 10,000–20,000/yr or full tuition waiver; annual GPA renewal applies</td></tr>
            <tr><td><strong>University Presidential</strong><br/><span class="muted">Type A / B / C tiers</span></td><td>50%–100% tuition waiver; hostel &amp; living costs usually remain student-paid</td></tr>
            <tr><td><strong>Stipendium Hungaricum &amp; GKS</strong></td><td>Full government awards for Hungary (Tempus) &amp; South Korea (NIIED); official nomination required</td></tr>
          </tbody>
        </table>
      </div>
      <div class="card">
        <div class="tag tag-gold">2027 UNDERGRADUATE EXAM</div>
        <h3>China Scholastic Competency Assessment (CSCA)</h3>
        <p class="body-p">The CSCA is a standardized <strong>academic preparation exam</strong> (Mathematics, Physics, Chemistry, English)—not a language test—increasingly required for competitive Chinese undergraduate and CSC scholarship tracks.</p>
        <ul class="bullet mt-10">
          <li><strong>Timeline:</strong> March 2027 foundation intakes allow students to prepare on campus before April/May 2027 exam sittings</li>
          <li><strong>Exempt Options:</strong> Multiple self-funded &amp; university-scholarship tracks still accept HSC/A-Level + IELTS/MOI without CSCA</li>
          <li><strong>Structured Practice:</strong> Dedicated timed CSCA mock papers and syllabus drills available via <a href="https://www.cscamaster.com/">cscamaster.com</a></li>
        </ul>
        <div class="mini-note mt-12">Full CSC Type A vs Type B guide: <a href="https://eduexpressint.com/csc-scholarship-bangladesh">eduexpressint.com/csc-scholarship-bangladesh</a></div>
      </div>
    </div>
    `,
  ),

  // SLIDE 10 — RECOGNITION & MBBS STANDARD
  slideChrome(
    10,
    'VERIFICATION & MEDICAL RULES',
    'eduexpressint.com/how-we-verify-universities',
    'https://eduexpressint.com/how-we-verify-universities',
    `
    <h2>Recognition-first screening: MBBS licensing &amp; 6 institutional checks</h2>
    <p class="lead">Price never comes before degree recognition. Medical and engineering applicants must confirm official regulatory registries before paying any university deposit.</p>
    <div class="grid-2 mt-16">
      <div class="card">
        <div class="tag tag-clay">MEDICAL (MBBS) COMPLIANCE</div>
        <h3>3 Mandatory Checks for Bangladeshi MBBS Applicants</h3>
        <ul class="bullet mt-10">
          <li><strong>MoE China English-Medium Authorization:</strong> Confirm the university is officially authorized for English-taught clinical MBBS (<strong>50</strong> MoE MBBS-listed Chinese institutions tracked in our catalog)</li>
          <li><strong>WDOMS Listing:</strong> Verify active listing in the World Directory of Medical Schools with sponsor notes</li>
          <li><strong>Bangladesh BMDC &amp; RQE Eligibility:</strong> Confirm eligibility criteria and prepare for the <strong>BMDC Registration Qualifying Examination (RQE)</strong> required to practice medicine in Bangladesh—plus clinical-year local language requirements</li>
        </ul>
        <div class="mini-note mt-14">Detailed guide: <a href="https://eduexpressint.com/mbbs-in-china-bangladesh">eduexpressint.com/mbbs-in-china-bangladesh</a></div>
      </div>
      <div class="card">
        <div class="tag tag-jade">THE BETTER EDUCATION STANDARD</div>
        <h3>6 Checks Before Shortlisting Any Program</h3>
        <div class="check-grid mt-10">
          <div class="chk"><strong>01. Official Recognition</strong><span>Authority URL + verification date recorded</span></div>
          <div class="chk"><strong>02. Academic Fit</strong><span>Honest SSC/HSC/O/A-Level &amp; gap review</span></div>
          <div class="chk"><strong>03. Career &amp; Licensing</strong><span>Home-country &amp; global degree usability</span></div>
          <div class="chk"><strong>04. Total Itemized Cost</strong><span>Tuition, living, third-party &amp; service separated</span></div>
          <div class="chk"><strong>05. Visa Readiness</strong><span>Bank solvency, MoFA attestation &amp; timelines</span></div>
          <div class="chk"><strong>06. Arrival &amp; Support</strong><span>Pre-departure briefing, dorm &amp; registration steps</span></div>
        </div>
      </div>
    </div>
    `,
  ),

  // SLIDE 11 — CONSUMER PROTECTION & FEE TRANSPARENCY
  slideChrome(
    11,
    'CONSUMER PROTECTION & FEES',
    'eduexpressint.com/fees-and-transparency',
    'https://eduexpressint.com/fees-and-transparency',
    `
    <h2>Written ClearCost schedules &amp; red flags Bangladeshi parents should reject</h2>
    <p class="lead">Every family should receive a 1-page written ClearCost Sheet naming every fee item, exact recipient, due date, and refund rule before paying a single taka.</p>
    <div class="grid-2 mt-14">
      <div class="card">
        <div class="tag tag-clay">4 RED FLAGS TO REJECT</div>
        <ul class="bullet mt-10">
          <li><strong>"100% Visa Guarantee" Ads:</strong> Only embassies and immigration ministries grant visas—never agencies</li>
          <li><strong>Opaque "All-In Packages":</strong> Bundling tuition, hostel, flight &amp; agency profit into one unverified lump sum</li>
          <li><strong>Non-Refundable File-Opening Charges:</strong> Upfront agency fees charged before eligibility verification</li>
          <li><strong>Work/Job Visa Shortcuts:</strong> Legitimate academic consultancies never sell work permits as study visas</li>
        </ul>
      </div>
      <div class="card card-accent">
        <div class="tag tag-jade">EDUEXPRESS PUBLISHED SERVICE TERMS</div>
        <table class="data-table compact mt-10">
          <thead><tr><th>Destination</th><th>Before Visa</th><th>Service Fee</th><th>Timing</th></tr></thead>
          <tbody>
            <tr><td><strong>China</strong></td><td class="jade">BDT 0</td><td><strong>BDT 200,000</strong></td><td>100% after visa approval*</td></tr>
            <tr><td><strong>Malaysia</strong></td><td class="jade">BDT 0</td><td class="jade"><strong>BDT 0</strong></td><td>No consultancy fee</td></tr>
            <tr><td><strong>United Kingdom</strong></td><td class="jade">BDT 0</td><td class="jade"><strong>BDT 0</strong></td><td>No consultancy fee</td></tr>
            <tr><td><strong>Other Europe</strong></td><td class="jade">BDT 0</td><td><strong>BDT 100,000</strong></td><td>100% after visa approval</td></tr>
          </tbody>
        </table>
        <div class="mini-note mt-8">*University application/seat fees, embassy/VFS/EMGS, medical, attestation &amp; arrival dorm/insurance are itemized separately in writing. China package includes admission, visa guidance, BD medical, briefing, one-way air ticket &amp; airport pickup.</div>
      </div>
    </div>
    <div class="disclaimer mt-12">
      <strong>Standard Disclaimer:</strong> EduExpress International provides admission and visa-application guidance under written service terms. Final admission, scholarship award, and visa issuance decisions rest solely with the respective universities and official embassy authorities.
    </div>
    `,
  ),

  // SLIDE 12 — OPEN DATA, CITATION & CONTACT
  slideChrome(
    12,
    'OPEN DATA · CITATION · CONTACT',
    'eduexpressint.com/press',
    'https://eduexpressint.com/press',
    `
    <h2>Download the open dataset, embed the calculator, or book an assessment</h2>
    <p class="lead">All benchmark tables and JSON endpoints are published under <strong>CC BY 4.0</strong>—free for students, parents, education journalists, school counselors, and researchers with attribution.</p>
    <div class="grid-2 mt-14">
      <div class="card">
        <div class="tag tag-petrol">CANONICAL OPEN RESOURCES</div>
        <ul class="link-list mt-10">
          <li><strong>2027 Market Report (EN):</strong> <a href="https://eduexpressint.com/bangladesh-study-abroad-market">eduexpressint.com/bangladesh-study-abroad-market</a></li>
          <li><strong>2027 Market Report (বাংলা):</strong> <a href="https://eduexpressint.com/bn/bangladesh-study-abroad-market">eduexpressint.com/bn/bangladesh-study-abroad-market</a></li>
          <li><strong>China Cost Benchmark:</strong> <a href="https://eduexpressint.com/china-study-report-bangladesh">eduexpressint.com/china-study-report-bangladesh</a></li>
          <li><strong>Interactive Cost Calculator:</strong> <a href="https://eduexpressint.com/compare-costs">eduexpressint.com/compare-costs</a></li>
          <li><strong>Press Room &amp; Free Embed Widget:</strong> <a href="https://eduexpressint.com/press">eduexpressint.com/press</a></li>
          <li><strong>Free Education Fit Assessment:</strong> <a href="https://eduexpressint.com/education-fit-assessment">eduexpressint.com/education-fit-assessment</a></li>
          <li><strong>Permanent Zenodo Archive (DOI):</strong> <a href="https://doi.org/10.5281/zenodo.24553975">doi.org/10.5281/zenodo.24553975</a></li>
        </ul>
      </div>
      <div class="card">
        <div class="tag tag-gold">DHANMONDI HEAD OFFICE &amp; CITATION</div>
        <div class="office-box mt-10">
          <div class="office-name">EduExpress International Dhanmondi Office</div>
          <div>Evergreen Latif, House: 12/1, Road: 4/A, Ground Floor, Dhanmondi, Dhaka 1209</div>
          <div><strong>Phone / WhatsApp:</strong> +880 1983-333566 / +880 1329-663505</div>
          <div><strong>Email:</strong> info@eduexpressint.com &middot; <strong>Hours:</strong> Sat–Thu, 11:00 AM–6:00 PM (Fri Closed)</div>
          <div class="mt-6"><strong>Credentials:</strong> FACD-CAB Member (FCM-452) &middot; CBCA Founding Member (#08)</div>
        </div>
        <div class="cite-box mt-12">
          <div class="cite-lbl">RECOMMENDED APA CITATION (CC BY 4.0)</div>
          EduExpress International. (2026). <em>Bangladesh Global Study Abroad Cost &amp; Scholarship Dataset (2027)</em> [Data set, Version 2026.11.26.2]. Zenodo. https://doi.org/10.5281/zenodo.24553975
        </div>
        <div class="mini-note mt-10">
          <em>Entity note:</em> EduExpress International (founded 8 March 2018 in Dhaka, Bangladesh by Abdullah Al Rakib) is an independent Bangladeshi consultancy unaffiliated with UK-registered EduExpress Ltd.
        </div>
      </div>
    </div>
    `,
  ),
];

const fullHtml = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Bangladesh Study Abroad Cost &amp; Scholarship Benchmark (2027) — EduExpress International</title>
<style>
  @font-face {
    font-family: 'Archivo';
    src: url(data:font/woff2;base64,${archivoB64}) format('woff2');
    font-weight: 100 900;
    font-style: normal;
    font-display: swap;
  }

  @page {
    size: 13.3333in 7.5in;
    margin: 0;
  }

  * {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
  }

  html, body {
    width: 1280px;
    font-family: 'Archivo', 'DejaVu Sans', Arial, sans-serif;
    color: #101f1b;
    background: #fbfbf8;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
    font-variant-numeric: tabular-nums;
  }

  a {
    color: #0f4a42;
    text-decoration: underline;
    text-underline-offset: 2px;
  }

  .slide {
    width: 1280px;
    height: 720px;
    background: #fbfbf8;
    padding: 28px 46px 24px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    page-break-after: always;
    break-after: page;
    overflow: hidden;
    position: relative;
  }
  .slide:last-child {
    page-break-after: auto;
    break-after: auto;
  }

  /* Cover slide */
  .slide-cover {
    background: #0c3733;
    color: #ffffff;
    padding: 36px 54px 32px;
  }
  .slide-cover a {
    color: #f6c968;
    text-decoration: none;
  }
  .cover-top {
    display: flex;
    justify-content: space-between;
    align-items: center;
    border-bottom: 1px solid rgba(255,255,255,0.16);
    padding-bottom: 18px;
  }
  .cover-brand {
    display: flex;
    align-items: center;
    gap: 14px;
  }
  .cover-logo {
    height: 44px;
    width: auto;
    border-radius: 8px;
    background: #ffffff;
    padding: 6px 12px;
    object-fit: contain;
  }
  .cover-org {
    font-size: 19px;
    font-weight: 700;
    letter-spacing: -0.01em;
  }
  .cover-suborg {
    font-size: 12.5px;
    color: rgba(255,255,255,0.75);
    margin-top: 2px;
  }
  .cover-badge {
    font-size: 11.5px;
    font-weight: 700;
    letter-spacing: 0.08em;
    color: #0c3733;
    background: #e9a21b;
    padding: 7px 14px;
    border-radius: 999px;
  }
  .cover-main {
    margin: auto 0;
  }
  .cover-kicker {
    font-size: 12.5px;
    font-weight: 700;
    letter-spacing: 0.1em;
    color: #e9a21b;
    margin-bottom: 14px;
  }
  .slide-cover h1 {
    font-size: 50px;
    line-height: 1.08;
    font-weight: 800;
    letter-spacing: -0.025em;
    max-width: 960px;
    margin-bottom: 18px;
  }
  .cover-lead {
    font-size: 19px;
    line-height: 1.48;
    color: rgba(255,255,255,0.88);
    max-width: 920px;
    margin-bottom: 34px;
  }
  .cover-kpis {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 16px;
  }
  .ckpi {
    background: rgba(255,255,255,0.08);
    border: 1px solid rgba(255,255,255,0.16);
    border-radius: 10px;
    padding: 18px 20px;
  }
  .ckpi-val {
    font-size: 36px;
    font-weight: 800;
    color: #e9a21b;
    line-height: 1.05;
    margin-bottom: 6px;
  }
  .ckpi-lbl {
    font-size: 13.5px;
    font-weight: 600;
    color: #ffffff;
    line-height: 1.35;
  }
  .ckpi-lbl span {
    font-size: 12px;
    font-weight: 400;
    color: rgba(255,255,255,0.74);
  }
  .cover-footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 13px;
    color: rgba(255,255,255,0.82);
    border-top: 1px solid rgba(255,255,255,0.16);
    padding-top: 16px;
  }

  /* Standard slide chrome */
  .s-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding-bottom: 12px;
    border-bottom: 1px solid #e4e4dc;
  }
  .s-pill {
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.09em;
    color: #0c3733;
    background: #eef4f1;
    border: 1px solid #cfe0d9;
    padding: 5px 12px;
    border-radius: 999px;
  }
  .s-brand {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 12.5px;
    font-weight: 600;
    color: #48564f;
  }
  .s-logo {
    height: 24px;
    width: auto;
    object-fit: contain;
  }

  .s-body {
    flex: 1;
    padding-top: 16px;
    display: flex;
    flex-direction: column;
  }

  .s-footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding-top: 10px;
    border-top: 1px solid #e4e4dc;
    font-size: 11.5px;
    color: #6b7770;
  }
  .f-right {
    font-weight: 700;
    color: #0c3733;
  }

  h2 {
    font-size: 29px;
    line-height: 1.18;
    font-weight: 800;
    letter-spacing: -0.02em;
    color: #0c3733;
    margin-bottom: 6px;
  }
  h3 {
    font-size: 17px;
    line-height: 1.25;
    font-weight: 700;
    color: #0c3733;
    margin-bottom: 6px;
  }
  .lead {
    font-size: 14.5px;
    line-height: 1.45;
    color: #48564f;
    max-width: 1120px;
  }
  .body-p {
    font-size: 13.5px;
    line-height: 1.48;
    color: #2f3d37;
    margin-bottom: 8px;
  }
  .small-p {
    font-size: 13px;
    line-height: 1.45;
    color: #48564f;
  }

  .mt-6 { margin-top: 6px; }
  .mt-8 { margin-top: 8px; }
  .mt-10 { margin-top: 10px; }
  .mt-12 { margin-top: 12px; }
  .mt-14 { margin-top: 14px; }
  .mt-16 { margin-top: 16px; }
  .mt-18 { margin-top: 18px; }

  .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; }
  .grid-2-asym { display: grid; grid-template-columns: 1.28fr 0.92fr; gap: 18px; }
  .grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }
  .grid-4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; }

  .card {
    background: #ffffff;
    border: 1px solid #e4e4dc;
    border-radius: 10px;
    padding: 16px 18px;
  }
  .card-accent {
    border-color: #1b7a57;
    border-top: 3px solid #1b7a57;
  }
  .card-title {
    font-size: 12.5px;
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: #48564f;
    margin-bottom: 6px;
  }

  .stat-card { padding: 14px 16px; }
  .stat-num { font-size: 32px; font-weight: 800; color: #0c3733; line-height: 1.05; }
  .stat-lbl { font-size: 13px; font-weight: 700; color: #101f1b; margin-top: 4px; }
  .stat-note { font-size: 11.5px; color: #6b7770; margin-top: 2px; }

  .big-metric {
    font-size: 26px;
    font-weight: 800;
    color: #0c3733;
    margin: 4px 0 8px;
  }

  .tag {
    display: inline-block;
    font-size: 10.5px;
    font-weight: 700;
    letter-spacing: 0.08em;
    padding: 4px 9px;
    border-radius: 5px;
    margin-bottom: 8px;
  }
  .tag-petrol { background: #eaf3f0; color: #0c3733; }
  .tag-jade { background: #e6f4ee; color: #1b7a57; }
  .tag-clay { background: #faece8; color: #b4462f; }
  .tag-gold { background: #fdf3dc; color: #926006; }
  .tag-muted { background: #f1f1ea; color: #48564f; }

  .bullet {
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .bullet li {
    position: relative;
    padding-left: 16px;
    font-size: 13px;
    line-height: 1.42;
    color: #21302b;
  }
  .bullet li::before {
    content: "";
    position: absolute;
    left: 0;
    top: 7px;
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #e9a21b;
  }

  .data-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 12.5px;
  }
  .data-table.compact {
    font-size: 12px;
  }
  .data-table th {
    text-align: left;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: #48564f;
    background: #f5f5ef;
    padding: 8px 10px;
    border-bottom: 1.5px solid #d8d8ce;
  }
  .data-table td {
    padding: 7.5px 10px;
    border-bottom: 1px solid #ecece4;
    color: #101f1b;
    vertical-align: top;
    line-height: 1.35;
  }
  .data-table.compact td {
    padding: 6.5px 9px;
  }
  .data-table .num { text-align: right; }
  .data-table .hl { font-weight: 800; color: #0c3733; }
  .data-table .jade { font-weight: 800; color: #1b7a57; }
  .data-table .row-tint td { background: #f2f8f5; }
  .muted { font-size: 11px; color: #6b7770; }

  .callout {
    background: #f2f7f5;
    border-left: 4px solid #0c3733;
    border-radius: 0 8px 8px 0;
    padding: 12px 16px;
    font-size: 13px;
    line-height: 1.45;
    color: #101f1b;
  }
  .mini-note {
    font-size: 11.5px;
    line-height: 1.42;
    color: #48564f;
  }
  .disclaimer {
    background: #f5f5ef;
    border: 1px solid #e4e4dc;
    border-radius: 8px;
    padding: 10px 14px;
    font-size: 11.5px;
    line-height: 1.42;
    color: #48564f;
  }

  .check-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
  }
  .chk {
    background: #fbfbf8;
    border: 1px solid #e4e4dc;
    border-radius: 8px;
    padding: 10px 12px;
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .chk strong {
    font-size: 12.5px;
    color: #0c3733;
  }
  .chk span {
    font-size: 11.5px;
    color: #48564f;
    line-height: 1.35;
  }

  .link-list {
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 9px;
    font-size: 12.8px;
    line-height: 1.35;
  }
  .office-box {
    background: #fbfbf8;
    border: 1px solid #e4e4dc;
    border-radius: 8px;
    padding: 12px 14px;
    font-size: 12.5px;
    line-height: 1.5;
    color: #101f1b;
  }
  .office-name {
    font-size: 14px;
    font-weight: 800;
    color: #0c3733;
    margin-bottom: 4px;
  }
  .cite-box {
    background: #f2f7f5;
    border: 1px solid #cfe0d9;
    border-radius: 8px;
    padding: 11px 14px;
    font-size: 12px;
    line-height: 1.45;
    color: #101f1b;
  }
  .cite-lbl {
    font-size: 10.5px;
    font-weight: 700;
    letter-spacing: 0.08em;
    color: #0c3733;
    margin-bottom: 4px;
  }
</style>
</head>
<body>
${slidesHtml.join('\n')}
</body>
</html>`;

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(HTML_PATH, fullHtml, 'utf8');

execFileSync(
  chromeBin,
  [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--print-to-pdf-no-header',
    `--print-to-pdf=${PDF_PATH}`,
    `file://${HTML_PATH}`,
  ],
  { stdio: 'pipe' },
);

const stats = fs.statSync(PDF_PATH);
console.log(`Built SlideShare PDF: ${PDF_PATH} (${(stats.size / 1024).toFixed(1)} KB) using ${chromeBin}`);
