import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/b2b-portal/prisma';
import {
  getSessionUser,
  isAdminRole,
  PREVIEW_AGENCY_COOKIE_NAME,
} from '@/lib/b2b-portal/auth';
import { logActivity } from '@/lib/b2b-portal/activity';

const BrandingUpdateSchema = z.object({
  agencyId: z.string().trim().optional(),
  whiteLabelEnabled: z.boolean().optional(),
  brandDisplayName: z.string().trim().max(120).nullable().optional(),
  brandTagline: z.string().trim().max(160).nullable().optional(),
  brandPrimaryColor: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Color must be a 6-digit hex code like #0f3a5c')
    .nullable()
    .optional()
    .or(z.literal('')),
  brandSupportEmail: z.string().trim().email('Enter a valid support email').max(140).nullable().optional().or(z.literal('')),
  brandSupportPhone: z.string().trim().max(60).nullable().optional(),
  brandFooterText: z.string().trim().max(200).nullable().optional(),
  previewInShell: z.boolean().optional(),
});

async function resolveTargetAgencyId(
  user: NonNullable<Awaited<ReturnType<typeof getSessionUser>>>,
  requestedAgencyId?: string | null
): Promise<string | null> {
  const admin = isAdminRole(user.role);
  if (admin && requestedAgencyId) {
    const found = await prisma.agency.findUnique({
      where: { id: requestedAgencyId },
      select: { id: true },
    });
    return found?.id ?? null;
  }
  if (user.agencyId) return user.agencyId;
  if (admin && user.previewAgencyId) return user.previewAgencyId;
  if (admin) {
    const first = await prisma.agency.findFirst({
      where: { status: 'ACTIVE' },
      orderBy: { createdAt: 'asc' },
      select: { id: true },
    });
    return first?.id ?? null;
  }
  return null;
}

export async function GET(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = isAdminRole(user.role);
  const requestedId = request.nextUrl.searchParams.get('agencyId');
  const targetId = await resolveTargetAgencyId(user, requestedId);

  const [agency, agencies] = await Promise.all([
    targetId
      ? prisma.agency.findUnique({
          where: { id: targetId },
          select: {
            id: true,
            code: true,
            name: true,
            country: true,
            city: true,
            contactEmail: true,
            contactPhone: true,
            whiteLabelEnabled: true,
            brandLogoUrl: true,
            brandDisplayName: true,
            brandTagline: true,
            brandPrimaryColor: true,
            brandSupportEmail: true,
            brandSupportPhone: true,
            brandFooterText: true,
          },
        })
      : Promise.resolve(null),
    admin
      ? prisma.agency.findMany({
          where: { status: 'ACTIVE' },
          orderBy: { name: 'asc' },
          select: { id: true, code: true, name: true, whiteLabelEnabled: true, brandLogoUrl: true },
          take: 100,
        })
      : Promise.resolve([]),
  ]);

  return NextResponse.json({
    agency,
    agencies,
    isAdmin: admin,
    previewAgencyId: user.previewAgencyId ?? null,
    canEdit: user.role !== 'AGENCY_COUNSELOR',
  });
}

export async function PATCH(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.role === 'AGENCY_COUNSELOR') {
    return NextResponse.json(
      { error: 'Only Agency Admins can update white-label branding.' },
      { status: 403 }
    );
  }

  const parsed = BrandingUpdateSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid branding settings' },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const admin = isAdminRole(user.role);

  // Allow HQ admins to toggle live shell preview without mutating DB fields
  if (admin && d.previewInShell !== undefined && Object.keys(d).every((k) => k === 'previewInShell' || k === 'agencyId')) {
    const cookieStore = await cookies();
    if (d.previewInShell && d.agencyId) {
      cookieStore.set(PREVIEW_AGENCY_COOKIE_NAME, d.agencyId, {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: 60 * 60 * 24,
      });
    } else {
      cookieStore.set(PREVIEW_AGENCY_COOKIE_NAME, '', {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: 0,
      });
    }
    return NextResponse.json({ ok: true, previewAgencyId: d.previewInShell ? d.agencyId || null : null });
  }

  const targetId = await resolveTargetAgencyId(user, d.agencyId);
  if (!targetId) {
    return NextResponse.json({ error: 'No partner agency linked to this account.' }, { status: 400 });
  }

  const updated = await prisma.agency.update({
    where: { id: targetId },
    data: {
      ...(d.whiteLabelEnabled !== undefined ? { whiteLabelEnabled: d.whiteLabelEnabled } : {}),
      ...(d.brandDisplayName !== undefined ? { brandDisplayName: d.brandDisplayName || null } : {}),
      ...(d.brandTagline !== undefined ? { brandTagline: d.brandTagline || null } : {}),
      ...(d.brandPrimaryColor !== undefined ? { brandPrimaryColor: d.brandPrimaryColor || null } : {}),
      ...(d.brandSupportEmail !== undefined ? { brandSupportEmail: d.brandSupportEmail || null } : {}),
      ...(d.brandSupportPhone !== undefined ? { brandSupportPhone: d.brandSupportPhone || null } : {}),
      ...(d.brandFooterText !== undefined ? { brandFooterText: d.brandFooterText || null } : {}),
    },
    select: {
      id: true,
      code: true,
      name: true,
      whiteLabelEnabled: true,
      brandLogoUrl: true,
      brandDisplayName: true,
      brandTagline: true,
      brandPrimaryColor: true,
      brandSupportEmail: true,
      brandSupportPhone: true,
      brandFooterText: true,
    },
  });

  if (admin && !user.agencyId && d.previewInShell !== undefined) {
    const cookieStore = await cookies();
    if (d.previewInShell) {
      cookieStore.set(PREVIEW_AGENCY_COOKIE_NAME, updated.id, {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: 60 * 60 * 24,
      });
    } else {
      cookieStore.set(PREVIEW_AGENCY_COOKIE_NAME, '', {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: 0,
      });
    }
  }

  await logActivity({
    agencyId: updated.id,
    userId: user.id,
    actorName: user.fullName,
    actorRole: user.role,
    action: 'UPDATE_BRANDING',
    entityType: 'Agency',
    entityId: updated.id,
    summary: `Updated white-label branding for ${updated.code} (White-label: ${updated.whiteLabelEnabled ? 'ON' : 'OFF'})`,
  });

  return NextResponse.json({ ok: true, agency: updated });
}
