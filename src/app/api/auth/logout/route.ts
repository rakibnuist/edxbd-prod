import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { verifyStaffTokenFromRequest } from '@/lib/auth';
import { SESSION_COOKIE_NAME as PORTAL_SESSION_COOKIE_NAME } from '@/lib/b2b-portal/auth';

export async function POST(request: NextRequest) {
  try {
    const decoded = verifyStaffTokenFromRequest(request);
    if (decoded) {
      // Bump tokenVersion server-side so any captured cookie/Bearer JWT stops working immediately.
      await prisma.user.updateMany({
        where: { id: decoded.userId, tokenVersion: decoded.tokenVersion },
        data: { tokenVersion: { increment: 1 } },
      });
    }

    const response = NextResponse.json({
      message: 'Logout successful'
    });
    const reqHost = (request.headers.get('host') || '').toLowerCase();
    const isProdDomain =
      process.env.NODE_ENV === 'production' && reqHost.endsWith('eduexpressint.com');

    response.cookies.set('admin_session', '', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 0,
    });
    if (isProdDomain) {
      response.cookies.set('admin_session', '', {
        httpOnly: true,
        secure: true,
        sameSite: 'lax',
        domain: '.eduexpressint.com',
        path: '/',
        maxAge: 0,
      });
    }
    response.cookies.set(PORTAL_SESSION_COOKIE_NAME, '', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 0,
    });
    response.headers.set('Cache-Control', 'no-store');
    return response;

  } catch (error) {
    console.error('Logout error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
