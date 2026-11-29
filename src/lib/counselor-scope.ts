import type { Prisma } from '@prisma/client';
import { isAdminRole } from './roles';

export interface LinkedEmployeeSummary {
  id: string;
  empId: string;
  name: string;
  team: string;
  email: string | null;
}

export interface LeadAccessSubject {
  assignedEmployeeId?: string | null;
  assignedTo?: string | null;
  leadMarket?: string | null;
  channelType?: string | null;
  source?: string | null;
  isApplication?: boolean | null;
}

/**
 * Returns true when a lead or application record belongs to the B2B / Partner Agent channel.
 * Counselors must never view or modify B2B partner student data.
 */
export function isB2BRecord(record: {
  channelType?: string | null;
  source?: string | null;
}): boolean {
  if ((record.channelType || '').trim().toUpperCase() === 'B2B') {
    return true;
  }
  const src = (record.source || '').trim().toLowerCase();
  if (!src) return false;
  return (
    src === 'b2b' ||
    src === 'agent' ||
    src === 'b2b_agent' ||
    src.startsWith('b2b_') ||
    src.includes('partner')
  );
}

/**
 * Prisma WHERE guard excluding all B2B / Partner Agent records.
 * `channelType` and `source` are non-nullable strings on Lead.
 */
export const NON_B2B_LEAD_WHERE: Prisma.LeadWhereInput = {
  AND: [
    { NOT: { channelType: 'B2B' } },
    { NOT: { channelType: 'b2b' } },
    {
      NOT: {
        source: {
          in: ['B2B', 'b2b', 'Agent', 'agent', 'b2b_agent', 'B2B_AGENT'],
        },
      },
    },
    { NOT: { source: { startsWith: 'b2b_' } } },
    { NOT: { source: { startsWith: 'B2B_' } } },
    { NOT: { source: { contains: 'partner' } } },
    { NOT: { source: { contains: 'Partner' } } },
  ],
};

function buildEmployeeNameVariants(name: string): string[] {
  const trimmed = name.trim();
  if (!trimmed) return [];
  return Array.from(new Set([trimmed, trimmed.toUpperCase(), trimmed.toLowerCase()]));
}

/**
 * Strict Application Tracker access check:
 * - Admin roles ('operations_admin' | 'admin' | 'super_admin') have full operational access.
 * - Counselors can ONLY access their own explicitly assigned, non-B2B, non-China student records.
 *   Never unassigned files, never B2B partner files, never another user's files, and never if unlinked.
 */
export function canAccessApplicationScope(
  actor: { role: unknown; employee?: LinkedEmployeeSummary | null },
  lead: LeadAccessSubject,
): boolean {
  if (isAdminRole(actor.role)) return true;
  if (actor.role !== 'counselor') return false;
  if (lead.leadMarket === 'China') return false;
  if (isB2BRecord(lead)) return false;

  const emp = actor.employee;
  if (!emp) return false;

  if (lead.assignedEmployeeId) {
    return lead.assignedEmployeeId === emp.id;
  }
  const assignedName = (lead.assignedTo || '').trim().toLowerCase();
  if (!assignedName) {
    return false;
  }
  return assignedName === emp.name.trim().toLowerCase();
}

/**
 * Strict Prisma WHERE clause for Application Tracker records visible to a counselor:
 * ONLY non-China, non-B2B records explicitly assigned to this counselor.
 * Unlinked counselor accounts receive an impossible filter (0 rows).
 */
export function buildCounselorApplicationWhere(
  employee: LinkedEmployeeSummary | null,
): Prisma.LeadWhereInput {
  if (!employee) {
    return { id: '__counselor_unlinked_no_access__' };
  }

  const nameVariants = buildEmployeeNameVariants(employee.name);
  return {
    AND: [
      { leadMarket: { not: 'China' } },
      NON_B2B_LEAD_WHERE,
      {
        OR: [
          { assignedEmployeeId: employee.id },
          ...(nameVariants.length > 0
            ? [{ assignedEmployeeId: null, assignedTo: { in: nameVariants } }]
            : []),
        ],
      },
    ],
  };
}

/**
 * Checks whether a staff actor is allowed to view/work on a given Lead or Application.
 * Application files (`isApplication: true`) always enforce strict `canAccessApplicationScope`.
 * B2B records and China-market records are always denied to counselors.
 */
export function canAccessLeadScope(
  actor: { role: unknown; employee?: LinkedEmployeeSummary | null },
  lead: LeadAccessSubject,
): boolean {
  if (isAdminRole(actor.role)) return true;
  if (actor.role !== 'counselor') return false;
  if (lead.leadMarket === 'China') return false;
  if (isB2BRecord(lead)) return false;

  if (lead.isApplication) {
    return canAccessApplicationScope(actor, lead);
  }

  const emp = actor.employee;
  if (lead.assignedEmployeeId) {
    return Boolean(emp && lead.assignedEmployeeId === emp.id);
  }
  const assignedName = (lead.assignedTo || '').trim().toLowerCase();
  if (!assignedName) {
    return true;
  }
  if (!emp) return false;
  return assignedName === emp.name.trim().toLowerCase();
}

/**
 * Prisma WHERE clause scoping pre-application leads for a counselor
 * (own B2C leads + unassigned B2C queue, strictly excluding China market and B2B).
 */
export function buildCounselorLeadWhere(
  employee: LinkedEmployeeSummary | null,
): Prisma.LeadWhereInput {
  const unassigned: Prisma.LeadWhereInput = {
    assignedEmployeeId: null,
    OR: [{ assignedTo: null }, { assignedTo: '' }],
  };
  const baseGuards: Prisma.LeadWhereInput[] = [
    { leadMarket: { not: 'China' } },
    NON_B2B_LEAD_WHERE,
  ];
  if (!employee) {
    return { AND: [...baseGuards, unassigned] };
  }
  const nameVariants = buildEmployeeNameVariants(employee.name);
  return {
    AND: [
      ...baseGuards,
      {
        OR: [
          { assignedEmployeeId: employee.id },
          ...(nameVariants.length > 0
            ? [{ assignedEmployeeId: null, assignedTo: { in: nameVariants } }]
            : []),
          unassigned,
        ],
      },
    ],
  };
}

/**
 * Combined Prisma WHERE clause for endpoints that read both pre-application leads and
 * Application Tracker files together (Dashboard, Notifications, Leads with includeApps=1).
 * Application Tracker rows strictly require explicit counselor ownership.
 */
export function buildCounselorVisibleLeadWhere(
  employee: LinkedEmployeeSummary | null,
): Prisma.LeadWhereInput {
  return {
    OR: [
      { AND: [{ isApplication: true }, buildCounselorApplicationWhere(employee)] },
      { AND: [{ isApplication: false }, buildCounselorLeadWhere(employee)] },
    ],
  };
}
