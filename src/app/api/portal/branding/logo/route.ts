import { randomUUID } from 'crypto';
import { mkdir, unlink, writeFile } from 'fs/promises';
import path from 'path';
import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import sharp from 'sharp';
import { prisma } from '@/lib/b2b-portal/prisma';
import {
  getSessionUser,
  isAdminRole,
  PREVIEW_AGENCY_COOKIE_NAME,
} from '@/lib/b2b-portal/auth';
import { logActivity } from '@/lib/b2b-portal/activity';

export const runtime = 'nodejs';

const MAX_LOGO_BYTES = 4 * 1024 * 1024; // 4 MB
const ALLOWED_MIME = new Set(['image/png', 'image/jpeg', 'image/webp']);
const BRANDING_DIR = path.join(process.cwd(), 'public', 'uploads', 'branding');

async function resolveTargetAgency(
  user: NonNullable<Awaited<ReturnType<typeof getSessionUser>>>,
  requestedAgencyId?: string | null
) {
  const admin = isAdminRole(user.role);
  if (admin && requestedAgencyId) {
    return prisma.agency.findUnique({ where: { id: requestedAgencyId } });
  }
  if (user.agencyId) {
    return prisma.agency.findUnique({ where: { id: user.agencyId } });
  }
  if (admin && user.previewAgencyId) {
    return prisma.agency.findUnique({ where: { id: user.previewAgencyId } });
  }
  if (admin) {
    return prisma.agency.findFirst({ where: { status: 'ACTIVE' }, orderBy: { createdAt: 'asc' } });
  }
  return null;
}

async function removeOldLogoFile(oldUrl: string | null | undefined) {
  if (!oldUrl) return;
  const prefix = '/api/portal/branding/logo/';
  if (!oldUrl.startsWith(prefix)) return;
  const base = path.basename(oldUrl.slice(prefix.length));
  if (!/^[a-zA-Z0-9._-]+$/.test(base)) return;
  try {
    await unlink(path.join(BRANDING_DIR, base));
  } catch {
    // Ignore missing file on disk
  }
}

export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.role === 'AGENCY_COUNSELOR') {
    return NextResponse.json(
      { error: 'Only Agency Admins can upload a partner logo.' },
      { status: 403 }
    );
  }

  try {
    const formData = await request.formData();
    const file = formData.get('logo');
    const requestedAgencyId = formData.get('agencyId')
      ? String(formData.get('agencyId'))
      : null;

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Please select a logo image to upload.' }, { status: 400 });
    }
    if (!ALLOWED_MIME.has(file.type)) {
      return NextResponse.json(
        { error: 'Unsupported logo format. Please upload PNG, WebP, or JPG.' },
        { status: 400 }
      );
    }
    if (file.size === 0 || file.size > MAX_LOGO_BYTES) {
      return NextResponse.json(
        { error: 'Logo file must be under 4 MB.' },
        { status: 400 }
      );
    }

    const agency = await resolveTargetAgency(user, requestedAgencyId);
    if (!agency) {
      return NextResponse.json({ error: 'No partner agency found for this account.' }, { status: 404 });
    }

    const rawBytes = Buffer.from(await file.arrayBuffer());

    // Re-encode with Sharp to strip metadata, enforce safe image decoding, and preserve alpha transparency
    const processed = await sharp(rawBytes, { failOn: 'error' })
      .rotate()
      .resize({
        width: 640,
        height: 220,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .webp({ quality: 92, alphaQuality: 100 })
      .toBuffer();

    await mkdir(BRANDING_DIR, { recursive: true });
    const safeCode = agency.code.replace(/[^a-zA-Z0-9_-]/g, '').toLowerCase() || 'partner';
    const filename = `${safeCode}-${Date.now()}-${randomUUID().slice(0, 8)}.webp`;
    await writeFile(path.join(BRANDING_DIR, filename), processed, { flag: 'wx' });

    const logoUrl = `/api/portal/branding/logo/${filename}`;
    const oldLogoUrl = agency.brandLogoUrl;

    const updated = await prisma.agency.update({
      where: { id: agency.id },
      data: {
        brandLogoUrl: logoUrl,
        whiteLabelEnabled: true,
        brandDisplayName: agency.brandDisplayName || agency.name,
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
      },
    });

    await removeOldLogoFile(oldLogoUrl);

    // If HQ admin without personal agencyId uploaded for an agency, automatically activate live shell preview
    if (isAdminRole(user.role) && !user.agencyId) {
      const cookieStore = await cookies();
      cookieStore.set(PREVIEW_AGENCY_COOKIE_NAME, agency.id, {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: 60 * 60 * 24,
      });
    }

    await logActivity({
      agencyId: agency.id,
      userId: user.id,
      actorName: user.fullName,
      actorRole: user.role,
      action: 'UPLOAD_BRAND_LOGO',
      entityType: 'Agency',
      entityId: agency.id,
      summary: `Uploaded custom white-label logo for ${agency.code}`,
    });

    return NextResponse.json({
      ok: true,
      logoUrl,
      agency: updated,
    });
  } catch (err) {
    console.error('Branding logo upload failed:', err);
    return NextResponse.json(
      { error: 'Unable to process this image. Please upload a valid PNG, JPG, or WebP logo.' },
      { status: 400 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.role === 'AGENCY_COUNSELOR') {
    return NextResponse.json(
      { error: 'Only Agency Admins can remove the partner logo.' },
      { status: 403 }
    );
  }

  const requestedAgencyId = request.nextUrl.searchParams.get('agencyId');
  const agency = await resolveTargetAgency(user, requestedAgencyId);
  if (!agency) {
    return NextResponse.json({ error: 'Agency not found.' }, { status: 404 });
  }

  await removeOldLogoFile(agency.brandLogoUrl);

  const updated = await prisma.agency.update({
    where: { id: agency.id },
    data: { brandLogoUrl: null },
    select: {
      id: true,
      code: true,
      name: true,
      whiteLabelEnabled: true,
      brandLogoUrl: true,
      brandDisplayName: true,
    },
  });

  await logActivity({
    agencyId: agency.id,
    userId: user.id,
    actorName: user.fullName,
    actorRole: user.role,
    action: 'REMOVE_BRAND_LOGO',
    entityType: 'Agency',
    entityId: agency.id,
    summary: `Removed custom white-label logo for ${agency.code}`,
  });

  return NextResponse.json({ ok: true, agency: updated });
}
