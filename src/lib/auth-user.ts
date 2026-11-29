import prisma from '@/lib/prisma';
import {
  AuthUser,
  StaffAuthUser,
  isAdminRole,
  isStaffRole,
  verifyStaffTokenFromRequest,
  verifyTokenFromRequest,
} from '@/lib/auth';
import {
  NON_B2B_LEAD_WHERE,
  buildCounselorApplicationWhere,
  buildCounselorLeadWhere,
  buildCounselorVisibleLeadWhere,
  canAccessApplicationScope,
  canAccessLeadScope,
  isB2BRecord,
  type LeadAccessSubject,
  type LinkedEmployeeSummary,
} from '@/lib/counselor-scope';

export {
  NON_B2B_LEAD_WHERE,
  buildCounselorApplicationWhere,
  buildCounselorLeadWhere,
  buildCounselorVisibleLeadWhere,
  canAccessApplicationScope,
  canAccessLeadScope,
  isB2BRecord,
  type LeadAccessSubject,
  type LinkedEmployeeSummary,
};

export interface LiveStaffUser extends StaffAuthUser {
  name: string;
  employee: LinkedEmployeeSummary | null;
}

/**
 * Verify both the signed JWT and the caller's live database record + tokenVersion
 * for administrator roles ('operations_admin' | 'admin' | 'super_admin').
 */
export async function verifyLiveAdminUser(request: Request): Promise<AuthUser | null> {
  const decoded = verifyTokenFromRequest(request);
  if (!decoded) return null;

  const user = await prisma.user.findUnique({
    where: { id: decoded.userId },
    select: { id: true, email: true, role: true, tokenVersion: true },
  });

  if (!user || !isAdminRole(user.role) || user.tokenVersion !== decoded.tokenVersion) {
    return null;
  }

  return {
    userId: user.id,
    email: user.email,
    role: user.role,
    tokenVersion: user.tokenVersion,
  };
}

/**
 * Deterministically resolve an active Employee linked to a User.
 * Explicit `userId` linkage always takes precedence; email fallback only matches
 * an unlinked (`userId: null`) employee so explicit unlinks are never undone or hijacked.
 */
export async function findLinkedEmployeeForUser(
  userId: string,
  email: string,
): Promise<LinkedEmployeeSummary | null> {
  const byUserId = await prisma.employee.findFirst({
    where: { active: true, userId },
    select: { id: true, empId: true, name: true, team: true, email: true },
  });
  if (byUserId) return byUserId;

  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail) return null;

  return prisma.employee.findFirst({
    where: { active: true, userId: null, email: normalizedEmail },
    select: { id: true, empId: true, name: true, team: true, email: true },
  });
}

/**
 * Verify a signed JWT + live tokenVersion for any staff role ('counselor' | 'admin' | 'super_admin')
 * and resolve their linked Employee record if available.
 */
export async function verifyLiveStaffUser(request: Request): Promise<LiveStaffUser | null> {
  const decoded = verifyStaffTokenFromRequest(request);
  if (!decoded) return null;

  const user = await prisma.user.findUnique({
    where: { id: decoded.userId },
    select: { id: true, name: true, email: true, role: true, tokenVersion: true },
  });

  if (!user || !isStaffRole(user.role) || user.tokenVersion !== decoded.tokenVersion) {
    return null;
  }

  const employee = await findLinkedEmployeeForUser(user.id, user.email);

  return {
    userId: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    tokenVersion: user.tokenVersion,
    employee,
  };
}
