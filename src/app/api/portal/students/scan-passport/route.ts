import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/b2b-portal/auth';

const ISO3_TO_COUNTRY: Record<string, string> = {
  BGD: 'Bangladesh',
  PAK: 'Pakistan',
  IND: 'India',
  NGA: 'Nigeria',
  KEN: 'Kenya',
  GHA: 'Ghana',
  EGY: 'Egypt',
  MAR: 'Morocco',
  IDN: 'Indonesia',
  MYS: 'Malaysia',
  THA: 'Thailand',
  VNM: 'Vietnam',
  KAZ: 'Kazakhstan',
  UZB: 'Uzbekistan',
  RUS: 'Russia',
  TUR: 'Turkey',
  GBR: 'United Kingdom',
  USA: 'United States',
  DEU: 'Germany',
  FRA: 'France',
  ITA: 'Italy',
  ESP: 'Spain',
  NPL: 'Nepal',
  LKA: 'Sri Lanka',
  ETH: 'Ethiopia',
  ZAF: 'South Africa',
  SAU: 'Saudi Arabia',
  ARE: 'United Arab Emirates',
};

function parseMrzDate(yymmdd: string, isExpiry = false): string {
  if (!/^\d{6}$/.test(yymmdd)) return '';
  const yy = Number(yymmdd.slice(0, 2));
  const mm = yymmdd.slice(2, 4);
  const dd = yymmdd.slice(4, 6);
  const century = isExpiry ? 2000 : yy > 30 ? 1900 : 2000;
  return `${century + yy}-${mm}-${dd}`;
}

function parseMrzText(raw: string) {
  const lines = raw
    .toUpperCase()
    .split(/[\r\n]+/)
    .map((l) => l.replace(/\s+/g, '').trim())
    .filter((l) => l.length >= 30);

  const l1 = lines.find((l) => l.startsWith('P<') || l.startsWith('PM') || l.startsWith('PO'));
  const l2 = lines.find((l) => l !== l1 && /^[A-Z0-9<]{28,44}$/.test(l) && /\d{6}/.test(l));
  if (!l1 && !l2) return null;

  let firstName = '';
  let lastName = '';
  if (l1) {
    const nameBlock = l1.slice(5);
    const [surRaw = '', givenRaw = ''] = nameBlock.split('<<');
    lastName = surRaw.replace(/<+/g, ' ').trim();
    firstName = givenRaw.replace(/<+/g, ' ').trim();
  }

  let passportNumber = '';
  let nationality = '';
  let dateOfBirth = '';
  let gender = '';
  let passportExpiry = '';

  if (l2 && l2.length >= 28) {
    passportNumber = l2.slice(0, 9).replace(/</g, '').trim();
    const natCode = l2.slice(10, 13).replace(/</g, '');
    nationality = ISO3_TO_COUNTRY[natCode] || natCode;
    dateOfBirth = parseMrzDate(l2.slice(13, 19), false);
    const sex = l2.slice(20, 21);
    gender = sex === 'M' ? 'Male' : sex === 'F' ? 'Female' : '';
    passportExpiry = parseMrzDate(l2.slice(21, 27), true);
  }

  const titleCase = (s: string) =>
    s
      .toLowerCase()
      .replace(/\b\w/g, (c) => c.toUpperCase())
      .trim();

  return {
    firstName: titleCase(firstName),
    lastName: titleCase(lastName),
    passportNumber,
    nationality,
    dateOfBirth,
    gender,
    passportExpiry,
  };
}

export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const contentType = request.headers.get('content-type') || '';

    // Support MRZ paste mode (instant offline parsing)
    if (contentType.includes('application/json')) {
      const body = await request.json();
      const mrz = String(body.mrzText || '').trim();
      const parsed = parseMrzText(mrz);
      if (!parsed) {
        return NextResponse.json(
          { error: 'Could not read passport MRZ lines. Paste the two bottom lines starting with P<.' },
          { status: 400 }
        );
      }
      return NextResponse.json({ ok: true, method: 'mrz', fields: parsed });
    }

    // Multipart image/PDF passport upload
    const formData = await request.formData();
    const file = formData.get('file');
    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: 'Please select a passport photo or PDF.' }, { status: 400 });
    }

    if (file.size > 8 * 1024 * 1024) {
      return NextResponse.json({ error: 'File must be under 8 MB.' }, { status: 400 });
    }

    const mimeType = file.type || 'image/jpeg';
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (!allowed.includes(mimeType)) {
      return NextResponse.json(
        { error: 'Upload a JPG, PNG, WebP photo or PDF of the passport biodata page.' },
        { status: 400 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '';
    if (!apiKey) {
      return NextResponse.json({
        ok: true,
        method: 'manual_fallback',
        fileName: file.name,
        message:
          'Passport file attached. Add GEMINI_API_KEY to .env for automatic AI photo extraction, or paste the 2-line MRZ code below to auto-fill instantly.',
        fields: null,
      });
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    const base64 = bytes.toString('base64');

    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  inlineData: {
                    mimeType,
                    data: base64,
                  },
                },
                {
                  text: 'Extract passport biodata from this passport photo page. Return strict JSON only with keys: firstName, lastName, passportNumber, passportExpiry (YYYY-MM-DD), dateOfBirth (YYYY-MM-DD), gender ("Male" or "Female" or ""), nationality (full English country name, e.g. "Bangladesh", "Nigeria", "Pakistan"). Leave unreadable fields as empty strings.',
                },
              ],
            },
          ],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0,
          },
        }),
      }
    );

    if (!geminiRes.ok) {
      return NextResponse.json({
        ok: true,
        method: 'manual_fallback',
        fileName: file.name,
        message: 'Passport file attached — please verify or complete the student fields below.',
        fields: null,
      });
    }

    const data = await geminiRes.json();
    const rawText: string =
      data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
    let parsed: Record<string, string> = {};
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = {};
    }

    return NextResponse.json({
      ok: true,
      method: 'gemini_ocr',
      fileName: file.name,
      message: 'Passport biodata extracted — please verify all fields before saving.',
      fields: {
        firstName: String(parsed.firstName || '').trim(),
        lastName: String(parsed.lastName || '').trim(),
        passportNumber: String(parsed.passportNumber || '').trim(),
        passportExpiry: String(parsed.passportExpiry || '').trim(),
        dateOfBirth: String(parsed.dateOfBirth || '').trim(),
        gender: String(parsed.gender || '').trim(),
        nationality: String(parsed.nationality || '').trim(),
      },
    });
  } catch (err) {
    console.error('Passport scan error:', err);
    return NextResponse.json({ error: 'Unable to scan passport right now.' }, { status: 500 });
  }
}
