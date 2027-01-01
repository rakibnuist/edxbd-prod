import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { isAdminRole } from '@/lib/auth';
import { verifyLiveStaffUser } from '@/lib/auth-user';
import { parseUniversityBrochureToBlueprint } from '@/lib/gemini-clear-cost-parser';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, private' };

const parseSchema = z.object({
  brochureText: z.string().min(20).max(20_000),
  universityName: z.string().min(2).max(180),
  country: z.string().min(2).max(80).default('China'),
  degreeLevel: z.string().min(1).max(60).default('Bachelor'),
});

export async function POST(request: NextRequest) {
  const actor = await verifyLiveStaffUser(request);
  if (!actor || !isAdminRole(actor.role)) {
    return NextResponse.json(
      { message: 'Forbidden - Administrator role required.' },
      { status: 403, headers: NO_STORE_HEADERS },
    );
  }

  try {
    const raw = await request.json();
    const parsed = parseSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Please paste at least 20 characters of official brochure / fee notice text.' },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }

    const extracted = await parseUniversityBrochureToBlueprint(parsed.data);
    return NextResponse.json({ extracted }, { headers: NO_STORE_HEADERS });
  } catch (err) {
    console.error('Parse ClearCost brochure error:', err);
    return NextResponse.json(
      { error: 'Failed to parse brochure text.' },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
