import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/b2b-portal/prisma';
import { getSessionUser, isAdminRole } from '@/lib/b2b-portal/auth';

const ProfileUpdateSchema = z.object({
  ownerName: z.string().trim().max(120).optional(),
  name: z.string().trim().min(2).max(160).optional(),
  contactPhone: z.string().trim().max(60).optional(),
  whatsapp: z.string().trim().max(60).optional(),
  wechat: z.string().trim().max(60).optional(),
  country: z.string().trim().max(80).optional(),
  city: z.string().trim().max(80).optional(),
  website: z.string().trim().max(240).optional(),
  registrationNumber: z.string().trim().max(80).optional(),
  tradeLicenseUrl: z.string().trim().max(400).optional(),
  showUsdEstimate: z.boolean().optional(),
  notifyEmailUpdates: z.boolean().optional(),
  notifyDeadlineAlerts: z.boolean().optional(),
  notifyCommissionAlerts: z.boolean().optional(),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = isAdminRole(user.role);
  const agency = user.agencyId
    ? await prisma.agency.findUnique({ where: { id: user.agencyId } })
    : admin
      ? await prisma.agency.findFirst({ where: { status: 'ACTIVE' } })
      : null;

  if (!agency) {
    return NextResponse.json({
      user,
      agency: null,
      stats: { studentsCount: 0, visaApprovedCount: 0, enrolledCount: 0 },
    });
  }

  const [studentsCount, visaApprovedCount, enrolledCount] = await Promise.all([
    prisma.student.count({ where: { agencyId: agency.id, isArchived: false } }),
    prisma.application.count({
      where: {
        agencyId: agency.id,
        OR: [{ status: 'VISA_APPROVED' }, { visaStatus: 'VISA_APPROVED' }],
      },
    }),
    prisma.application.count({ where: { agencyId: agency.id, status: 'ENROLLED' } }),
  ]);

  return NextResponse.json({
    user,
    agency,
    stats: { studentsCount, visaApprovedCount, enrolledCount },
  });
}

export async function PATCH(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = isAdminRole(user.role);
  const targetAgencyId =
    user.agencyId ||
    (admin ? (await prisma.agency.findFirst({ where: { status: 'ACTIVE' } }))?.id : null);

  if (!targetAgencyId) {
    return NextResponse.json({ error: 'No agency profile linked to this account.' }, { status: 400 });
  }
  if (user.role === 'AGENCY_COUNSELOR') {
    return NextResponse.json(
      { error: 'Only Agency Admins can edit partner profile settings.' },
      { status: 403 }
    );
  }

  const parsed = ProfileUpdateSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid profile update' },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const updated = await prisma.agency.update({
    where: { id: targetAgencyId },
    data: {
      ...(d.ownerName !== undefined ? { ownerName: d.ownerName || null } : {}),
      ...(d.name !== undefined ? { name: d.name } : {}),
      ...(d.contactPhone !== undefined ? { contactPhone: d.contactPhone } : {}),
      ...(d.whatsapp !== undefined ? { whatsapp: d.whatsapp || null } : {}),
      ...(d.wechat !== undefined ? { wechat: d.wechat || null } : {}),
      ...(d.country !== undefined ? { country: d.country } : {}),
      ...(d.city !== undefined ? { city: d.city } : {}),
      ...(d.website !== undefined ? { website: d.website || null } : {}),
      ...(d.registrationNumber !== undefined
        ? { registrationNumber: d.registrationNumber || null }
        : {}),
      ...(d.tradeLicenseUrl !== undefined ? { tradeLicenseUrl: d.tradeLicenseUrl || null } : {}),
      ...(d.showUsdEstimate !== undefined ? { showUsdEstimate: d.showUsdEstimate } : {}),
      ...(d.notifyEmailUpdates !== undefined ? { notifyEmailUpdates: d.notifyEmailUpdates } : {}),
      ...(d.notifyDeadlineAlerts !== undefined ? { notifyDeadlineAlerts: d.notifyDeadlineAlerts } : {}),
      ...(d.notifyCommissionAlerts !== undefined ? { notifyCommissionAlerts: d.notifyCommissionAlerts } : {}),
    },
  });

  return NextResponse.json({ ok: true, agency: updated });
}
