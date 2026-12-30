import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { isAdminRole } from '@/lib/auth';
import { verifyLiveAdminUser } from '@/lib/auth-user';
import { prisma as b2bPrisma } from '@/lib/b2b-portal/prisma';
import { hashPassword } from '@/lib/b2b-portal/auth';

const UpdateAgencySchema = z.object({
  status: z.enum(['ACTIVE', 'SUSPENDED']).optional(),
  tier: z.enum(['STANDARD', 'SILVER', 'GOLD']).optional(),
  resetPassword: z.boolean().optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const admin = await verifyLiveAdminUser(request);
  if (!admin || !isAdminRole(admin.role)) {
    return NextResponse.json({ error: 'Unauthorized — Admin access required' }, { status: 403 });
  }

  const { id } = await context.params;
  const parsed = UpdateAgencySchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid agency update' }, { status: 400 });
  }

  const agency = await b2bPrisma.agency.findUnique({
    where: { id },
    include: { users: { where: { role: 'AGENCY_ADMIN' }, take: 1 } },
  });
  if (!agency) {
    return NextResponse.json({ error: 'Agency not found' }, { status: 404 });
  }

  let resetCredentials: { email: string; temporaryPassword: string; agencyCode: string } | null = null;

  if (parsed.data.resetPassword) {
    const tempPassword = `EE-${crypto.randomBytes(4).toString('hex')}!`;
    const passwordHash = await hashPassword(tempPassword);
    const primaryUser = agency.users[0];
    if (primaryUser) {
      await b2bPrisma.user.update({
        where: { id: primaryUser.id },
        data: { passwordHash, isActive: true },
      });
      resetCredentials = {
        email: primaryUser.email,
        temporaryPassword: tempPassword,
        agencyCode: agency.code,
      };
    } else {
      await b2bPrisma.user.create({
        data: {
          email: agency.contactEmail.toLowerCase(),
          passwordHash,
          fullName: agency.ownerName || agency.name,
          role: 'AGENCY_ADMIN',
          agencyId: agency.id,
          phone: agency.contactPhone,
          isActive: true,
        },
      });
      resetCredentials = {
        email: agency.contactEmail.toLowerCase(),
        temporaryPassword: tempPassword,
        agencyCode: agency.code,
      };
    }
  }

  const updated =
    parsed.data.status || parsed.data.tier
      ? await b2bPrisma.agency.update({
          where: { id },
          data: {
            ...(parsed.data.status ? { status: parsed.data.status } : {}),
            ...(parsed.data.tier ? { tier: parsed.data.tier } : {}),
          },
        })
      : agency;

  return NextResponse.json({ ok: true, agency: updated, resetCredentials });
}
