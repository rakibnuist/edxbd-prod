import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/b2b-portal/prisma';
import { getSessionUser } from '@/lib/b2b-portal/auth';

const PayoutSchema = z.object({
  payoutMethod: z.enum(['SEPA', 'SWIFT', 'WISE']),
  bankAccountName: z.string().trim().min(2).max(160),
  bankAccountNumber: z.string().trim().min(4).max(80),
  bankName: z.string().trim().min(2).max(120),
  bankBranch: z.string().trim().max(120).optional(),
  bankAddress: z.string().trim().max(240).optional(),
  swiftCode: z.string().trim().min(4).max(40),
  ibanOrIfsc: z.string().trim().max(60).optional(),
  beneficiaryAddress: z.string().trim().max(240).optional(),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!user.agencyId) return NextResponse.json({ agency: null });

  const agency = await prisma.agency.findUnique({
    where: { id: user.agencyId },
    select: {
      payoutMethod: true,
      bankAccountName: true,
      bankAccountNumber: true,
      bankName: true,
      bankBranch: true,
      bankAddress: true,
      swiftCode: true,
      ibanOrIfsc: true,
      beneficiaryAddress: true,
    },
  });
  return NextResponse.json({ agency });
}

export async function PATCH(request: NextRequest) {
  const user = await getSessionUser();
  if (!user || !user.agencyId) {
    return NextResponse.json({ error: 'Agency profile required' }, { status: 403 });
  }
  if (user.role === 'AGENCY_COUNSELOR') {
    return NextResponse.json({ error: 'Only Agency Admins can edit bank details' }, { status: 403 });
  }

  const parsed = PayoutSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid banking details' },
      { status: 400 }
    );
  }

  const agency = await prisma.agency.update({
    where: { id: user.agencyId },
    data: parsed.data,
  });

  return NextResponse.json({ ok: true, agency });
}
