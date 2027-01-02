import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/b2b-portal/prisma';
import { getSessionUser, isAdminRole } from '@/lib/b2b-portal/auth';

const Schema = z.object({
  commercialModel: z.enum(['NET_SERVICE_FEE', 'COMMISSIONABLE', 'HYBRID']),
  b2bServiceFeeUsd: z.number().int().min(0).max(10000).nullable().optional(),
  serviceFeeTrigger: z.string().trim().max(120).nullable().optional(),
  b2bCommissionType: z.enum(['FIXED_USD', 'FIXED_EUR', 'PERCENT_TUITION']).nullable().optional(),
  b2bCommissionValue: z.number().min(0).max(10000).nullable().optional(),
  b2bNotes: z.string().max(500).nullable().optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user || !isAdminRole(user.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }
  const { id } = await context.params;
  const parsed = Schema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: 'Invalid commercial settings' }, { status: 400 });

  const program = await prisma.program.update({
    where: { id },
    data: {
      commercialModel: parsed.data.commercialModel,
      b2bServiceFeeUsd: parsed.data.b2bServiceFeeUsd ?? null,
      serviceFeeTrigger: parsed.data.serviceFeeTrigger ?? undefined,
      b2bCommissionType: parsed.data.b2bCommissionType ?? null,
      b2bCommissionValue: parsed.data.b2bCommissionValue ?? null,
      b2bNotes: parsed.data.b2bNotes ?? null,
    },
  });

  // Keep parent university badge in sync if any program is commissionable
  const commissionableCount = await prisma.program.count({
    where: { universityId: program.universityId, commercialModel: 'COMMISSIONABLE', isActive: true },
  });
  await prisma.university.update({
    where: { id: program.universityId },
    data: { commercialModel: commissionableCount > 0 ? 'COMMISSIONABLE' : 'NET_SERVICE_FEE' },
  });

  return NextResponse.json({ ok: true, program });
}
