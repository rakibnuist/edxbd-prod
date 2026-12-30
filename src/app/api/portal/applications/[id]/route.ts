import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/b2b-portal/prisma';
import { getSessionUser, isAdminRole } from '@/lib/b2b-portal/auth';
import { dispatchWebhook } from '@/lib/b2b-portal/webhook';

const PatchApplicationSchema = z.object({
  status: z.string().optional(),
  visaStatus: z.string().optional(),
  appFeePaid: z.boolean().optional(),
  tuitionPaidLocal: z.number().int().min(0).optional(),
  internalNotes: z.string().max(2000).optional(),
  agencyNotes: z.string().max(2000).optional(),
  offerLetterUrl: z.string().max(500).optional(),
  jwFormUrl: z.string().max(500).optional(),
  statusNote: z.string().max(1000).optional(),
});

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await context.params;
  const application = await prisma.application.findUnique({
    where: { id },
    include: {
      student: true,
      agency: true,
      destination: true,
      university: { include: { fees: true, scholarships: true } },
      program: true,
      documents: { orderBy: { createdAt: 'desc' } },
      events: { orderBy: { createdAt: 'desc' } },
      ledgerEntries: { orderBy: { createdAt: 'desc' } },
    },
  });

  if (!application) {
    return NextResponse.json({ error: 'Application not found' }, { status: 404 });
  }

  const admin = isAdminRole(user.role);
  if (!admin && application.agencyId !== user.agencyId) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  return NextResponse.json({
    application: {
      ...application,
      internalNotes: admin ? application.internalNotes : null,
      checklist: JSON.parse(application.destination.documentChecklistJson || '[]'),
    },
  });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await context.params;
  const existing = await prisma.application.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: 'Application not found' }, { status: 404 });

  const admin = isAdminRole(user.role);
  if (!admin && existing.agencyId !== user.agencyId) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const body = await request.json();
  const parsed = PatchApplicationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid update data' }, { status: 400 });
  }

  const updateData: Record<string, unknown> = {};
  if (parsed.data.agencyNotes !== undefined) {
    updateData.agencyNotes = parsed.data.agencyNotes;
  }

  let statusChanged = false;
  if (admin) {
    if (parsed.data.status && parsed.data.status !== existing.status) {
      updateData.status = parsed.data.status;
      statusChanged = true;
      if (parsed.data.status === 'OFFICIAL_OFFER_JW') updateData.visaStatus = 'JW_ISSUED';
      if (parsed.data.status === 'VISA_APPROVED') updateData.visaStatus = 'VISA_APPROVED';
    }
    if (parsed.data.visaStatus !== undefined) updateData.visaStatus = parsed.data.visaStatus;
    if (parsed.data.appFeePaid !== undefined) updateData.appFeePaid = parsed.data.appFeePaid;
    if (parsed.data.tuitionPaidLocal !== undefined) updateData.tuitionPaidLocal = parsed.data.tuitionPaidLocal;
    if (parsed.data.internalNotes !== undefined) {
      updateData.internalNotes = parsed.data.internalNotes;
    }
    if (parsed.data.offerLetterUrl !== undefined) {
      updateData.offerLetterUrl = parsed.data.offerLetterUrl || null;
    }
    if (parsed.data.jwFormUrl !== undefined) {
      updateData.jwFormUrl = parsed.data.jwFormUrl || null;
    }
  }

  const updated = await prisma.application.update({
    where: { id },
    data: updateData,
  });

  if (statusChanged) {
    await prisma.applicationEvent.create({
      data: {
        applicationId: id,
        authorId: user.id,
        authorName: user.fullName,
        authorRole: user.role,
        eventType: 'STATUS_CHANGE',
        message:
          parsed.data.statusNote?.trim() ||
          `Application status updated from ${existing.status} to ${parsed.data.status}.`,
      },
    });

    // When marked ENROLLED on a commissionable application, move pending commission to APPROVED
    if (parsed.data.status === 'ENROLLED') {
      await prisma.ledgerEntry.updateMany({
        where: {
          applicationId: id,
          entryType: 'PARTNER_COMMISSION',
          status: 'PENDING',
        },
        data: { status: 'APPROVED' },
      });
    }

    await dispatchWebhook('application.status_changed', {
      applicationNo: existing.applicationNo,
      previousStatus: existing.status,
      newStatus: parsed.data.status,
    });
  }

  return NextResponse.json({ ok: true, application: updated });
}
