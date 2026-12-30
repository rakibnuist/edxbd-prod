import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { z } from 'zod';
import { prisma } from '@/lib/b2b-portal/prisma';
import { getSessionUser, hashPassword, isAdminRole } from '@/lib/b2b-portal/auth';

const ActionSchema = z.object({
  action: z.enum(['APPROVE', 'REJECT']),
  tier: z.enum(['STANDARD', 'SILVER', 'GOLD']).optional(),
  reviewNotes: z.string().max(1000).optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user || !isAdminRole(user.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { id } = await context.params;
  const application = await prisma.partnerApplication.findUnique({ where: { id } });
  if (!application) {
    return NextResponse.json({ error: 'Partner application not found' }, { status: 404 });
  }

  const body = await request.json();
  const parsed = ActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  }

  if (parsed.data.action === 'REJECT') {
    const updated = await prisma.partnerApplication.update({
      where: { id },
      data: {
        status: 'REJECTED',
        reviewNotes: parsed.data.reviewNotes || null,
        reviewedAt: new Date(),
      },
    });
    return NextResponse.json({ ok: true, application: updated });
  }

  if (application.status === 'APPROVED' && application.agencyId) {
    return NextResponse.json({ error: 'Already approved' }, { status: 409 });
  }

  const existingUser = await prisma.user.findUnique({
    where: { email: application.email.toLowerCase() },
  });
  if (existingUser) {
    return NextResponse.json(
      { error: `A portal account already exists for ${application.email}` },
      { status: 409 }
    );
  }

  const agencyCount = await prisma.agency.count();
  const countryCode = application.country
    .replace(/[^A-Za-z]/g, '')
    .slice(0, 2)
    .toUpperCase() || 'GL';
  const code = `EE-${countryCode}-${String(agencyCount + 101).padStart(3, '0')}`;
  const tempPassword = `EE-${crypto.randomBytes(4).toString('hex')}!`;
  const passwordHash = await hashPassword(tempPassword);

  const agency = await prisma.agency.create({
    data: {
      code,
      name: application.companyName,
      country: application.country,
      city: application.city,
      website: application.website,
      registrationNumber: application.registrationNumber,
      contactEmail: application.email.toLowerCase(),
      contactPhone: application.phone,
      whatsapp: application.whatsapp,
      wechat: application.wechat,
      tier: parsed.data.tier || 'STANDARD',
      status: 'ACTIVE',
      notes: parsed.data.reviewNotes || null,
      users: {
        create: {
          email: application.email.toLowerCase(),
          passwordHash,
          fullName: application.contactName,
          role: 'AGENCY_ADMIN',
          phone: application.phone,
          isActive: true,
        },
      },
    },
  });

  await prisma.partnerApplication.update({
    where: { id },
    data: {
      status: 'APPROVED',
      reviewNotes: parsed.data.reviewNotes || 'Approved and portal account provisioned.',
      reviewedAt: new Date(),
      agencyId: agency.id,
    },
  });

  return NextResponse.json({
    ok: true,
    agency,
    credentials: {
      email: application.email.toLowerCase(),
      temporaryPassword: tempPassword,
      agencyCode: agency.code,
    },
  });
}
