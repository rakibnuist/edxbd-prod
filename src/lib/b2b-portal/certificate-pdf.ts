import fs from 'node:fs';
import path from 'node:path';
import QRCode from 'qrcode';
import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFImage } from 'pdf-lib';

export interface CertificateOfAgentshipPdfInput {
  certificateCode: string;
  certificateTitle?: string | null;
  agencyLegalName: string;
  agencyCode: string;
  city?: string | null;
  country: string;
  authorizedDestinations?: string | null;
  partnerTier?: string | null;
  validFrom: Date | string;
  validUntil: Date | string;
  status: string;
  issuedByName?: string | null;
  customNote?: string | null;
  verifyBaseUrl?: string;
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

function wrapCentered(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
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

function formatReadableDate(value: Date | string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export async function buildCertificateOfAgentshipPdf(
  input: CertificateOfAgentshipPdfInput,
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const titleText = (input.certificateTitle || 'Certificate of Agentship').trim();
  pdfDoc.setTitle(`${titleText} - ${input.agencyLegalName} (${input.certificateCode})`);
  pdfDoc.setAuthor('EduExpress International');
  pdfDoc.setSubject('Official B2B Partner Certificate of Agentship');

  const serifBold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  const serifRegular = await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const serifItalic = await pdfDoc.embedFont(StandardFonts.TimesRomanItalic);
  const sansBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const sansRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);

  // A4 Landscape (frame-worthy certificate proportions)
  const pageWidth = 841.89;
  const pageHeight = 595.28;
  const cx = pageWidth / 2;
  const page = pdfDoc.addPage([pageWidth, pageHeight]);

  // Luxury Institutional Palette
  const parchment = rgb(0.992, 0.986, 0.968);
  const navy = rgb(0.055, 0.215, 0.345); // #0E3758
  const navyDeep = rgb(0.028, 0.115, 0.195); // #071D32
  const gold = rgb(0.765, 0.595, 0.145); // #C39825
  const goldLight = rgb(0.945, 0.895, 0.745);
  const goldPale = rgb(0.985, 0.968, 0.915);
  const emerald = rgb(0.045, 0.47, 0.325);
  const rose = rgb(0.72, 0.15, 0.2);
  const ink = rgb(0.13, 0.16, 0.2);
  const muted = rgb(0.39, 0.44, 0.5);
  const white = rgb(1, 1, 1);

  // 1. Warm Archival Parchment Canvas
  page.drawRectangle({
    x: 0,
    y: 0,
    width: pageWidth,
    height: pageHeight,
    color: parchment,
  });

  // Subtle top & bottom navy ceremonial corner accent strips
  page.drawRectangle({ x: 0, y: pageHeight - 10, width: pageWidth, height: 10, color: navyDeep });
  page.drawRectangle({ x: 0, y: 0, width: pageWidth, height: 10, color: navyDeep });

  // 2. Ornamental Multi-Layer Navy & Antique Gold Framing
  // Outer thick navy frame
  page.drawRectangle({
    x: 24,
    y: 24,
    width: pageWidth - 48,
    height: pageHeight - 48,
    borderColor: navy,
    borderWidth: 3.5,
  });
  // Middle gold frame
  page.drawRectangle({
    x: 32,
    y: 32,
    width: pageWidth - 64,
    height: pageHeight - 64,
    borderColor: gold,
    borderWidth: 1.5,
  });
  // Inner hairline gold frame
  page.drawRectangle({
    x: 36.5,
    y: 36.5,
    width: pageWidth - 73,
    height: pageHeight - 73,
    borderColor: goldLight,
    borderWidth: 0.7,
  });

  // Ornate geometric Navy + Gold corner medallions in all 4 corners
  const corners: Array<[number, number]> = [
    [32, pageHeight - 32],
    [pageWidth - 32, pageHeight - 32],
    [32, 32],
    [pageWidth - 32, 32],
  ];
  for (const [x0, y0] of corners) {
    const dx = x0 < cx ? 1 : -1;
    const dy = y0 < pageHeight / 2 ? 1 : -1;
    page.drawRectangle({
      x: dx > 0 ? x0 - 4 : x0 - 14,
      y: dy > 0 ? y0 - 4 : y0 - 14,
      width: 18,
      height: 18,
      color: navy,
      borderColor: gold,
      borderWidth: 1.1,
    });
    page.drawRectangle({
      x: dx > 0 ? x0 : x0 - 10,
      y: dy > 0 ? y0 : y0 - 10,
      width: 10,
      height: 10,
      color: gold,
    });
  }

  // Subtle decorative horizontal gold band behind top crest
  page.drawRectangle({
    x: cx - 150,
    y: pageHeight - 40,
    width: 300,
    height: 16,
    color: navy,
  });
  const topRibbon = 'OFFICIAL B2B PARTNER CREDENTIAL';
  page.drawText(topRibbon, {
    x: cx - sansBold.widthOfTextAtSize(topRibbon, 7.6) / 2,
    y: pageHeight - 34.5,
    size: 7.6,
    font: sansBold,
    color: goldLight,
  });

  const drawCentered = (
    text: string,
    yPos: number,
    font: PDFFont,
    size: number,
    color: ReturnType<typeof rgb>,
  ) => {
    const clean = sanitize(text);
    const w = font.widthOfTextAtSize(clean, size);
    page.drawText(clean, { x: cx - w / 2, y: yPos, size, font, color });
  };

  // 3. Official EduExpress Logo + Institutional Identity
  let logoImg: PDFImage | null = null;
  try {
    const logoPath = path.join(process.cwd(), 'public', 'logo.png');
    if (fs.existsSync(logoPath)) {
      logoImg = await pdfDoc.embedPng(fs.readFileSync(logoPath));
    }
  } catch {
    logoImg = null;
  }

  if (logoImg) {
    const dims = logoImg.scaleToFit(168, 46);
    page.drawImage(logoImg, {
      x: cx - dims.width / 2,
      y: pageHeight - 98,
      width: dims.width,
      height: dims.height,
    });
  } else {
    drawCentered('EDUEXPRESS INTERNATIONAL', pageHeight - 84, serifBold, 20, navy);
  }

  drawCentered(
    'EVERGREEN LATIF, HOUSE 12/1, ROAD 4/A, DHANMONDI, DHAKA-1209, BANGLADESH  |  TRADE LICENCE: TRAD/DSCC/005430/2023',
    pageHeight - 114,
    sansRegular,
    7.2,
    muted,
  );

  // 4. Grand Certificate Title
  const upperTitle = sanitize(titleText).toUpperCase();
  const titleFontSize = serifBold.widthOfTextAtSize(upperTitle, 31) > 650 ? 25 : 31;
  drawCentered(upperTitle, pageHeight - 158, serifBold, titleFontSize, navyDeep);

  // Decorative Gold Ornament Rule below title
  page.drawLine({
    start: { x: cx - 220, y: pageHeight - 170 },
    end: { x: cx - 12, y: pageHeight - 170 },
    thickness: 1.2,
    color: gold,
  });
  page.drawLine({
    start: { x: cx + 12, y: pageHeight - 170 },
    end: { x: cx + 220, y: pageHeight - 170 },
    thickness: 1.2,
    color: gold,
  });
  // Center diamond ornament
  page.drawCircle({
    x: cx,
    y: pageHeight - 170,
    size: 4.2,
    color: gold,
    borderColor: navy,
    borderWidth: 0.8,
  });

  // 5. Ceremonial Presentation Line & Honoree Name
  drawCentered('This is to proudly certify that', pageHeight - 198, serifItalic, 13.5, muted);

  const agencyDisplay = sanitize(input.agencyLegalName);
  let nameSize = 27;
  while (nameSize > 17 && serifBold.widthOfTextAtSize(agencyDisplay, nameSize) > 660) {
    nameSize -= 1;
  }
  drawCentered(agencyDisplay, pageHeight - 236, serifBold, nameSize, navy);

  // Gold underline beneath honoree name
  const nameLineHalf = Math.min(260, Math.max(130, serifBold.widthOfTextAtSize(agencyDisplay, nameSize) / 2 + 24));
  page.drawLine({
    start: { x: cx - nameLineHalf, y: pageHeight - 245 },
    end: { x: cx + nameLineHalf, y: pageHeight - 245 },
    thickness: 1.3,
    color: gold,
  });

  // Location, Code & Partner Tier Pill
  const tierRaw = (input.partnerTier || 'STANDARD').toUpperCase();
  const tierDisplay =
    tierRaw === 'GOLD'
      ? 'GOLD TIER PARTNER'
      : tierRaw === 'SILVER'
        ? 'SILVER TIER PARTNER'
        : 'AUTHORIZED B2B PARTNER';
  const locText = [input.city, input.country].filter(Boolean).join(', ');
  const subMeta = `${locText || input.country}   |   AGENCY CODE: ${input.agencyCode}   |   ${tierDisplay}`;
  const subMetaW = sansBold.widthOfTextAtSize(sanitize(subMeta), 8.2);
  const pillW = Math.min(620, subMetaW + 26);
  page.drawRectangle({
    x: cx - pillW / 2,
    y: pageHeight - 270,
    width: pillW,
    height: 18,
    color: goldPale,
    borderColor: gold,
    borderWidth: 0.7,
  });
  drawCentered(subMeta, pageHeight - 264, sansBold, 8.2, navy);

  // 6. Citation Paragraph
  const destinations = sanitize(
    input.authorizedDestinations || 'China, Malaysia & Global Higher-Education Destinations',
  );
  const citation =
    `is hereby appointed and officially recognized as an Authorized Recruitment Agent of EduExpress International (eduexpressint.com) for higher-education student counseling, accredited university admissions, scholarship guidance, and student visa coordination across ${destinations}. This authorization is governed by EduExpress International's written Non-Poaching Covenant, ClearCost(TM) Transparency Standard, and strict Academic-Only Mandate.`;

  const citationLines = wrapCentered(citation, serifRegular, 10.7, 650);
  let cy = pageHeight - 296;
  for (const line of citationLines) {
    drawCentered(line, cy, serifRegular, 10.7, ink);
    cy -= 16;
  }

  if (input.customNote && input.customNote.trim()) {
    drawCentered(input.customNote.trim(), cy - 4, serifItalic, 9.6, navy);
  }

  // Watermark banner if REVOKED or EXPIRED
  const isRevoked = input.status.toUpperCase() === 'REVOKED';
  const isExpired =
    input.status.toUpperCase() === 'EXPIRED' || new Date(input.validUntil).getTime() < Date.now();
  if (isRevoked || isExpired) {
    const badge = isRevoked ? 'REVOKED CERTIFICATE' : 'EXPIRED CERTIFICATE';
    const bw = sansBold.widthOfTextAtSize(badge, 12) + 28;
    page.drawRectangle({
      x: cx - bw / 2,
      y: 196,
      width: bw,
      height: 24,
      color: rose,
    });
    drawCentered(badge, 204, sansBold, 12, white);
  }

  // =========================================================================
  // 7. BOTTOM CEREMONIAL FOOTER (4 BALANCED ZONES)
  // =========================================================================
  const footerBaseY = 86;

  // --- Zone 1 (Left): Founder & CEO Signature ---
  const sig1X = 64;
  const sig1W = 168;
  page.drawText('Abdullah Al Rakib', {
    x: sig1X + 18,
    y: footerBaseY + 34,
    size: 16.5,
    font: serifItalic,
    color: navyDeep,
  });
  page.drawLine({
    start: { x: sig1X, y: footerBaseY + 24 },
    end: { x: sig1X + sig1W, y: footerBaseY + 24 },
    thickness: 0.9,
    color: gold,
  });
  page.drawText('Abdullah Al Rakib', {
    x: sig1X + (sig1W - sansBold.widthOfTextAtSize('Abdullah Al Rakib', 8.8)) / 2,
    y: footerBaseY + 11,
    size: 8.8,
    font: sansBold,
    color: navy,
  });
  page.drawText('Founder & CEO', {
    x: sig1X + (sig1W - sansRegular.widthOfTextAtSize('Founder & CEO', 7.6)) / 2,
    y: footerBaseY - 1,
    size: 7.6,
    font: sansRegular,
    color: muted,
  });
  page.drawText('EduExpress International', {
    x: sig1X + (sig1W - sansRegular.widthOfTextAtSize('EduExpress International', 7.2)) / 2,
    y: footerBaseY - 12,
    size: 7.2,
    font: sansRegular,
    color: muted,
  });

  // --- Zone 2 (Center-Left): Managing Director Signature ---
  const sig2X = 250;
  const sig2W = 168;
  page.drawText('Sakib Al Jubaer', {
    x: sig2X + 26,
    y: footerBaseY + 34,
    size: 16.5,
    font: serifItalic,
    color: navyDeep,
  });
  page.drawLine({
    start: { x: sig2X, y: footerBaseY + 24 },
    end: { x: sig2X + sig2W, y: footerBaseY + 24 },
    thickness: 0.9,
    color: gold,
  });
  page.drawText('Sakib Al Jubaer', {
    x: sig2X + (sig2W - sansBold.widthOfTextAtSize('Sakib Al Jubaer', 8.8)) / 2,
    y: footerBaseY + 11,
    size: 8.8,
    font: sansBold,
    color: navy,
  });
  page.drawText('Managing Director', {
    x: sig2X + (sig2W - sansRegular.widthOfTextAtSize('Managing Director', 7.6)) / 2,
    y: footerBaseY - 1,
    size: 7.6,
    font: sansRegular,
    color: muted,
  });
  page.drawText('EduExpress International', {
    x: sig2X + (sig2W - sansRegular.widthOfTextAtSize('EduExpress International', 7.2)) / 2,
    y: footerBaseY - 12,
    size: 7.2,
    font: sansRegular,
    color: muted,
  });

  // --- Zone 3 (Center-Right): Official Embossed Gold & Navy Seal Medallion ---
  const sealX = 496;
  const sealY = footerBaseY + 26;
  // Ribbon tails behind seal
  page.drawRectangle({ x: sealX - 18, y: sealY - 48, width: 14, height: 28, color: navy });
  page.drawRectangle({ x: sealX + 4, y: sealY - 48, width: 14, height: 28, color: gold });
  // Concentric Gold & Navy Seal Rings
  page.drawCircle({ x: sealX, y: sealY, size: 42, color: gold, borderColor: navy, borderWidth: 1.5 });
  page.drawCircle({ x: sealX, y: sealY, size: 36, color: navy, borderColor: goldLight, borderWidth: 1 });
  page.drawCircle({ x: sealX, y: sealY, size: 28, color: navyDeep, borderColor: gold, borderWidth: 0.9 });

  const drawSealText = (txt: string, dy: number, sz: number, col: ReturnType<typeof rgb>) => {
    const w = sansBold.widthOfTextAtSize(txt, sz);
    page.drawText(txt, { x: sealX - w / 2, y: sealY + dy, size: sz, font: sansBold, color: col });
  };
  drawSealText('EDUEXPRESS', 11, 6.4, goldLight);
  drawSealText('OFFICIAL SEAL', 0, 6.1, white);
  drawSealText('VERIFIED B2B', -10, 5.6, goldLight);
  drawSealText('EST. 2018', -19, 5.2, gold);

  // --- Zone 4 (Far Right): Live QR Verification Card ---
  const qrBoxX = 562;
  const qrBoxY = footerBaseY - 18;
  const qrBoxW = 216;
  const qrBoxH = 82;
  page.drawRectangle({
    x: qrBoxX,
    y: qrBoxY,
    width: qrBoxW,
    height: qrBoxH,
    color: white,
    borderColor: gold,
    borderWidth: 0.9,
  });

  const configuredUrl = (input.verifyBaseUrl || process.env.NEXT_PUBLIC_SITE_URL || '').trim();
  const baseUrl = (
    configuredUrl && !/localhost|127\.0\.0\.1/i.test(configuredUrl)
      ? configuredUrl
      : 'https://eduexpressint.com'
  ).replace(/\/+$/, '');
  const verifyUrl = `${baseUrl}/verify/${input.certificateCode}`;
  try {
    const qrDataUrl = await QRCode.toDataURL(verifyUrl, {
      width: 220,
      margin: 1,
      color: { dark: '#0E3758', light: '#FFFFFF' },
    });
    const qrPngBytes = Buffer.from(qrDataUrl.slice('data:image/png;base64,'.length), 'base64');
    const qrImg = await pdfDoc.embedPng(qrPngBytes);
    page.drawImage(qrImg, {
      x: qrBoxX + 7,
      y: qrBoxY + 9,
      width: 64,
      height: 64,
    });
  } catch {
    // Graceful fallback if QR fails
  }

  const metaX = qrBoxX + 78;
  page.drawText('SCAN TO VERIFY LIVE', {
    x: metaX,
    y: qrBoxY + 65,
    size: 6.7,
    font: sansBold,
    color: isRevoked || isExpired ? rose : emerald,
  });
  page.drawText(sanitize(input.certificateCode), {
    x: metaX,
    y: qrBoxY + 51,
    size: 8.2,
    font: sansBold,
    color: navy,
  });
  page.drawText(sanitize(`Issued: ${formatReadableDate(input.validFrom)}`), {
    x: metaX,
    y: qrBoxY + 37,
    size: 7.2,
    font: sansRegular,
    color: ink,
  });
  page.drawText(sanitize(`Valid Until: ${formatReadableDate(input.validUntil)}`), {
    x: metaX,
    y: qrBoxY + 25,
    size: 7.2,
    font: sansBold,
    color: navy,
  });
  page.drawText('eduexpressint.com/verify', {
    x: metaX,
    y: qrBoxY + 11,
    size: 6.7,
    font: sansRegular,
    color: muted,
  });

  // Bottom fine verification notice along inner frame bottom
  drawCentered(
    `Verify authenticity online at ${verifyUrl}  |  Certificate ID: ${input.certificateCode}  |  EduExpress International`,
    44,
    sansRegular,
    6.9,
    muted,
  );

  return pdfDoc.save();
}
