import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFImage, type PDFPage } from 'pdf-lib';
import { B2B_WHATSAPP_DISPLAY } from './constants';
import {
  DEFAULT_ALL_DESTINATIONS_LABEL,
  formatBdt,
  formatSelectedPackageLabel,
  parseAgencyCommercialSchedule,
  type AgencyCommercialSchedule,
} from './commercial-schedule';

export interface SignedAgreementPdfInput {
  agreementNo: string;
  version: string;
  legalName: string;
  partnerDescription?: string | null;
  ownerName: string;
  contactName: string;
  contactEmail?: string | null;
  contactPhone?: string | null;
  country?: string | null;
  address: string;
  recruitmentCountries: string;
  territorialScope?: string | null;
  annualGoal?: number | null;
  tradeLicenseNumber?: string | null;
  bankSnapshot: string;
  serviceTrack?: string | null;
  selectedPackage?: string | null;
  includeCommercialSchedule?: boolean | null;
  commercialTermsJson?: string | null;
  reviewNote?: string | null;
  signedByName?: string | null;
  signatoryTitle?: string | null;
  signatureDataUrl?: string | null;
  signedAt?: Date | string | null;
  signedIp?: string | null;
  status: string;
  approvedByName?: string | null;
  approvedAt?: Date | string | null;
  createdAt?: Date | string | null;
}

export const MOU_LEGAL_CLAUSES: ReadonlyArray<{ title: string; body: string }> = [
  {
    title: '1. Parties & Academic-Only Mandate',
    body: 'This Memorandum of Understanding ("Agreement") is entered into between EduExpress International (Dhaka Head Office: House 12/1, Ground Floor, Road 4/A, Dhanmondi, Dhaka-1209; Trade Licence: TRAD/DSCC/005430/2023) and the approved Partner Organization ("Party B"). Cooperation covers strictly legitimate higher-education programs (Language, Foundation, Diploma, Bachelor, Master, PhD, and MBBS). Neither party shall solicit, represent, or process job visas, work permits, tourist visas, or employment placement under this Agreement.',
  },
  {
    title: '2. Student Eligibility & 7-Step Processing Workflow',
    body: 'Applicants must hold a passport valid for at least 12 months, authentic SSC/HSC or higher credentials, age eligibility (typically 16–40 subject to university/scholarship policy), good health, and no unexplained prior visa refusal. Files follow a transparent 7-step workflow: (1) 24–48h Document Pre-Audit, (2) University & Program Shortlisting, (3) Pre-Admission / Provisional Offer, (4) Official University Filing & Deposit Receipting, (5) Official Admission Notice & JW201/JW202 or EMGS eVAL, (6) Embassy/VFS Visa Filing & Interview Readiness, and (7) Visa Issuance, Pre-Departure Briefing & Arrival Coordination.',
  },
  {
    title: '3. Schedule A Commercial Model & Live Portal Rate Governance',
    body: 'This Master MOU establishes the permanent legal framework, while destination-specific Service Charges, China wholesale packages, Commission Split ratios, and any partner-specific negotiated volume discounts are published dynamically inside the authenticated Partner Portal (portal.eduexpressint.com/pricing) as Live Schedule A. Rate updates or mutually negotiated offers published in the Portal apply prospectively to new student files submitted after their effective date without requiring re-execution of this Master MOU, while previously submitted dossiers remain locked at their submission-time rates.',
  },
  {
    title: '4. Payment Milestones, ClearCost™ Separation & Refunds',
    body: 'Official third-party costs (extra university application fees beyond included allowance, university tuition, refundable university security deposits, dorm, insurance, notarization) remain strictly separated from EduExpress service charges with formal receipts. Service charges are due upon their written milestone (JW202 issuance, visa approval strictly before air ticket purchase, or verified enrollment for commission tracks) within 15 calendar days. Fault solely within EduExpress control entitles refund of service charge minus documented out-of-pocket costs; external university rejection or embassy refusal carries no service-charge refund, while university deposits follow official university refund rules.',
  },
  {
    title: '5. Voluntary Withdrawal & Cancellation Penalty Schedule',
    body: 'To cover administrative, institutional seat-reservation, and processing costs upon voluntary student withdrawal not caused by Party A or Force Majeure, liquidated damages apply: 20,000 BDT after Pre-Admission / Confirmation Letter; 30,000 BDT after JW201/JW202 issuance; and 50,000 BDT after Student Visa issuance — payable within 7 calendar days of written withdrawal notice and waived in verified Force Majeure events.',
  },
  {
    title: '6. Strict Non-Poaching, Confidentiality & Student Privacy',
    body: 'Every student file submitted under Party B’s agency code remains 100% attributed to Party B. EduExpress covenants not to independently market to, bypass, or poach Party B’s students. Confidential commercial terms survive for 2 years after termination; student passports, transcripts, and financial records are retained securely for 3 years strictly for admissions/visa compliance and never used in marketing without written consent.',
  },
  {
    title: '7. Honest Outcome Boundaries & Limitation of Liability',
    body: 'Final admission, scholarship award, and visa issuance decisions rest solely with the respective universities, scholarship committees, and embassy authorities; neither party shall make visa guarantees or scholarship guarantees. Aggregate liability for any student file is capped at the service charges actually paid to Party A for that file, excluding indirect or consequential damages.',
  },
  {
    title: '8. Force Majeure, Dispute Resolution, Governing Law & Term',
    body: 'Force Majeure requires written notice within 5 business days and suspends obligations without penalty. Disputes follow a 3-step escalation: 14-day negotiation, neutral mediation, and 30-day binding arbitration in Dhaka under the laws of the People’s Republic of Bangladesh (exclusive jurisdiction of the Courts of Dhaka). Valid for 1 year with automatic annual renewal unless terminated by 30 days’ written notice (14-day cure period for material breach). Electronic signatures executed inside eduexpressint.com constitute binding legal execution.',
  },
];

function getTokenSecret(): string {
  return (
    process.env.B2B_JWT_SECRET ||
    process.env.JWT_SECRET ||
    'dev-only-eduexpress-mou-pdf-hmac-secret-2027'
  );
}

export function signAgreementDownloadToken(agreementNo: string): string {
  return crypto
    .createHmac('sha256', getTokenSecret())
    .update(`mou-pdf:${agreementNo.toUpperCase()}`)
    .digest('hex')
    .slice(0, 32);
}

export function verifyAgreementDownloadToken(agreementNo: string, token: string): boolean {
  if (!token || token.length !== 32) return false;
  const expected = signAgreementDownloadToken(agreementNo);
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(token, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function sanitizePdfText(input: string): string {
  return input
    .replace(/™/g, '(TM)')
    .replace(/®/g, '(R)')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[–—]/g, '-')
    .replace(/·/g, '|')
    .replace(/•/g, '-')
    .replace(/✓|✔/g, 'Included')
    .replace(/✗|✘/g, 'Not Included')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function wrapText(text: string, font: PDFFont, fontSize: number, maxWidth: number): string[] {
  const clean = sanitizePdfText(text);
  if (!clean) return [];
  const words = clean.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
      line = candidate;
    } else {
      if (line) lines.push(line);
      // Handle overly long single tokens gracefully
      if (font.widthOfTextAtSize(word, fontSize) > maxWidth) {
        let chunk = '';
        for (const ch of word) {
          if (font.widthOfTextAtSize(chunk + ch, fontSize) <= maxWidth) {
            chunk += ch;
          } else {
            if (chunk) lines.push(chunk);
            chunk = ch;
          }
        }
        line = chunk;
      } else {
        line = word;
      }
    }
  }
  if (line) lines.push(line);
  return lines;
}

function formatIsoDate(value?: Date | string | null): string {
  if (!value) return new Date().toISOString().slice(0, 10);
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return new Date().toISOString().slice(0, 10);
  return d.toISOString().slice(0, 10);
}

export async function buildSignedAgreementPdf(input: SignedAgreementPdfInput): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(`EduExpress B2B MOU ${input.agreementNo}`);
  pdfDoc.setAuthor('EduExpress International');
  pdfDoc.setSubject(
    'Memorandum of Understanding — Educational Consultancy & Student Recruitment Collaboration',
  );

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontItalic = await pdfDoc.embedFont(StandardFonts.HelveticaOblique);

  // Embed official EduExpress horizontal logo on letterhead if present
  let letterheadLogo: PDFImage | null = null;
  try {
    const logoPath = path.join(process.cwd(), 'public', 'logo.png');
    if (fs.existsSync(logoPath)) {
      const logoBytes = fs.readFileSync(logoPath);
      letterheadLogo = await pdfDoc.embedPng(logoBytes);
    }
  } catch {
    letterheadLogo = null;
  }

  // Executive Navy & Gold Palette matching EduExpress Institutional Letterhead
  const navy = rgb(0.06, 0.23, 0.36); // #0F3A5C
  const navyDeep = rgb(0.03, 0.12, 0.2); // #071F33
  const gold = rgb(0.77, 0.61, 0.15); // #C59B27
  const emerald = rgb(0.05, 0.48, 0.33);
  const ink = rgb(0.11, 0.14, 0.18);
  const muted = rgb(0.38, 0.44, 0.51);
  const border = rgb(0.82, 0.86, 0.9);
  const softBlue = rgb(0.94, 0.96, 0.985);
  const softCream = rgb(0.99, 0.975, 0.93);
  const softGray = rgb(0.965, 0.972, 0.98);
  const white = rgb(1, 1, 1);

  const pageWidth = 595.28; // A4
  const pageHeight = 841.89;
  const margin = 42;
  const contentWidth = pageWidth - margin * 2;
  const bottomFloor = 54;
  const bodyTopStart = pageHeight - 94;

  const schedule: AgencyCommercialSchedule = parseAgencyCommercialSchedule(
    input.commercialTermsJson,
    input.country || input.address,
  );
  const embedSchedule = input.includeCommercialSchedule === true;
  const effectiveDate = formatIsoDate(input.signedAt || input.createdAt);

  function drawRunningHeader(page: PDFPage) {
    // Top navy accent strip
    page.drawRectangle({
      x: 0,
      y: pageHeight - 6,
      width: pageWidth,
      height: 6,
      color: navy,
    });

    const rightEdge = pageWidth - margin;
    const drawRightText = (
      text: string,
      yPos: number,
      size: number,
      font: PDFFont,
      color: ReturnType<typeof rgb>,
    ) => {
      const clean = sanitizePdfText(text);
      const w = font.widthOfTextAtSize(clean, size);
      page.drawText(clean, { x: rightEdge - w, y: yPos, size, font, color });
    };

    // Left: Official EduExpress Logo (or bold wordmark fallback) + Ref badge underneath
    if (letterheadLogo) {
      const dims = letterheadLogo.scaleToFit(138, 38);
      page.drawImage(letterheadLogo, {
        x: margin,
        y: pageHeight - 16 - dims.height,
        width: dims.width,
        height: dims.height,
      });
      page.drawText(
        sanitizePdfText(`Ref: ${input.agreementNo}  |  Status: ${input.status}`),
        {
          x: margin,
          y: pageHeight - 65,
          size: 7.2,
          font: fontBold,
          color: input.status === 'APPROVED' ? emerald : navy,
        },
      );
    } else {
      page.drawText('EduExpress International', {
        x: margin,
        y: pageHeight - 30,
        size: 13.5,
        font: fontBold,
        color: navy,
      });
      page.drawText(
        sanitizePdfText(`Ref: ${input.agreementNo}  |  Status: ${input.status}`),
        {
          x: margin,
          y: pageHeight - 45,
          size: 7.4,
          font: fontBold,
          color: input.status === 'APPROVED' ? emerald : muted,
        },
      );
    }

    // Right: Institutional Head Office, Contact Numbers & Trade Licence
    drawRightText(
      'H 12/1, Ground Floor, Road: 4/A, Dhanmondi, Dhaka-1209, Bangladesh',
      pageHeight - 25,
      7.3,
      fontRegular,
      ink,
    );
    drawRightText(
      'Tel: +880 1983 333566 | +880 1329 663505 | +880 1410 585926',
      pageHeight - 37,
      7.2,
      fontRegular,
      muted,
    );
    drawRightText(
      'Email: info@eduexpressint.com  |  Web: eduexpressint.com',
      pageHeight - 49,
      7.2,
      fontRegular,
      muted,
    );
    drawRightText(
      'Trade Licence No.: TRAD/DSCC/005430/2023',
      pageHeight - 61,
      7.3,
      fontBold,
      navy,
    );

    // Gold divider line
    page.drawLine({
      start: { x: margin, y: pageHeight - 72 },
      end: { x: pageWidth - margin, y: pageHeight - 72 },
      thickness: 1.25,
      color: gold,
    });
  }

  let page = pdfDoc.addPage([pageWidth, pageHeight]);
  drawRunningHeader(page);
  let y = bodyTopStart;

  function ensureSpace(requiredHeight: number) {
    if (y - requiredHeight < bottomFloor) {
      page = pdfDoc.addPage([pageWidth, pageHeight]);
      drawRunningHeader(page);
      y = bodyTopStart;
    }
  }

  function drawSectionHeading(num: string, title: string) {
    ensureSpace(82);
    y -= 4;
    page.drawRectangle({
      x: margin,
      y: y - 16,
      width: 3.5,
      height: 15,
      color: gold,
    });
    page.drawText(sanitizePdfText(`${num}. ${title.toUpperCase()}`), {
      x: margin + 9,
      y: y - 12,
      size: 9.6,
      font: fontBold,
      color: navy,
    });
    page.drawLine({
      start: { x: margin, y: y - 20 },
      end: { x: pageWidth - margin, y: y - 20 },
      thickness: 0.5,
      color: border,
    });
    y -= 30;
  }

  function drawSubheading(text: string) {
    ensureSpace(22);
    page.drawText(sanitizePdfText(text), {
      x: margin,
      y,
      size: 8.6,
      font: fontBold,
      color: navyDeep,
    });
    y -= 13;
  }

  function drawParagraph(text: string, opts?: { indent?: number; size?: number; bold?: boolean; color?: ReturnType<typeof rgb> }) {
    const indent = opts?.indent ?? 0;
    const size = opts?.size ?? 8.2;
    const font = opts?.bold ? fontBold : fontRegular;
    const lineHeight = size + 3.4;
    const lines = wrapText(text, font, size, contentWidth - indent);
    for (const line of lines) {
      ensureSpace(lineHeight + 2);
      page.drawText(line, {
        x: margin + indent,
        y,
        size,
        font,
        color: opts?.color ?? ink,
      });
      y -= lineHeight;
    }
    y -= 4;
  }

  function drawBullet(lead: string, body: string) {
    const full = lead ? `${lead}: ${body}` : body;
    const size = 8.1;
    const lineHeight = 11.4;
    const lines = wrapText(full, fontRegular, size, contentWidth - 14);
    ensureSpace(Math.min(lines.length, 3) * lineHeight + 4);
    lines.forEach((line, idx) => {
      ensureSpace(lineHeight + 2);
      if (idx === 0) {
        page.drawText('-', {
          x: margin + 4,
          y,
          size: 8.5,
          font: fontBold,
          color: gold,
        });
      }
      page.drawText(line, {
        x: margin + 14,
        y,
        size,
        font: fontRegular,
        color: ink,
      });
      y -= lineHeight;
    });
    y -= 2.5;
  }

  function drawTable(
    headers: string[],
    rows: string[][],
    colWidths: number[],
    opts?: { headerBg?: ReturnType<typeof rgb>; fontSize?: number; keepTogether?: boolean },
  ) {
    const fontSize = opts?.fontSize ?? 7.7;
    const headerFontSize = 7.6;
    const lineHeight = fontSize + 2.8;
    const headerLineHeight = headerFontSize + 2.4;
    const padX = 6;
    const padY = 5;

    const wrappedHeaders = headers.map((h, idx) =>
      wrapText(h, fontBold, headerFontSize, colWidths[idx] - padX * 2),
    );
    const maxHeaderLines = Math.max(1, ...wrappedHeaders.map((c) => c.length));
    const headerHeight = maxHeaderLines * headerLineHeight + padY * 2;

    const preparedRows = rows.map((row) => {
      const wrappedCells = row.map((cell, cIdx) =>
        wrapText(cell, cIdx === 0 ? fontBold : fontRegular, fontSize, colWidths[cIdx] - padX * 2),
      );
      const maxLines = Math.max(1, ...wrappedCells.map((c) => c.length));
      const rowHeight = maxLines * lineHeight + padY * 2;
      return { wrappedCells, rowHeight };
    });

    const totalTableHeight =
      headerHeight + preparedRows.reduce((sum, r) => sum + r.rowHeight, 0);
    const maxUsableHeight = bodyTopStart - bottomFloor - 12;

    // Keep complete tables together when they fit cleanly on a page (prevents awkward splits/orphans)
    if (
      opts?.keepTogether !== false &&
      totalTableHeight <= maxUsableHeight &&
      y - totalTableHeight < bottomFloor
    ) {
      page = pdfDoc.addPage([pageWidth, pageHeight]);
      drawRunningHeader(page);
      y = bodyTopStart;
    }

    const drawHeaderRow = () => {
      ensureSpace(headerHeight + 22);
      page.drawRectangle({
        x: margin,
        y: y - headerHeight,
        width: contentWidth,
        height: headerHeight,
        color: opts?.headerBg ?? navy,
      });
      let xCursor = margin;
      wrappedHeaders.forEach((hLines, idx) => {
        let hy = y - padY - headerFontSize + 1;
        for (const line of hLines) {
          page.drawText(line, {
            x: xCursor + padX,
            y: hy,
            size: headerFontSize,
            font: fontBold,
            color: white,
          });
          hy -= headerLineHeight;
        }
        xCursor += colWidths[idx];
      });
      y -= headerHeight;
    };

    drawHeaderRow();

    preparedRows.forEach(({ wrappedCells, rowHeight }, rIdx) => {
      if (y - rowHeight < bottomFloor) {
        page = pdfDoc.addPage([pageWidth, pageHeight]);
        drawRunningHeader(page);
        y = bodyTopStart;
        drawHeaderRow();
      }

      page.drawRectangle({
        x: margin,
        y: y - rowHeight,
        width: contentWidth,
        height: rowHeight,
        color: rIdx % 2 === 1 ? softGray : white,
        borderColor: border,
        borderWidth: 0.5,
      });

      let xCursor = margin;
      wrappedCells.forEach((cellLines, cIdx) => {
        if (cIdx > 0) {
          page.drawLine({
            start: { x: xCursor, y },
            end: { x: xCursor, y: y - rowHeight },
            thickness: 0.4,
            color: border,
          });
        }
        let cellY = y - padY - fontSize + 1;
        for (const line of cellLines) {
          const isIncluded = line.startsWith('Included');
          const isNotIncluded = line.startsWith('Not Included');
          page.drawText(line, {
            x: xCursor + padX,
            y: cellY,
            size: fontSize,
            font: cIdx === 0 || isIncluded ? fontBold : fontRegular,
            color: isIncluded ? emerald : isNotIncluded ? muted : ink,
          });
          cellY -= lineHeight;
        }
        xCursor += colWidths[cIdx];
      });

      y -= rowHeight;
    });
    y -= 12;
  }

  // =========================================================================
  // PAGE 1 TITLE BANNER
  // =========================================================================
  const bannerHeight = 56;
  page.drawRectangle({
    x: margin,
    y: y - bannerHeight,
    width: contentWidth,
    height: bannerHeight,
    color: navy,
  });
  page.drawRectangle({
    x: margin,
    y: y - bannerHeight,
    width: contentWidth,
    height: 3,
    color: gold,
  });

  const mainTitle = 'MEMORANDUM OF UNDERSTANDING (MOU)';
  const mainTitleW = fontBold.widthOfTextAtSize(mainTitle, 14.5);
  page.drawText(mainTitle, {
    x: margin + (contentWidth - mainTitleW) / 2,
    y: y - 24,
    size: 14.5,
    font: fontBold,
    color: white,
  });

  const subTitle = 'Educational Consultancy & Higher-Education Student Recruitment Collaboration';
  const subTitleW = fontRegular.widthOfTextAtSize(subTitle, 8.6);
  page.drawText(subTitle, {
    x: margin + (contentWidth - subTitleW) / 2,
    y: y - 40,
    size: 8.6,
    font: fontRegular,
    color: rgb(0.92, 0.85, 0.62),
  });
  y -= bannerHeight + 10;

  // Compact wrapped metadata strip (never overflows right margin)
  const metaLine = sanitizePdfText(
    `Agreement No.: ${input.agreementNo}  |  Edition: ${input.version || '2027.2'}  |  Effective Date: ${effectiveDate}  |  Track: ${input.serviceTrack || 'Multi-Destination B2B Desk'}`,
  );
  const metaLines = wrapText(metaLine, fontBold, 7.5, contentWidth - 16);
  const metaBoxH = metaLines.length * 10.5 + 10;
  page.drawRectangle({
    x: margin,
    y: y - metaBoxH,
    width: contentWidth,
    height: metaBoxH,
    color: softGray,
    borderColor: border,
    borderWidth: 0.5,
  });
  let metaY = y - 12;
  for (const line of metaLines) {
    page.drawText(line, {
      x: margin + 8,
      y: metaY,
      size: 7.5,
      font: fontBold,
      color: navy,
    });
    metaY -= 10.5;
  }
  y -= metaBoxH + 10;

  // =========================================================================
  // SECTION 1: PARTIES TO THIS AGREEMENT
  // =========================================================================
  drawSectionHeading('1', 'Parties to this Agreement');
  drawParagraph(
    `This Memorandum of Understanding ("MOU" or "Agreement") is made and entered into on ${effectiveDate} by and between the following two parties:`,
  );

  // Party A Box
  const partyARows: Array<[string, string]> = [
    ['Organization', 'EduExpress International ("Party A")'],
    ['Business Activity', 'Higher-Education Consultancy, University Admissions & Student Visa Guidance'],
    ['Head Office', 'Evergreen Latif, House 12/1, Ground Floor, Road 4/A, Dhanmondi, Dhaka-1209, Bangladesh'],
    ['Trade Licence', 'TRAD/DSCC/005430/2023 (Dhaka South City Corporation)'],
    ['Contact Channels', '+880 1983-333566 | +880 1329-663505 | B2B WhatsApp: ' + B2B_WHATSAPP_DISPLAY + ' | info@eduexpressint.com'],
    ['Authorized Officers', 'Abdullah Al Rakib (Founder & CEO) / Sakib Al Jubaer (Managing Director)'],
  ];

  const drawPartyBox = (
    title: string,
    rows: Array<[string, string]>,
    bgColor: ReturnType<typeof rgb>,
    accentColor: ReturnType<typeof rgb>,
  ) => {
    const wrappedRows = rows.map(([k, v]) => ({
      label: k,
      lines: wrapText(v, fontRegular, 7.8, contentWidth - 134),
    }));
    const totalLines = wrappedRows.reduce((acc, r) => acc + Math.max(1, r.lines.length), 0);
    const boxH = 22 + totalLines * 11 + rows.length * 3 + 6;
    ensureSpace(boxH + 8);

    page.drawRectangle({
      x: margin,
      y: y - boxH,
      width: contentWidth,
      height: boxH,
      color: bgColor,
      borderColor: border,
      borderWidth: 0.75,
    });
    page.drawRectangle({
      x: margin,
      y: y - boxH,
      width: 4,
      height: boxH,
      color: accentColor,
    });
    page.drawText(sanitizePdfText(title), {
      x: margin + 11,
      y: y - 14,
      size: 8.3,
      font: fontBold,
      color: navy,
    });

    let ry = y - 28;
    for (const row of wrappedRows) {
      page.drawText(sanitizePdfText(`${row.label}:`), {
        x: margin + 11,
        y: ry,
        size: 7.7,
        font: fontBold,
        color: muted,
      });
      for (const line of row.lines.length > 0 ? row.lines : ['-']) {
        page.drawText(line, {
          x: margin + 116,
          y: ry,
          size: 7.8,
          font: fontRegular,
          color: ink,
        });
        ry -= 11;
      }
      ry -= 3;
    }

    y -= boxH + 8;
  };

  drawPartyBox('PARTY A - EDUEXPRESS INTERNATIONAL', partyARows, softBlue, navy);

  const partyBRows: Array<[string, string]> = [
    [
      'Organization',
      `${input.legalName}${input.partnerDescription ? ` (${input.partnerDescription})` : ''} ("Party B")`,
    ],
    ['Owner / Director', `${input.ownerName} | Primary Contact: ${input.contactName}`],
    ['Trade Licence / Reg.', input.tradeLicenseNumber || 'To be confirmed upon e-signing'],
    ['Registered Office', input.address || 'To be confirmed upon e-signing'],
    [
      'Contact Details',
      [input.contactPhone, input.contactEmail].filter(Boolean).join(' | ') ||
        'Registered in EduExpress B2B Partner Portal',
    ],
    [
      'Authorized Scope',
      `${input.recruitmentCountries}${input.territorialScope ? ` (${input.territorialScope})` : ''}${input.annualGoal ? ` | Target: ${input.annualGoal} students/yr` : ''}`,
    ],
    [
      'Settlement Bank',
      input.bankSnapshot || 'To be confirmed in Partner Portal prior to first commission settlement',
    ],
  ];
  drawPartyBox('PARTY B - APPROVED PARTNER ORGANIZATION', partyBRows, softCream, gold);

  // =========================================================================
  // SECTION 2: PURPOSE & SCOPE
  // =========================================================================
  drawSectionHeading('2', 'Purpose & Scope of Collaboration');
  const authorizedCountriesText =
    input.recruitmentCountries && input.recruitmentCountries.trim()
      ? input.recruitmentCountries.trim()
      : DEFAULT_ALL_DESTINATIONS_LABEL;
  drawParagraph(
    `This MOU establishes a transparent, ethical, and structured collaboration whereby Party B refers and counsels eligible prospective students and Party A delivers official university admissions processing, scholarship filing, JW201/JW202 or EMGS eVAL documentation, visa readiness support, and post-arrival coordination across the following authorized higher-education destinations: ${authorizedCountriesText} (Language, Foundation, Diploma, Bachelor, Master, PhD, and MBBS programs across March and September intakes).`,
  );
  drawParagraph(
    'Strict Academic Exclusion: Cooperation under this MOU is restricted exclusively to legitimate academic higher-education programs. Neither party shall solicit, market, or process job visas, work permits, tourist visas, business visas, or employment placement under this Agreement. Upon written acceptance of each student dossier through the EduExpress B2B Partner Portal (portal.eduexpressint.com), all commercial, payment, confidentiality, and non-poaching covenants become legally binding on both parties.',
  );

  // =========================================================================
  // SECTION 3: STUDENT ELIGIBILITY CRITERIA
  // =========================================================================
  drawSectionHeading('3', 'Student Eligibility Criteria');
  drawParagraph(
    'Party B shall pre-screen all referred students to ensure compliance with destination university and embassy standards before file submission:',
  );
  drawBullet('Valid Passport', 'Machine-readable passport with at least 12 months remaining validity from intended intake.');
  drawBullet('Academic Credentials', 'Authentic, unedited SSC/HSC, Bachelor, or Master transcripts and certificates meeting target program minimums.');
  drawBullet('Age & Study Gap', 'Generally aged 16–40 years (subject to specific degree, MBBS, or CSC/Provincial scholarship age limits).');
  drawBullet('Visa & Medical Compliance', 'Clean immigration history without unexplained prior visa refusals, and medically fit without disqualifying communicable conditions.');
  drawBullet('Right of Academic Decline', 'Party A reserves the right to decline any incomplete, unauthentic, or ineligible dossier in writing with specific reasons.');

  // =========================================================================
  // SECTION 4: PROCESSING STEPS
  // =========================================================================
  drawSectionHeading('4', 'Standard 7-Step Student Processing Workflow');
  drawBullet('Step 1 - Document Assessment (24-48h)', 'Party B uploads complete student documents via portal.eduexpressint.com; Party A conducts eligibility pre-audit within 24-48 working hours.');
  drawBullet('Step 2 - Shortlisting & Commercial Lock', 'Both parties confirm shortlisted accredited universities, official tuition/hostel estimates, and applicable Schedule A terms.');
  drawBullet('Step 3 - University Submission & Provisional Offer', 'Party A files applications on official university portals and provides dated submission proofs and Pre-Admission / Provisional Offer letters.');
  drawBullet('Step 4 - Official University Deposits (If Applicable)', 'Where a university requires a seat/registration deposit, payment is receipted transparently per Section 7.2.');
  drawBullet('Step 5 - Final Admission Notice & JW201/JW202 / eVAL', 'Party A coordinates Final Admission Notice and official visa-support documents (JW201/JW202, EMGS eVAL, or CAS/Acceptance).');
  drawBullet('Step 6 - Visa Filing & Interview Readiness', 'Preparation of complete embassy/VFS visa dossier, medical checkup coordination, and student interview guidance.');
  drawBullet('Step 7 - Visa Issuance, Briefing & Arrival', 'Pre-departure orientation, flight ticketing (where included in package), and airport pickup / dormitory registration coordination.');

  // =========================================================================
  // SECTION 5: ROLES & RESPONSIBILITIES
  // =========================================================================
  drawSectionHeading('5', 'Roles & Responsibilities');
  drawSubheading('5.1 Obligations of Party A (EduExpress International)');
  drawBullet('Transparent File Management', 'Process verified applications professionally, maintain ClearCost(TM) separation of official third-party fees vs. service charges, and issue formal receipts for all payments received.');
  drawBullet('Timely Status & Delay Notice', 'Provide portal status updates and notify Party B in writing within 48 business hours of any material university, scholarship, or embassy delay.');
  drawBullet('Partner Attribution Protection', 'Keep every student dossier strictly linked to Party B’s agency code and route all formal student communications through Party B unless mutually agreed in writing.');

  drawSubheading('5.2 Obligations of Party B (Partner Organization)');
  drawBullet('Ethical Marketing & Honest Claims', 'Present official tuition, hostel, insurance, and third-party fees accurately to students and families; never make admission guarantees, scholarship guarantees, or visa guarantees.');
  drawBullet('Document Authenticity', 'Verify that all passports, academic transcripts, bank solvency statements, and police/medical certificates are genuine and unaltered.');
  drawBullet('Timely Settlement', 'Collect and remit agreed university pass-through fees and EduExpress service charges strictly in accordance with Section 6 and Section 7 milestones.');

  // =========================================================================
  // SECTION 6: SCHEDULE A — SERVICE PACKAGES, COMMERCIAL TERMS & PORTAL GOVERNANCE
  // =========================================================================
  drawSectionHeading('6', 'Schedule A - Service Packages, Commercial Terms & Live Portal Governance');

  drawSubheading('6.1 Live Schedule A Governance (Flexible Rates Without Re-Signing Master MOU)');
  drawParagraph(
    'Because university quotas, airline fares, embassy tariffs, and destination commission structures may evolve or be mutually negotiated per intake, both parties agree that this Master MOU governs the permanent legal relationship, while country-by-country Service Charges, Commission Split percentages, and custom agency overrides published inside the authenticated EduExpress B2B Partner Portal (portal.eduexpressint.com/pricing) constitute the live Schedule A. Rate updates or custom partner discounts published in the Portal apply prospectively to new student files submitted after their effective date without requiring re-execution of this Master MOU; student files already submitted remain locked at the written rate active on their submission date.',
  );

  if (embedSchedule) {
    if (schedule.profile === 'BANGLADESH_BDT') {
      // Keep Section 6.2 heading + intro + 10-row China Package Comparison Table cleanly together
      ensureSpace(275);
      drawSubheading(
        `6.2 China B2B Service Packages for Bangladeshi Agencies (${schedule.effectiveLabel})`,
      );
      drawParagraph(
        `Selected Default Track: ${formatSelectedPackageLabel(input.selectedPackage)}. Both China B2B packages below include ${schedule.chinaIncludesAppFeesCount} official university application fee per student.`,
      );

      drawTable(
        [
          'Service Component / Deliverable',
          `JW202 Package (${formatBdt(schedule.chinaJw202Bdt)})`,
          `Full Package (${formatBdt(schedule.chinaFullPackageBdt)})`,
        ],
        [
          [
            'Official University Application Fee',
            `Included (${schedule.chinaIncludesAppFeesCount} University)`,
            `Included (${schedule.chinaIncludesAppFeesCount} University)`,
          ],
          ['Pre-Admission & Official Admission Notice', 'Included', 'Included'],
          ['Scholarship Application & Guidance', 'Included', 'Included'],
          ['JW201 / JW202 Form Processing', 'Included', 'Included'],
          ['China Embassy Visa Application Assistance', 'Not Included', 'Included'],
          ['China Embassy Visa Fee', 'Not Included', 'Included'],
          ['Bangladesh Pre-Departure Medical Checkup', 'Not Included', 'Included'],
          ['One-Way Air Ticket (Dhaka - China)', 'Not Included', 'Included'],
          ['China Airport Pickup & Arrival Briefing', 'Not Included', 'Included'],
          [
            'Payment Milestone',
            'Payable upon JW202 Form issuance',
            'Payable after Visa Approval (strictly before air ticket purchase)',
          ],
        ],
        [contentWidth * 0.44, contentWidth * 0.28, contentWidth * 0.28],
      );

      drawSubheading('6.3 Multi-Destination Commercial Schedule (Commission & Other Countries)');
      drawTable(
        ['Destination Category', 'B2B Partner Commercial Term', 'Settlement Trigger & Notes'],
        [
          [
            'Commission-Based Countries (e.g., Malaysia, Cyprus, North Cyprus, Greece, eligible UK / Partner Universities)',
            `${schedule.commissionShareMinPct}% - ${schedule.commissionShareMaxPct}% Commission Share (or mutually discussed)`,
            schedule.commissionNegotiableNote,
          ],
          [
            `Other Service-Charge Countries (where standard B2C fee is ${formatBdt(schedule.otherCountriesB2cBdt)})`,
            `${formatBdt(schedule.otherCountriesPartnerBdt)} B2B Partner Service Charge`,
            `${schedule.otherCountriesNote} Payable upon visa approval / written milestone.`,
          ],
        ],
        [contentWidth * 0.34, contentWidth * 0.28, contentWidth * 0.38],
      );
    } else {
      drawSubheading(`6.2 International Partner Wholesale Schedule (${schedule.effectiveLabel})`);
      drawTable(
        ['Destination / Track', 'Wholesale Rate / Commission Split', 'Milestone & Governance'],
        [
          [
            'China Net-Fee Processing (Standard / Silver / Gold Tier)',
            `USD $${schedule.chinaStandardUsd} / $${schedule.chinaSilverUsd} / $${schedule.chinaGoldUsd} per file`,
            'Due upon JW201/JW202 issuance; official CNY university application fees pass-through with receipt.',
          ],
          [
            'Commission-Based Destinations (Malaysia, Cyprus, North Cyprus, Greece, UK, Partner Unis)',
            `${schedule.commissionShareMinPct}% - ${schedule.commissionShareMaxPct}% Commission Share (or fixed USD table in Portal)`,
            'Payable after verified student enrollment and full first-year/semester tuition clearance.',
          ],
        ],
        [contentWidth * 0.35, contentWidth * 0.3, contentWidth * 0.35],
      );
    }
  } else {
    // Live Portal Schedule A Only Mode (zero hardcoded tariffs or commission percentages)
    const boxLines = wrapText(
      'By mutual agreement, specific country Service Charges, China package tariffs, Commission Split ratios, and partner volume discounts are NOT hardcoded inside this Master MOU PDF. All live commercial figures, country-wise visibility settings, and partner-specific negotiated rates are published inside the authenticated EduExpress B2B Partner Portal (portal.eduexpressint.com/pricing) and confirmed in writing on each student ClearCost sheet prior to filing.',
      fontRegular,
      8.1,
      contentWidth - 22,
    );
    const boxH = 26 + boxLines.length * 11.4 + 8;
    ensureSpace(boxH + 8);
    page.drawRectangle({
      x: margin,
      y: y - boxH,
      width: contentWidth,
      height: boxH,
      color: softCream,
      borderColor: gold,
      borderWidth: 0.9,
    });
    page.drawText('SCHEDULE A ANNEX - GOVERNED BY LIVE PARTNER PORTAL PRICING', {
      x: margin + 11,
      y: y - 15,
      size: 8.2,
      font: fontBold,
      color: navy,
    });
    let by = y - 29;
    for (const line of boxLines) {
      page.drawText(line, { x: margin + 11, y: by, size: 8.1, font: fontRegular, color: ink });
      by -= 11.4;
    }
    y -= boxH + 8;
  }

  if (schedule.customNote) {
    drawParagraph(`Custom Commercial Addendum Note: ${schedule.customNote}`, {
      bold: true,
      color: navy,
    });
  }

  // =========================================================================
  // SECTION 7: PAYMENT TERMS, DEPOSITS, REFUND & CANCELLATION POLICY
  // =========================================================================
  drawSectionHeading('7', 'Payment Terms, Security Deposits, Refund & Cancellation Policy');

  drawSubheading('7.1 Payment Triggers & 15-Day Settlement Window');
  drawParagraph(
    'Party B shall settle applicable invoices within fifteen (15) calendar days of reaching the contractual milestone (JW202 issuance for the China JW202 Package; Visa approval strictly prior to air ticket purchase for the China Full Package; Visa approval for other service-charge destinations). For commission-based destinations, Party A settles Party B’s verified commission share within 15 business days after receiving cleared commission remittance from the host institution. Party A shall issue written reminder notice before placing any overdue account on temporary hold.',
  );

  drawSubheading('7.2 University Application Fees, Tuition & Security Deposits (ClearCost Separation)');
  drawParagraph(
    'Additional university application fees (beyond any application fee expressly included in Section 6), official tuition, university seat/security deposits, hostel rent, insurance, notarization, attestation, and courier fees are strictly separate third-party costs. University security deposits are refundable strictly according to the relevant university’s written refund policy upon submission of official documentary evidence.',
  );

  drawSubheading('7.3 Refund Policy');
  drawBullet(
    'Fault Within Party A Control',
    'If an admission or visa-support failure occurs solely due to verifiable processing error within Party A’s direct control, Party A shall refund the EduExpress service charge received for that student, less documented non-recoverable third-party out-of-pocket fees.',
  );
  drawBullet(
    'External Decisions & Student Factors',
    'If an application is rejected by a university, a scholarship is declined, or a visa is refused by an embassy for reasons outside Party A’s control (including academic merit, interview performance, bank solvency, or document discrepancy), completed processing charges are non-refundable and university deposits follow official institutional refund rules.',
  );

  // Keep Section 7.4 heading + intro + 3-row Cancellation Penalty Table together cleanly
  ensureSpace(155);
  drawSubheading('7.4 Voluntary Withdrawal & Cancellation Penalty Schedule');
  drawParagraph(
    'If a student voluntarily withdraws or cancels an application after institutional progress (for reasons not attributable to Party A or Force Majeure), Party B shall remit the following liquidated administrative damages within seven (7) calendar days of written cancellation notice:',
  );

  drawTable(
    ['Cancellation / Voluntary Withdrawal Stage', 'Liquidated Penalty', 'Settlement Window'],
    [
      [
        'After Pre-Admission / Provisional Offer / Confirmation Letter',
        formatBdt(schedule.cancellationPreAdmissionBdt),
        'Within 7 calendar days (waived on Force Majeure)',
      ],
      [
        'After JW201 / JW202 Form or eVAL / CAS Issuance',
        formatBdt(schedule.cancellationJw202Bdt),
        'Within 7 calendar days (waived on Force Majeure)',
      ],
      [
        'After Student Visa Issuance',
        formatBdt(schedule.cancellationVisaBdt),
        'Within 7 calendar days (waived on Force Majeure)',
      ],
    ],
    [contentWidth * 0.48, contentWidth * 0.22, contentWidth * 0.3],
  );

  // =========================================================================
  // SECTIONS 8 TO 16: GOVERNANCE, PROTECTION & LEGAL FRAMEWORK
  // =========================================================================
  drawSectionHeading('8', 'Non-Poaching & Confidentiality');
  drawParagraph(
    'Every student dossier submitted under Party B’s registered agency code remains exclusively attributed to Party B. Party A covenants not to independently market to, solicit, bypass, or reassign Party B’s students without Party B’s prior written authorization. Both parties shall treat all non-public commercial schedules, commission splits, university contacts, operational SOPs, and student records as strictly confidential during the term of this MOU and for two (2) years following expiration or termination.',
  );

  drawSectionHeading('9', 'Data Protection & Student Privacy');
  drawParagraph(
    'Both parties shall process student passports, academic transcripts, medical forms, financial statements, and contact records strictly in accordance with applicable Bangladesh privacy and data-protection standards. Records shall be used solely for university admission, scholarship, and student visa processing, retained securely for at least three (3) years for audit compliance, and never published for advertising or promotional purposes without prior written consent from the student and Party B.',
  );

  drawSectionHeading('10', 'Force Majeure');
  drawParagraph(
    'Neither party shall be liable for delay or non-performance caused by events beyond its reasonable control, including natural disasters, war, civil unrest, pandemic, border or embassy closure, sudden government or university regulatory moratoria, or banking network suspension. The affected party must notify the other in writing within five (5) business days. Verified Force Majeure events suspend affected deadlines and waive voluntary cancellation penalties under Section 7.4.',
  );

  drawSectionHeading('11', 'Honest Outcome Boundaries & Limitation of Liability');
  drawParagraph(
    'Both parties explicitly acknowledge that final admission, scholarship award, and student visa decisions rest solely with the respective universities, scholarship councils, and official embassy authorities. Party A provides structured admissions and visa-preparation guidance under written terms and does not guarantee admission, scholarship, or visa outcomes. To the fullest extent permitted by law, Party A’s aggregate liability arising out of or relating to any student file shall not exceed the EduExpress service charge actually paid by Party B for that specific student, and neither party shall be liable for indirect, incidental, or consequential damages.',
  );

  drawSectionHeading('12', 'Dispute Resolution');
  drawParagraph(
    'Any dispute arising out of or in connection with this MOU shall be resolved through three sequential stages: (1) Step 1 - Good-Faith Negotiation: designated representatives shall meet and attempt amicable resolution within fourteen (14) calendar days of written notice; (2) Step 2 - Neutral Mediation: if unresolved, the parties may refer the matter to a mutually appointed neutral mediator in Dhaka; (3) Step 3 - Binding Arbitration: if still unresolved, the dispute shall be finally settled by binding arbitration in Dhaka, Bangladesh within thirty (30) days in accordance with the Arbitration Act of Bangladesh.',
  );

  drawSectionHeading('13', 'Governing Law & Jurisdiction');
  drawParagraph(
    'This Memorandum of Understanding, including any Schedule A annex or portal commercial addendum incorporated herein, shall be governed by and construed in accordance with the laws of the People’s Republic of Bangladesh. Subject to Section 12, the competent courts situated in Dhaka, Bangladesh shall have exclusive jurisdiction.',
  );

  drawSectionHeading('14', 'Implementation, Monitoring & Official Communications');
  drawParagraph(
    'Within five (5) business days of execution, each party shall designate a primary operational coordinator. Both parties shall review active intakes, visa compliance, and settlement accounts at least once per major intake cycle (March and September). Timestamped records inside the EduExpress B2B Partner Portal (portal.eduexpressint.com) and official email/WhatsApp notices constitute valid written communication under this Agreement.',
  );

  drawSectionHeading('15', 'Duration, Automatic Renewal & Termination');
  drawParagraph(
    'This MOU takes effect on the Effective Date and remains valid for an initial term of one (1) year, automatically renewing for successive one-year periods unless either party serves thirty (30) calendar days’ prior written notice of non-renewal. Either party may terminate for material breach if the breaching party fails to cure within fourteen (14) calendar days of written notice. Termination shall not prejudice student dossiers already submitted prior to the termination date; both parties shall complete ongoing files and settle accrued invoices or earned commissions in good faith.',
  );

  drawSectionHeading('16', 'General Provisions & Electronic Execution');
  drawParagraph(
    'This MOU together with its incorporated Schedule A (including live Portal Pricing Annex terms under Section 6.1) constitutes the entire agreement between the parties. If any provision is held invalid, the remaining provisions remain in full force. Failure to enforce any right does not constitute a waiver. The parties act as independent contractors and nothing herein creates a joint venture, employment, or agency authority to bind the other without written consent. Electronic signatures executed through eduexpressint.com (including handwritten canvas signatures, typed legal names, UTC timestamps, and server audit metadata) carry the same binding legal effect as wet-ink signatures.',
  );

  // =========================================================================
  // SECTION 17: SIGNATURES & ELECTRONIC AUDIT RECORD
  // =========================================================================
  // Keep Section 17 heading + both signature cards strictly together on the same page
  ensureSpace(225);
  drawSectionHeading('17', 'Authorized Signatures & Electronic Audit Record');

  const sigBoxHeight = 166;
  const gap = 14;
  const colW = (contentWidth - gap) / 2;

  // Left Box: Party A (EduExpress International)
  page.drawRectangle({
    x: margin,
    y: y - sigBoxHeight,
    width: colW,
    height: sigBoxHeight,
    color: softBlue,
    borderColor: navy,
    borderWidth: 0.9,
  });
  page.drawRectangle({
    x: margin,
    y: y - 22,
    width: colW,
    height: 22,
    color: navy,
  });
  page.drawText('FOR EDUEXPRESS INTERNATIONAL (PARTY A)', {
    x: margin + 9,
    y: y - 14.5,
    size: 7.4,
    font: fontBold,
    color: white,
  });

  if (input.status === 'APPROVED') {
    page.drawText('Abdullah Al Rakib', {
      x: margin + 12,
      y: y - 56,
      size: 14.5,
      font: fontItalic,
      color: navyDeep,
    });
    page.drawText('DIGITALLY COUNTERSIGNED & APPROVED', {
      x: margin + 12,
      y: y - 70,
      size: 6.8,
      font: fontBold,
      color: emerald,
    });
  } else {
    page.drawText('Pending HQ Verification & Countersignature', {
      x: margin + 12,
      y: y - 58,
      size: 8.2,
      font: fontItalic,
      color: muted,
    });
  }

  page.drawLine({
    start: { x: margin + 10, y: y - 79 },
    end: { x: margin + colW - 10, y: y - 79 },
    thickness: 0.7,
    color: border,
  });

  page.drawText('Abdullah Al Rakib  /  Sakib Al Jubaer', {
    x: margin + 10,
    y: y - 93,
    size: 8,
    font: fontBold,
    color: ink,
  });
  page.drawText('Founder & CEO  /  Managing Director', {
    x: margin + 10,
    y: y - 105,
    size: 7.4,
    font: fontRegular,
    color: muted,
  });
  page.drawText('EduExpress International (TRAD/DSCC/005430/2023)', {
    x: margin + 10,
    y: y - 117,
    size: 7.2,
    font: fontRegular,
    color: ink,
  });
  page.drawText(
    sanitizePdfText(
      input.approvedAt
        ? `Countersigned: ${formatIsoDate(input.approvedAt)} (${input.approvedByName || 'EduExpress HQ'})`
        : 'Countersignature SLA: 1-2 Working Days After Partner Sign',
    ),
    {
      x: margin + 10,
      y: y - 130,
      size: 7.1,
      font: fontRegular,
      color: input.status === 'APPROVED' ? emerald : muted,
    },
  );
  page.drawText('Official Seal / Verification: eduexpressint.com/verify', {
    x: margin + 10,
    y: y - 144,
    size: 6.9,
    font: fontBold,
    color: navy,
  });
  page.drawText(sanitizePdfText(`B2B Desk: ${B2B_WHATSAPP_DISPLAY} | info@eduexpressint.com`), {
    x: margin + 10,
    y: y - 156,
    size: 6.8,
    font: fontRegular,
    color: muted,
  });

  // Right Box: Party B (Partner Organization)
  const rightX = margin + colW + gap;
  page.drawRectangle({
    x: rightX,
    y: y - sigBoxHeight,
    width: colW,
    height: sigBoxHeight,
    color: white,
    borderColor: gold,
    borderWidth: 0.9,
  });
  page.drawRectangle({
    x: rightX,
    y: y - 22,
    width: colW,
    height: 22,
    color: gold,
  });
  page.drawText('FOR PARTNER ORGANIZATION (PARTY B)', {
    x: rightX + 9,
    y: y - 14.5,
    size: 7.4,
    font: fontBold,
    color: navyDeep,
  });

  let drewImage = false;
  if (input.signatureDataUrl && input.signatureDataUrl.startsWith('data:image/png;base64,')) {
    try {
      const b64 = input.signatureDataUrl.slice('data:image/png;base64,'.length);
      const pngBytes = Buffer.from(b64, 'base64');
      if (pngBytes.length > 0 && pngBytes.length < 320_000) {
        const pngImage = await pdfDoc.embedPng(pngBytes);
        const dims = pngImage.scaleToFit(colW - 24, 48);
        page.drawImage(pngImage, {
          x: rightX + 12,
          y: y - 75,
          width: dims.width,
          height: dims.height,
        });
        drewImage = true;
      }
    } catch {
      // Fallback to italic signature below
    }
  }

  if (!drewImage) {
    if (input.signedByName) {
      page.drawText(sanitizePdfText(input.signedByName), {
        x: rightX + 12,
        y: y - 58,
        size: 14.5,
        font: fontItalic,
        color: navyDeep,
      });
    } else {
      page.drawText('Awaiting Partner Online E-Signature', {
        x: rightX + 12,
        y: y - 58,
        size: 8.2,
        font: fontItalic,
        color: muted,
      });
    }
  }

  page.drawLine({
    start: { x: rightX + 10, y: y - 79 },
    end: { x: rightX + colW - 10, y: y - 79 },
    thickness: 0.7,
    color: border,
  });

  const signedDateStr = input.signedAt
    ? new Date(input.signedAt).toISOString().replace('T', ' ').slice(0, 19) + ' UTC'
    : 'Not yet e-signed';

  const partnerNameLines = wrapText(
    `Organization: ${input.legalName}`,
    fontRegular,
    7.2,
    colW - 20,
  );

  page.drawText(sanitizePdfText(`Signatory: ${input.signedByName || input.ownerName}`), {
    x: rightX + 10,
    y: y - 93,
    size: 8,
    font: fontBold,
    color: ink,
  });
  page.drawText(
    sanitizePdfText(`Designation: ${input.signatoryTitle || 'Managing Director / Authorized Signatory'}`),
    {
      x: rightX + 10,
      y: y - 105,
      size: 7.4,
      font: fontRegular,
      color: muted,
    },
  );
  page.drawText(partnerNameLines[0] || sanitizePdfText(input.legalName), {
    x: rightX + 10,
    y: y - 117,
    size: 7.2,
    font: fontRegular,
    color: ink,
  });
  page.drawText(sanitizePdfText(`Signed At: ${signedDateStr}`), {
    x: rightX + 10,
    y: y - 130,
    size: 7.1,
    font: fontRegular,
    color: input.signedAt ? emerald : muted,
  });
  page.drawText(sanitizePdfText(`Audit IP: ${input.signedIp || 'Recorded on server upon execution'}`), {
    x: rightX + 10,
    y: y - 143,
    size: 6.9,
    font: fontRegular,
    color: muted,
  });
  page.drawText('Official Stamp / Digital E-Sign Seal Recorded', {
    x: rightX + 10,
    y: y - 156,
    size: 6.8,
    font: fontBold,
    color: navy,
  });

  // =========================================================================
  // RUNNING FOOTER ON EVERY PAGE
  // =========================================================================
  const pages = pdfDoc.getPages();
  pages.forEach((p, idx) => {
    p.drawLine({
      start: { x: margin, y: 36 },
      end: { x: pageWidth - margin, y: 36 },
      thickness: 0.6,
      color: gold,
    });
    p.drawText(
      sanitizePdfText(
        `EduExpress International | House 12/1, Road 4/A, Dhanmondi, Dhaka-1209 | Trade Licence: TRAD/DSCC/005430/2023 | Ref: ${input.agreementNo}`,
      ),
      {
        x: margin,
        y: 23,
        size: 6.9,
        font: fontRegular,
        color: muted,
      },
    );
    const pageNumText = `Page ${idx + 1} of ${pages.length}`;
    const numW = fontBold.widthOfTextAtSize(pageNumText, 7.2);
    p.drawText(pageNumText, {
      x: pageWidth - margin - numW,
      y: 23,
      size: 7.2,
      font: fontBold,
      color: navy,
    });
  });

  return pdfDoc.save();
}
