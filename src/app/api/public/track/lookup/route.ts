import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, rateLimitExceeded } from '@/lib/rate-limit';
import prisma from '@/lib/prisma';

const DIRECT_TOKEN_REGEX = /^[a-zA-Z0-9_-]{16,80}$/;

function digitsOnly(value: string | null | undefined): string {
  return String(value ?? '').replace(/\D/g, '');
}

function matchesSecondFactor(
  lead: { phone: string | null; email: string | null },
  verify: string,
): boolean {
  const cleanVerify = verify.trim();
  if (!cleanVerify) return false;

  // Allow exact registered email match (case-insensitive)
  if (cleanVerify.includes('@') && lead.email) {
    return lead.email.trim().toLowerCase() === cleanVerify.toLowerCase();
  }

  // Otherwise require last 4+ digits of registered phone number
  const verifyDigits = digitsOnly(cleanVerify);
  const phoneDigits = digitsOnly(lead.phone);
  if (verifyDigits.length >= 4 && phoneDigits.length >= 4) {
    return phoneDigits.endsWith(verifyDigits.slice(-4));
  }

  return false;
}

export async function GET(request: NextRequest) {
  const rateLimit = await checkRateLimit(request, {
    name: 'public-track-lookup',
    maxRequests: 15,
    windowMs: 15 * 60 * 1000,
    persistent: false,
  });
  if (!rateLimit.allowed) return rateLimitExceeded(rateLimit);

  try {
    const url = new URL(request.url);
    const query = (url.searchParams.get('q') || '').trim();
    const verify = (url.searchParams.get('verify') || '').trim();

    if (!query || query.length < 4) {
      return NextResponse.json(
        { error: 'Please enter your tracking token, reference ID, or passport number.' },
        { status: 400 },
      );
    }

    // 1. Direct high-entropy token match (exact) — no second factor required
    if (DIRECT_TOKEN_REGEX.test(query)) {
      const tokenLead = await prisma.lead.findFirst({
        where: { publicToken: query, publicEnabled: true },
        select: { publicToken: true },
      });

      if (tokenLead?.publicToken) {
        return NextResponse.json(
          { ok: true, token: tokenLead.publicToken },
          { headers: { 'Cache-Control': 'no-store' } },
        );
      }
    }

    // 2. Reference ID or Passport lookup ALWAYS requires a second verification factor
    // (last 4 digits of registered phone number or exact registered email) so third parties
    // cannot enumerate sequential LEAD-XXXX codes or partial names.
    if (!verify) {
      return NextResponse.json(
        {
          needsVerification: true,
          error:
            'For student privacy, please also enter the last 4 digits of your registered phone number (or registered email) alongside your Reference ID or Passport Number.',
        },
        { status: 400, headers: { 'Cache-Control': 'no-store' } },
      );
    }

    // Reference ID match (exact, e.g. LEAD-0448)
    let lead = await prisma.lead.findFirst({
      where: {
        publicEnabled: true,
        leadRef: { equals: query },
      },
      select: { publicToken: true, phone: true, email: true },
    });

    // Passport match (exact, minimum 6 characters)
    if (!lead && query.length >= 6) {
      lead = await prisma.lead.findFirst({
        where: {
          publicEnabled: true,
          passport: { equals: query },
        },
        select: { publicToken: true, phone: true, email: true },
      });
    }

    if (!lead || !lead.publicToken || !matchesSecondFactor(lead, verify)) {
      return NextResponse.json(
        {
          error:
            'No active student tracking portal matched those details. Check your Reference ID/Passport and last 4 phone digits, or contact your EduExpress counselor.',
        },
        { status: 404, headers: { 'Cache-Control': 'no-store' } },
      );
    }

    return NextResponse.json(
      { ok: true, token: lead.publicToken },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch {
    return NextResponse.json({ error: 'Lookup request failed.' }, { status: 500 });
  }
}
