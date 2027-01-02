import fs from 'node:fs';
import path from 'node:path';
import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFImage, type PDFPage } from 'pdf-lib';
import { B2B_WHATSAPP_DISPLAY } from './constants';
import {
  formatBdt,
  type AgencyCommercialSchedule,
  type DestinationPricingConfig,
} from './commercial-schedule';

export interface ScheduleAPdfDestination {
  slug: string;
  name: string;
  currencyCode: string;
  showServiceCharge: boolean;
  showCommission: boolean;
  uniCount: number;
  pricing: DestinationPricingConfig;
}

export interface ScheduleAPdfInput {
  agencyName: string;
  agencyCode: string;
  agencyCountry: string;
  agencyTier: string;
  schedule: AgencyCommercialSchedule;
  destinations: ScheduleAPdfDestination[];
  hideCommissions?: boolean;
  issuedAt?: Date;
}

function sanitize(input: string): string {
  return input
    .replace(/™/g, '(TM)')
    .replace(/®/g, '(R)')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[–—]/g, '-')
    .replace(/·/g, '|')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function wrap(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const clean = sanitize(text);
  if (!clean) return [];
  const words = clean.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const candidate = line ? `${line} ${w}` : w;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      line = candidate;
    } else {
      if (line) lines.push(line);
      line = w;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export async function buildLiveScheduleAPdf(input: ScheduleAPdfInput): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(`EduExpress B2B Schedule A Rate Card - ${input.agencyCode}`);
  pdfDoc.setAuthor('EduExpress International');
  pdfDoc.setSubject('Live Commercial Schedule A — B2B Partner Service Charges & Commission Splits');

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  let logo: PDFImage | null = null;
  try {
    const logoPath = path.join(process.cwd(), 'public', 'logo.png');
    if (fs.existsSync(logoPath)) {
      logo = await pdfDoc.embedPng(fs.readFileSync(logoPath));
    }
  } catch {
    logo = null;
  }

  const navy = rgb(0.06, 0.23, 0.36);
  const gold = rgb(0.77, 0.61, 0.15);
  const emerald = rgb(0.05, 0.48, 0.33);
  const ink = rgb(0.11, 0.14, 0.18);
  const muted = rgb(0.38, 0.44, 0.51);
  const border = rgb(0.82, 0.86, 0.9);
  const softBlue = rgb(0.94, 0.96, 0.985);
  const softGray = rgb(0.965, 0.972, 0.98);
  const softGold = rgb(0.99, 0.975, 0.93);
  const white = rgb(1, 1, 1);

  const pageWidth = 595.28;
  const pageHeight = 841.89;
  const margin = 40;
  const contentWidth = pageWidth - margin * 2;
  const bottomFloor = 52;
  const bodyTopStart = pageHeight - 92;
  const issuedDate = (input.issuedAt || new Date()).toISOString().slice(0, 10);

  function drawHeader(p: PDFPage) {
    p.drawRectangle({ x: 0, y: pageHeight - 6, width: pageWidth, height: 6, color: navy });
    if (logo) {
      const dims = logo.scaleToFit(132, 36);
      p.drawImage(logo, {
        x: margin,
        y: pageHeight - 16 - dims.height,
        width: dims.width,
        height: dims.height,
      });
    } else {
      p.drawText('EduExpress International', {
        x: margin,
        y: pageHeight - 32,
        size: 13,
        font: fontBold,
        color: navy,
      });
    }
    p.drawText(sanitize(`Partner Code: ${input.agencyCode}  |  Issued: ${issuedDate}`), {
      x: margin,
      y: pageHeight - 64,
      size: 7.2,
      font: fontBold,
      color: navy,
    });

    const rightEdge = pageWidth - margin;
    const drawR = (txt: string, yPos: number, sz: number, f: PDFFont, col: ReturnType<typeof rgb>) => {
      const c = sanitize(txt);
      p.drawText(c, { x: rightEdge - f.widthOfTextAtSize(c, sz), y: yPos, size: sz, font: f, color: col });
    };
    drawR('CONFIDENTIAL - B2B LIVE SCHEDULE A RATE CARD', pageHeight - 24, 7.6, fontBold, gold);
    drawR('H 12/1, Ground Floor, Road: 4/A, Dhanmondi, Dhaka-1209', pageHeight - 36, 7.2, fontRegular, ink);
    drawR(`B2B Desk: ${B2B_WHATSAPP_DISPLAY} | info@eduexpressint.com`, pageHeight - 48, 7.1, fontRegular, muted);
    drawR('Trade Licence No.: TRAD/DSCC/005430/2023', pageHeight - 60, 7.2, fontBold, navy);

    p.drawLine({
      start: { x: margin, y: pageHeight - 72 },
      end: { x: pageWidth - margin, y: pageHeight - 72 },
      thickness: 1.2,
      color: gold,
    });
  }

  let page = pdfDoc.addPage([pageWidth, pageHeight]);
  drawHeader(page);
  let y = bodyTopStart;

  function ensureSpace(h: number) {
    if (y - h < bottomFloor) {
      page = pdfDoc.addPage([pageWidth, pageHeight]);
      drawHeader(page);
      y = bodyTopStart;
    }
  }

  function drawSection(title: string) {
    ensureSpace(28);
    page.drawRectangle({ x: margin, y: y - 14, width: 3.5, height: 13, color: gold });
    page.drawText(sanitize(title), {
      x: margin + 9,
      y: y - 11,
      size: 9.2,
      font: fontBold,
      color: navy,
    });
    y -= 22;
  }

  function drawTable(headers: string[], rows: string[][], colWidths: number[]) {
    const fz = 7.6;
    const hfz = 7.5;
    const lh = fz + 2.6;
    const hlh = hfz + 2.4;
    const px = 6;
    const py = 5;

    const wHeaders = headers.map((h, i) => wrap(h, fontBold, hfz, colWidths[i] - px * 2));
    const headerH = Math.max(1, ...wHeaders.map((c) => c.length)) * hlh + py * 2;
    const prepRows = rows.map((r) => {
      const cells = r.map((c, i) => wrap(c, i === 0 ? fontBold : fontRegular, fz, colWidths[i] - px * 2));
      const rh = Math.max(1, ...cells.map((c) => c.length)) * lh + py * 2;
      return { cells, rh };
    });

    const totalH = headerH + prepRows.reduce((s, r) => s + r.rh, 0);
    if (totalH <= bodyTopStart - bottomFloor - 12 && y - totalH < bottomFloor) {
      page = pdfDoc.addPage([pageWidth, pageHeight]);
      drawHeader(page);
      y = bodyTopStart;
    }

    const renderHead = () => {
      ensureSpace(headerH + 18);
      page.drawRectangle({ x: margin, y: y - headerH, width: contentWidth, height: headerH, color: navy });
      let xc = margin;
      wHeaders.forEach((lines, idx) => {
        let hy = y - py - hfz + 1;
        for (const l of lines) {
          page.drawText(l, { x: xc + px, y: hy, size: hfz, font: fontBold, color: white });
          hy -= hlh;
        }
        xc += colWidths[idx];
      });
      y -= headerH;
    };

    renderHead();
    prepRows.forEach(({ cells, rh }, idx) => {
      if (y - rh < bottomFloor) {
        page = pdfDoc.addPage([pageWidth, pageHeight]);
        drawHeader(page);
        y = bodyTopStart;
        renderHead();
      }
      page.drawRectangle({
        x: margin,
        y: y - rh,
        width: contentWidth,
        height: rh,
        color: idx % 2 === 1 ? softGray : white,
        borderColor: border,
        borderWidth: 0.5,
      });
      let xc = margin;
      cells.forEach((lines, cIdx) => {
        if (cIdx > 0) {
          page.drawLine({
            start: { x: xc, y },
            end: { x: xc, y: y - rh },
            thickness: 0.4,
            color: border,
          });
        }
        let cy = y - py - fz + 1;
        for (const l of lines) {
          const isInc = l.startsWith('Included');
          page.drawText(l, {
            x: xc + px,
            y: cy,
            size: fz,
            font: cIdx === 0 || isInc ? fontBold : fontRegular,
            color: isInc ? emerald : ink,
          });
          cy -= lh;
        }
        xc += colWidths[cIdx];
      });
      y -= rh;
    });
    y -= 12;
  }

  // Banner Box
  const bannerH = 54;
  page.drawRectangle({ x: margin, y: y - bannerH, width: contentWidth, height: bannerH, color: navy });
  page.drawRectangle({ x: margin, y: y - bannerH, width: contentWidth, height: 3, color: gold });
  page.drawText('LIVE SCHEDULE A - PARTNER COMMERCIAL RATE CARD', {
    x: margin + 14,
    y: y - 22,
    size: 12.5,
    font: fontBold,
    color: white,
  });
  page.drawText(
    sanitize(
      `Prepared For: ${input.agencyName} (${input.agencyCode})  |  ${input.agencyCountry}  |  Tier: ${input.agencyTier}  |  ${input.schedule.effectiveLabel}`,
    ),
    {
      x: margin + 14,
      y: y - 39,
      size: 8,
      font: fontRegular,
      color: rgb(0.92, 0.85, 0.62),
    },
  );
  y -= bannerH + 12;

  // Governance Notice
  const govText =
    'Incorporated under Section 6.1 of your signed EduExpress International Master MOU. Rates below apply to new student files submitted on or after the issue date; previously filed student dossiers remain locked at their submission-time rates.';
  const govLines = wrap(govText, fontRegular, 7.8, contentWidth - 18);
  const govH = govLines.length * 10.6 + 12;
  page.drawRectangle({
    x: margin,
    y: y - govH,
    width: contentWidth,
    height: govH,
    color: softBlue,
    borderColor: border,
    borderWidth: 0.6,
  });
  let gy = y - 13;
  for (const l of govLines) {
    page.drawText(l, { x: margin + 9, y: gy, size: 7.8, font: fontRegular, color: ink });
    gy -= 10.6;
  }
  y -= govH + 12;

  const sched = input.schedule;
  if (sched.profile === 'BANGLADESH_BDT') {
    drawSection('1. China B2B Service Packages (Bangladeshi Agencies)');
    drawTable(
      [
        'Service Component',
        `JW202 Package (${formatBdt(sched.chinaJw202Bdt)})`,
        `Full Package (${formatBdt(sched.chinaFullPackageBdt)})`,
      ],
      [
        [
          'Official University Application Fee',
          `Included (${sched.chinaIncludesAppFeesCount} University)`,
          `Included (${sched.chinaIncludesAppFeesCount} University)`,
        ],
        ['Pre-Admission, Official Admission Notice & Scholarship Filing', 'Included', 'Included'],
        ['JW201 / JW202 Form Processing', 'Included', 'Included'],
        ['China Embassy Visa Filing & Embassy Visa Fee', 'Not Included', 'Included'],
        ['Bangladesh Medical Checkup', 'Not Included', 'Included'],
        ['One-Way Air Ticket (Dhaka - China) & China Airport Pickup', 'Not Included', 'Included'],
        [
          'Payment Milestone',
          'Due upon JW202 Form issuance',
          'Due after Visa approval (strictly before air ticket)',
        ],
      ],
      [contentWidth * 0.44, contentWidth * 0.28, contentWidth * 0.28],
    );

    drawSection('2. Commission-Based & Other Service-Charge Countries');
    const summaryRows: string[][] = [];
    if (!input.hideCommissions) {
      summaryRows.push([
        'Commission-Based Countries (Malaysia, Cyprus, North Cyprus, Greece, eligible UK / Partner Unis)',
        `${sched.commissionShareMinPct}% - ${sched.commissionShareMaxPct}% Commission Share (or mutually discussed)`,
        'Settled after verified student enrollment & first-semester/year tuition clearance.',
      ]);
    }
    summaryRows.push([
      `Other Service-Charge Countries (Standard B2C: ${formatBdt(sched.otherCountriesB2cBdt)})`,
      `${formatBdt(sched.otherCountriesPartnerBdt)} B2B Partner Rate`,
      'Payable upon student visa approval / written milestone. Third-party fees paid separately.',
    ]);
    drawTable(
      ['Category', 'Partner Rate / Split', 'Billing & Settlement Trigger'],
      summaryRows,
      [contentWidth * 0.36, contentWidth * 0.28, contentWidth * 0.36],
    );
  } else {
    drawSection('1. International Wholesale B2B Schedule (USD)');
    drawTable(
      ['Track / Destination', 'Wholesale Partner Rate', 'Billing Milestone'],
      [
        [
          'China Public / Scholarship Processing (Standard / Silver / Gold)',
          `USD $${sched.chinaStandardUsd} / $${sched.chinaSilverUsd} / $${sched.chinaGoldUsd} per file`,
          'Due on JW201/JW202 issuance; official CNY university fees pass-through with receipt.',
        ],
        ...(input.hideCommissions
          ? []
          : [
              [
                'Commissionable Destinations (Malaysia, Cyprus, North Cyprus, Greece, UK)',
                `${sched.commissionShareMinPct}% - ${sched.commissionShareMaxPct}% Commission Share`,
                'Payable after verified enrollment & tuition settlement.',
              ],
            ]),
      ],
      [contentWidth * 0.38, contentWidth * 0.28, contentWidth * 0.34],
    );
  }

  // Country-by-country live portal matrix
  if (input.destinations.length > 0) {
    ensureSpace(340);
    drawSection(`3. Active Country-Wise Commercial Matrix (${input.destinations.length} Live Markets)`);
    const destRows = input.destinations.map((d) => {
      const isChina = d.slug === 'china';
      const serviceCol = !d.showServiceCharge
        ? '-'
        : isChina && d.pricing.bdJw202Bdt && d.pricing.bdFullPackageBdt
          ? `JW202: ${formatBdt(d.pricing.bdJw202Bdt)} | Full: ${formatBdt(d.pricing.bdFullPackageBdt)} (incl. ${d.pricing.includesAppFeesCount ?? 1} app fee)`
          : d.pricing.bdServiceFeeBdt != null && d.pricing.bdServiceFeeBdt > 0
            ? `${formatBdt(d.pricing.bdServiceFeeBdt)}${d.pricing.b2cReferenceBdt ? ` (vs ${formatBdt(d.pricing.b2cReferenceBdt)} B2C)` : ''}`
            : d.pricing.serviceChargeLabel;

      const commCol =
        input.hideCommissions || !d.showCommission
          ? '-'
          : d.pricing.commissionShareMinPct != null && d.pricing.commissionShareMaxPct != null
            ? `${d.pricing.commissionShareMinPct}% - ${d.pricing.commissionShareMaxPct}% Commission Share`
            : d.pricing.commissionLabel;

      return [`${d.name} (${d.uniCount} unis)`, serviceCol, commCol];
    });

    drawTable(
      ['Active Destination', 'Partner Service Charge', 'Partner Commission Share'],
      destRows,
      [contentWidth * 0.28, contentWidth * 0.4, contentWidth * 0.32],
    );
  }

  // Voluntary cancellation summary + custom note
  drawSection('4. Voluntary Withdrawal Penalties (MOU Section 7.4)');
  drawTable(
    ['After Pre-Admission / Offer', 'After JW201 / JW202 Issuance', 'After Student Visa Issuance'],
    [
      [
        formatBdt(sched.cancellationPreAdmissionBdt),
        formatBdt(sched.cancellationJw202Bdt),
        formatBdt(sched.cancellationVisaBdt),
      ],
    ],
    [contentWidth / 3, contentWidth / 3, contentWidth / 3],
  );

  if (sched.customNote) {
    const noteLines = wrap(`Negotiated Partner Addendum: ${sched.customNote}`, fontBold, 8, contentWidth - 18);
    const noteH = noteLines.length * 11 + 12;
    ensureSpace(noteH + 8);
    page.drawRectangle({
      x: margin,
      y: y - noteH,
      width: contentWidth,
      height: noteH,
      color: softGold,
      borderColor: gold,
      borderWidth: 0.8,
    });
    let ny = y - 13;
    for (const l of noteLines) {
      page.drawText(l, { x: margin + 9, y: ny, size: 8, font: fontBold, color: navy });
      ny -= 11;
    }
  }

  // Running footer
  const pages = pdfDoc.getPages();
  pages.forEach((p, i) => {
    p.drawLine({ start: { x: margin, y: 36 }, end: { x: pageWidth - margin, y: 36 }, thickness: 0.6, color: gold });
    p.drawText(
      sanitize(
        `EduExpress International | Live Schedule A for ${input.agencyName} (${input.agencyCode}) | Issued ${issuedDate} | Confidential B2B`,
      ),
      { x: margin, y: 23, size: 6.9, font: fontRegular, color: muted },
    );
    const num = `Page ${i + 1} of ${pages.length}`;
    p.drawText(num, {
      x: pageWidth - margin - fontBold.widthOfTextAtSize(num, 7.1),
      y: 23,
      size: 7.1,
      font: fontBold,
      color: navy,
    });
  });

  return pdfDoc.save();
}
