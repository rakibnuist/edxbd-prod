import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { verifyLiveStaffUser } from '@/lib/auth-user';
import { verifyClearCostToken } from '@/lib/clear-cost-token';
import { toClearCostPdfDocument } from '@/lib/clear-cost-server';
import { buildClearCostPdf } from '@/lib/clear-cost-pdf';
import { checkRateLimit, rateLimitExceeded } from '@/lib/rate-limit';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ sheetCode: string }> },
) {
  const rateLimit = await checkRateLimit(request, {
    name: 'clearcost-official-pdf',
    maxRequests: 60,
    windowMs: 15 * 60 * 1000,
    persistent: false,
  });
  if (!rateLimit.allowed) return rateLimitExceeded(rateLimit);

  try {
    const { sheetCode } = await params;
    const cleanCode = (sheetCode || '').trim().toUpperCase();
    if (!/^CCS-[A-Z0-9-]{4,40}$/.test(cleanCode)) {
      return NextResponse.json({ error: 'Invalid ClearCost Sheet code.' }, { status: 400 });
    }

    const record = await prisma.issuedClearCostSheet.findUnique({
      where: { sheetCode: cleanCode },
      include: { lead: { select: { publicToken: true, publicEnabled: true } } },
    });

    if (!record) {
      return NextResponse.json({ error: 'ClearCost Sheet not found.' }, { status: 404 });
    }

    const url = new URL(request.url);
    const token = (url.searchParams.get('token') || '').trim();
    const track = (url.searchParams.get('track') || '').trim();

    const validHmac = token ? verifyClearCostToken(cleanCode, token) : false;
    const validTrack =
      Boolean(track) &&
      Boolean(record.lead?.publicEnabled) &&
      record.lead?.publicToken === track;
    const staffUser = validHmac || validTrack ? null : await verifyLiveStaffUser(request);

    if (!validHmac && !validTrack && !staffUser) {
      return NextResponse.json(
        { error: 'Unauthorized. Use the signed link from your Student Portal or counselor.' },
        { status: 403 },
      );
    }

    const doc = toClearCostPdfDocument(record);
    const pdfBytes = await buildClearCostPdf(doc);

    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="EduExpress-${cleanCode}.pdf"`,
        'Cache-Control': 'no-store, private',
      },
    });
  } catch (err) {
    console.error('Official ClearCost PDF error:', err);
    return NextResponse.json({ error: 'Could not render ClearCost PDF.' }, { status: 500 });
  }
}
