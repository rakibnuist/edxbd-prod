import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { cookies } from 'next/headers';
import { prisma } from './prisma';
import mainPrisma from '@/lib/prisma';
import { isAdminRole as isMainAdminRole, verifyToken as verifyMainAdminToken } from '@/lib/auth';

export const SESSION_COOKIE_NAME = 'ee_b2b_portal_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export type UserRole = 'SUPER_ADMIN' | 'OPS_ADMIN' | 'AGENCY_ADMIN' | 'AGENCY_COUNSELOR';

export interface SessionUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  agencyId: string | null;
  agencyName: string | null;
  agencyCode: string | null;
  agencyTier: string | null;
  showUsdEstimate: boolean;
}

interface JwtPayload {
  sub: string;
  email: string;
  role: UserRole;
}

function getJwtSecret(): string {
  const secret = process.env.B2B_JWT_SECRET || process.env.JWT_SECRET;
  if (!secret || secret.length < 16) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('JWT_SECRET or B2B_JWT_SECRET must be set to at least 16 characters in production');
    }
    return 'dev-only-fallback-secret-eduexpress-b2b-portal-2027';
  }
  return secret;
}

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 12);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

export function signSessionToken(payload: JwtPayload): string {
  return jwt.sign(payload, getJwtSecret(), { expiresIn: SESSION_TTL_SECONDS });
}

export function verifySessionToken(token: string): JwtPayload | null {
  try {
    const decoded = jwt.verify(token, getJwtSecret()) as JwtPayload;
    if (!decoded?.sub || !decoded?.email) return null;
    return decoded;
  } catch {
    return null;
  }
}

export async function setSessionCookie(token: string) {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
}

export function isAdminRole(role: string): boolean {
  return role === 'SUPER_ADMIN' || role === 'OPS_ADMIN';
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (token) {
    const payload = verifySessionToken(token);
    if (payload) {
      const user = await prisma.user.findUnique({
        where: { id: payload.sub },
        include: { agency: true },
      });

      if (user && user.isActive) {
        if (!user.agency || user.agency.status === 'ACTIVE' || isAdminRole(user.role)) {
          return {
            id: user.id,
            email: user.email,
            fullName: user.fullName,
            role: user.role as UserRole,
            agencyId: user.agencyId,
            agencyName: user.agency?.name ?? null,
            agencyCode: user.agency?.code ?? null,
            agencyTier: user.agency?.tier ?? null,
            showUsdEstimate: user.agency?.showUsdEstimate ?? false,
          };
        }
      }
    }
  }

  // Seamless SSO bridge: if logged into main /admin (admin_session cookie), grant HQ SUPER_ADMIN access
  const mainAdminCookie = cookieStore.get('admin_session')?.value;
  if (mainAdminCookie) {
    const decodedMain = verifyMainAdminToken(mainAdminCookie);
    if (decodedMain) {
      const liveMainAdmin = await mainPrisma.user.findUnique({
        where: { id: decodedMain.userId },
        select: { id: true, name: true, email: true, role: true, tokenVersion: true },
      });
      if (
        liveMainAdmin &&
        isMainAdminRole(liveMainAdmin.role) &&
        liveMainAdmin.tokenVersion === decodedMain.tokenVersion
      ) {
        return {
          id: liveMainAdmin.id,
          email: liveMainAdmin.email,
          fullName: liveMainAdmin.name || 'EduExpress HQ Admin',
          role: 'SUPER_ADMIN',
          agencyId: null,
          agencyName: null,
          agencyCode: null,
          agencyTier: null,
          showUsdEstimate: true,
        };
      }
    }
  }

  return null;
}
