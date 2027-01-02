import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { isAdminRole } from '@/lib/auth';
import { verifyLiveAdminUser } from '@/lib/auth-user';
import { prisma as b2bPrisma } from '@/lib/b2b-portal/prisma';

const BulkUniversityUpdateSchema = z.object({
  ids: z.array(z.string().min(1)).min(1).max(600),
  isActive: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
  commercialModel: z.enum(['NET_SERVICE_FEE', 'COMMISSIONABLE', 'HYBRID']).optional(),
});

export async function PATCH(request: NextRequest) {
  const admin = await verifyLiveAdminUser(request);
  if (!admin || !isAdminRole(admin.role)) {
    return NextResponse.json({ error: 'Unauthorized — Admin access required' }, { status: 403 });
  }

  const parsed = BulkUniversityUpdateSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid university update payload' },
      { status: 400 },
    );
  }

  const data: Record<string, unknown> = {};
  if (typeof parsed.data.isActive === 'boolean') data.isActive = parsed.data.isActive;
  if (typeof parsed.data.isFeatured === 'boolean') data.isFeatured = parsed.data.isFeatured;
  if (parsed.data.commercialModel) data.commercialModel = parsed.data.commercialModel;

  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: 'No fields specified to update' }, { status: 400 });
  }

  const result = await b2bPrisma.university.updateMany({
    where: { id: { in: parsed.data.ids } },
    data,
  });

  return NextResponse.json({ ok: true, updatedCount: result.count });
}
