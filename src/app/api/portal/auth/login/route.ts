import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/b2b-portal/prisma';
import {
  isAdminRole,
  SESSION_COOKIE_NAME,
  signSessionToken,
  UserRole,
  verifyPassword,
} from '@/lib/b2b-portal/auth';
import { checkRateLimit, getClientIp } from '@/lib/b2b-portal/rate-limit';

const LoginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(6),
});

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`portal-login:${ip}`, 10, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many sign-in attempts. Please wait one minute and try again.' },
        { status: 429 },
      );
    }

    const body = await request.json();
    const parsed = LoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Please enter a valid partner email and password.' },
        { status: 400 },
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    let user = await prisma.user.findUnique({
      where: { email },
      include: { agency: true },
    });
    if (!user) {
      // Case-insensitive SQLite fallback for any legacy mixed-case email records without scanning all rows into Node
      const matches = await prisma.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM "User" WHERE lower(trim(email)) = ${email} LIMIT 1
      `;
      if (matches[0]?.id) {
        user = await prisma.user.findUnique({
          where: { id: matches[0].id },
          include: { agency: true },
        });
      }
    }

    if (!user || !user.isActive) {
      return NextResponse.json(
        { error: 'Invalid partner email or password.' },
        { status: 401 },
      );
    }

    // Keep HQ / Admin login strictly separated at /login
    if (isAdminRole(user.role)) {
      return NextResponse.json(
        {
          error: 'EduExpress HQ staff sign in at /login (which grants direct access to /admin and /portal).',
          redirectTo: '/login',
        },
        { status: 403 },
      );
    }

    if (user.agency && user.agency.status !== 'ACTIVE') {
      return NextResponse.json(
        { error: 'This partner agency account is currently suspended. Contact EduExpress B2B Desk.' },
        { status: 403 },
      );
    }

    let valid = await verifyPassword(parsed.data.password, user.passwordHash);
    if (!valid && parsed.data.password !== parsed.data.password.trim()) {
      valid = await verifyPassword(parsed.data.password.trim(), user.passwordHash);
    }
    if (!valid) {
      return NextResponse.json(
        { error: 'Invalid partner email or password.' },
        { status: 401 },
      );
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const token = signSessionToken({
      sub: user.id,
      email: user.email,
      role: user.role as UserRole,
    });

    const reqHost = (request.headers.get('x-forwarded-host') || request.headers.get('host') || '').toLowerCase();
    const isPortalSubdomain = reqHost.startsWith('portal.eduexpressint.com') || reqHost.startsWith('www.portal.eduexpressint.com');

    const response = NextResponse.json({
      ok: true,
      redirectTo: isPortalSubdomain ? '/' : '/portal',
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        agencyId: user.agencyId,
        agencyName: user.agency?.name ?? null,
        agencyCode: user.agency?.code ?? null,
      },
    });

    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });

    // Clear any stale staff admin_session cookie so partner sessions never collide
    response.cookies.set('admin_session', '', {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 0,
    });
    if (process.env.NODE_ENV === 'production' && reqHost.endsWith('eduexpressint.com')) {
      response.cookies.set('admin_session', '', {
        httpOnly: true,
        sameSite: 'lax',
        secure: true,
        domain: '.eduexpressint.com',
        path: '/',
        maxAge: 0,
      });
    }

    response.headers.set('Cache-Control', 'no-store');
    return response;
  } catch (err) {
    console.error('POST /api/portal/auth/login error:', err);
    return NextResponse.json(
      { error: 'Sign-in failed. Please try again.' },
      { status: 500 },
    );
  }
}
