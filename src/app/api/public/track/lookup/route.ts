import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, rateLimitExceeded } from '@/lib/rate-limit';
import prisma from '@/lib/prisma';

export async function GET(request: NextRequest) {
  const rateLimit = await checkRateLimit(request, {
    name: 'public-track-lookup',
    maxRequests: 40,
    windowMs: 15 * 60 * 1000,
    persistent: false,
  });
  if (!rateLimit.allowed) return rateLimitExceeded(rateLimit);

  try {
    const url = new URL(request.url);
    const query = (url.searchParams.get('q') || '').trim();

    if (!query) {
      return NextResponse.json({ error: 'Please enter your tracking token, lead reference, or passport number.' }, { status: 400 });
    }

    // Direct token match (exact)
    let lead = await prisma.lead.findFirst({
      where: { publicToken: query, publicEnabled: true },
      select: { publicToken: true, name: true, country: true },
    });

    // Reference ID match (e.g. LEAD-0448, L-00078)
    if (!lead) {
      lead = await prisma.lead.findFirst({
        where: {
          publicEnabled: true,
          leadRef: { equals: query },
        },
        select: { publicToken: true, name: true, country: true },
      });
    }

    // Passport match
    if (!lead && query.length >= 6) {
      lead = await prisma.lead.findFirst({
        where: {
          publicEnabled: true,
          passport: { equals: query },
        },
        select: { publicToken: true, name: true, country: true },
      });
    }

    // Name match (fallback for exact matches if unique)
    if (!lead && query.length >= 4) {
      lead = await prisma.lead.findFirst({
        where: {
          publicEnabled: true,
          name: { contains: query },
        },
        select: { publicToken: true, name: true, country: true },
      });
    }

    if (!lead || !lead.publicToken) {
      return NextResponse.json(
        { error: 'No active student tracking portal found matching this reference. Please check your tracking link, passport number, or contact your EduExpress counselor.' },
        { status: 404 },
      );
    }

    return NextResponse.json({
      ok: true,
      token: lead.publicToken,
      name: lead.name,
      country: lead.country,
    });
  } catch {
    return NextResponse.json({ error: 'Lookup request failed.' }, { status: 500 });
  }
}
