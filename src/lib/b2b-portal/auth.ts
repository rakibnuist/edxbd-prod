import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { cookies } from 'next/headers';
import { prisma } from './prisma';
import mainPrisma from '@/lib/prisma';
import { isAdminRole as isMainAdminRole, verifyToken as verifyMainAdminToken } from '@/lib/auth';
import { EMPTY_BRANDING, type AgencyAccountManager, type AgencyBranding } from './branding';

export const SESSION_COOKIE_NAME = 'ee_b2b_portal_session';
export const PREVIEW_AGENCY_COOKIE_NAME = 'ee_b2b_preview_agency';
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
  branding: AgencyBranding;
  accountManager: AgencyAccountManager;
  previewAgencyId?: string | null;
}

function extractAgencyBranding(agency: {
  whiteLabelEnabled?: boolean;
  brandLogoUrl?: string | null;
  brandDisplayName?: string | null;
  brandTagline?: string | null;
  brandPrimaryColor?: string | null;
  brandSupportEmail?: string | null;
  brandSupportPhone?: string | null;
  brandFooterText?: string | null;
} | null | undefined): AgencyBranding {
  if (!agency) return { ...EMPTY_BRANDING };
  return {
    whiteLabelEnabled: Boolean(agency.whiteLabelEnabled),
    logoUrl: agency.brandLogoUrl ?? null,
    displayName: agency.brandDisplayName ?? null,
    tagline: agency.brandTagline ?? null,
    primaryColor: agency.brandPrimaryColor ?? null,
    supportEmail: agency.brandSupportEmail ?? null,
    supportPhone: agency.brandSupportPhone ?? null,
    footerText: agency.brandFooterText ?? null,
  };
}

function extractAccountManager(agency: {
  accountManagerName?: string | null;
  accountManagerEmail?: string | null;
  accountManagerWhatsapp?: string | null;
  accountManagerWechat?: string | null;
} | null | undefined): AgencyAccountManager {
  return {
    name: agency?.accountManagerName || 'EduExpress Global B2B Desk',
    email: agency?.accountManagerEmail || 'info@eduexpressint.com',
    whatsapp: agency?.accountManagerWhatsapp || '+86 185 5062 9808',
    phone: agency?.accountManagerWhatsapp || '+880 1983-333566',
    wechat: agency?.accountManagerWechat || 'rakib_yzu',
  };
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
          const previewAgencyId =
            isAdminRole(user.role) && !user.agencyId
              ? cookieStore.get(PREVIEW_AGENCY_COOKIE_NAME)?.value || null
              : null;
          const activeAgency =
            user.agency ??
            (previewAgencyId
              ? await prisma.agency.findUnique({ where: { id: previewAgencyId } })
              : null);

          return {
            id: user.id,
            email: user.email,
            fullName: user.fullName,
            role: user.role as UserRole,
            agencyId: user.agencyId,
            agencyName: activeAgency?.name ?? null,
            agencyCode: activeAgency?.code ?? null,
            agencyTier: activeAgency?.tier ?? null,
            showUsdEstimate: activeAgency?.showUsdEstimate ?? false,
            branding: extractAgencyBranding(activeAgency),
            accountManager: extractAccountManager(activeAgency),
            previewAgencyId: previewAgencyId && activeAgency ? activeAgency.id : null,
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
        const previewAgencyId = cookieStore.get(PREVIEW_AGENCY_COOKIE_NAME)?.value || null;
        const previewAgency = previewAgencyId
          ? await prisma.agency.findUnique({ where: { id: previewAgencyId } })
          : null;

        return {
          id: liveMainAdmin.id,
          email: liveMainAdmin.email,
          fullName: liveMainAdmin.name || 'EduExpress HQ Admin',
          role: 'SUPER_ADMIN',
          agencyId: null,
          agencyName: previewAgency?.name ?? null,
          agencyCode: previewAgency?.code ?? null,
          agencyTier: previewAgency?.tier ?? null,
          showUsdEstimate: previewAgency?.showUsdEstimate ?? true,
          branding: extractAgencyBranding(previewAgency),
          accountManager: extractAccountManager(previewAgency),
          previewAgencyId: previewAgency?.id ?? null,
        };
      }
    }
  }

  return null;
}
