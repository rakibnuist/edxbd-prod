import { PDFDocument, rgb, StandardFonts, type PDFFont } from 'pdf-lib';

function wrapText(text: string, font: PDFFont, fontSize: number, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let currentLine = '';

  for (const word of words) {
    const testLine = currentLine ? `${currentLine} ${word}` : word;
    const width = font.widthOfTextAtSize(testLine, fontSize);
    if (width <= maxWidth) {
      currentLine = testLine;
    } else {
      if (currentLine) lines.push(currentLine);
      currentLine = word;
    }
  }
  if (currentLine) lines.push(currentLine);
  return lines;
}

export interface PartnerProcessPackData {
  generatedDate?: string;
  contactEmail?: string;
  contactPhone?: string;
  officeAddress?: string;
}

/**
 * Builds the downloadable "Partner Process Pack" PDF.
 * Commercial wholesale fee schedules & commission splits are kept strictly confidential
 * inside the authenticated Partner Portal (Live Schedule A) — never leaked publicly.
 */
export async function buildPartnerProcessPackPdf(data: PartnerProcessPackData = {}): Promise<Uint8Array> {
  void data;
  const pdfDoc = await PDFDocument.create();

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const petrolDark = rgb(0.04, 0.15, 0.24); // #0a2540
  const petrolHeading = rgb(0.06, 0.23, 0.36); // #0f3a5c
  const limeAccent = rgb(0.76, 0.95, 0.35); // #C2F159
  const textDark = rgb(0.12, 0.17, 0.21);
  const textMuted = rgb(0.38, 0.44, 0.48);
  const cardBg = rgb(0.96, 0.98, 0.99);
  const cardBorder = rgb(0.85, 0.89, 0.93);
  const white = rgb(1, 1, 1);
  const accentNavy = rgb(0.09, 0.31, 0.48);

  const pageWidth = 595.28;
  const pageHeight = 841.89;
  const margin = 40;
  const contentWidth = pageWidth - margin * 2;

  const page = pdfDoc.addPage([pageWidth, pageHeight]);

  // Top header banner
  page.drawRectangle({
    x: 0,
    y: pageHeight - 110,
    width: pageWidth,
    height: 110,
    color: petrolDark,
  });

  page.drawText('EduExpress International', {
    x: margin,
    y: pageHeight - 42,
    size: 20,
    font: fontBold,
    color: white,
  });

  page.drawText('B2B AGENCY PARTNERSHIP PROCESS PACK · 2027 EDITION', {
    x: margin,
    y: pageHeight - 62,
    size: 9,
    font: fontBold,
    color: limeAccent,
  });

  page.drawText('Partner Governance, Non-Poaching Safeguards & Portal Onboarding SOP', {
    x: margin,
    y: pageHeight - 82,
    size: 10,
    font: fontRegular,
    color: rgb(0.85, 0.9, 0.94),
  });

  let cursorY = pageHeight - 140;

  // Overview box
  page.drawRectangle({
    x: margin,
    y: cursorY - 62,
    width: contentWidth,
    height: 62,
    color: cardBg,
    borderColor: cardBorder,
    borderWidth: 1,
  });

  page.drawText('PROGRAM OVERVIEW & COMMERCIAL PRIVACY POLICY', {
    x: margin + 14,
    y: cursorY - 18,
    size: 9,
    font: fontBold,
    color: petrolHeading,
  });

  const introText =
    'EduExpress International partners with vetted education agencies and partner desks across our 5 active B2B launch markets: China, Malaysia, Cyprus, North Cyprus, and Greece. To protect agency margins, wholesale net-fee tracks and partner commission schedules ($800 - $1,800 USD/student) are issued confidentially inside your approved Partner Portal (Live Schedule A) and bilateral MOU — never published on public B2C pages.';
  const introLines = wrapText(introText, fontRegular, 8.5, contentWidth - 28);
  let introY = cursorY - 32;
  for (const line of introLines) {
    page.drawText(line, { x: margin + 14, y: introY, size: 8.5, font: fontRegular, color: textDark });
    introY -= 11.5;
  }

  cursorY -= 84;

  // Active B2B Desk Coverage
  page.drawText('1. ACTIVE B2B PROCESSING DESKS & COMMERCIAL MODELS', {
    x: margin,
    y: cursorY,
    size: 11,
    font: fontBold,
    color: petrolHeading,
  });
  cursorY -= 16;

  const desks = [
    {
      tag: 'FLAGSHIP',
      title: 'China Admissions & JW201/JW202 Desk',
      badge: 'Net Wholesale BDT',
      desc: 'CSC, provincial, and university tracks across 100+ Chinese institutions. Wholesale JW202 & Full Packages issued in Live Schedule A.',
    },
    {
      tag: 'COMMISSION',
      title: 'Malaysia, Cyprus & North Cyprus Commission Desk',
      badge: '$800-$1,800 USD',
      desc: 'Direct university, EMGS/eVAL, CYQAA EU & YÖDAK scholarship tracks with $800 - $1,800 USD/student partner commissions inside your Portal.',
    },
    {
      tag: 'COMMISSION',
      title: 'Greece Schengen Admissions & Type-D Visa Desk',
      badge: '$800-$1,800 USD',
      desc: 'English-taught Greek universities & Schengen Type-D visa guidance with $800 - $1,800 USD/student partner commissions inside your Portal.',
    },
    {
      tag: 'VERIFIED',
      title: 'Online E-Sign MOU & QR Certificate of Agentship',
      badge: 'Included Free',
      desc: 'Zero agency onboarding charge. Approved partners sign digitally inside /portal and receive a publicly verifiable QR certificate.',
    },
  ];

  for (const desk of desks) {
    page.drawRectangle({
      x: margin,
      y: cursorY - 46,
      width: contentWidth,
      height: 46,
      color: white,
      borderColor: cardBorder,
      borderWidth: 1,
    });

    page.drawRectangle({
      x: margin + 10,
      y: cursorY - 33,
      width: 64,
      height: 18,
      color: desk.tag === 'FLAGSHIP' ? petrolDark : cardBg,
    });
    page.drawText(desk.tag, {
      x: margin + 14,
      y: cursorY - 27,
      size: 7.5,
      font: fontBold,
      color: desk.tag === 'FLAGSHIP' ? limeAccent : petrolHeading,
    });

    page.drawText(desk.title, {
      x: margin + 82,
      y: cursorY - 22,
      size: 9.5,
      font: fontBold,
      color: petrolHeading,
    });

    page.drawText(desk.badge, {
      x: margin + contentWidth - 102,
      y: cursorY - 22,
      size: 8.5,
      font: fontBold,
      color: accentNavy,
    });

    const descLines = wrapText(desk.desc, fontRegular, 7.8, contentWidth - 94);
    let dy = cursorY - 35;
    for (const dl of descLines.slice(0, 2)) {
      page.drawText(dl, { x: margin + 82, y: dy, size: 7.8, font: fontRegular, color: textMuted });
      dy -= 9.5;
    }

    cursorY -= 52;
  }

  cursorY -= 10;

  // Safeguards & Non-Poaching
  page.drawText('2. WRITTEN NON-POACHING & STUDENT FILE SAFEGUARDS', {
    x: margin,
    y: cursorY,
    size: 11,
    font: fontBold,
    color: petrolHeading,
  });
  cursorY -= 16;

  const safeguards = [
    {
      title: 'Strict File Attribution:',
      body: 'Every submitted applicant remains attributed exclusively to your partner agency code. EduExpress never contacts or solicits your student directly without written partner permission.',
    },
    {
      title: 'Itemised Third-Party Expenses:',
      body: 'University application fees, tuition deposits, embassy visa fees, medical tests, and courier charges are separated transparently on every ClearCost sheet.',
    },
    {
      title: 'Master MOU + Live Schedule A:',
      body: 'Legal clauses and non-poaching protections stay fixed in your signed Master MOU while country-specific commercial terms remain live and downloadable inside portal.eduexpressint.com.',
    },
  ];

  for (const s of safeguards) {
    page.drawText(`• ${s.title}`, { x: margin + 6, y: cursorY, size: 8.5, font: fontBold, color: petrolHeading });
    const sLines = wrapText(s.body, fontRegular, 8.5, contentWidth - 24);
    cursorY -= 12;
    for (const line of sLines) {
      page.drawText(line, { x: margin + 16, y: cursorY, size: 8.5, font: fontRegular, color: textDark });
      cursorY -= 12;
    }
    cursorY -= 4;
  }

  cursorY -= 8;

  // Onboarding Timeline
  page.drawText('3. ONBOARDING & PROCESSING WORKFLOW', {
    x: margin,
    y: cursorY,
    size: 11,
    font: fontBold,
    color: petrolHeading,
  });
  cursorY -= 16;

  const stepsList = [
    'Step 1 (Partner Application): Complete the B2B onboarding form at eduexpressint.com/b2b. HQ reviews agency credentials within 1-2 working days.',
    'Step 2 (Portal Approval & Online MOU): Once approved, HQ activates your portal.eduexpressint.com/login credentials, unlocks Live Schedule A rates, and dispatches your digital MOU.',
    'Step 3 (File Submission & Tracking): Submit student dossiers inside the portal for 24-48h audits, dated university submission proofs, JW201/JW202 or EMGS eVAL milestones, and written settlements.',
  ];

  for (const step of stepsList) {
    const lines = wrapText(step, fontRegular, 8.5, contentWidth - 12);
    for (const line of lines) {
      page.drawText(line, { x: margin + 6, y: cursorY, size: 8.5, font: fontRegular, color: textDark });
      cursorY -= 12;
    }
    cursorY -= 3;
  }

  // Footer banner
  page.drawRectangle({
    x: margin,
    y: 35,
    width: contentWidth,
    height: 48,
    color: cardBg,
    borderColor: cardBorder,
    borderWidth: 1,
  });

  page.drawText('EduExpress International B2B Desk · Evergreen Latif, House 12/1, Road 4/A, Dhanmondi, Dhaka 1209', {
    x: margin + 12,
    y: 65,
    size: 7.5,
    font: fontBold,
    color: petrolHeading,
  });

  page.drawText('B2B Desk: eduexpressint.com/b2b | Partner Login: portal.eduexpressint.com/login | Dhaka: +880 1983-333566', {
    x: margin + 12,
    y: 48,
    size: 7.5,
    font: fontRegular,
    color: textMuted,
  });

  return await pdfDoc.save();
}
