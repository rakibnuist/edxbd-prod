import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { verifyStaffTokenFromRequest } from '@/lib/auth';
import { clearSessionCookie } from '@/lib/b2b-portal/auth';

export async function POST(request: NextRequest) {
  await clearSessionCookie();

  // If a logged-in main /admin user signed out from the portal preview, revoke admin_session too
  const decoded = verifyStaffTokenFromRequest(request);
  if (decoded) {
    await prisma.user
      .updateMany({
        where: { id: decoded.userId, tokenVersion: decoded.tokenVersion },
        data: { tokenVersion: { increment: 1 } },
      })
      .catch(() => undefined);
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set('admin_session', '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: 0,
  });
  response.headers.set('Cache-Control', 'no-store');
  return response;
}
