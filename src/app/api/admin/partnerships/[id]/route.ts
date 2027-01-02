import { NextRequest, NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';
import { isAdminRole } from '@/lib/auth';
import { verifyLiveAdminUser } from '@/lib/auth-user';
import { validateAdminPartnershipUpdate } from '@/lib/payload-validation';
import { jsonBodyErrorResponse, readLimitedJson } from '@/lib/request-body';
import prisma from '@/lib/prisma';
import { serializePartnership } from '@/lib/partnership-serialize';
import {
  buildPortalLinkMapForPartnerships,
  syncPartnershipDeletionToPortal,
  syncPartnershipRecordToPortal,
} from '@/lib/b2b-alignment';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const decoded = await verifyLiveAdminUser(request);
    
    if (!decoded || !isAdminRole(decoded.role)) {
      return NextResponse.json({ message: 'Unauthorized - Admin access required' }, { status: 403 });
    }

    const { id } = await params;

    const partnership = await prisma.partnership.findUnique({ where: { id } });
    
    if (!partnership) {
      return NextResponse.json(
        { error: 'Partnership not found' },
        { status: 404 }
      );
    }

    const portalLinkMap = await buildPortalLinkMapForPartnerships([partnership]).catch(() => new Map());

    return NextResponse.json({
      partnership: {
        ...serializePartnership(partnership as Record<string, unknown>),
        portalLink: portalLinkMap.get(partnership.id) ?? null,
      },
    });

  } catch (error) {
    console.error('Error fetching partnership:', error);
    return NextResponse.json(
      { error: 'Failed to fetch partnership' },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const decoded = await verifyLiveAdminUser(request);
    
    if (!decoded || !isAdminRole(decoded.role)) {
      return NextResponse.json({ message: 'Unauthorized - Admin access required' }, { status: 403 });
    }

    const { id } = await params;
    const body = await readLimitedJson(request, 128 * 1024);
    const validated = validateAdminPartnershipUpdate(body);
    if (!validated.data) {
      return NextResponse.json(
        { error: validated.error || 'Invalid partnership update' },
        { status: 400 }
      );
    }

    const existing = await prisma.partnership.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: 'Partnership not found' },
        { status: 404 }
      );
    }

    const partnership = await prisma.partnership.update({
      where: { id },
      data: validated.data as Prisma.PartnershipUpdateInput
    }).catch(() => null);

    if (!partnership) {
      return NextResponse.json(
        { error: 'Partnership not found' },
        { status: 404 }
      );
    }

    const becameApproved =
      (partnership.status === 'approved' || partnership.status === 'active') &&
      existing.status !== 'approved' &&
      existing.status !== 'active';

    const syncResult = await syncPartnershipRecordToPortal(partnership, {
      actorEmail: decoded.email,
      previousEmail: existing.email,
      provisionIfApproved: becameApproved,
      sendAgreement: becameApproved,
    }).catch((err) => {
      console.error('B2B portal sync warning on PUT /api/admin/partnerships/[id]:', err);
      return { mirroredApp: false, updatedAgency: false, credentials: null };
    });

    const portalLinkMap = await buildPortalLinkMapForPartnerships([partnership]).catch(() => new Map());

    return NextResponse.json({
      message: 'Partnership updated successfully',
      partnership: {
        ...serializePartnership(partnership as Record<string, unknown>),
        portalLink: portalLinkMap.get(partnership.id) ?? null,
      },
      portalSynced: syncResult.mirroredApp || syncResult.updatedAgency,
      credentials: syncResult.credentials,
    });

  } catch (error) {
    const bodyError = jsonBodyErrorResponse(error);
    if (bodyError) return bodyError;
    console.error('Error updating partnership:', error);
    return NextResponse.json(
      { error: 'Failed to update partnership' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const decoded = await verifyLiveAdminUser(request);
    
    if (!decoded || !isAdminRole(decoded.role)) {
      return NextResponse.json({ message: 'Unauthorized - Admin access required' }, { status: 403 });
    }

    const { id } = await params;

    const partnership = await prisma.partnership.delete({ where: { id } }).catch(() => null);

    if (!partnership) {
      return NextResponse.json(
        { error: 'Partnership not found' },
        { status: 404 }
      );
    }

    await syncPartnershipDeletionToPortal(partnership).catch((err) =>
      console.error('B2B portal cleanup warning on DELETE /api/admin/partnerships/[id]:', err),
    );

    return NextResponse.json({
      message: 'Partnership deleted successfully'
    });

  } catch (error) {
    console.error('Error deleting partnership:', error);
    return NextResponse.json(
      { error: 'Failed to delete partnership' },
      { status: 500 }
    );
  }
}
