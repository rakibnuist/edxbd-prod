import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/b2b-portal/prisma';
import {
  getSessionUser,
  hashPassword,
  verifyPassword,
} from '@/lib/b2b-portal/auth';
import { logActivity } from '@/lib/b2b-portal/activity';

const ChangePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters').max(120),
});

export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const parsed = ChangePasswordSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid password payload' },
      { status: 400 }
    );
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: user.id },
    select: { id: true, passwordHash: true, agencyId: true },
  });

  if (!dbUser) {
    return NextResponse.json(
      {
        error:
          'This HQ Admin session is signed in via the main Admin console SSO. Change your password from the main Admin profile.',
      },
      { status: 400 }
    );
  }

  const matches = await verifyPassword(parsed.data.currentPassword, dbUser.passwordHash);
  if (!matches) {
    return NextResponse.json({ error: 'Current password is incorrect.' }, { status: 400 });
  }

  const newHash = await hashPassword(parsed.data.newPassword);
  await prisma.user.update({
    where: { id: dbUser.id },
    data: { passwordHash: newHash },
  });

  if (dbUser.agencyId) {
    await logActivity({
      agencyId: dbUser.agencyId,
      userId: dbUser.id,
      actorName: user.fullName,
      actorRole: user.role,
      action: 'CHANGE_PASSWORD',
      entityType: 'User',
      entityId: dbUser.id,
      summary: `${user.fullName} updated their portal password`,
    });
  }

  return NextResponse.json({ ok: true });
}
