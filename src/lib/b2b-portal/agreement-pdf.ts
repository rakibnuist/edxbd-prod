import crypto from 'node:crypto';
import { PDFDocument, rgb, StandardFonts, type PDFFont } from 'pdf-lib';
import { B2B_WHATSAPP_DISPLAY } from './constants';

export interface SignedAgreementPdfInput {
  agreementNo: string;
  version: string;
  legalName: string;
  ownerName: string;
  contactName: string;
  address: string;
  recruitmentCountries: string;
  territorialScope?: string | null;
  annualGoal?: number | null;
  tradeLicenseNumber?: string | null;
  bankSnapshot: string;
  serviceTrack?: string | null;
  signedByName?: string | null;
  signatoryTitle?: string | null;
  signatureDataUrl?: string | null;
  signedAt?: Date | string | null;
  signedIp?: string | null;
  status: string;
  approvedByName?: string | null;
  approvedAt?: Date | string | null;
}

export const MOU_LEGAL_CLAUSES: ReadonlyArray<{ title: string; body: string }> = [
  {
    title: '1. Scope of Academic Cooperation & Exclusions',
    body: 'This Memorandum of Understanding ("Agreement") governs higher-education student counseling, eligibility auditing, university application filing, scholarship guidance, and student visa readiness coordination between EduExpress International ("EduExpress") and the undersigned Partner Agency ("Partner"). Cooperation is strictly restricted to legitimate academic programs (Language, Foundation, Diploma, Bachelor, Master, PhD, and MBBS). Neither party shall solicit, represent, or process job visas, work permits, tourist visas, or employment placement under this Agreement.',
  },
  {
    title: '2. Strict Non-Poaching & Exclusive Student Attribution',
    body: 'Every student file registered under the Partner’s agency code remains exclusively attributed to the Partner for the duration of the intake cycle. EduExpress covenants not to independently market to, solicit, bypass, or reassign Partner-submitted students without prior written consent from the Partner’s designated director.',
  },
  {
    title: '3. Dual-Track Commercial Terms & ClearCost™ Fee Separation',
    body: 'Commercial settlements follow the written schedule applicable to each destination and program track: (a) China Wholesale Net-Fee Processing Track — official university fees paid transparently in CNY plus agreed wholesale B2B desk processing charges; and (b) Malaysia & Multi-Destination Commissionable Track — documented per-enrollment commission payable upon verified university enrollment and full tuition settlement. Both parties agree to keep official university, EMGS, embassy, medical, and third-party receipts strictly separate from agency consultancy fees.',
  },
  {
    title: '4. 24–48 Hour Pre-Audit, Portal Tracking & Document Integrity',
    body: 'EduExpress commits to auditing complete student dossiers within 24–48 business hours and sharing dated university submission confirmations, offer letters, and JW201/JW202 or EMGS eVAL updates via the EduExpress B2B Partner Portal (eduexpressint.com/portal). The Partner warrants that all transcripts, diplomas, passports, and financial documents submitted are genuine and unedited.',
  },
  {
    title: '5. Confidentiality & Data Protection',
    body: 'Passports, academic records, bank solvency statements, and personal student data shared by the Partner are restricted strictly to authorized admissions officers for application and visa compliance purposes and shall never be published in marketing material without explicit written student and partner consent.',
  },
  {
    title: '6. Honest Outcome Boundaries & Electronic Execution',
    body: 'Both parties acknowledge that final admission, scholarship award, and visa issuance decisions rest solely with the respective universities, scholarship committees, and official embassy authorities; neither party shall promise guaranteed visas or guaranteed scholarships. Electronic signatures executed through eduexpressint.com (including handwritten canvas signatures, typed legal names, timestamps, and audit metadata) constitute valid, binding execution of this Agreement.',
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
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[–—]/g, '-')
    .replace(/·/g, '|')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function wrapText(text: string, font: PDFFont, fontSize: number, maxWidth: number): string[] {
  const clean = sanitizePdfText(text);
  const words = clean.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
      line = candidate;
    } else {
      if (line) lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export async function buildSignedAgreementPdf(input: SignedAgreementPdfInput): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(`EduExpress B2B Partner Agreement ${input.agreementNo}`);
  pdfDoc.setAuthor('EduExpress International');
  pdfDoc.setSubject('B2B Partner Cooperation & Non-Poaching Memorandum of Understanding');

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontItalic = await pdfDoc.embedFont(StandardFonts.HelveticaOblique);

  const petrolDark = rgb(0.03, 0.11, 0.18);
  const petrolMid = rgb(0.07, 0.26, 0.42);
  const emerald = rgb(0.04, 0.48, 0.33);
  const lime = rgb(0.62, 0.91, 0.44);
  const ink = rgb(0.08, 0.13, 0.18);
  const muted = rgb(0.36, 0.43, 0.5);
  const bgSoft = rgb(0.96, 0.98, 0.99);
  const border = rgb(0.84, 0.88, 0.92);
  const white = rgb(1, 1, 1);

  const pageWidth = 595.28;
  const pageHeight = 841.89;
  const margin = 42;
  const contentWidth = pageWidth - margin * 2;

  const page1 = pdfDoc.addPage([pageWidth, pageHeight]);

  // Header Banner
  page1.drawRectangle({
    x: 0,
    y: pageHeight - 102,
    width: pageWidth,
    height: 102,
    color: petrolDark,
  });

  page1.drawText('EDUEXPRESS INTERNATIONAL', {
    x: margin,
    y: pageHeight - 38,
    size: 18,
    font: fontBold,
    color: white,
  });

  page1.drawText('B2B PARTNER COOPERATION & NON-POACHING AGREEMENT (MOU)', {
    x: margin,
    y: pageHeight - 58,
    size: 9.5,
    font: fontBold,
    color: lime,
  });

  page1.drawText(
    sanitizePdfText(
      `Agreement Ref: ${input.agreementNo}  |  Version ${input.version || '2027.1'}  |  Status: ${input.status}  |  eduexpressint.com`,
    ),
    {
      x: margin,
      y: pageHeight - 78,
      size: 8.5,
      font: fontRegular,
      color: rgb(0.82, 0.9, 0.96),
    },
  );

  let y = pageHeight - 126;

  // Parties Schedule Box
  const scheduleRows: Array<[string, string]> = [
    ['Partner Legal Name', input.legalName],
    ['Owner / Director', input.ownerName],
    ['Primary Contact', input.contactName],
    ['Trade License / Reg.', input.tradeLicenseNumber || 'Submitted during vetting'],
    ['Registered Address', input.address],
    ['Target Markets / Scope', `${input.recruitmentCountries}${input.territorialScope ? ` (${input.territorialScope})` : ''}`],
    ['Annual Target & Track', `${input.annualGoal ? `${input.annualGoal} students/yr` : 'Flexible'} | ${input.serviceTrack || 'Multi-Destination B2B Desk'}`],
    ['Payout / Bank Snapshot', input.bankSnapshot || 'To be confirmed in Partner Portal before first commission claim'],
  ];

  const boxHeight = 24 + scheduleRows.length * 17 + 10;
  page1.drawRectangle({
    x: margin,
    y: y - boxHeight,
    width: contentWidth,
    height: boxHeight,
    color: bgSoft,
    borderColor: border,
    borderWidth: 1,
  });

  page1.drawText('SCHEDULE A — AUTHORIZED PARTNER AGENCY DETAILS', {
    x: margin + 12,
    y: y - 16,
    size: 8.5,
    font: fontBold,
    color: petrolMid,
  });

  let rowY = y - 34;
  for (const [label, value] of scheduleRows) {
    page1.drawText(sanitizePdfText(label + ':'), {
      x: margin + 12,
      y: rowY,
      size: 8,
      font: fontBold,
      color: muted,
    });
    const valLines = wrapText(value, fontRegular, 8, contentWidth - 150);
    page1.drawText(valLines[0] || '-', {
      x: margin + 135,
      y: rowY,
      size: 8,
      font: fontRegular,
      color: ink,
    });
    rowY -= 17;
  }

  y -= boxHeight + 18;

  page1.drawText('BINDING TERMS & COVENANTS', {
    x: margin,
    y,
    size: 10,
    font: fontBold,
    color: petrolDark,
  });
  y -= 16;

  let currentPage = page1;

  for (const clause of MOU_LEGAL_CLAUSES) {
    const bodyLines = wrapText(clause.body, fontRegular, 8.3, contentWidth);
    const needed = 16 + bodyLines.length * 11.5 + 10;
    if (y - needed < 80) {
      currentPage = pdfDoc.addPage([pageWidth, pageHeight]);
      y = pageHeight - 54;
    }

    currentPage.drawText(sanitizePdfText(clause.title), {
      x: margin,
      y,
      size: 8.8,
      font: fontBold,
      color: petrolMid,
    });
    y -= 13;

    for (const line of bodyLines) {
      currentPage.drawText(line, {
        x: margin,
        y,
        size: 8.3,
        font: fontRegular,
        color: ink,
      });
      y -= 11.5;
    }
    y -= 8;
  }

  // Ensure Signature Block fits cleanly
  if (y < 235) {
    currentPage = pdfDoc.addPage([pageWidth, pageHeight]);
    y = pageHeight - 60;
  }

  y -= 6;
  currentPage.drawText('ELECTRONIC EXECUTION & AUDIT RECORD', {
    x: margin,
    y,
    size: 10,
    font: fontBold,
    color: petrolDark,
  });
  y -= 14;

  const sigBoxHeight = 148;
  const colW = (contentWidth - 14) / 2;

  // Left box: Partner Signatory
  currentPage.drawRectangle({
    x: margin,
    y: y - sigBoxHeight,
    width: colW,
    height: sigBoxHeight,
    color: white,
    borderColor: border,
    borderWidth: 1,
  });

  currentPage.drawText('FOR & ON BEHALF OF PARTNER AGENCY', {
    x: margin + 10,
    y: y - 16,
    size: 7.5,
    font: fontBold,
    color: petrolMid,
  });

  // Embed drawn PNG signature if provided
  let drewImage = false;
  if (input.signatureDataUrl && input.signatureDataUrl.startsWith('data:image/png;base64,')) {
    try {
      const b64 = input.signatureDataUrl.slice('data:image/png;base64,'.length);
      const pngBytes = Buffer.from(b64, 'base64');
      if (pngBytes.length > 0 && pngBytes.length < 300_000) {
        const pngImage = await pdfDoc.embedPng(pngBytes);
        const dims = pngImage.scaleToFit(colW - 24, 52);
        currentPage.drawImage(pngImage, {
          x: margin + 12,
          y: y - 78,
          width: dims.width,
          height: dims.height,
        });
        drewImage = true;
      }
    } catch {
      // Fallback to italic signature rendering below
    }
  }

  if (!drewImage) {
    currentPage.drawText(sanitizePdfText(input.signedByName || input.ownerName), {
      x: margin + 12,
      y: y - 58,
      size: 15,
      font: fontItalic,
      color: petrolDark,
    });
  }

  currentPage.drawLine({
    start: { x: margin + 10, y: y - 84 },
    end: { x: margin + colW - 10, y: y - 84 },
    thickness: 0.75,
    color: border,
  });

  const signedDateStr = input.signedAt
    ? new Date(input.signedAt).toISOString().replace('T', ' ').slice(0, 19) + ' UTC'
    : 'Not yet signed';

  currentPage.drawText(sanitizePdfText(`Signatory: ${input.signedByName || input.ownerName}`), {
    x: margin + 10,
    y: y - 98,
    size: 8,
    font: fontBold,
    color: ink,
  });
  currentPage.drawText(sanitizePdfText(`Title: ${input.signatoryTitle || 'Authorized Director / Signatory'}`), {
    x: margin + 10,
    y: y - 111,
    size: 7.5,
    font: fontRegular,
    color: muted,
  });
  currentPage.drawText(sanitizePdfText(`Signed At: ${signedDateStr}`), {
    x: margin + 10,
    y: y - 124,
    size: 7.3,
    font: fontRegular,
    color: emerald,
  });
  currentPage.drawText(sanitizePdfText(`Audit IP: ${input.signedIp || 'Recorded on server'}`), {
    x: margin + 10,
    y: y - 137,
    size: 7,
    font: fontRegular,
    color: muted,
  });

  // Right box: EduExpress HQ Counter-Signature
  const rightX = margin + colW + 14;
  currentPage.drawRectangle({
    x: rightX,
    y: y - sigBoxHeight,
    width: colW,
    height: sigBoxHeight,
    color: bgSoft,
    borderColor: border,
    borderWidth: 1,
  });

  currentPage.drawText('FOR & ON BEHALF OF EDUEXPRESS INTERNATIONAL', {
    x: rightX + 10,
    y: y - 16,
    size: 7.5,
    font: fontBold,
    color: petrolMid,
  });

  if (input.status === 'APPROVED') {
    currentPage.drawText('Abdullah Al Rakib', {
      x: rightX + 12,
      y: y - 58,
      size: 15,
      font: fontItalic,
      color: petrolDark,
    });
  } else {
    currentPage.drawText('Pending HQ Verification & Countersignature', {
      x: rightX + 10,
      y: y - 56,
      size: 8.5,
      font: fontItalic,
      color: muted,
    });
  }

  currentPage.drawLine({
    start: { x: rightX + 10, y: y - 84 },
    end: { x: rightX + colW - 10, y: y - 84 },
    thickness: 0.75,
    color: border,
  });

  currentPage.drawText('Abdullah Al Rakib', {
    x: rightX + 10,
    y: y - 98,
    size: 8,
    font: fontBold,
    color: ink,
  });
  currentPage.drawText('Founder & CEO, EduExpress International', {
    x: rightX + 10,
    y: y - 111,
    size: 7.5,
    font: fontRegular,
    color: muted,
  });
  currentPage.drawText(
    sanitizePdfText(
      input.approvedAt
        ? `Approved: ${new Date(input.approvedAt).toISOString().slice(0, 10)} (${input.approvedByName || 'HQ'})`
        : 'B2B Desk Review SLA: 1-2 Working Days',
    ),
    {
      x: rightX + 10,
      y: y - 124,
      size: 7.3,
      font: fontRegular,
      color: input.status === 'APPROVED' ? emerald : muted,
    },
  );
  currentPage.drawText(sanitizePdfText(`B2B WhatsApp: ${B2B_WHATSAPP_DISPLAY} | info@eduexpressint.com`), {
    x: rightX + 10,
    y: y - 137,
    size: 7,
    font: fontRegular,
    color: muted,
  });

  // Footer
  const pages = pdfDoc.getPages();
  pages.forEach((p, idx) => {
    p.drawText(
      sanitizePdfText(
        `EduExpress International | Evergreen Latif, House 12/1, Road 4/A, Dhanmondi, Dhaka 1209 | B2B WhatsApp ${B2B_WHATSAPP_DISPLAY} | Page ${idx + 1} of ${pages.length}`,
      ),
      {
        x: margin,
        y: 22,
        size: 7,
        font: fontRegular,
        color: muted,
      },
    );
  });

  return pdfDoc.save();
}
