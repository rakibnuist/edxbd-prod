import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { z } from 'zod';
import { prisma } from '@/lib/b2b-portal/prisma';
import { getSessionUser, hashPassword, isAdminRole } from '@/lib/b2b-portal/auth';
import { logActivity } from '@/lib/b2b-portal/activity';

const InviteSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  phone: z.string().trim().max(40).optional(),
  role: z.enum(['AGENCY_COUNSELOR', 'AGENCY_ADMIN']).default('AGENCY_COUNSELOR'),
});

const SettingsSchema = z.object({
  counselorHideCommissions: z.boolean().optional(),
  toggleUserId: z.string().optional(),
  isActive: z.boolean().optional(),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = isAdminRole(user.role);
  const agency = user.agencyId
    ? await prisma.agency.findUnique({
        where: { id: user.agencyId },
        select: {
          id: true,
          code: true,
          name: true,
          tier: true,
          maxCounselors: true,
          counselorHideCommissions: true,
        },
      })
    : null;

  const members = await prisma.user.findMany({
    where: admin ? {} : { agencyId: user.agencyId ?? '__none__' },
    orderBy: { createdAt: 'asc' },
    select: {
      id: true,
      email: true,
      fullName: true,
      role: true,
      phone: true,
      isActive: true,
      lastLoginAt: true,
      createdAt: true,
      agency: { select: { code: true, name: true } },
      _count: { select: { assignedStudents: true, submittedApplications: true } },
    },
  });

  return NextResponse.json({ agency, members });
}

export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.role === 'AGENCY_COUNSELOR') {
    return NextResponse.json({ error: 'Only Agency Admins can add counselors' }, { status: 403 });
  }
  if (!user.agencyId) {
    return NextResponse.json({ error: 'Agency context required' }, { status: 400 });
  }

  const parsed = InviteSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid user details' }, { status: 400 });
  }

  const agency = await prisma.agency.findUnique({
    where: { id: user.agencyId },
    include: { _count: { select: { users: true } } },
  });
  if (!agency) return NextResponse.json({ error: 'Agency not found' }, { status: 404 });

  if (agency._count.users >= agency.maxCounselors + 1) {
    return NextResponse.json(
      { error: `Counselor limit reached for ${agency.tier} tier (${agency.maxCounselors} counselors). Upgrade tier or contact B2B support.` },
      { status: 400 }
    );
  }

  const email = parsed.data.email.toLowerCase();
  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) {
    return NextResponse.json({ error: 'A portal account already exists for that email.' }, { status: 409 });
  }

  const tempPassword = `EE-${crypto.randomBytes(4).toString('hex')}!`;
  const passwordHash = await hashPassword(tempPassword);

  const member = await prisma.user.create({
    data: {
      email,
      passwordHash,
      fullName: parsed.data.fullName,
      phone: parsed.data.phone || null,
      role: parsed.data.role,
      agencyId: agency.id,
      isActive: true,
    },
    select: { id: true, email: true, fullName: true, role: true, isActive: true },
  });

  await logActivity({
    agencyId: agency.id,
    userId: user.id,
    actorName: user.fullName,
    actorRole: user.role,
    action: 'ADD_TEAM_MEMBER',
    entityType: 'User',
    entityId: member.id,
    summary: `Added ${member.fullName} (${member.role}) to ${agency.code}`,
  });

  return NextResponse.json({ ok: true, member, temporaryPassword: tempPassword }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role === 'AGENCY_COUNSELOR') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const parsed = SettingsSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: 'Invalid settings update' }, { status: 400 });

  if (parsed.data.counselorHideCommissions !== undefined && user.agencyId) {
    await prisma.agency.update({
      where: { id: user.agencyId },
      data: { counselorHideCommissions: parsed.data.counselorHideCommissions },
    });
  }

  if (parsed.data.toggleUserId && parsed.data.isActive !== undefined) {
    const target = await prisma.user.findUnique({ where: { id: parsed.data.toggleUserId } });
    if (target && (isAdminRole(user.role) || target.agencyId === user.agencyId) && target.id !== user.id) {
      await prisma.user.update({
        where: { id: target.id },
        data: { isActive: parsed.data.isActive },
      });
    }
  }

  return NextResponse.json({ ok: true });
}
