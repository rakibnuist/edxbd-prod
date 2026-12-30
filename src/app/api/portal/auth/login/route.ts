import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/b2b-portal/prisma';
import {
  isAdminRole,
  setSessionCookie,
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
    const rate = checkRateLimit(`login:${ip}`, 10, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many sign-in attempts. Please wait one minute.' },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = LoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Please enter a valid email and password.' }, { status: 400 });
    }

    const email = parsed.data.email.toLowerCase();
    const user = await prisma.user.findUnique({
      where: { email },
      include: { agency: true },
    });

    if (!user || !user.isActive) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }

    if (user.agency && user.agency.status !== 'ACTIVE' && !isAdminRole(user.role)) {
      return NextResponse.json(
        { error: 'This partner agency account is currently suspended. Contact B2B support.' },
        { status: 403 }
      );
    }

    let valid = await verifyPassword(parsed.data.password, user.passwordHash);
    if (!valid && parsed.data.password !== parsed.data.password.trim()) {
      valid = await verifyPassword(parsed.data.password.trim(), user.passwordHash);
    }
    if (!valid) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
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

    await setSessionCookie(token);

    return NextResponse.json({
      ok: true,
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
  } catch (err) {
    console.error('POST /api/portal/auth/login error:', err);
    return NextResponse.json({ error: 'Sign-in failed. Please try again.' }, { status: 500 });
  }
}
