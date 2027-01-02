import fs from 'node:fs';
import path from 'node:path';
import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage } from 'pdf-lib';
import QRCode from 'qrcode';
import {
  BUCKET_LABELS,
  CLEARCOST_COMPLAINT_SLA,
  CLEARCOST_MANDATORY_DISCLAIMER,
  CLEARCOST_OFFICE,
  CLEARCOST_PACKAGES,
  DUE_STAGE_LABELS,
  PROTECTION_OPTION_LABELS,
  REFUND_STATUS_LABELS,
  calculateSheetTotals,
  formatCurrencyMap,
  formatMoney,
  type ClearCostBucket,
  type ClearCostComparisonProgramInput,
  type ClearCostLineItem,
  type ClearCostSheetDocument,
} from './clear-cost-policy';

const PAGE_W = 595.28; // A4 width in pt
const PAGE_H = 841.89; // A4 height in pt
const MARGIN = 36;
const CONTENT_W = PAGE_W - MARGIN * 2;

// Near-white Clear Desk brand palette (eduexpress/SKILL.md)
const COLORS = {
  petrolDark: rgb(0.047, 0.216, 0.2), // #0c3733
  petrolMid: rgb(0.059, 0.29, 0.259), // #0f4a42
  marigold: rgb(0.914, 0.635, 0.106), // #e9a21b
  marigoldSoft: rgb(0.996, 0.965, 0.878),
  marigoldBorder: rgb(0.89, 0.64, 0.14),
  jade: rgb(0.106, 0.478, 0.341), // #1b7a57
  jadeBg: rgb(0.933, 0.976, 0.957),
  clay: rgb(0.706, 0.275, 0.184), // #b4462f
  clayBg: rgb(0.992, 0.949, 0.941),
  chalk: rgb(0.984, 0.984, 0.973), // #fbfbf8
  softRow: rgb(0.968, 0.972, 0.965),
  ink: rgb(0.063, 0.122, 0.106), // #101f1b
  inkSoft: rgb(0.282, 0.337, 0.31), // #48564f
  inkMute: rgb(0.42, 0.467, 0.439), // #6b7770
  rule: rgb(0.894, 0.894, 0.863), // #e4e4dc
  white: rgb(1, 1, 1),
  amberBg: rgb(0.996, 0.973, 0.91),
};

let cachedWhiteLogo: Buffer | null | undefined;

function readWhiteLogoPng(): Buffer | null {
  if (cachedWhiteLogo !== undefined) return cachedWhiteLogo;
  try {
    const filePath = path.join(process.cwd(), 'public', 'white-logo.png');
    if (fs.existsSync(filePath)) {
      cachedWhiteLogo = fs.readFileSync(filePath);
      return cachedWhiteLogo;
    }
  } catch {
    // ignore missing file
  }
  cachedWhiteLogo = null;
  return null;
}

export function sanitizePdfText(input: string | null | undefined): string {
  return (input || '')
    .replace(/\bcscmaster\.com\b/gi, 'cscamaster.com')
    .replace(/™/g, '')
    .replace(/®/g, '')
    .replace(/৳/g, 'BDT ')
    .replace(/¥/g, 'CNY ')
    .replace(/£/g, 'GBP ')
    .replace(/€/g, 'EUR ')
    .replace(/₩/g, 'KRW ')
    .replace(/฿/g, 'THB ')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[–—]/g, '-')
    .replace(/·/g, '|')
    .replace(/•/g, '-')
    .replace(/★/g, '*')
    .replace(/≈/g, '~')
    .replace(/×/g, 'x')
    .replace(/−/g, '-')
    .replace(/→/g, '->')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const clean = sanitizePdfText(text);
  if (!clean) return [];
  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      if (font.widthOfTextAtSize(word, size) > maxWidth) {
        let chunk = '';
        for (const ch of word) {
          if (font.widthOfTextAtSize(chunk + ch, size) <= maxWidth) {
            chunk += ch;
          } else {
            if (chunk) lines.push(chunk);
            chunk = ch;
          }
        }
        current = chunk;
      } else {
        current = word;
      }
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawRightText(
  page: PDFPage,
  text: string,
  rightX: number,
  y: number,
  size: number,
  font: PDFFont,
  color: ReturnType<typeof rgb>,
) {
  const clean = sanitizePdfText(text);
  const w = font.widthOfTextAtSize(clean, size);
  page.drawText(clean, { x: rightX - w, y, size, font, color });
}

/**
 * Draws a headline containing a true raised superscript TM mark (e.g. OFFICIAL CLEARCOST™ WRITTEN FEE SCHEDULE)
 * instead of clunky ASCII "(TM)".
 */
function drawTextWithTrademark(
  page: PDFPage,
  beforeTm: string,
  afterTm: string,
  x: number,
  y: number,
  size: number,
  font: PDFFont,
  color: ReturnType<typeof rgb>,
  tmColor: ReturnType<typeof rgb> = COLORS.marigold,
  maxWidth?: number,
) {
  const cleanBefore = sanitizePdfText(beforeTm);
  let cursorX = x;
  if (cleanBefore) {
    page.drawText(cleanBefore, { x: cursorX, y, size, font, color });
    cursorX += font.widthOfTextAtSize(cleanBefore, size);
  }
  const tmSize = Math.max(4.4, Number((size * 0.44).toFixed(2)));
  const tmY = y + size * 0.45;
  page.drawText('TM', { x: cursorX + 0.8, y: tmY, size: tmSize, font, color: tmColor });
  cursorX += font.widthOfTextAtSize('TM', tmSize) + 1.6;
  if (afterTm) {
    const cleanAfter = sanitizePdfText(afterTm);
    const fullSuffix = ` ${cleanAfter}`;
    if (maxWidth !== undefined) {
      const remaining = Math.max(20, x + maxWidth - cursorX);
      const clipped = wrapText(cleanAfter, font, size, remaining)[0] || '';
      if (clipped) {
        page.drawText(` ${clipped}`, { x: cursorX, y, size, font, color });
      }
    } else {
      page.drawText(fullSuffix, { x: cursorX, y, size, font, color });
    }
  }
}

function formatDateLabel(iso?: string | null): string {
  if (!iso) return 'Not specified';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return sanitizePdfText(iso);
  return parsed.toISOString().slice(0, 10);
}

async function generateQrPng(url: string): Promise<Buffer | null> {
  try {
    return await QRCode.toBuffer(url, {
      type: 'png',
      width: 160,
      margin: 1,
      color: { dark: '#0c3733', light: '#ffffff' },
      errorCorrectionLevel: 'M',
    });
  } catch {
    return null;
  }
}

function drawPageFooter(
  page: PDFPage,
  pageIdx: number,
  pageCount: number,
  sheetCode: string,
  fontRegular: PDFFont,
  fontBold: PDFFont,
) {
  page.drawLine({
    start: { x: MARGIN, y: 40 },
    end: { x: PAGE_W - MARGIN, y: 40 },
    thickness: 0.6,
    color: COLORS.rule,
  });
  page.drawText(
    sanitizePdfText(
      'EduExpress International | House 12/1, Road 4/A, Dhanmondi, Dhaka 1209 | +880 1983-333566 | info@eduexpressint.com',
    ),
    { x: MARGIN, y: 29, size: 6.5, font: fontRegular, color: COLORS.inkMute },
  );
  drawRightText(
    page,
    `${sheetCode} | Page ${pageIdx + 1} of ${pageCount}`,
    PAGE_W - MARGIN,
    29,
    6.7,
    fontBold,
    COLORS.petrolMid,
  );
  const discLines = wrapText(CLEARCOST_MANDATORY_DISCLAIMER, fontRegular, 6.0, CONTENT_W).slice(0, 2);
  let dy = 19;
  for (const ln of discLines) {
    page.drawText(ln, { x: MARGIN, y: dy, size: 6.0, font: fontRegular, color: COLORS.inkMute });
    dy -= 7.8;
  }
}

function statusPillMeta(doc: ClearCostSheetDocument): { label: string; bg: ReturnType<typeof rgb>; fg: ReturnType<typeof rgb> } {
  if (doc.mode === 'public_preview') {
    return { label: 'PUBLIC ESTIMATE - VERIFY BEFORE PAYMENT', bg: COLORS.amberBg, fg: COLORS.ink };
  }
  if (doc.status === 'SUPERSEDED') {
    return { label: 'SUPERSEDED VERSION', bg: COLORS.clayBg, fg: COLORS.clay };
  }
  if (doc.status === 'VOID' || doc.status === 'EXPIRED') {
    return { label: doc.status, bg: COLORS.clayBg, fg: COLORS.clay };
  }
  return { label: 'OFFICIAL COUNSELOR-ISSUED SCHEDULE', bg: COLORS.jadeBg, fg: COLORS.jade };
}

function formatLineAmount(item: ClearCostLineItem): string {
  if (item.displayAmount?.trim()) return sanitizePdfText(item.displayAmount);
  if (item.amount === null || !Number.isFinite(item.amount)) return 'To be confirmed';
  const sign = item.isDeduction ? '-' : '';
  return `${sign}${formatMoney(Math.abs(item.amount), item.currency)}`;
}

/**
 * Generates a streamlined 1-page A4 Instant Web University & Program Cost Guide (`mode: 'public_preview'`).
 * - Purely focused on University & Official Host-Country Costs (NO EduExpress service charges or Bucket C).
 * - Richly branded with EduExpress International logo, full B2C service suite, Dhanmondi Head Office contact
 *   details, and a clear upgrade callout for the Executive 2-Page Counselor-Issued Official Dossier.
 */
async function buildPublicPreviewClearCostPdf(doc: ClearCostSheetDocument): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(`EduExpress ClearCost University Guide - ${doc.universityName} (${doc.sheetCode})`);
  pdfDoc.setAuthor(CLEARCOST_OFFICE.legalName);
  pdfDoc.setSubject(`ClearCost University & Program Cost Guide for ${doc.programName} at ${doc.universityName}`);
  pdfDoc.setCreator('EduExpress ClearCost Engine');

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontItalic = await pdfDoc.embedFont(StandardFonts.HelveticaOblique);

  // Strictly university & official third-party items ONLY (never include EduExpress service charges or package fees!)
  const universityLineItems: ClearCostLineItem[] = doc.lineItems
    .filter(
      (it) =>
        it.bucket !== 'eduexpress_service' &&
        !(it.isDeduction && (it.id === 'schol-waiver-deduction' || /scholarship/i.test(it.item))),
    )
    .map((it) => {
      // Convert any China-package-included app-fee row into a clean university application fee row
      if (it.id === 'bp-china-first-app' || it.id === 'china-first-app-included' || /included in china package/i.test(it.recipient)) {
        const feeMatch = (it.notes || '').match(/\b(CNY|RMB|USD|EUR|GBP|MYR)\s*([\d,]+)/i);
        const parsedAmt = feeMatch ? Number(feeMatch[2].replaceAll(',', '')) : null;
        const parsedCur = (feeMatch ? feeMatch[1].toUpperCase().replace('RMB', 'CNY') : doc.studyCurrency) as ClearCostLineItem['currency'];
        return {
          ...it,
          item: 'University Application Fee (One-Time)',
          amount: parsedAmt && Number.isFinite(parsedAmt) ? parsedAmt : null,
          currency: parsedCur,
          displayAmount: parsedAmt ? undefined : 'Per university portal',
          recipient: doc.universityName,
          refundStatus: 'non_refundable' as const,
          notes: 'Official university application fee (confirm waiver eligibility with EduExpress counselor).',
        };
      }
      return it;
    });

  const totals = calculateSheetTotals(universityLineItems, doc.studyCurrency, doc.fxRateToBdt);
  const logoBuffer = readWhiteLogoPng();
  let logoImage: Awaited<ReturnType<PDFDocument['embedPng']>> | null = null;
  if (logoBuffer) {
    try {
      logoImage = await pdfDoc.embedPng(logoBuffer);
    } catch {
      logoImage = null;
    }
  }
  const qrBuffer = await generateQrPng(doc.verifyUrl);
  const qrImage = qrBuffer ? await pdfDoc.embedPng(qrBuffer) : null;

  const page = pdfDoc.addPage([PAGE_W, PAGE_H]);

  // 1. HIGH-BRANDING EDITORIAL HEADER (Distinct lighter layout vs Dark Executive Gold Counselor Cover)
  const headerH = 74;
  page.drawRectangle({ x: 0, y: PAGE_H - 28, width: PAGE_W, height: 28, color: COLORS.petrolDark });
  page.drawRectangle({ x: 0, y: PAGE_H - 30.5, width: PAGE_W, height: 2.5, color: COLORS.marigold });
  page.drawRectangle({ x: 0, y: PAGE_H - headerH, width: PAGE_W, height: headerH - 30.5, color: COLORS.chalk });
  page.drawLine({ start: { x: 0, y: PAGE_H - headerH }, end: { x: PAGE_W, y: PAGE_H - headerH }, thickness: 0.9, color: COLORS.rule });

  if (logoImage) {
    const dims = logoImage.scaleToFit(94, 18);
    page.drawImage(logoImage, { x: MARGIN, y: PAGE_H - 23, width: dims.width, height: dims.height });
  } else {
    page.drawText('EDUEXPRESS INTERNATIONAL', { x: MARGIN, y: PAGE_H - 18.5, size: 10.5, font: fontBold, color: COLORS.white });
  }
  drawRightText(
    page,
    'eduexpressint.com  |  WhatsApp: +880 1983-333566  |  Dhanmondi, Dhaka',
    PAGE_W - MARGIN,
    PAGE_H - 17.5,
    7.0,
    fontBold,
    COLORS.marigold,
  );

  drawTextWithTrademark(
    page,
    'CLEARCOST',
    'UNIVERSITY & PROGRAM COST GUIDE',
    MARGIN,
    PAGE_H - 49,
    12.0,
    fontBold,
    COLORS.petrolDark,
    COLORS.petrolMid,
  );

  const subMeta = [
    doc.studentName ? `Prepared For: ${doc.studentName}` : 'Instant University Cost Guide',
    `Ref: ${doc.sheetCode}`,
    `Date: ${formatDateLabel(doc.issuedAt)}`,
    'Official University Fee Data Only',
  ].join('  |  ');
  page.drawText(sanitizePdfText(subMeta), {
    x: MARGIN,
    y: PAGE_H - 63.5,
    size: 7.0,
    font: fontRegular,
    color: COLORS.inkSoft,
  });

  // Compact QR linking to live university page (right side of light sub-header)
  if (qrImage) {
    const qSize = 33;
    const qx = PAGE_W - MARGIN - qSize;
    const qy = PAGE_H - headerH + 5;
    page.drawRectangle({ x: qx - 2, y: qy - 2, width: qSize + 4, height: qSize + 4, color: COLORS.white, borderColor: COLORS.rule, borderWidth: 0.5 });
    page.drawImage(qrImage, { x: qx, y: qy, width: qSize, height: qSize });
    drawRightText(page, 'INSTANT WEB GUIDE', qx - 7, PAGE_H - 46, 6.4, fontBold, COLORS.petrolMid);
    drawRightText(
      page,
      doc.fxRateToBdt && doc.fxRateToBdt > 0 && doc.studyCurrency !== 'BDT'
        ? `FX: 1 ${doc.studyCurrency} = ${doc.fxRateToBdt} BDT`
        : `Currency: ${doc.studyCurrency}`,
      qx - 7,
      PAGE_H - 57,
      6.4,
      fontRegular,
      COLORS.inkMute,
    );
  }

  let y = PAGE_H - headerH - 10;

  // 2. UNIVERSITY & PROGRAM PROFILE STRIP
  const snapH = 42;
  page.drawRectangle({ x: MARGIN, y: y - snapH, width: CONTENT_W, height: snapH, color: COLORS.white, borderColor: COLORS.rule, borderWidth: 0.75 });
  const sMid = MARGIN + CONTENT_W * 0.58;
  page.drawLine({ start: { x: sMid, y }, end: { x: sMid, y: y - snapH }, thickness: 0.5, color: COLORS.rule });

  page.drawText('INSTITUTION & CAMPUS', { x: MARGIN + 9, y: y - 9.8, size: 5.9, font: fontBold, color: COLORS.inkMute });
  const uniLine = wrapText(
    `${doc.universityName}${doc.city ? ` (${doc.city}, ${doc.country})` : ` (${doc.country})`}`,
    fontBold,
    7.8,
    CONTENT_W * 0.58 - 18,
  )[0] || '';
  page.drawText(uniLine, { x: MARGIN + 9, y: y - 20.5, size: 7.8, font: fontBold, color: COLORS.ink });
  page.drawText(sanitizePdfText(`Published by EduExpress International Research Desk | ${doc.country}`), {
    x: MARGIN + 9,
    y: y - 32.5,
    size: 6.7,
    font: fontRegular,
    color: COLORS.inkSoft,
  });

  page.drawText('SELECTED PROGRAM & INTAKE', { x: sMid + 9, y: y - 9.8, size: 5.9, font: fontBold, color: COLORS.inkMute });
  const progTitle = wrapText(
    `${doc.degreeLevel ? `${doc.degreeLevel} - ` : ''}${doc.programName}`,
    fontBold,
    7.6,
    CONTENT_W * 0.42 - 18,
  )[0] || '';
  page.drawText(progTitle, { x: sMid + 9, y: y - 20.5, size: 7.6, font: fontBold, color: COLORS.petrolDark });
  page.drawText(sanitizePdfText(`Target Intake: ${doc.intake} | Official Gross Schedule`), {
    x: sMid + 9,
    y: y - 32.5,
    size: 6.7,
    font: fontRegular,
    color: COLORS.jade,
  });

  y -= snapH + 8;

  // 3. PURE UNIVERSITY & OFFICIAL HOST-COUNTRY FEE TABLE (NO Bucket C / NO EduExpress Service Charges!)
  const colX = {
    item: MARGIN + 6,
    amountRight: MARGIN + 286,
    recipient: MARGIN + 296,
    due: MARGIN + 404,
    refund: MARGIN + 468,
  };
  const colW = { item: 196, recipient: 102, due: 60, refund: 52 };

  page.drawRectangle({ x: MARGIN, y: y - 15.5, width: CONTENT_W, height: 15.5, color: COLORS.petrolMid });
  page.drawText('UNIVERSITY & OFFICIAL COST ITEM', { x: colX.item, y: y - 10.6, size: 6.5, font: fontBold, color: COLORS.white });
  drawRightText(page, 'AMOUNT', colX.amountRight, y - 10.6, 6.5, fontBold, COLORS.white);
  page.drawText('PAID TO', { x: colX.recipient, y: y - 10.6, size: 6.5, font: fontBold, color: COLORS.white });
  page.drawText('TIMING', { x: colX.due, y: y - 10.6, size: 6.5, font: fontBold, color: COLORS.white });
  page.drawText('REFUND RULE', { x: colX.refund, y: y - 10.6, size: 6.5, font: fontBold, color: COLORS.white });
  y -= 16;

  const compactRows = universityLineItems.length >= 8;
  const uniBuckets: Array<{ key: 'pre_departure_third_party' | 'host_country_university'; heading: string }> = [
    { key: 'pre_departure_third_party', heading: 'SECTION A: Pre-Departure University & Official Fees' },
    { key: 'host_country_university', heading: 'SECTION B: Annual Tuition, Dormitory & Host-Country Arrival Costs' },
  ];

  for (const bMeta of uniBuckets) {
    const items = universityLineItems.filter((it) => it.bucket === bMeta.key);
    if (items.length === 0) continue;
    const subtotalText = formatCurrencyMap(totals.byBucket[bMeta.key]);

    page.drawRectangle({
      x: MARGIN,
      y: y - 14,
      width: CONTENT_W,
      height: 14,
      color: COLORS.softRow,
      borderColor: COLORS.rule,
      borderWidth: 0.45,
    });
    page.drawText(sanitizePdfText(bMeta.heading), {
      x: MARGIN + 6,
      y: y - 9.8,
      size: 6.8,
      font: fontBold,
      color: COLORS.petrolDark,
    });
    drawRightText(page, `Subtotal: ${subtotalText}`, PAGE_W - MARGIN - 6, y - 9.8, 6.8, fontBold, COLORS.petrolMid);
    y -= 14.5;

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const itemLines = wrapText(item.item, fontBold, compactRows ? 6.8 : 7.1, colW.item).slice(0, 2);
      const recLines = wrapText(item.recipient, fontRegular, 6.5, colW.recipient).slice(0, 2);
      const dueLines = wrapText(item.dueLabel || DUE_STAGE_LABELS[item.dueStage].label, fontRegular, 6.5, colW.due).slice(0, 2);
      const refLines = wrapText(REFUND_STATUS_LABELS[item.refundStatus], fontRegular, 6.3, colW.refund).slice(0, 2);
      const lineCount = Math.max(itemLines.length, recLines.length, dueLines.length, refLines.length, 1);
      const rowH = compactRows ? Math.max(14, Math.ceil(lineCount * 8.0 + 4.5)) : Math.max(16, Math.ceil(lineCount * 8.6 + 5.5));
      if (y - rowH < 275) break;

      page.drawRectangle({
        x: MARGIN,
        y: y - rowH,
        width: CONTENT_W,
        height: rowH,
        color: i % 2 === 1 ? COLORS.chalk : COLORS.white,
        borderColor: COLORS.rule,
        borderWidth: 0.35,
      });

      let ty = y - 8.8;
      for (const ln of itemLines) {
        page.drawText(ln, { x: colX.item, y: ty, size: compactRows ? 6.8 : 7.1, font: fontBold, color: COLORS.ink });
        ty -= 8.0;
      }
      drawRightText(
        page,
        formatLineAmount(item),
        colX.amountRight,
        y - 9.0,
        7.3,
        fontBold,
        item.isDeduction || item.amount === 0 ? COLORS.jade : COLORS.ink,
      );

      let ry = y - 8.8;
      for (const rl of recLines) {
        page.drawText(rl, { x: colX.recipient, y: ry, size: 6.5, font: fontRegular, color: COLORS.inkSoft });
        ry -= 8.0;
      }
      let dy = y - 8.8;
      for (const dl of dueLines) {
        page.drawText(dl, { x: colX.due, y: dy, size: 6.5, font: fontRegular, color: COLORS.inkSoft });
        dy -= 8.0;
      }
      let fy = y - 8.8;
      for (const fl of refLines) {
        page.drawText(fl, {
          x: colX.refund,
          y: fy,
          size: 6.3,
          font: fontBold,
          color: item.refundStatus === 'non_refundable' ? COLORS.clay : COLORS.jade,
        });
        fy -= 8.0;
      }
      y -= rowH;
    }
  }

  y -= 7;

  // 4. DORMITORY ROOM OPTIONS STRIP (Lowest + 2-Bed + 1-Bed)
  const dormOptions = doc.dormitoryOptions || [];
  if (dormOptions.length > 0 && y > 245) {
    const dormH = 33;
    page.drawRectangle({ x: MARGIN, y: y - dormH, width: CONTENT_W, height: dormH, color: COLORS.chalk, borderColor: COLORS.rule, borderWidth: 0.6 });
    page.drawText('CAMPUS DORMITORY OPTIONS (ESTIMATE USES LOWEST TIER - 2-BED & 1-BED AVAILABLE)', {
      x: MARGIN + 8,
      y: y - 9.6,
      size: 6.1,
      font: fontBold,
      color: COLORS.petrolDark,
    });
    const visibleDorms = dormOptions.slice(0, 3);
    const dGap = 8;
    const dW = (CONTENT_W - 16 - dGap * (visibleDorms.length - 1)) / visibleDorms.length;
    visibleDorms.forEach((opt, idx) => {
      const dx = MARGIN + 8 + idx * (dW + dGap);
      page.drawRectangle({
        x: dx,
        y: y - 29,
        width: dW,
        height: 15,
        color: opt.isCalculatedLowest ? COLORS.jadeBg : COLORS.white,
        borderColor: opt.isCalculatedLowest ? COLORS.jade : COLORS.rule,
        borderWidth: 0.45,
      });
      const priceText =
        opt.displayAmount ||
        (opt.amount !== null ? `${formatMoney(opt.amount, opt.currency)} ${opt.periodLabel || '/ Year'}` : 'Confirm tier');
      const priceW = fontBold.widthOfTextAtSize(sanitizePdfText(priceText), 6.3);
      const labelTxt = wrapText(opt.label, fontBold, 5.9, Math.max(40, dW - priceW - 12))[0] || '';
      page.drawText(labelTxt, { x: dx + 5, y: y - 23.6, size: 5.9, font: fontBold, color: opt.isCalculatedLowest ? COLORS.jade : COLORS.inkSoft });
      drawRightText(page, priceText, dx + dW - 5, y - 23.6, 6.3, fontBold, COLORS.ink);
    });
    y -= dormH + 7;
  }

  // 5. ESTIMATED FIRST-YEAR UNIVERSITY COST BAR (Pure University Total — ZERO EduExpress Service Fee!)
  const baseBarH = 30;
  page.drawRectangle({
    x: MARGIN,
    y: y - baseBarH,
    width: CONTENT_W,
    height: baseBarH,
    color: COLORS.softRow,
    borderColor: COLORS.petrolMid,
    borderWidth: 0.9,
  });
  page.drawText('ESTIMATED FIRST-YEAR UNIVERSITY & CAMPUS COST (SELF-FUNDED BASE)', {
    x: MARGIN + 10,
    y: y - 11.4,
    size: 6.8,
    font: fontBold,
    color: COLORS.petrolDark,
  });
  page.drawText('Direct university & host-country fees only (lowest dorm included; excludes personal flights & consultancy).', {
    x: MARGIN + 10,
    y: y - 22.0,
    size: 6.1,
    font: fontRegular,
    color: COLORS.inkSoft,
  });
  drawRightText(page, formatCurrencyMap(totals.grandTotalsByCurrency), PAGE_W - MARGIN - 10, y - 12.2, 9.8, fontBold, COLORS.petrolDark);
  if (totals.grandTotalBdtEquivalent !== null && doc.studyCurrency !== 'BDT') {
    drawRightText(
      page,
      `Planning BDT Equivalent: ~ BDT ${totals.grandTotalBdtEquivalent.toLocaleString('en-US')}`,
      PAGE_W - MARGIN - 10,
      y - 23.2,
      6.7,
      fontBold,
      COLORS.jade,
    );
  }
  y -= baseBarH + 7;

  // 6. SCHOLARSHIP AVAILABILITY TEASER BAR
  const scholTiers = doc.scholarshipTiers || [];
  if (scholTiers.length > 0 && y > 205) {
    const hasStipend = scholTiers.some((t) => Boolean(t.stipend && !/^none$|^no$|^n\/a$|^0$/i.test(t.stipend.trim())));
    const tierNames = scholTiers.slice(0, 4).map((t) => t.category).join(', ');
    const teaserText = `SCHOLARSHIPS AVAILABLE (${scholTiers.length} Track${scholTiers.length > 1 ? 's' : ''}: ${tierNames}) - Up to ${scholTiers[0].tuitionCoverage}${hasStipend ? ' + Monthly Living Stipend' : ''}. Contact an EduExpress counselor for your personalized GPA-matched Net Payable & Year 2+ Renewal Rules.`;
    const tLines = wrapText(teaserText, fontBold, 6.4, CONTENT_W - 18).slice(0, 2);
    const tH = Math.max(20, tLines.length * 8.2 + 8);
    page.drawRectangle({ x: MARGIN, y: y - tH, width: CONTENT_W, height: tH, color: COLORS.marigoldSoft, borderColor: COLORS.marigoldBorder, borderWidth: 0.7 });
    page.drawRectangle({ x: MARGIN, y: y - tH, width: 3.5, height: tH, color: COLORS.marigold });
    let ty = y - 9.6;
    for (const ln of tLines) {
      page.drawText(ln, { x: MARGIN + 9, y: ty, size: 6.4, font: fontBold, color: COLORS.petrolDark });
      ty -= 8.2;
    }
    y -= tH + 8;
  }

  // 7. COMPACT PROGRAM ENTRY SNAPSHOT & CSCA PREP NOTE (Uses remaining middle space cleanly with real program data!)
  const previewReqs = (doc.programRequirements || []).map((r) => sanitizePdfText(r)).filter(Boolean).slice(0, 4);
  const previewCsca = doc.cscaRequirement?.trim() ? sanitizePdfText(doc.cscaRequirement) : null;
  if ((previewReqs.length > 0 || previewCsca) && y > 228) {
    const reqHalfW = (CONTENT_W - 24) / 2;
    const reqLeft = previewReqs.slice(0, Math.ceil(previewReqs.length / 2));
    const reqRight = previewReqs.slice(Math.ceil(previewReqs.length / 2));
    const wrapCol = (arr: string[]) => arr.map((item) => wrapText(`- ${item}`, fontRegular, 6.4, reqHalfW).slice(0, 2));
    const wL = wrapCol(reqLeft);
    const wR = wrapCol(reqRight);
    const colH = (w: string[][]) => w.reduce((acc, lns) => acc + lns.length * 8.0 + 2.4, 0);
    const reqBodyH = previewReqs.length > 0 ? Math.max(colH(wL), colH(wR)) + 4 : 0;
    const cscaLns = previewCsca ? wrapText(`CSCA EXAM NOTICE: ${previewCsca}`, fontBold, 6.2, CONTENT_W - 20).slice(0, 3) : [];
    const cscaH = cscaLns.length > 0 ? cscaLns.length * 7.8 + 8 : 0;
    const boxH = 16 + reqBodyH + (cscaH > 0 ? cscaH + 4 : 0) + 5;

    if (y - boxH > 176) {
      page.drawRectangle({ x: MARGIN, y: y - boxH, width: CONTENT_W, height: boxH, color: COLORS.white, borderColor: COLORS.rule, borderWidth: 0.7 });
      page.drawRectangle({ x: MARGIN, y: y - 15.5, width: CONTENT_W, height: 15.5, color: COLORS.softRow, borderColor: COLORS.rule, borderWidth: 0.45 });
      page.drawText(sanitizePdfText(`PROGRAM ENTRY SNAPSHOT - ${doc.degreeLevel ? `${doc.degreeLevel.toUpperCase()} ` : ''}${doc.programName.toUpperCase()}`).slice(0, 92), {
        x: MARGIN + 8,
        y: y - 10.6,
        size: 6.4,
        font: fontBold,
        color: COLORS.petrolDark,
      });

      let ry = y - 24;
      const drawRCol = (sx: number, w: string[][]) => {
        let cy = ry;
        for (const lns of w) {
          for (const ln of lns) {
            page.drawText(ln, { x: sx, y: cy, size: 6.4, font: fontRegular, color: COLORS.ink });
            cy -= 8.0;
          }
          cy -= 2.4;
        }
      };
      if (previewReqs.length > 0) {
        drawRCol(MARGIN + 8, wL);
        if (wR.length > 0) drawRCol(MARGIN + CONTENT_W / 2 + 4, wR);
        ry -= reqBodyH;
      }

      if (cscaLns.length > 0) {
        const cTop = ry + 2;
        page.drawRectangle({
          x: MARGIN + 6,
          y: cTop - cscaH,
          width: CONTENT_W - 12,
          height: cscaH,
          color: COLORS.marigoldSoft,
          borderColor: COLORS.marigoldBorder,
          borderWidth: 0.65,
        });
        let cy = cTop - 9.0;
        for (const ln of cscaLns) {
          page.drawText(ln, { x: MARGIN + 10, y: cy, size: 6.2, font: fontBold, color: COLORS.petrolDark });
          cy -= 7.8;
        }
      }
      y -= boxH + 8;
    }
  }

  // 8. HIGH-BRANDING EDUEXPRESS INTERNATIONAL SERVICES & COUNSELOR CONTACT SHOWCASE CARD
  // Ensures students see EVERY service EduExpress provides & can reach Dhanmondi Desk immediately!
  const servicesLeft = [
    '1. Free Profile & Education Fit Assessment (Diploma, Bachelor, Master, PhD)',
    '2. Accredited University & Major Shortlisting (MOE / MQA / UKVI Verified)',
    '3. Scholarship Strategy & Filing (CSC, Provincial, University Merit + Free CSCA Master Pro on cscamaster.com)',
  ];
  const servicesRight = [
    '4. Admission Notice, JW201/JW202, EMGS/eVAL & Student Visa Processing',
    '5. Pre-Departure Briefing, Travel Coordination & Airport Pickup',
    '6. Official 2-Page Counselor ClearCost Dossier (GPA-Matched Net Payable, Year 2+ Renewal Rules, Full Docs & Live QR)',
  ];

  const brandBoxH = 114;
  const brandTopY = Math.max(166, Math.min(y - 2, 224));
  page.drawRectangle({
    x: MARGIN,
    y: brandTopY - brandBoxH,
    width: CONTENT_W,
    height: brandBoxH,
    color: COLORS.white,
    borderColor: COLORS.petrolDark,
    borderWidth: 1.05,
  });
  page.drawRectangle({ x: MARGIN, y: brandTopY - 18, width: CONTENT_W, height: 18, color: COLORS.petrolDark });
  page.drawRectangle({ x: MARGIN, y: brandTopY - 18, width: 4.5, height: 18, color: COLORS.marigold });
  page.drawText('APPLY WITH EDUEXPRESS INTERNATIONAL - COMPLETE HIGHER-EDUCATION SERVICES', {
    x: MARGIN + 10,
    y: brandTopY - 12.0,
    size: 7.0,
    font: fontBold,
    color: COLORS.marigold,
  });
  drawRightText(page, '12 Destinations | Est. 2018', PAGE_W - MARGIN - 8, brandTopY - 12.0, 6.4, fontBold, COLORS.white);

  const sColW = (CONTENT_W - 26) / 2;
  const drawServiceCol = (startX: number, items: string[]) => {
    let sy = brandTopY - 28;
    for (const item of items) {
      const wrapped = wrapText(item, fontBold, 6.3, sColW).slice(0, 2);
      for (const ln of wrapped) {
        page.drawText(ln, { x: startX, y: sy, size: 6.3, font: fontBold, color: COLORS.ink });
        sy -= 8.0;
      }
      sy -= 2.8;
    }
  };
  drawServiceCol(MARGIN + 10, servicesLeft);
  drawServiceCol(MARGIN + CONTENT_W / 2 + 6, servicesRight);

  // Prominent Contact & Office Bar at the bottom of the Brand Card
  const contactH = 30;
  const contactY = brandTopY - brandBoxH + 6;
  page.drawRectangle({
    x: MARGIN + 7,
    y: contactY,
    width: CONTENT_W - 14,
    height: contactH,
    color: COLORS.jadeBg,
    borderColor: COLORS.jade,
    borderWidth: 0.65,
  });
  page.drawText('NEED HELP APPLYING OR WANT YOUR OFFICIAL 2-PAGE COUNSELOR CLEARCOST DOSSIER? CONTACT US NOW:', {
    x: MARGIN + 13,
    y: contactY + 20.5,
    size: 6.3,
    font: fontBold,
    color: COLORS.petrolDark,
  });
  page.drawText('WhatsApp / Call: +880 1983-333566  |  +880 1329-663505  |  Email: info@eduexpressint.com  |  Web: eduexpressint.com', {
    x: MARGIN + 13,
    y: contactY + 11.8,
    size: 6.6,
    font: fontBold,
    color: COLORS.jade,
  });
  page.drawText('Dhanmondi Head Office: Evergreen Latif, House 12/1, Road 4/A (Ground Floor), Dhanmondi, Dhaka 1209 | Sat-Thu 11:00 AM-6:00 PM (Fri Closed)', {
    x: MARGIN + 13,
    y: contactY + 3.8,
    size: 5.9,
    font: fontRegular,
    color: COLORS.inkSoft,
  });

  if (brandTopY - brandBoxH > 54) {
    page.drawText(
      'Academic higher-education admissions only (Diploma, Language, Bachelor, Master, PhD). No job or tourist visas.',
      { x: MARGIN + 4, y: brandTopY - brandBoxH - 10, size: 6.0, font: fontItalic, color: COLORS.inkMute },
    );
  }

  drawPageFooter(page, 0, 1, doc.sheetCode, fontRegular, fontBold);
  return pdfDoc.save();
}

/**
 * Generates an A4 ClearCost™ PDF:
 * - `public_preview` (Instant Web Unlock): Streamlined 1-Page Light Study Cost Planning Summary + Counselor Upgrade Callout.
 * - `official_issued` (Counselor Desk / CRM): Executive 2-Page Dark Petrol & Marigold Gold Official Written Fee Schedule
 *   with Live Verification QR, Highlighted Scholarships & Stipends, Year 2+ Renewal Rules, Entry Requirements + CSCA Master Pro,
 *   Page 2 Required Documents Checklist, and Named Issuing Counselor Verification Card.
 */
export async function buildClearCostPdf(doc: ClearCostSheetDocument): Promise<Uint8Array> {
  if (doc.mode === 'public_preview') {
    return buildPublicPreviewClearCostPdf(doc);
  }
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(`EduExpress ClearCost Sheet - ${doc.universityName} (${doc.sheetCode})`);
  pdfDoc.setAuthor(CLEARCOST_OFFICE.legalName);
  pdfDoc.setSubject(`ClearCost Written Fee Schedule for ${doc.programName} at ${doc.universityName}`);
  pdfDoc.setCreator('EduExpress ClearCost Engine');

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontItalic = await pdfDoc.embedFont(StandardFonts.HelveticaOblique);

  const pkg = CLEARCOST_PACKAGES[doc.packageTier];
  const isDensePage1 = doc.lineItems.length >= 9 && (doc.scholarshipTiers?.length || 0) >= 3;
  const totals = calculateSheetTotals(doc.lineItems, doc.studyCurrency, doc.fxRateToBdt);
  const scholarshipDeductionItem = doc.lineItems.find(
    (it) => it.isDeduction && (it.id === 'schol-waiver-deduction' || /scholarship/i.test(it.item)),
  );
  const hasAppliedScholarship = Boolean(scholarshipDeductionItem && (scholarshipDeductionItem.amount || 0) > 0);
  const selfFundedTotals = hasAppliedScholarship
    ? calculateSheetTotals(
        doc.lineItems.filter((it) => it !== scholarshipDeductionItem),
        doc.studyCurrency,
        doc.fxRateToBdt,
      )
    : null;
  const appliedTierMatch =
    hasAppliedScholarship && doc.scholarshipTitle
      ? (doc.scholarshipTiers || []).find(
          (t) =>
            doc.scholarshipTitle!.toLowerCase().includes(t.category.toLowerCase()) ||
            t.category.toLowerCase().includes(doc.scholarshipTitle!.toLowerCase()),
        )
      : undefined;
  const appliedStipend =
    appliedTierMatch?.stipend && !/^none$|^no$|^n\/a$|^0$/i.test(appliedTierMatch.stipend.trim())
      ? appliedTierMatch.stipend.trim()
      : null;
  const qrBuffer = await generateQrPng(doc.verifyUrl);
  const qrImage = qrBuffer ? await pdfDoc.embedPng(qrBuffer) : null;
  const logoBuffer = readWhiteLogoPng();
  let logoImage: Awaited<ReturnType<PDFDocument['embedPng']>> | null = null;
  if (logoBuffer) {
    try {
      logoImage = await pdfDoc.embedPng(logoBuffer);
    } catch {
      logoImage = null;
    }
  }

  let page = pdfDoc.addPage([PAGE_W, PAGE_H]);

  const drawContinuationHeader = (targetPage: PDFPage) => {
    targetPage.drawRectangle({ x: 0, y: PAGE_H - 36, width: PAGE_W, height: 36, color: COLORS.petrolDark });
    targetPage.drawRectangle({ x: 0, y: PAGE_H - 38.5, width: PAGE_W, height: 2.5, color: COLORS.marigold });
    drawTextWithTrademark(
      targetPage,
      'EDUEXPRESS CLEARCOST',
      `SCHEDULE - ${doc.universityName} (${doc.sheetCode})`,
      MARGIN,
      PAGE_H - 22,
      9,
      fontBold,
      COLORS.white,
      COLORS.marigold,
      CONTENT_W,
    );
  };

  // ---------------------------------------------------------------------------
  // 1. HEADER BANNER
  // ---------------------------------------------------------------------------
  const headerH = 82;
  page.drawRectangle({
    x: 0,
    y: PAGE_H - headerH,
    width: PAGE_W,
    height: headerH,
    color: COLORS.petrolDark,
  });
  page.drawRectangle({
    x: 0,
    y: PAGE_H - headerH - 3,
    width: PAGE_W,
    height: 3,
    color: COLORS.marigold,
  });

  if (logoImage) {
    const dims = logoImage.scaleToFit(118, 24);
    page.drawImage(logoImage, {
      x: MARGIN,
      y: PAGE_H - 33,
      width: dims.width,
      height: dims.height,
    });
  } else {
    page.drawText('EDUEXPRESS INTERNATIONAL', {
      x: MARGIN,
      y: PAGE_H - 28,
      size: 13.5,
      font: fontBold,
      color: COLORS.white,
    });
  }

  drawTextWithTrademark(
    page,
    doc.mode === 'official_issued' ? 'OFFICIAL CLEARCOST' : 'CLEARCOST',
    doc.mode === 'official_issued' ? 'WRITTEN FEE SCHEDULE' : 'STUDY COST PLANNING SHEET',
    MARGIN,
    PAGE_H - 51,
    12,
    fontBold,
    COLORS.white,
    COLORS.marigold,
  );

  const subMeta = [
    `Ref: ${doc.sheetCode}`,
    `Issued: ${formatDateLabel(doc.issuedAt)}`,
    doc.validUntil ? `Valid Until: ${formatDateLabel(doc.validUntil)}` : null,
    CLEARCOST_OFFICE.brandPromise,
  ]
    .filter(Boolean)
    .join('  |  ');

  page.drawText(sanitizePdfText(subMeta), {
    x: MARGIN,
    y: PAGE_H - 68,
    size: 7.4,
    font: fontRegular,
    color: rgb(0.82, 0.89, 0.87),
  });

  if (qrImage) {
    const qrSize = 54;
    const qrX = PAGE_W - MARGIN - qrSize;
    const qrY = PAGE_H - headerH + 14;
    page.drawRectangle({
      x: qrX - 3,
      y: qrY - 3,
      width: qrSize + 6,
      height: qrSize + 6,
      color: COLORS.white,
    });
    page.drawImage(qrImage, { x: qrX, y: qrY, width: qrSize, height: qrSize });
    drawRightText(
      page,
      doc.mode === 'official_issued' ? 'Scan to verify' : 'Live profile',
      qrX - 9,
      PAGE_H - 32,
      7.0,
      fontBold,
      COLORS.marigold,
    );
    drawRightText(
      page,
      doc.mode === 'official_issued' ? 'eduexpressint.com/verify-cost' : 'eduexpressint.com',
      qrX - 9,
      PAGE_H - 43,
      6.5,
      fontRegular,
      rgb(0.82, 0.89, 0.87),
    );
  }

  let y = PAGE_H - headerH - 13;

  // Status ribbon + Prominent Scholarship Highlight Pill + FX badge
  const pill = statusPillMeta(doc);
  const pillLabel = sanitizePdfText(pill.label);
  const pillW = fontBold.widthOfTextAtSize(pillLabel, 6.8) + 12;
  page.drawRectangle({
    x: MARGIN,
    y: y - 14,
    width: pillW,
    height: 14.5,
    color: pill.bg,
    borderColor: COLORS.rule,
    borderWidth: 0.5,
  });
  page.drawText(pillLabel, {
    x: MARGIN + 6,
    y: y - 9.5,
    size: 6.8,
    font: fontBold,
    color: pill.fg,
  });

  const fxText =
    doc.fxRateToBdt && doc.fxRateToBdt > 0 && doc.studyCurrency !== 'BDT'
      ? `FX: 1 ${doc.studyCurrency} = ${doc.fxRateToBdt} BDT (Planning)`
      : `Currency: ${doc.studyCurrency} + BDT`;
  const fxW = fontRegular.widthOfTextAtSize(sanitizePdfText(fxText), 6.8);
  drawRightText(page, fxText, PAGE_W - MARGIN, y - 9.5, 6.8, fontRegular, COLORS.inkMute);

  // Prominent Marigold Scholarship Highlight Pill right in the top status ribbon!
  const scholTiersTop = doc.scholarshipTiers || [];
  const topScholRaw = hasAppliedScholarship
    ? `* SCHOLARSHIP APPLIED: ${doc.scholarshipTitle || 'WAIVER'}${appliedStipend ? ` + ${appliedStipend}` : ''}`
    : scholTiersTop.length > 0
    ? `* SCHOLARSHIPS: ${scholTiersTop[0].tuitionCoverage.toUpperCase()}${scholTiersTop.some((t) => Boolean(t.stipend)) ? ' + STIPEND' : ''}`
    : null;
  if (topScholRaw) {
    const availW = CONTENT_W - pillW - fxW - 14;
    if (availW >= 90) {
      const sText = wrapText(topScholRaw, fontBold, 6.4, availW - 10)[0] || '';
      if (sText) {
        const sW = Math.min(availW, fontBold.widthOfTextAtSize(sText, 6.4) + 12);
        page.drawRectangle({
          x: MARGIN + pillW + 6,
          y: y - 14,
          width: sW,
          height: 14.5,
          color: hasAppliedScholarship ? COLORS.marigold : COLORS.marigoldSoft,
          borderColor: COLORS.marigoldBorder,
          borderWidth: 0.75,
        });
        page.drawText(sText, {
          x: MARGIN + pillW + 12,
          y: y - 9.5,
          size: 6.4,
          font: fontBold,
          color: COLORS.ink,
        });
      }
    }
  }

  y -= 21;

  // ---------------------------------------------------------------------------
  // 2. DOSSIER SUMMARY GRID (Clean 2x2 — No MOE PR China line)
  // ---------------------------------------------------------------------------
  const dossierH = isDensePage1 ? 64 : 70;
  page.drawRectangle({
    x: MARGIN,
    y: y - dossierH,
    width: CONTENT_W,
    height: dossierH,
    color: COLORS.chalk,
    borderColor: COLORS.rule,
    borderWidth: 0.8,
  });

  const midX = MARGIN + CONTENT_W * 0.53;
  page.drawLine({
    start: { x: midX, y },
    end: { x: midX, y: y - dossierH },
    thickness: 0.6,
    color: COLORS.rule,
  });

  const drawDossierField = (x: number, rowY: number, label: string, value: string, maxW: number) => {
    page.drawText(sanitizePdfText(label.toUpperCase()), {
      x,
      y: rowY,
      size: 6.2,
      font: fontBold,
      color: COLORS.inkMute,
    });
    const lines = wrapText(value, fontBold, 7.8, maxW).slice(0, 2);
    let cy = rowY - 9.2;
    for (const ln of lines) {
      page.drawText(ln, { x, y: cy, size: 7.8, font: fontBold, color: COLORS.ink });
      cy -= 9.2;
    }
  };

  const leftColW = CONTENT_W * 0.53 - 18;
  const rightColW = CONTENT_W * 0.47 - 18;

  drawDossierField(
    MARGIN + 10,
    y - 10,
    'Institution & Destination',
    `${doc.universityName}${doc.city ? ` (${doc.city}, ${doc.country})` : ` (${doc.country})`}`,
    leftColW,
  );
  drawDossierField(
    MARGIN + 10,
    y - 42,
    'Program, Level & Intake',
    `${doc.degreeLevel ? `${doc.degreeLevel} - ` : ''}${doc.programName} | ${doc.intake}`,
    leftColW,
  );

  drawDossierField(
    midX + 10,
    y - 10,
    doc.mode === 'official_issued' ? 'Prepared For (Applicant)' : 'EduExpress Package Tier',
    doc.mode === 'official_issued'
      ? `${doc.studentName || 'Applicant'}${doc.leadRef ? ` | Ref: ${doc.leadRef}` : ''}`
      : `${pkg.label} - ${pkg.priceLabel}`,
    rightColW,
  );
  drawDossierField(
    midX + 10,
    y - 42,
    doc.mode === 'official_issued' ? 'Issuing Counselor & Package' : 'Payment Timing & Desk',
    doc.mode === 'official_issued'
      ? `${doc.counselorName}${doc.counselorPhone ? ` (${doc.counselorPhone})` : ''} | ${pkg.shortLabel}`
      : `${pkg.paymentTiming} | Dhanmondi Desk (+880 1983-333566)`,
    rightColW,
  );

  y -= dossierH + 7;

  // Scholarship context strip (only if no full scholarshipTiers table replaces it, or as a crisp note)
  if (doc.scholarshipTitle && !(doc.scholarshipTiers && doc.scholarshipTiers.length > 0)) {
    const scholMsg = `Scholarship Context: ${doc.scholarshipTitle} (${doc.scholarshipConfirmed ? 'Confirmed Award' : 'Planning Scenario - Subject to Official University Award Letter'})${doc.scholarshipNote ? ` | ${doc.scholarshipNote}` : ''}`;
    const scholLines = wrapText(scholMsg, fontBold, 7.0, CONTENT_W - 16);
    const sH = Math.max(17, scholLines.length * 9.4 + 7);
    page.drawRectangle({
      x: MARGIN,
      y: y - sH,
      width: CONTENT_W,
      height: sH,
      color: COLORS.jadeBg,
      borderColor: COLORS.jade,
      borderWidth: 0.5,
    });
    let sy = y - 10;
    for (const ln of scholLines) {
      page.drawText(ln, { x: MARGIN + 8, y: sy, size: 7.0, font: fontBold, color: COLORS.petrolDark });
      sy -= 9.4;
    }
    y -= sH + 6;
  }

  // ---------------------------------------------------------------------------
  // 3. CORE 3-BUCKET x 5-FACT FEE TABLE (Lowest Dorm Option Calculated)
  // ---------------------------------------------------------------------------
  const colX = {
    item: MARGIN + 6,
    amountRight: MARGIN + 284,
    recipient: MARGIN + 294,
    due: MARGIN + 402,
    refund: MARGIN + 468,
  };
  const colW = {
    item: 192,
    recipient: 102,
    due: 62,
    refund: 53,
  };

  const drawTableHeader = (targetPage: PDFPage, startY: number): number => {
    targetPage.drawRectangle({
      x: MARGIN,
      y: startY - 16,
      width: CONTENT_W,
      height: 16,
      color: COLORS.petrolDark,
    });
    targetPage.drawText('COST ITEM', { x: colX.item, y: startY - 11, size: 6.7, font: fontBold, color: COLORS.white });
    drawRightText(targetPage, 'AMOUNT', colX.amountRight, startY - 11, 6.7, fontBold, COLORS.white);
    targetPage.drawText('RECIPIENT', { x: colX.recipient, y: startY - 11, size: 6.7, font: fontBold, color: COLORS.white });
    targetPage.drawText('DUE STAGE', { x: colX.due, y: startY - 11, size: 6.7, font: fontBold, color: COLORS.white });
    targetPage.drawText('REFUND RULE', { x: colX.refund, y: startY - 11, size: 6.7, font: fontBold, color: COLORS.white });
    return startY - 17;
  };

  y = drawTableHeader(page, y);

  const ensureSpace = (needed: number, repeatHeader = true) => {
    if (y - needed < 54) {
      page = pdfDoc.addPage([PAGE_W, PAGE_H]);
      drawContinuationHeader(page);
      y = PAGE_H - 50;
      if (repeatHeader) {
        y = drawTableHeader(page, y);
      }
    }
  };

  const bucketsOrder: ClearCostBucket[] = [
    'pre_departure_third_party',
    'host_country_university',
    'eduexpress_service',
  ];

  for (const bucketKey of bucketsOrder) {
    const items = doc.lineItems.filter((it) => it.bucket === bucketKey);
    const meta = BUCKET_LABELS[bucketKey];
    const bucketSubtotalText = formatCurrencyMap(totals.byBucket[bucketKey]);

    ensureSpace(32, true);

    page.drawRectangle({
      x: MARGIN,
      y: y - 15,
      width: CONTENT_W,
      height: 15,
      color: bucketKey === 'eduexpress_service' ? COLORS.jadeBg : COLORS.softRow,
      borderColor: COLORS.rule,
      borderWidth: 0.5,
    });
    page.drawText(sanitizePdfText(`${meta.code}: ${meta.title}`), {
      x: MARGIN + 6,
      y: y - 10.5,
      size: 7.1,
      font: fontBold,
      color: COLORS.petrolDark,
    });
    drawRightText(
      page,
      `Subtotal: ${bucketSubtotalText}`,
      PAGE_W - MARGIN - 6,
      y - 10.5,
      7.1,
      fontBold,
      COLORS.petrolMid,
    );
    y -= 15.5;

    if (items.length === 0) {
      page.drawRectangle({
        x: MARGIN,
        y: y - 15,
        width: CONTENT_W,
        height: 15,
        color: COLORS.white,
        borderColor: COLORS.rule,
        borderWidth: 0.4,
      });
      page.drawText('No mandatory pre-departure third-party fee recorded (1st university application fee included in package where stated).', {
        x: colX.item,
        y: y - 10.5,
        size: 6.8,
        font: fontItalic,
        color: COLORS.inkMute,
      });
      y -= 15.5;
      continue;
    }

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const itemLines = wrapText(item.item, fontBold, isDensePage1 ? 7.0 : 7.3, colW.item);
      const noteLines = item.notes
        ? wrapText(item.notes, fontRegular, isDensePage1 ? 5.9 : 6.2, colW.item).slice(0, isDensePage1 ? 1 : 2)
        : [];
      const recLines = wrapText(item.recipient, fontRegular, isDensePage1 ? 6.5 : 6.8, colW.recipient).slice(0, 2);
      const dueLines = wrapText(item.dueLabel || DUE_STAGE_LABELS[item.dueStage].label, fontRegular, isDensePage1 ? 6.5 : 6.8, colW.due).slice(0, 2);
      const refLines = wrapText(REFUND_STATUS_LABELS[item.refundStatus], fontRegular, isDensePage1 ? 6.2 : 6.5, colW.refund).slice(0, 2);

      const lineCount = Math.max(
        itemLines.length + (noteLines.length ? noteLines.length * 0.72 : 0),
        recLines.length,
        dueLines.length,
        refLines.length,
        1,
      );
      const rowH = isDensePage1
        ? Math.max(14.5, Math.ceil(lineCount * 7.8 + 4.5))
        : Math.max(16.5, Math.ceil(lineCount * 9.0 + 6));
      ensureSpace(rowH + 2, true);

      const isScholDeductionRow =
        Boolean(item.isDeduction) && (item.id === 'schol-waiver-deduction' || /scholarship/i.test(item.item));

      page.drawRectangle({
        x: MARGIN,
        y: y - rowH,
        width: CONTENT_W,
        height: rowH,
        color: isScholDeductionRow ? COLORS.jadeBg : i % 2 === 1 ? COLORS.chalk : COLORS.white,
        borderColor: isScholDeductionRow ? COLORS.jade : COLORS.rule,
        borderWidth: isScholDeductionRow ? 0.8 : 0.35,
      });
      if (isScholDeductionRow) {
        page.drawRectangle({
          x: MARGIN,
          y: y - rowH,
          width: 3.5,
          height: rowH,
          color: COLORS.jade,
        });
      }

      let textY = y - (isDensePage1 ? 8.3 : 9.2);
      for (const ln of itemLines) {
        page.drawText(ln, {
          x: colX.item + (isScholDeductionRow ? 2 : 0),
          y: textY,
          size: isDensePage1 ? 7.0 : 7.3,
          font: fontBold,
          color: isScholDeductionRow ? COLORS.petrolDark : COLORS.ink,
        });
        textY -= isDensePage1 ? 7.9 : 8.8;
      }
      for (const nl of noteLines) {
        page.drawText(nl, {
          x: colX.item + (isScholDeductionRow ? 2 : 0),
          y: textY,
          size: isDensePage1 ? 5.9 : 6.2,
          font: fontRegular,
          color: COLORS.inkMute,
        });
        textY -= isDensePage1 ? 6.8 : 7.6;
      }

      const amtColor =
        item.isDeduction || item.amount === 0
          ? COLORS.jade
          : item.amount === null
          ? COLORS.inkSoft
          : COLORS.ink;
      drawRightText(page, formatLineAmount(item), colX.amountRight, y - 9.5, 7.5, fontBold, amtColor);

      let ry = y - 9.2;
      for (const rl of recLines) {
        page.drawText(rl, { x: colX.recipient, y: ry, size: 6.8, font: fontRegular, color: COLORS.inkSoft });
        ry -= 8.4;
      }

      let dy = y - 9.2;
      for (const dl of dueLines) {
        page.drawText(dl, { x: colX.due, y: dy, size: 6.8, font: fontRegular, color: COLORS.inkSoft });
        dy -= 8.4;
      }

      const refundColor =
        item.refundStatus === 'non_refundable'
          ? COLORS.clay
          : item.refundStatus === 'free_service' ||
            item.refundStatus === 'bdt_zero_pre_visa' ||
            item.refundStatus === 'refundable_deductible'
          ? COLORS.jade
          : COLORS.inkSoft;
      let fy = y - 9.2;
      for (const fl of refLines) {
        page.drawText(fl, { x: colX.refund, y: fy, size: 6.5, font: fontBold, color: refundColor });
        fy -= 8.2;
      }

      y -= rowH;
    }
  }

  y -= 6;

  // ---------------------------------------------------------------------------
  // 3b. DORMITORY ROOM OPTIONS STRIP (Lowest Calculated + 2-Bed + 1-Bed / Year)
  // ---------------------------------------------------------------------------
  const dormOptions = doc.dormitoryOptions || [];
  if (dormOptions.length > 0) {
    const dormBoxH = 38;
    ensureSpace(dormBoxH + 6, false);
    page.drawRectangle({
      x: MARGIN,
      y: y - dormBoxH,
      width: CONTENT_W,
      height: dormBoxH,
      color: COLORS.chalk,
      borderColor: COLORS.rule,
      borderWidth: 0.7,
    });
    page.drawText('CAMPUS DORMITORY OPTIONS (CALCULATED ON LOWEST OPTION - 2-BED & 1-BED AVAILABLE)', {
      x: MARGIN + 8,
      y: y - 10.5,
      size: 6.5,
      font: fontBold,
      color: COLORS.petrolDark,
    });
    const visibleDorms = dormOptions.slice(0, 3);
    const dGap = 8;
    const dW = (CONTENT_W - 16 - dGap * (visibleDorms.length - 1)) / visibleDorms.length;
    visibleDorms.forEach((opt, idx) => {
      const dx = MARGIN + 8 + idx * (dW + dGap);
      page.drawRectangle({
        x: dx,
        y: y - 33,
        width: dW,
        height: 18,
        color: opt.isCalculatedLowest ? COLORS.jadeBg : COLORS.white,
        borderColor: opt.isCalculatedLowest ? COLORS.jade : COLORS.rule,
        borderWidth: 0.5,
      });
      const priceText =
        opt.displayAmount ||
        (opt.amount !== null
          ? `${formatMoney(opt.amount, opt.currency)}${opt.periodLabel ? ` ${opt.periodLabel}` : ' / Year'}`
          : 'Confirm on arrival');
      const priceW = fontBold.widthOfTextAtSize(sanitizePdfText(priceText), 6.6);
      const availLabelW = Math.max(40, dW - priceW - 14);
      const labelLines = wrapText(opt.label, fontBold, 6.2, availLabelW);
      page.drawText(labelLines[0] || sanitizePdfText(opt.label).slice(0, 20), {
        x: dx + 5,
        y: y - 22.5,
        size: 6.2,
        font: fontBold,
        color: opt.isCalculatedLowest ? COLORS.jade : COLORS.inkSoft,
      });
      drawRightText(page, priceText, dx + dW - 5, y - 22.5, 6.6, fontBold, COLORS.ink);
      if (opt.isCalculatedLowest) {
        page.drawText('Included in base total above', {
          x: dx + 5,
          y: y - 30.2,
          size: 5.7,
          font: fontRegular,
          color: COLORS.jade,
        });
      } else {
        page.drawText('Optional room upgrade', {
          x: dx + 5,
          y: y - 30.2,
          size: 5.7,
          font: fontRegular,
          color: COLORS.inkMute,
        });
      }
    });
    y -= dormBoxH + 6;
  }

  // ---------------------------------------------------------------------------
  // 3c. SCHOLARSHIP CATEGORIES — HIGHLIGHTED HERO SECTION (TYPE A / B / C + STIPEND HIGHLIGHT)
  // ---------------------------------------------------------------------------
  const scholTiers = doc.scholarshipTiers || [];
  if (scholTiers.length > 0) {
    const rowEst = scholTiers.length * 22 + 42;
    ensureSpace(rowEst, false);
    const scholBlockTopY = y;

    page.drawRectangle({
      x: MARGIN,
      y: y - 17,
      width: CONTENT_W,
      height: 17,
      color: COLORS.petrolDark,
    });
    // Bold Marigold Gold accent stripe on the left of the Scholarship Hero Banner
    page.drawRectangle({
      x: MARGIN,
      y: y - 17,
      width: 4.5,
      height: 17,
      color: COLORS.marigold,
    });
    page.drawText('* SCHOLARSHIP OPPORTUNITIES - SEPARATE FIRST-YEAR UNIVERSITY COST (SUBJECT TO AWARD LETTER)', {
      x: MARGIN + 10,
      y: y - 11.4,
      size: 6.9,
      font: fontBold,
      color: COLORS.marigold,
    });
    y -= 17;

    // Column headers for scholarship tiers
    page.drawRectangle({
      x: MARGIN,
      y: y - 14,
      width: CONTENT_W,
      height: 14,
      color: COLORS.marigoldSoft,
      borderColor: COLORS.marigoldBorder,
      borderWidth: 0.45,
    });
    const sCol = {
      cat: MARGIN + 7,
      cov: MARGIN + 92,
      dorm: MARGIN + 206,
      stipend: MARGIN + 306,
      netRight: PAGE_W - MARGIN - 7,
    };
    page.drawText('CATEGORY', { x: sCol.cat, y: y - 9.8, size: 6.3, font: fontBold, color: COLORS.petrolDark });
    page.drawText('TUITION COVERAGE', { x: sCol.cov, y: y - 9.8, size: 6.3, font: fontBold, color: COLORS.petrolDark });
    page.drawText('DORM & INSURANCE', { x: sCol.dorm, y: y - 9.8, size: 6.3, font: fontBold, color: COLORS.petrolDark });
    page.drawText('MONTHLY STIPEND', { x: sCol.stipend, y: y - 9.8, size: 6.3, font: fontBold, color: COLORS.petrolDark });
    drawRightText(page, 'NET UNIV. COST / YR', sCol.netRight, y - 9.8, 6.3, fontBold, COLORS.petrolDark);
    y -= 14;

    for (let idx = 0; idx < scholTiers.length; idx++) {
      const tier = scholTiers[idx];
      const hasStipend = Boolean(tier.stipend && !/^none$|^no$|^n\/a$|^0$/i.test(tier.stipend.trim()));
      const isAppliedRow = Boolean(
        hasAppliedScholarship &&
          doc.scholarshipTitle &&
          (doc.scholarshipTitle.toLowerCase().includes(tier.category.toLowerCase()) ||
            tier.category.toLowerCase().includes(doc.scholarshipTitle.toLowerCase())),
      );
      const rH = isDensePage1 ? 19.5 : 22;
      ensureSpace(rH + 2, false);

      page.drawRectangle({
        x: MARGIN,
        y: y - rH,
        width: CONTENT_W,
        height: rH,
        color: isAppliedRow
          ? COLORS.jadeBg
          : hasStipend
          ? COLORS.marigoldSoft
          : idx % 2 === 1
          ? COLORS.chalk
          : COLORS.white,
        borderColor: isAppliedRow ? COLORS.jade : hasStipend ? COLORS.marigoldBorder : COLORS.rule,
        borderWidth: isAppliedRow || hasStipend ? 0.75 : 0.4,
      });

      // Left highlight bar on Applied or Stipend rows
      if (isAppliedRow || hasStipend) {
        page.drawRectangle({
          x: MARGIN,
          y: y - rH,
          width: 3.5,
          height: rH,
          color: isAppliedRow ? COLORS.jade : COLORS.marigold,
        });
      }

      const catLine = wrapText(tier.category, fontBold, 7.3, 80)[0] || sanitizePdfText(tier.category).slice(0, 16);
      page.drawText(catLine, {
        x: sCol.cat,
        y: y - 10,
        size: 7.3,
        font: fontBold,
        color: COLORS.petrolDark,
      });
      const subText = isAppliedRow
        ? doc.scholarshipConfirmed
          ? 'APPLIED (CONFIRMED)'
          : tier.defaultApplied
          ? '1ST YEAR APPLIED'
          : 'APPLIED (TARGET)'
        : tier.title || '';
      if (subText) {
        const subLine = wrapText(subText, isAppliedRow ? fontBold : fontRegular, 5.7, 80)[0] || '';
        page.drawText(subLine, {
          x: sCol.cat,
          y: y - (isDensePage1 ? 16.5 : 18.2),
          size: 5.7,
          font: isAppliedRow ? fontBold : fontRegular,
          color: isAppliedRow ? COLORS.jade : COLORS.inkMute,
        });
      }

      // Highlighted Tuition Coverage Pill for 100% / Full Waivers
      const covLine = wrapText(tier.tuitionCoverage, fontBold, 6.8, 104)[0] || '';
      const isFullWaiver = /100%|full/i.test(tier.tuitionCoverage);
      if (isFullWaiver) {
        const covW = Math.min(108, fontBold.widthOfTextAtSize(covLine, 6.8) + 10);
        page.drawRectangle({
          x: sCol.cov - 2,
          y: y - 16,
          width: covW,
          height: 12,
          color: COLORS.petrolDark,
        });
        page.drawText(covLine, {
          x: sCol.cov + 3,
          y: y - 11.8,
          size: 6.8,
          font: fontBold,
          color: COLORS.marigold,
        });
      } else {
        page.drawText(covLine, {
          x: sCol.cov,
          y: y - 11.5,
          size: 6.9,
          font: fontBold,
          color: COLORS.petrolDark,
        });
      }

      const dormIns = [tier.dormCoverage, tier.insuranceCoverage].filter(Boolean).join(' | ') || 'Standard university fees';
      const dormLines = wrapText(dormIns, fontRegular, 6.4, 94).slice(0, 2);
      let dly = dormLines.length > 1 ? y - 9.2 : y - 11.5;
      for (const dl of dormLines) {
        page.drawText(dl, { x: sCol.dorm, y: dly, size: 6.4, font: fontRegular, color: COLORS.inkSoft });
        dly -= 8.0;
      }

      if (hasStipend) {
        const stText = sanitizePdfText(`* STIPEND: ${tier.stipend}`);
        const badgeW = Math.min(136, fontBold.widthOfTextAtSize(stText, 6.3) + 10);
        page.drawRectangle({
          x: sCol.stipend - 2,
          y: y - 16.5,
          width: badgeW,
          height: 12.5,
          color: COLORS.marigold,
        });
        page.drawText(stText.slice(0, 34), {
          x: sCol.stipend + 3,
          y: y - 12.2,
          size: 6.3,
          font: fontBold,
          color: COLORS.ink,
        });
      } else {
        page.drawText('No stipend', {
          x: sCol.stipend,
          y: y - 11.5,
          size: 6.6,
          font: fontRegular,
          color: COLORS.inkMute,
        });
      }

      const netStr =
        tier.netFirstYearUniversityCost !== null
          ? formatMoney(tier.netFirstYearUniversityCost, tier.currency)
          : 'Confirm award';
      drawRightText(page, netStr, sCol.netRight, y - 10, 7.9, fontBold, COLORS.jade);
      if (tier.netFirstYearUniversityCost !== null && doc.fxRateToBdt && doc.fxRateToBdt > 0 && tier.currency === doc.studyCurrency) {
        drawRightText(
          page,
          `~ BDT ${Math.round(tier.netFirstYearUniversityCost * doc.fxRateToBdt).toLocaleString('en-US')}`,
          sCol.netRight,
          y - (isDensePage1 ? 16.5 : 18.2),
          6.0,
          fontRegular,
          COLORS.inkSoft,
        );
      }

      y -= rH;
    }

    // Compact footer pointer under Page 1 Scholarship Categories table whenever continuation conditions exist
    const hasRenewalRules = scholTiers.some((t) => Boolean(t.renewalCondition?.trim()));
    if (hasRenewalRules) {
      const fH = 13.5;
      ensureSpace(fH + 2, false);
      page.drawRectangle({
        x: MARGIN,
        y: y - fH,
        width: CONTENT_W,
        height: fH,
        color: COLORS.marigoldSoft,
        borderColor: COLORS.marigoldBorder,
        borderWidth: 0.45,
      });
      page.drawText(
        'Continuation Conditions (Year 2+): Keeping a scholarship requires meeting annual university conditions (see full rules on Page 2).',
        {
          x: MARGIN + 7,
          y: y - 9.4,
          size: 6.2,
          font: fontBold,
          color: COLORS.petrolDark,
        },
      );
      y -= fH;
    }

    // Crisp Marigold Gold outer frame around the entire Scholarship Hero Section
    if (scholBlockTopY > y) {
      page.drawRectangle({
        x: MARGIN,
        y,
        width: CONTENT_W,
        height: scholBlockTopY - y,
        borderColor: COLORS.marigoldBorder,
        borderWidth: 1.1,
      });
    }
    y -= 6;
  }

  // ---------------------------------------------------------------------------
  // 4. 4-STAGE CASHFLOW TIMELINE + COMBINED TOTAL BAR
  // ---------------------------------------------------------------------------
  const stageBoxH = isDensePage1 ? 33 : 38;
  const grandH = hasAppliedScholarship ? (isDensePage1 ? 32 : 35) : 32;
  const stipendBarEst = appliedStipend ? 21 : 0;
  ensureSpace(stageBoxH + grandH + stipendBarEst + 12, false);
  const stageGap = 6;
  const stageW = (CONTENT_W - stageGap * 3) / 4;

  totals.byStage.forEach((st, idx) => {
    const sx = MARGIN + idx * (stageW + stageGap);
    page.drawRectangle({
      x: sx,
      y: y - stageBoxH,
      width: stageW,
      height: stageBoxH,
      color: st.stage === 'post_visa' ? COLORS.jadeBg : COLORS.chalk,
      borderColor: st.stage === 'post_visa' ? COLORS.jade : COLORS.rule,
      borderWidth: 0.7,
    });
    page.drawText(sanitizePdfText(st.label.toUpperCase()), {
      x: sx + 7,
      y: y - (isDensePage1 ? 9.0 : 10),
      size: 6.1,
      font: fontBold,
      color: COLORS.petrolMid,
    });
    const nativeStr = formatCurrencyMap(st.totalsByCurrency);
    const nativeLines = wrapText(nativeStr, fontBold, 7.6, stageW - 14);
    page.drawText(nativeLines[0] || 'BDT 0', {
      x: sx + 7,
      y: y - (isDensePage1 ? 19.0 : 21),
      size: 7.6,
      font: fontBold,
      color: COLORS.ink,
    });
    const subBdt =
      st.bdtEquivalent !== null && doc.studyCurrency !== 'BDT' && Object.keys(st.totalsByCurrency).some((c) => c !== 'BDT')
        ? `~ BDT ${st.bdtEquivalent.toLocaleString('en-US')}`
        : st.hasUnpricedItems
        ? '+ unpriced items'
        : 'Direct / stated';
    page.drawText(sanitizePdfText(subBdt), {
      x: sx + 7,
      y: y - (isDensePage1 ? 28.0 : 31.5),
      size: 6.3,
      font: fontRegular,
      color: COLORS.inkMute,
    });
  });

  y -= stageBoxH + (isDensePage1 ? 4 : 6);

  // Grand total summary bar (dynamically adapts for Target/Confirmed Scholarship vs Self-Funded Base!)
  page.drawRectangle({
    x: MARGIN,
    y: y - grandH,
    width: CONTENT_W,
    height: grandH,
    color: COLORS.petrolDark,
  });

  const rightSummaryMaxW = 185;
  const leftSummaryMaxW = CONTENT_W - rightSummaryMaxW - 22;
  const shortScholLabel = doc.scholarshipTitle ? sanitizePdfText(doc.scholarshipTitle).slice(0, 34) : 'Scholarship Applied';
  const isAutoFirstYearApplied = Boolean(appliedTierMatch?.defaultApplied);
  const grandHeading = hasAppliedScholarship
    ? doc.scholarshipConfirmed
      ? `NET FIRST-YEAR PAYABLE (CONFIRMED: ${shortScholLabel.toUpperCase()})`
      : isAutoFirstYearApplied
      ? `FIRST-YEAR PAYABLE (1ST-YR WAIVER: ${shortScholLabel.toUpperCase()})`
      : `ESTIMATED FIRST-YEAR PAYABLE (TARGET: ${shortScholLabel.toUpperCase()})`
    : 'COMBINED BASE FIRST-YEAR OUTLAY (LOWEST DORM + UNIVERSITY + EDUEXPRESS)';
  const headingLine = wrapText(grandHeading, fontBold, 6.8, leftSummaryMaxW)[0] || grandHeading;

  page.drawText(headingLine, {
    x: MARGIN + 10,
    y: y - 12.2,
    size: 6.8,
    font: fontBold,
    color: COLORS.marigold,
  });

  let subLeftText: string;
  if (hasAppliedScholarship && selfFundedTotals) {
    const sfNative = formatCurrencyMap(selfFundedTotals.grandTotalsByCurrency);
    const sfBdt =
      selfFundedTotals.grandTotalBdtEquivalent !== null && doc.studyCurrency !== 'BDT'
        ? ` (~ BDT ${selfFundedTotals.grandTotalBdtEquivalent.toLocaleString('en-US')})`
        : '';
    subLeftText = doc.scholarshipConfirmed
      ? `Self-Funded Base (Before Award): ${sfNative}${sfBdt} | Confirmed per university award letter.`
      : `Self-Funded Base (Without Scholarship): ${sfNative}${sfBdt} | Final award confirmed by university.`;
  } else if (totals.unpricedItems.length > 0) {
    subLeftText = `Partial total - confirm before payment: ${totals.unpricedItems.slice(0, 3).join(', ')}`;
  } else {
    subLeftText = 'Calculated on lowest dormitory option before scholarship waivers (see Scholarship Categories above if awarded).';
  }
  const subLeftLines = wrapText(subLeftText, fontRegular, 6.2, leftSummaryMaxW).slice(0, 2);
  let sly = y - 22.2;
  for (const sl of subLeftLines) {
    page.drawText(sl, {
      x: MARGIN + 10,
      y: sly,
      size: 6.2,
      font: fontRegular,
      color: rgb(0.84, 0.9, 0.88),
    });
    sly -= 8.0;
  }

  drawRightText(
    page,
    formatCurrencyMap(totals.grandTotalsByCurrency),
    PAGE_W - MARGIN - 10,
    y - 13.2,
    10.0,
    fontBold,
    COLORS.white,
  );
  if (totals.grandTotalBdtEquivalent !== null && doc.studyCurrency !== 'BDT') {
    drawRightText(
      page,
      `Planning BDT Equivalent: ~ BDT ${totals.grandTotalBdtEquivalent.toLocaleString('en-US')}`,
      PAGE_W - MARGIN - 10,
      y - 25.0,
      7.0,
      fontRegular,
      COLORS.marigold,
    );
  }

  y -= grandH + 5;

  // Marigold Gold Living Stipend Banner when the applied scholarship ALSO includes a monthly stipend!
  if (appliedStipend) {
    const stH = 19;
    ensureSpace(stH + 4, false);
    page.drawRectangle({
      x: MARGIN,
      y: y - stH,
      width: CONTENT_W,
      height: stH,
      color: COLORS.marigoldSoft,
      borderColor: COLORS.marigoldBorder,
      borderWidth: 0.8,
    });
    const stNumMatch = appliedStipend.match(/[\d,]+/);
    const stBdtHint =
      stNumMatch && doc.fxRateToBdt && doc.fxRateToBdt > 0
        ? ` (~ BDT ${Math.round(Number(stNumMatch[0].replaceAll(',', '')) * doc.fxRateToBdt).toLocaleString('en-US')} / Month)`
        : '';
    const stLine = wrapText(
      `* LIVING STIPEND RECEIVED BY STUDENT: ${appliedStipend}${stBdtHint} - Paid directly to student after arrival (not deducted above).`,
      fontBold,
      6.6,
      CONTENT_W - 16,
    )[0];
    page.drawText(stLine || `* LIVING STIPEND: ${appliedStipend}`, {
      x: MARGIN + 8,
      y: y - 12.2,
      size: 6.6,
      font: fontBold,
      color: COLORS.ink,
    });
    y -= stH + 5;
  }

  const protectionMeta = PROTECTION_OPTION_LABELS[doc.paymentProtectionOption || 'NONE'];
  if (y > 70) {
    const infoLines = [
      `Service Policy: ${pkg.complianceNote}`,
      pkg.supportsProtectionOptions ? `Payment Protection: ${protectionMeta.title} - ${protectionMeta.detail}` : null,
      ...(doc.notes || []).slice(0, 2).map((n) => `Note: ${n}`),
    ].filter((v): v is string => Boolean(v));

    for (const block of infoLines) {
      const wrapped = wrapText(block, fontRegular, 6.6, CONTENT_W - 10);
      if (y - wrapped.length * 8.2 < 48) break;
      for (const ln of wrapped) {
        page.drawText(ln, { x: MARGIN + 4, y: y - 6.5, size: 6.6, font: fontRegular, color: COLORS.inkSoft });
        y -= 8.2;
      }
      y -= 1.5;
    }
  }

  // ---------------------------------------------------------------------------
  // 5. PAGE 2: Package Scope, Program Entry Requirements + CSCA Highlight,
  //    Required Documents Checklist, Scholarship Continuation Rules,
  //    2-Column Written Service Terms & Issuing Desk Verification.
  // ---------------------------------------------------------------------------
  const requiredDocs = (doc.requiredDocuments || []).map((d) => sanitizePdfText(d)).filter(Boolean);
  const programReqs = (doc.programRequirements || []).map((r) => sanitizePdfText(r)).filter(Boolean);
  const cscaText = doc.cscaRequirement?.trim() ? sanitizePdfText(doc.cscaRequirement) : null;
  const scholarshipRenewalEntries = (doc.scholarshipTiers || [])
    .filter((t) => Boolean(t.renewalCondition?.trim()))
    .map((t) => ({
      label: sanitizePdfText(`${t.category}${t.title ? ` (${t.title})` : ''}`),
      condition: sanitizePdfText(t.renewalCondition!),
    }));
  const shouldRenderPage2 =
    doc.mode === 'official_issued' ||
    requiredDocs.length > 0 ||
    programReqs.length > 0 ||
    Boolean(cscaText) ||
    scholarshipRenewalEntries.length > 0;

  if (shouldRenderPage2) {
    const p2 = pdfDoc.addPage([PAGE_W, PAGE_H]);

    p2.drawRectangle({ x: 0, y: PAGE_H - 42, width: PAGE_W, height: 42, color: COLORS.petrolDark });
    p2.drawRectangle({ x: 0, y: PAGE_H - 44.5, width: PAGE_W, height: 2.5, color: COLORS.marigold });
    p2.drawText('ADMISSION REQUIREMENTS, CSCA NOTICE, DOCUMENTS & WRITTEN TERMS', {
      x: MARGIN,
      y: PAGE_H - 21,
      size: 9.8,
      font: fontBold,
      color: COLORS.white,
    });
    const p2SubRaw = sanitizePdfText(
      `Ref: ${doc.sheetCode} | ${doc.studentName ? `${doc.studentName} | ` : ''}${doc.universityName} (${doc.programName})`,
    );
    const p2Sub = wrapText(p2SubRaw, fontRegular, 6.8, CONTENT_W)[0] || p2SubRaw.slice(0, 110);
    p2.drawText(p2Sub, {
      x: MARGIN,
      y: PAGE_H - 34,
      size: 6.8,
      font: fontRegular,
      color: rgb(0.84, 0.9, 0.88),
    });

    let y2 = PAGE_H - 54;

    const halfW = (CONTENT_W - 10) / 2;
    const drawBulletCard = (
      x: number,
      topY: number,
      width: number,
      title: string,
      items: readonly string[],
      accent: ReturnType<typeof rgb>,
      bg: ReturnType<typeof rgb>,
    ): number => {
      const wrappedAll = items.map((it) => wrapText(`- ${it}`, fontRegular, 6.7, width - 16));
      const totalLines = wrappedAll.reduce((acc, arr) => acc + arr.length, 0);
      const boxH = 20 + totalLines * 8.3 + items.length * 1.3;
      p2.drawRectangle({
        x,
        y: topY - boxH,
        width,
        height: boxH,
        color: bg,
        borderColor: COLORS.rule,
        borderWidth: 0.7,
      });
      p2.drawRectangle({
        x,
        y: topY - boxH,
        width: 3,
        height: boxH,
        color: accent,
      });
      p2.drawText(sanitizePdfText(title), { x: x + 9, y: topY - 12, size: 7.3, font: fontBold, color: accent });
      let cy = topY - 22;
      for (const lines of wrappedAll) {
        for (const ln of lines) {
          p2.drawText(ln, { x: x + 9, y: cy, size: 6.7, font: fontRegular, color: COLORS.ink });
          cy -= 8.3;
        }
        cy -= 1.3;
      }
      return boxH;
    };

    const hLeft = drawBulletCard(
      MARGIN,
      y2,
      halfW,
      `INCLUDED IN ${pkg.label.toUpperCase()}`,
      pkg.includedItems,
      COLORS.jade,
      COLORS.jadeBg,
    );
    const hRight = drawBulletCard(
      MARGIN + halfW + 10,
      y2,
      halfW,
      'OUT OF THE PACKAGE (PAID SEPARATELY)',
      pkg.excludedItems,
      COLORS.clay,
      COLORS.chalk,
    );

    y2 -= Math.max(hLeft, hRight) + 9;

    // -------------------------------------------------------------------------
    // PROGRAM ENTRY REQUIREMENTS + HIGHLIGHTED CSCA EXAM NOTICE CARD
    // -------------------------------------------------------------------------
    if (programReqs.length > 0 || cscaText) {
      const displayReqs = programReqs.slice(0, 8);
      const reqSplit = Math.ceil(displayReqs.length / 2);
      const leftReqs = displayReqs.slice(0, reqSplit);
      const rightReqs = displayReqs.slice(reqSplit);
      const reqColW = (CONTENT_W - 26) / 2;

      const wrapReqs = (list: string[]) =>
        list.map((r) => wrapText(`- ${r}`, fontRegular, 6.7, reqColW - 4).slice(0, 2));
      const leftReqWrapped = wrapReqs(leftReqs);
      const rightReqWrapped = wrapReqs(rightReqs);
      const reqColH = (w: string[][]) => w.reduce((acc, lines) => acc + lines.length * 8.3 + 2.8, 0);
      const reqBodyH = displayReqs.length > 0 ? Math.max(reqColH(leftReqWrapped), reqColH(rightReqWrapped)) + 4 : 0;

      const cscaBadgeW = 78;
      const cscaLines = cscaText ? wrapText(cscaText, fontBold, 6.45, CONTENT_W - cscaBadgeW - 26).slice(0, 4) : [];
      const cscaBoxH = cscaText ? Math.max(30, cscaLines.length * 8.1 + 9) : 0;

      const totalReqCardH = 17 + (reqBodyH > 0 ? reqBodyH + 4 : 0) + (cscaBoxH > 0 ? cscaBoxH + 6 : 0) + 4;

      p2.drawRectangle({
        x: MARGIN,
        y: y2 - totalReqCardH,
        width: CONTENT_W,
        height: totalReqCardH,
        color: COLORS.white,
        borderColor: COLORS.petrolDark,
        borderWidth: 0.85,
      });
      p2.drawRectangle({
        x: MARGIN,
        y: y2 - 17,
        width: CONTENT_W,
        height: 17,
        color: COLORS.petrolDark,
      });
      p2.drawRectangle({
        x: MARGIN,
        y: y2 - 17,
        width: 4,
        height: 17,
        color: COLORS.marigold,
      });
      const reqHeaderRaw = sanitizePdfText(
        `PROGRAM ENTRY REQUIREMENTS${cscaText ? ' & CSCA NOTICE' : ''} - ${doc.degreeLevel ? `${doc.degreeLevel.toUpperCase()} ` : ''}${doc.programName.toUpperCase()}`,
      );
      const reqHeader = wrapText(reqHeaderRaw, fontBold, 6.8, CONTENT_W - 18)[0] || reqHeaderRaw.slice(0, 88);
      p2.drawText(reqHeader, {
        x: MARGIN + 9,
        y: y2 - 11.4,
        size: 6.8,
        font: fontBold,
        color: COLORS.white,
      });

      let cursorY = y2 - 25.5;
      if (displayReqs.length > 0) {
        const drawReqCol = (startX: number, wrapped: string[][]) => {
          let ry = cursorY;
          for (const lines of wrapped) {
            for (const ln of lines) {
              p2.drawText(ln, { x: startX, y: ry, size: 6.7, font: fontRegular, color: COLORS.ink });
              ry -= 8.3;
            }
            ry -= 2.8;
          }
        };
        drawReqCol(MARGIN + 9, leftReqWrapped);
        if (rightReqWrapped.length > 0) {
          drawReqCol(MARGIN + CONTENT_W / 2 + 6, rightReqWrapped);
        }
        cursorY -= reqBodyH;
      }

      // Highlighted CSCA Exam Callout Strip inside the Requirements Card
      if (cscaText && cscaBoxH > 0) {
        const cscaTop = cursorY + 4;
        p2.drawRectangle({
          x: MARGIN + 6,
          y: cscaTop - cscaBoxH,
          width: CONTENT_W - 12,
          height: cscaBoxH,
          color: COLORS.marigoldSoft,
          borderColor: COLORS.marigoldBorder,
          borderWidth: 0.9,
        });
        p2.drawRectangle({
          x: MARGIN + 6,
          y: cscaTop - cscaBoxH,
          width: 4,
          height: cscaBoxH,
          color: COLORS.marigold,
        });
        // Dark petrol CSCA REQUIRED badge + Jade cscamaster.com companion badge
        p2.drawRectangle({
          x: MARGIN + 14,
          y: cscaTop - 15.5,
          width: cscaBadgeW - 8,
          height: 12,
          color: COLORS.petrolDark,
        });
        p2.drawText('CSCA REQUIRED', {
          x: MARGIN + 19.5,
          y: cscaTop - 11.4,
          size: 6.2,
          font: fontBold,
          color: COLORS.marigold,
        });
        if (cscaBoxH >= 30) {
          p2.drawRectangle({
            x: MARGIN + 14,
            y: cscaTop - 28.5,
            width: cscaBadgeW - 8,
            height: 11,
            color: COLORS.jade,
          });
          p2.drawText('cscamaster.com', {
            x: MARGIN + 20.5,
            y: cscaTop - 24.8,
            size: 6.0,
            font: fontBold,
            color: COLORS.white,
          });
        }
        let cy = cscaTop - 10.0;
        for (const ln of cscaLines) {
          p2.drawText(ln, {
            x: MARGIN + cscaBadgeW + 14,
            y: cy,
            size: 6.45,
            font: fontBold,
            color: COLORS.petrolDark,
          });
          cy -= 8.1;
        }
      }

      y2 -= totalReqCardH + 8;
    }

    // -------------------------------------------------------------------------
    // PROGRAM-SPECIFIC REQUIRED DOCUMENTS CHECKLIST (2-Column Institutional Box)
    // -------------------------------------------------------------------------
    if (requiredDocs.length > 0) {
      const displayDocs = requiredDocs.slice(0, 12);
      const splitAt = Math.ceil(displayDocs.length / 2);
      const leftDocs = displayDocs.slice(0, splitAt);
      const rightDocs = displayDocs.slice(splitAt);
      const docColW = (CONTENT_W - 26) / 2;

      const wrapDocList = (list: string[]) =>
        list.map((item) => wrapText(item, fontRegular, 6.7, docColW - 14).slice(0, 2));
      const leftWrapped = wrapDocList(leftDocs);
      const rightWrapped = wrapDocList(rightDocs);

      const calcColHeight = (wrappedList: string[][]) =>
        wrappedList.reduce((acc, lines) => acc + lines.length * 8.2 + 3.2, 0);
      const docsBodyH = Math.max(calcColHeight(leftWrapped), calcColHeight(rightWrapped));
      const docsBoxH = 20 + docsBodyH + 5;

      p2.drawRectangle({
        x: MARGIN,
        y: y2 - docsBoxH,
        width: CONTENT_W,
        height: docsBoxH,
        color: COLORS.white,
        borderColor: COLORS.petrolMid,
        borderWidth: 0.75,
      });
      p2.drawRectangle({
        x: MARGIN,
        y: y2 - 16,
        width: CONTENT_W,
        height: 16,
        color: COLORS.petrolMid,
      });
      const progHeading = sanitizePdfText(
        `REQUIRED DOCUMENTS CHECKLIST - ${doc.degreeLevel ? `${doc.degreeLevel.toUpperCase()} ` : ''}${doc.programName.toUpperCase()}`,
      ).slice(0, 92);
      p2.drawText(progHeading, {
        x: MARGIN + 8,
        y: y2 - 10.8,
        size: 6.9,
        font: fontBold,
        color: COLORS.white,
      });

      const drawDocColumn = (startX: number, wrappedList: string[][]) => {
        let dy = y2 - 24.5;
        for (const lines of wrappedList) {
          p2.drawRectangle({
            x: startX,
            y: dy - 1.1,
            width: 6.0,
            height: 6.0,
            color: COLORS.white,
            borderColor: COLORS.petrolMid,
            borderWidth: 0.7,
          });
          for (const ln of lines) {
            p2.drawText(ln, { x: startX + 10, y: dy, size: 6.7, font: fontRegular, color: COLORS.ink });
            dy -= 8.2;
          }
          dy -= 3.2;
        }
      };

      drawDocColumn(MARGIN + 9, leftWrapped);
      if (rightWrapped.length > 0) {
        p2.drawLine({
          start: { x: MARGIN + CONTENT_W / 2, y: y2 - 19 },
          end: { x: MARGIN + CONTENT_W / 2, y: y2 - docsBoxH + 5 },
          thickness: 0.4,
          color: COLORS.rule,
        });
        drawDocColumn(MARGIN + CONTENT_W / 2 + 8, rightWrapped);
      }

      y2 -= docsBoxH + 8;
    }

    // -------------------------------------------------------------------------
    // UNIVERSITY-SPECIFIC SCHOLARSHIP CONTINUATION & ANNUAL RENEWAL CONDITIONS
    // Uses crisp 2-column layout when 3-4 tiers exist so Page 2 never crowds!
    // -------------------------------------------------------------------------
    if (scholarshipRenewalEntries.length > 0) {
      const useTwoCol = scholarshipRenewalEntries.length >= 3;
      const colMaxW = useTwoCol ? (CONTENT_W - 28) / 2 : CONTENT_W - 22;
      const wrappedEntries = scholarshipRenewalEntries.map((entry) => ({
        titleLine: wrapText(entry.label, fontBold, 6.8, colMaxW)[0] || entry.label,
        bodyLines: wrapText(entry.condition, fontRegular, 6.4, colMaxW).slice(0, useTwoCol ? 5 : 4),
      }));

      let bodyH = 0;
      let leftRenew = wrappedEntries;
      let rightRenew: typeof wrappedEntries = [];
      if (useTwoCol) {
        const split = Math.ceil(wrappedEntries.length / 2);
        leftRenew = wrappedEntries.slice(0, split);
        rightRenew = wrappedEntries.slice(split);
        const calcH = (arr: typeof wrappedEntries) =>
          arr.reduce((sum, e) => sum + 8.6 + e.bodyLines.length * 7.8 + 4.5, 0);
        bodyH = Math.max(calcH(leftRenew), calcH(rightRenew));
      } else {
        bodyH = wrappedEntries.reduce((sum, e) => sum + 8.8 + e.bodyLines.length * 8.1 + 4.5, 0);
      }
      const renewBoxH = 20 + bodyH + 4;

      p2.drawRectangle({
        x: MARGIN,
        y: y2 - renewBoxH,
        width: CONTENT_W,
        height: renewBoxH,
        color: COLORS.marigoldSoft,
        borderColor: COLORS.marigoldBorder,
        borderWidth: 0.85,
      });
      p2.drawRectangle({
        x: MARGIN,
        y: y2 - 16,
        width: CONTENT_W,
        height: 16,
        color: COLORS.petrolDark,
      });
      p2.drawRectangle({
        x: MARGIN,
        y: y2 - 16,
        width: 4,
        height: 16,
        color: COLORS.marigold,
      });
      p2.drawText('CONDITIONS TO CONTINUE SCHOLARSHIP (YEAR 2+ ANNUAL RENEWAL)', {
        x: MARGIN + 9,
        y: y2 - 10.8,
        size: 6.9,
        font: fontBold,
        color: COLORS.marigold,
      });

      const drawRenewCol = (startX: number, arr: typeof wrappedEntries) => {
        let ry2 = y2 - 24.5;
        for (const entry of arr) {
          p2.drawText(entry.titleLine, {
            x: startX,
            y: ry2,
            size: 6.8,
            font: fontBold,
            color: COLORS.petrolDark,
          });
          ry2 -= useTwoCol ? 8.6 : 8.8;
          for (const ln of entry.bodyLines) {
            p2.drawText(ln, {
              x: startX,
              y: ry2,
              size: 6.4,
              font: fontRegular,
              color: COLORS.ink,
            });
            ry2 -= useTwoCol ? 7.8 : 8.1;
          }
          ry2 -= 4.5;
        }
      };

      drawRenewCol(MARGIN + 9, leftRenew);
      if (useTwoCol && rightRenew.length > 0) {
        p2.drawLine({
          start: { x: MARGIN + CONTENT_W / 2, y: y2 - 19 },
          end: { x: MARGIN + CONTENT_W / 2, y: y2 - renewBoxH + 5 },
          thickness: 0.45,
          color: COLORS.marigoldBorder,
        });
        drawRenewCol(MARGIN + CONTENT_W / 2 + 8, rightRenew);
      }

      y2 -= renewBoxH + 8;
    }

    // -------------------------------------------------------------------------
    // EXECUTIVE 2-COLUMN WRITTEN SERVICE TERMS & COMPLIANCE
    // -------------------------------------------------------------------------
    const clauses: Array<{ title: string; body: string }> = [
      {
        title: '1. Strict Fee Separation & Payment Protection',
        body: `${pkg.summary} Selected protection route: ${protectionMeta.title} - ${protectionMeta.detail}`,
      },
      {
        title: '2. Official Third-Party & University Charges',
        body: 'Extra university application fees (beyond the 1 included safe option), tuition/seat deposits, tuition, dormitory, insurance, in-China physical check (once only), annual residence permit, and select notarization/courier fees are governed solely by the receiving authority.',
      },
      {
        title: '3. Exchange Rate, Validity & Honest Outcome Boundaries',
        body: `${doc.validUntil ? `Valid until ${formatDateLabel(doc.validUntil)}. ` : ''}Foreign-currency fees remain payable in ${doc.studyCurrency}; BDT equivalents are planning estimates only. ${CLEARCOST_MANDATORY_DISCLAIMER} Strictly academic admissions only — no job or tourist visas.`,
      },
      {
        title: '4. Complaints & Live Verification SLA',
        body: `${CLEARCOST_COMPLAINT_SLA} Live verification: ${doc.verifyUrl}.`,
      },
    ];

    const termColW = (CONTENT_W - 14) / 2;
    const drawTermsCol = (startX: number, startY: number, list: typeof clauses) => {
      let ty = startY;
      for (const c of list) {
        const lines = wrapText(c.body, fontRegular, 6.4, termColW).slice(0, 6);
        const needed = 9 + lines.length * 7.8 + 4;
        if (ty - needed < 126) break;
        p2.drawText(sanitizePdfText(c.title), {
          x: startX,
          y: ty,
          size: 7.0,
          font: fontBold,
          color: COLORS.petrolDark,
        });
        ty -= 9.0;
        for (const ln of lines) {
          p2.drawText(ln, { x: startX, y: ty, size: 6.4, font: fontRegular, color: COLORS.inkSoft });
          ty -= 7.8;
        }
        ty -= 4.5;
      }
      return ty;
    };

    const endLeftTermsY = drawTermsCol(MARGIN, y2, clauses.slice(0, 2));
    const endRightTermsY = drawTermsCol(MARGIN + termColW + 14, y2, clauses.slice(2, 4));
    y2 = Math.min(endLeftTermsY, endRightTermsY);

    // Clean Issuing Desk & Official Verification Card
    const cardH = 74;
    const cardY = Math.min(y2 - 4, 124);
    p2.drawRectangle({
      x: MARGIN,
      y: cardY - cardH,
      width: CONTENT_W,
      height: cardH,
      color: COLORS.chalk,
      borderColor: COLORS.petrolMid,
      borderWidth: 0.9,
    });
    p2.drawText('ISSUING COUNSELOR & DHANMONDI HEAD OFFICE VERIFICATION', {
      x: MARGIN + 12,
      y: cardY - 14,
      size: 7.5,
      font: fontBold,
      color: COLORS.petrolDark,
    });
    p2.drawText(
      sanitizePdfText(`Prepared By: ${doc.counselorName} (${doc.counselorRole || 'Admissions Counselor'})`),
      { x: MARGIN + 12, y: cardY - 28, size: 7.9, font: fontBold, color: COLORS.ink },
    );
    p2.drawText(
      sanitizePdfText(`Direct Phone / WhatsApp: ${doc.counselorPhone || CLEARCOST_OFFICE.phonePrimary}  |  Secondary: ${CLEARCOST_OFFICE.phoneSecondary}  |  Email: ${CLEARCOST_OFFICE.email}`),
      { x: MARGIN + 12, y: cardY - 40, size: 7.1, font: fontRegular, color: COLORS.inkSoft },
    );
    p2.drawText(
      sanitizePdfText('Office: Evergreen Latif, House 12/1, Road 4/A (Ground Floor), Dhanmondi, Dhaka 1209 | Sat-Thu 11:00 AM-6:00 PM (Fri Closed)'),
      { x: MARGIN + 12, y: cardY - 52, size: 6.8, font: fontRegular, color: COLORS.inkSoft },
    );
    p2.drawText(
      sanitizePdfText(`Live QR Verification Registry: ${doc.verifyUrl}  |  Ref: ${doc.sheetCode}  |  Issued: ${formatDateLabel(doc.issuedAt)}`),
      { x: MARGIN + 12, y: cardY - 64, size: 6.9, font: fontBold, color: COLORS.jade },
    );
  }

  const pages = pdfDoc.getPages();
  pages.forEach((p, idx) => drawPageFooter(p, idx, pages.length, doc.sheetCode, fontRegular, fontBold));

  return pdfDoc.save();
}

/**
 * Generates a crisp 1-page A4 Side-by-Side ClearCost Comparison PDF (up to 3 programs)
 * for /compare-costs.
 */
export async function buildClearCostComparisonPdf(input: {
  programs: ClearCostComparisonProgramInput[];
  bdtRate?: number | null;
  compareUrl: string;
}): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle('EduExpress ClearCost Side-by-Side Program Comparison');
  pdfDoc.setAuthor(CLEARCOST_OFFICE.legalName);

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const page = pdfDoc.addPage([PAGE_W, PAGE_H]);
  const qrBuffer = await generateQrPng(input.compareUrl);
  const qrImage = qrBuffer ? await pdfDoc.embedPng(qrBuffer) : null;
  const logoBuffer = readWhiteLogoPng();
  let logoImage: Awaited<ReturnType<PDFDocument['embedPng']>> | null = null;
  if (logoBuffer) {
    try {
      logoImage = await pdfDoc.embedPng(logoBuffer);
    } catch {
      logoImage = null;
    }
  }

  const headerH = 82;
  page.drawRectangle({ x: 0, y: PAGE_H - headerH, width: PAGE_W, height: headerH, color: COLORS.petrolDark });
  page.drawRectangle({ x: 0, y: PAGE_H - headerH - 3, width: PAGE_W, height: 3, color: COLORS.marigold });
  if (logoImage) {
    const dims = logoImage.scaleToFit(120, 24);
    page.drawImage(logoImage, { x: MARGIN, y: PAGE_H - 34, width: dims.width, height: dims.height });
  } else {
    page.drawText('EDUEXPRESS INTERNATIONAL', { x: MARGIN, y: PAGE_H - 28, size: 13.5, font: fontBold, color: COLORS.white });
  }
  drawTextWithTrademark(
    page,
    'CLEARCOST',
    'SIDE-BY-SIDE COST COMPARISON SHEET',
    MARGIN,
    PAGE_H - 52,
    12,
    fontBold,
    COLORS.white,
    COLORS.marigold,
  );
  page.drawText(
    sanitizePdfText(
      `Generated: ${new Date().toISOString().slice(0, 10)} | Comparing ${input.programs.length} program(s)${input.bdtRate ? ` | FX: 1 CNY = ${input.bdtRate} BDT` : ''} | ${CLEARCOST_OFFICE.brandPromise}`,
    ),
    { x: MARGIN, y: PAGE_H - 68, size: 7.4, font: fontRegular, color: rgb(0.82, 0.89, 0.87) },
  );
  if (qrImage) {
    const qrSize = 54;
    const qrX = PAGE_W - MARGIN - qrSize;
    const qrY = PAGE_H - headerH + 14;
    page.drawRectangle({ x: qrX - 3, y: qrY - 3, width: qrSize + 6, height: qrSize + 6, color: COLORS.white });
    page.drawImage(qrImage, { x: qrX, y: qrY, width: qrSize, height: qrSize });
  }

  let y = PAGE_H - headerH - 22;
  const cols = input.programs.slice(0, 3);
  const labelW = 118;
  const colW = (CONTENT_W - labelW) / Math.max(1, cols.length);

  const headH = 54;
  page.drawRectangle({ x: MARGIN, y: y - headH, width: CONTENT_W, height: headH, color: COLORS.chalk, borderColor: COLORS.rule, borderWidth: 0.8 });
  page.drawText('FEE CATEGORY', { x: MARGIN + 8, y: y - 20, size: 7.5, font: fontBold, color: COLORS.petrolDark });
  cols.forEach((p, idx) => {
    const cx = MARGIN + labelW + idx * colW;
    page.drawLine({ start: { x: cx, y }, end: { x: cx, y: y - headH }, thickness: 0.5, color: COLORS.rule });
    const progLines = wrapText(p.programName, fontBold, 8.2, colW - 14).slice(0, 2);
    let cy = y - 14;
    for (const ln of progLines) {
      page.drawText(ln, { x: cx + 7, y: cy, size: 8.2, font: fontBold, color: COLORS.petrolDark });
      cy -= 10;
    }
    const uniLines = wrapText(`${p.universityName} (${p.city})`, fontRegular, 7.2, colW - 14).slice(0, 2);
    for (const ln of uniLines) {
      page.drawText(ln, { x: cx + 7, y: cy, size: 7.2, font: fontRegular, color: COLORS.inkSoft });
      cy -= 9;
    }
  });
  y -= headH;

  const rowLabels = ['Annual Tuition', ...Array.from(new Set(cols.flatMap((c) => c.fees.map((f) => f.label))))];

  for (let r = 0; r < rowLabels.length; r++) {
    const label = rowLabels[r];
    const cellTexts = cols.map((c) => {
      if (label === 'Annual Tuition') return c.tuitionLabel || 'Not recorded';
      const match = c.fees.find((f) => f.label === label);
      return match?.value || 'Not recorded';
    });
    const wrappedCells = cellTexts.map((txt) => wrapText(txt, fontRegular, 7.6, colW - 14).slice(0, 3));
    const maxLines = Math.max(1, ...wrappedCells.map((arr) => arr.length));
    const rowH = Math.max(22, maxLines * 10 + 9);
    if (y - rowH < 130) break;

    page.drawRectangle({
      x: MARGIN,
      y: y - rowH,
      width: CONTENT_W,
      height: rowH,
      color: r % 2 === 1 ? COLORS.chalk : COLORS.white,
      borderColor: COLORS.rule,
      borderWidth: 0.4,
    });
    page.drawText(sanitizePdfText(label), { x: MARGIN + 8, y: y - 13, size: 7.6, font: fontBold, color: COLORS.ink });

    cols.forEach((_, idx) => {
      const cx = MARGIN + labelW + idx * colW;
      page.drawLine({ start: { x: cx, y }, end: { x: cx, y: y - rowH }, thickness: 0.4, color: COLORS.rule });
      let cy = y - 13;
      for (const ln of wrappedCells[idx]) {
        page.drawText(ln, {
          x: cx + 7,
          y: cy,
          size: 7.6,
          font: ln === 'Not recorded' ? fontRegular : fontBold,
          color: ln === 'Not recorded' ? COLORS.inkMute : COLORS.ink,
        });
        cy -= 10;
      }
    });
    y -= rowH;
  }

  const totH = 44;
  page.drawRectangle({ x: MARGIN, y: y - totH, width: CONTENT_W, height: totH, color: COLORS.petrolDark });
  page.drawText('FIRST-YEAR ESTIMATE', { x: MARGIN + 8, y: y - 18, size: 7.5, font: fontBold, color: COLORS.marigold });
  page.drawText('(University fees only)', { x: MARGIN + 8, y: y - 30, size: 6.7, font: fontRegular, color: rgb(0.82, 0.89, 0.87) });
  cols.forEach((c, idx) => {
    const cx = MARGIN + labelW + idx * colW;
    if (c.firstYearTotalCny !== null) {
      page.drawText(`CNY ${c.firstYearTotalCny.toLocaleString('en-US')}`, {
        x: cx + 7,
        y: y - 18,
        size: 9.5,
        font: fontBold,
        color: COLORS.white,
      });
      if (input.bdtRate && input.bdtRate > 0) {
        page.drawText(`~ BDT ${Math.round(c.firstYearTotalCny * input.bdtRate).toLocaleString('en-US')}`, {
          x: cx + 7,
          y: y - 31,
          size: 7.5,
          font: fontRegular,
          color: COLORS.marigold,
        });
      }
    } else {
      page.drawText('Incomplete - Confirm', { x: cx + 7, y: y - 17, size: 8, font: fontBold, color: COLORS.marigold });
      const hint = c.partialCny > 0 ? `Clear so far: CNY ${c.partialCny.toLocaleString('en-US')}` : 'Confirm with counselor';
      page.drawText(sanitizePdfText(hint), { x: cx + 7, y: y - 30, size: 7, font: fontRegular, color: COLORS.white });
    }
  });
  y -= totH + 14;

  const boxH = 66;
  page.drawRectangle({ x: MARGIN, y: y - boxH, width: CONTENT_W, height: boxH, color: COLORS.jadeBg, borderColor: COLORS.jade, borderWidth: 0.6 });
  page.drawText('EDUEXPRESS INTERNATIONAL SERVICE FEE SEPARATION (NEVER HIDDEN IN TUITION)', {
    x: MARGIN + 10,
    y: y - 14,
    size: 7.5,
    font: fontBold,
    color: COLORS.petrolDark,
  });
  const policySummary = [
    '- China Payment After Visa Package: BDT 0 file opening, BDT 0 pre-visa, BDT 200,000 (2 Lakh) after China visa approval (1 safe university application fee included).',
    '- Europe & North Cyprus: BDT 0 file opening, BDT 100,000 (1 Lakh) after visa approval. | UK & Malaysia: BDT 0 (Free Consultancy).',
    '- In-China Physical Check is paid once only (1st year) separately from annual Residence Permit. Bring this sheet to Dhanmondi or WhatsApp +880 1983-333566.',
  ];
  let py = y - 27;
  for (const line of policySummary) {
    const wrapped = wrapText(line, fontRegular, 7.0, CONTENT_W - 20);
    for (const w of wrapped) {
      page.drawText(w, { x: MARGIN + 10, y: py, size: 7.0, font: fontRegular, color: COLORS.ink });
      py -= 9.5;
    }
  }

  drawPageFooter(page, 0, 1, 'CCS-COMPARE-PREVIEW', fontRegular, fontBold);
  return pdfDoc.save();
}
