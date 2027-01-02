import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/b2b-portal/prisma';
import { getSessionUser, isAdminRole } from '@/lib/b2b-portal/auth';

const Schema = z.object({
  status: z.enum(['ACTIVE', 'COMING_SOON']).optional(),
  localPerUsd: z.number().positive().optional(),
  defaultCommercialModel: z.enum(['NET_SERVICE_FEE', 'COMMISSIONABLE', 'HYBRID']).optional(),
  showServiceCharge: z.boolean().optional(),
  showCommission: z.boolean().optional(),
  b2bPricingJson: z.string().max(4000).optional(),
  commercialSummary: z.string().max(500).optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getSessionUser();
  if (!user || !isAdminRole(user.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }
  const { id } = await context.params;
  const parsed = Schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid destination update' }, { status: 400 });
  }

  const destination = await prisma.destination.update({
    where: { id },
    data: parsed.data,
  });

  return NextResponse.json({ ok: true, destination });
}
