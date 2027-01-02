import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import prisma from '@/lib/prisma';
import { prisma as b2bPrisma } from '@/lib/b2b-portal/prisma';
import {
  isAdminRole as isPortalAdminRole,
  SESSION_COOKIE_NAME as PORTAL_SESSION_COOKIE_NAME,
} from '@/lib/b2b-portal/auth';
import { generateToken, isStaffRole } from '@/lib/auth';
import { findLinkedEmployeeForUser } from '@/lib/auth-user';
import { checkRateLimit, rateLimitExceeded } from '@/lib/rate-limit';
import { getRequiredString, jsonBodyErrorResponse, readLimitedJson } from '@/lib/request-body';

// Precomputed cost-12 dummy bcrypt hash used when no matching user hash exists so
// failed logins perform comparable bcrypt work and avoid timing-based email enumeration.
const DUMMY_BCRYPT_HASH = '$2b$12$kz8KMflsqISwwtl3Qmu6c.SW0hMhEkFuI0ERqAJeMCiuk8XLDus1K';

export async function POST(request: NextRequest) {
  const rateLimit = await checkRateLimit(request, {
    name: 'admin-login',
    maxRequests: 10,
    windowMs: 15 * 60 * 1000,
    persistent: true,
    protectActiveBuckets: true,
  });
  if (!rateLimit.allowed) return rateLimitExceeded(rateLimit);

  try {
    const body = await readLimitedJson(request, 4 * 1024);
    const email = getRequiredString(body, 'email', 254);
    const password = getRequiredString(body, 'password', 256);

    const normalizedEmail = email.toLowerCase().trim();

    // 1. Check main EduExpress Staff / Admin account first
    const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });

    if (user) {
      const storedHash = user.password;
      const hasBcryptHash = Boolean(
        storedHash && (storedHash.startsWith('$2a$') || storedHash.startsWith('$2b$'))
      );
      let matchesHash = await bcrypt.compare(
        password,
        hasBcryptHash ? storedHash! : DUMMY_BCRYPT_HASH
      );
      if (!matchesHash && password !== password.trim() && hasBcryptHash) {
        matchesHash = await bcrypt.compare(password.trim(), storedHash!);
      }
      const isValidPassword = Boolean(hasBcryptHash && matchesHash);

      if (!isValidPassword) {
        return NextResponse.json(
          { error: 'Invalid credentials' },
          { status: 401 }
        );
      }

      if (!isStaffRole(user.role)) {
        return NextResponse.json(
          { error: 'This account does not have staff portal access' },
          { status: 403 }
        );
      }

      // Generate JWT token tied to the current server-side tokenVersion
      const tokenPayload = {
        userId: user.id,
        email: user.email,
        role: user.role,
        tokenVersion: user.tokenVersion,
      };
      const token = generateToken(tokenPayload);

      const employee = await findLinkedEmployeeForUser(user.id, user.email);
      const redirectTo = user.role === 'counselor' ? '/admin/leads' : '/admin';

      const response = NextResponse.json({
        message: 'Login successful',
        accountType: 'staff',
        redirectTo,
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          employeeId: employee?.id || null,
          employeeEmpId: employee?.empId || null,
          employeeName: employee?.name || null,
          employeeTeam: employee?.team || null,
        }
      });
      const reqHost = (request.headers.get('host') || '').toLowerCase();
      const sharedCookieDomain =
        process.env.NODE_ENV === 'production' && reqHost.endsWith('eduexpressint.com')
          ? '.eduexpressint.com'
          : undefined;

      response.cookies.set('admin_session', token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: 8 * 60 * 60,
        ...(sharedCookieDomain ? { domain: sharedCookieDomain } : {}),
      });
      // Clear any previous B2B partner test cookie so admin SSO is never shadowed
      response.cookies.set(PORTAL_SESSION_COOKIE_NAME, '', {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: 0,
      });
      response.headers.set('Cache-Control', 'no-store');
      return response;
    }

    // 2. Keep B2B Partner Agent login strictly separated on /portal/login
    const portalUser = await b2bPrisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true, role: true },
    });

    if (portalUser && !isPortalAdminRole(portalUser.role)) {
      await bcrypt.compare(password, DUMMY_BCRYPT_HASH);
      return NextResponse.json(
        {
          error: 'B2B partner agencies sign in at /portal/login.',
          redirectTo: '/portal/login',
        },
        { status: 403 }
      );
    }

    // Constant-time work even when neither staff nor partner account exists
    await bcrypt.compare(password, DUMMY_BCRYPT_HASH);
    return NextResponse.json(
      { error: 'Invalid credentials' },
      { status: 401 }
    );

  } catch (error) {
    const bodyError = jsonBodyErrorResponse(error);
    if (bodyError) return bodyError;
    console.error('Login error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
