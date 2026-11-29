import { NextRequest, NextResponse } from 'next/server';
import { FINANCE_ACTIVITY_TYPES, canAccessFinanceRole, isAdminRole } from '@/lib/auth';
import {
  canAccessLeadScope,
  findLinkedEmployeeForUser,
  isB2BRecord,
  verifyLiveAdminUser,
  verifyLiveStaffUser,
} from '@/lib/auth-user';
import { generatePublicToken, logActivityEvent } from '@/lib/crm-operations';
import { getDocsTemplateForProgram } from '@/lib/application-tracker';
import { jsonBodyErrorResponse, readLimitedJson } from '@/lib/request-body';
import { toSafeExternalUrl } from '@/lib/safe-url';
import prisma from '@/lib/prisma';

const ALLOWED_UNI_STATUSES = new Set([
  'documents', 'ready', 'submitted', 'pending', 'processing',
  'initial_review_pass', 'interview', 'pre_admission', 'admitted', 'returned', 'rejected',
]);
const ALLOWED_DOC_STATUSES = new Set(['pending', 'received', 'verified', 'rejected', 'not_required']);

async function resolvePortalActor(request: NextRequest) {
  const admin = await verifyLiveAdminUser(request);
  const staff = admin ? null : await verifyLiveStaffUser(request);
  const actor = admin || staff;
  if (!actor) return null;
  const employee = staff
    ? staff.employee
    : await findLinkedEmployeeForUser(actor.userId, actor.email);
  return { ...actor, employee };
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await resolvePortalActor(request);
    if (!actor) {
      return NextResponse.json({ message: 'Unauthorized - Staff access required' }, { status: 403 });
    }
    const isAdmin = isAdminRole(actor.role);
    const { id } = await params;
    const lead = await prisma.lead.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        country: true,
        leadMarket: true,
        isApplication: true,
        channelType: true,
        source: true,
        publicToken: true,
        publicEnabled: true,
        applicationStage: true,
        university: true,
        degree: true,
        gpa: true,
        visaDeadline: true,
        departureDate: true,
        nextFollowup: true,
        driveLink: true,
        assignedTo: true,
        assignedEmployeeId: true,
        riskFlag: true,
        medicalProgram: true,
        assessIntake: true,
        assessBudget: true,
      },
    });
    if (!lead) return NextResponse.json({ error: 'Lead not found' }, { status: 404 });
    if (!isAdmin && lead.leadMarket === 'China') {
      return NextResponse.json({ message: 'Unauthorized - China market data is restricted' }, { status: 403 });
    }
    if (!isAdmin && isB2BRecord(lead)) {
      return NextResponse.json({ message: 'Unauthorized - B2B partner data is restricted' }, { status: 403 });
    }
    if (!canAccessLeadScope({ role: actor.role, employee: actor.employee }, lead)) {
      return NextResponse.json({ message: 'Unauthorized - Lead assigned to another counselor' }, { status: 403 });
    }

    const canSeeFinance = canAccessFinanceRole(actor.role);
    const [universityApps, documents, activities] = await Promise.all([
      prisma.leadUniversityApp.findMany({ where: { leadId: id }, orderBy: { createdAt: 'desc' } }),
      prisma.leadDocument.findMany({ where: { leadId: id }, orderBy: { createdAt: 'asc' } }),
      prisma.activityEvent.findMany({
        where: {
          leadId: id,
          ...(canSeeFinance ? {} : { type: { notIn: [...FINANCE_ACTIVITY_TYPES] } }),
        },
        orderBy: { createdAt: 'desc' },
        take: 40,
      }),
    ]);

    return NextResponse.json(
      { lead, universityApps, documents, activities },
      { headers: { 'Cache-Control': 'no-store, private' } },
    );
  } catch {
    return NextResponse.json({ error: 'Failed to load student portal details' }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const decoded = await resolvePortalActor(request);
    if (!decoded) {
      return NextResponse.json({ message: 'Unauthorized - Staff access required' }, { status: 403 });
    }
    const isAdmin = isAdminRole(decoded.role);
    const actorEmployeeId = decoded.employee?.id || null;
    const { id } = await params;
    const lead = await prisma.lead.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        country: true,
        leadMarket: true,
        isApplication: true,
        channelType: true,
        source: true,
        publicToken: true,
        assignedTo: true,
        assignedEmployeeId: true,
        degree: true,
        program: true,
      },
    });
    if (!lead) return NextResponse.json({ error: 'Lead not found' }, { status: 404 });
    if (!isAdmin && lead.leadMarket === 'China') {
      return NextResponse.json({ message: 'Unauthorized - China market data is restricted' }, { status: 403 });
    }
    if (!isAdmin && isB2BRecord(lead)) {
      return NextResponse.json({ message: 'Unauthorized - B2B partner data is restricted' }, { status: 403 });
    }
    if (!canAccessLeadScope({ role: decoded.role, employee: decoded.employee }, lead)) {
      return NextResponse.json({ message: 'Unauthorized - Lead assigned to another counselor' }, { status: 403 });
    }

    const body = await readLimitedJson(request, 32 * 1024);
    const action = typeof body.action === 'string' ? body.action.trim() : '';

    if (action === 'ensure_token' || action === 'regenerate_token') {
      const nextToken = action === 'regenerate_token' || !lead.publicToken
        ? generatePublicToken()
        : lead.publicToken;
      await prisma.lead.update({
        where: { id },
        data: { publicToken: nextToken, publicEnabled: true },
      });
      const existingDocsCount = await prisma.leadDocument.count({ where: { leadId: id } });
      if (existingDocsCount === 0) {
        const reqDegree = typeof body.degree === 'string' && body.degree.trim() ? body.degree.trim() : lead.degree;
        const reqProgram = typeof body.program === 'string' && body.program.trim() ? body.program.trim() : lead.program;
        const templateDocs = getDocsTemplateForProgram(lead.country, reqDegree, reqProgram);
        await prisma.leadDocument.createMany({
          data: templateDocs.map((docType) => ({
            leadId: id,
            docType,
            status: 'pending',
            updatedBy: decoded.email,
          })),
        });
      }
      return NextResponse.json(
        { publicToken: nextToken, publicEnabled: true },
        { headers: { 'Cache-Control': 'no-store, private' } },
      );
    }

    if (action === 'seed_documents') {
      const existingDocs = await prisma.leadDocument.findMany({
        where: { leadId: id },
        select: { docType: true },
      });
      const existingSet = new Set(existingDocs.map((d) => d.docType.toLowerCase()));
      const reqDegree = typeof body.degree === 'string' && body.degree.trim() ? body.degree.trim() : lead.degree;
      const reqProgram = typeof body.program === 'string' && body.program.trim() ? body.program.trim() : lead.program;
      const templateDocs = getDocsTemplateForProgram(lead.country, reqDegree, reqProgram);
      const missing = templateDocs.filter((doc) => !existingSet.has(doc.toLowerCase()));
      if (missing.length) {
        await prisma.leadDocument.createMany({
          data: missing.map((docType) => ({
            leadId: id,
            docType,
            status: 'pending',
            updatedBy: decoded.email,
          })),
        });
      }
      const docs = await prisma.leadDocument.findMany({ where: { leadId: id }, orderBy: { createdAt: 'asc' } });
      return NextResponse.json({ documents: docs }, { headers: { 'Cache-Control': 'no-store, private' } });
    }

    if (action === 'add_university') {
      const university = typeof body.university === 'string' ? body.university.trim().slice(0, 180) : '';
      if (!university) return NextResponse.json({ error: 'University name is required.' }, { status: 400 });
      const status = typeof body.status === 'string' && ALLOWED_UNI_STATUSES.has(body.status)
        ? body.status
        : 'documents';
      const created = await prisma.leadUniversityApp.create({
        data: {
          leadId: id,
          university,
          program: typeof body.program === 'string' ? body.program.trim().slice(0, 160) || null : null,
          status,
          applicationId: typeof body.applicationId === 'string' ? body.applicationId.trim().slice(0, 80) || null : null,
          notes: typeof body.notes === 'string' ? body.notes.trim().slice(0, 500) || null : null,
          updatedBy: decoded.email,
        },
      });
      void logActivityEvent({
        type: 'uni_app_status',
        actorName: decoded.email,
        actorUserId: decoded.userId,
        employeeId: actorEmployeeId,
        leadId: id,
        leadName: lead.name,
        toValue: `${university} (${status})`,
      });
      return NextResponse.json(created, { status: 201, headers: { 'Cache-Control': 'no-store, private' } });
    }

    if (action === 'add_document') {
      const docType = typeof body.docType === 'string' ? body.docType.trim().slice(0, 160) : '';
      if (!docType) return NextResponse.json({ error: 'Document name is required.' }, { status: 400 });
      const created = await prisma.leadDocument.create({
        data: {
          leadId: id,
          docType,
          status: typeof body.status === 'string' && ALLOWED_DOC_STATUSES.has(body.status) ? body.status : 'pending',
          notes: typeof body.notes === 'string' ? body.notes.trim().slice(0, 500) || null : null,
          updatedBy: decoded.email,
        },
      });
      return NextResponse.json(created, { status: 201, headers: { 'Cache-Control': 'no-store, private' } });
    }

    if (action === 'reply_student' || action === 'add_note') {
      const message = typeof body.message === 'string' ? body.message.trim().slice(0, 1500) : '';
      if (!message) return NextResponse.json({ error: 'Message text is required.' }, { status: 400 });
      await logActivityEvent({
        type: action === 'add_note' ? 'note' : 'reply_to_student',
        actorName: decoded.email,
        actorUserId: decoded.userId,
        employeeId: actorEmployeeId,
        leadId: id,
        leadName: lead.name,
        details: message,
      });
      return NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store, private' } });
    }

    return NextResponse.json({ error: 'Unsupported portal action.' }, { status: 400 });
  } catch (error) {
    const bodyError = jsonBodyErrorResponse(error);
    if (bodyError) return bodyError;
    return NextResponse.json({ error: 'Failed to update portal record' }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const decoded = await resolvePortalActor(request);
    if (!decoded) {
      return NextResponse.json({ message: 'Unauthorized - Staff access required' }, { status: 403 });
    }
    const isAdmin = isAdminRole(decoded.role);
    const actorEmployeeId = decoded.employee?.id || null;
    const { id } = await params;
    const lead = await prisma.lead.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        leadMarket: true,
        isApplication: true,
        channelType: true,
        source: true,
        assignedTo: true,
        assignedEmployeeId: true,
      },
    });
    if (!lead) return NextResponse.json({ error: 'Lead not found' }, { status: 404 });
    if (!isAdmin && lead.leadMarket === 'China') {
      return NextResponse.json({ message: 'Unauthorized - China market data is restricted' }, { status: 403 });
    }
    if (!isAdmin && isB2BRecord(lead)) {
      return NextResponse.json({ message: 'Unauthorized - B2B partner data is restricted' }, { status: 403 });
    }
    if (!canAccessLeadScope({ role: decoded.role, employee: decoded.employee }, lead)) {
      return NextResponse.json({ message: 'Unauthorized - Lead assigned to another counselor' }, { status: 403 });
    }

    const body = await readLimitedJson(request, 32 * 1024);
    const kind = typeof body.kind === 'string' ? body.kind : '';
    const itemId = typeof body.itemId === 'string' ? body.itemId : '';
    if (!itemId) return NextResponse.json({ error: 'itemId is required.' }, { status: 400 });

    if (kind === 'university') {
      const existing = await prisma.leadUniversityApp.findFirst({ where: { id: itemId, leadId: id } });
      if (!existing) return NextResponse.json({ error: 'University application not found.' }, { status: 404 });
      const status = typeof body.status === 'string' && ALLOWED_UNI_STATUSES.has(body.status)
        ? body.status
        : existing.status;
      const updated = await prisma.leadUniversityApp.update({
        where: { id: itemId },
        data: {
          status,
          ...(typeof body.applicationId === 'string' ? { applicationId: body.applicationId.trim().slice(0, 80) || null } : {}),
          ...(typeof body.notes === 'string' ? { notes: body.notes.trim().slice(0, 500) || null } : {}),
          updatedBy: decoded.email,
        },
      });
      if (status !== existing.status) {
        void logActivityEvent({
          type: 'uni_app_status',
          actorName: decoded.email,
          actorUserId: decoded.userId,
          employeeId: actorEmployeeId,
          leadId: id,
          leadName: lead.name,
          fromValue: `${existing.university}: ${existing.status}`,
          toValue: `${existing.university}: ${status}`,
        });
      }
      return NextResponse.json(updated, { headers: { 'Cache-Control': 'no-store, private' } });
    }

    if (kind === 'document') {
      const existing = await prisma.leadDocument.findFirst({ where: { id: itemId, leadId: id } });
      if (!existing) return NextResponse.json({ error: 'Document item not found.' }, { status: 404 });
      const status = typeof body.status === 'string' && ALLOWED_DOC_STATUSES.has(body.status)
        ? body.status
        : existing.status;
      const fileUrl = body.fileUrl === null
        ? null
        : typeof body.fileUrl === 'string' && body.fileUrl.trim()
          ? toSafeExternalUrl(body.fileUrl, 1000)
          : undefined;
      if (typeof body.fileUrl === 'string' && body.fileUrl.trim() && !fileUrl) {
        return NextResponse.json({ error: 'Document link must be a valid http(s) URL.' }, { status: 400 });
      }
      const updated = await prisma.leadDocument.update({
        where: { id: itemId },
        data: {
          status,
          ...(fileUrl !== undefined ? { fileUrl } : {}),
          ...(typeof body.notes === 'string' ? { notes: body.notes.trim().slice(0, 500) || null } : {}),
          updatedBy: decoded.email,
        },
      });
      void logActivityEvent({
        type: 'document_updated',
        actorName: decoded.email,
        actorUserId: decoded.userId,
        employeeId: actorEmployeeId,
        leadId: id,
        leadName: lead.name,
        fromValue: `${existing.docType}: ${existing.status}`,
        toValue: `${existing.docType}: ${status}`,
      });
      return NextResponse.json(updated, { headers: { 'Cache-Control': 'no-store, private' } });
    }

    return NextResponse.json({ error: 'Invalid kind.' }, { status: 400 });
  } catch (error) {
    const bodyError = jsonBodyErrorResponse(error);
    if (bodyError) return bodyError;
    return NextResponse.json({ error: 'Failed to update record' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const decoded = await resolvePortalActor(request);
    if (!decoded) {
      return NextResponse.json({ message: 'Unauthorized - Staff access required' }, { status: 403 });
    }
    const isAdmin = isAdminRole(decoded.role);
    const actorEmployeeId = decoded.employee?.id || null;

    const { id } = await params;
    const lead = await prisma.lead.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        leadMarket: true,
        isApplication: true,
        channelType: true,
        source: true,
        assignedTo: true,
        assignedEmployeeId: true,
      },
    });
    if (!lead) return NextResponse.json({ error: 'Lead not found' }, { status: 404 });
    if (!isAdmin && lead.leadMarket === 'China') {
      return NextResponse.json({ message: 'Unauthorized - China market data is restricted' }, { status: 403 });
    }
    if (!isAdmin && isB2BRecord(lead)) {
      return NextResponse.json({ message: 'Unauthorized - B2B partner data is restricted' }, { status: 403 });
    }
    if (!canAccessLeadScope({ role: decoded.role, employee: decoded.employee }, lead)) {
      return NextResponse.json({ message: 'Unauthorized - Lead assigned to another counselor' }, { status: 403 });
    }

    const url = new URL(request.url);
    const kind = url.searchParams.get('kind') || '';
    const itemId = url.searchParams.get('itemId') || '';
    if (!itemId) {
      return NextResponse.json({ error: 'itemId query parameter is required.' }, { status: 400 });
    }

    if (kind === 'university') {
      const existing = await prisma.leadUniversityApp.findFirst({ where: { id: itemId, leadId: id } });
      if (!existing) return NextResponse.json({ error: 'University application not found.' }, { status: 404 });
      await prisma.leadUniversityApp.delete({ where: { id: itemId } });
      void logActivityEvent({
        type: 'uni_app_removed',
        actorName: decoded.email,
        actorUserId: decoded.userId,
        employeeId: actorEmployeeId,
        leadId: id,
        leadName: lead.name,
        fromValue: existing.university,
      });
      return NextResponse.json({ deleted: true, id: itemId }, { headers: { 'Cache-Control': 'no-store, private' } });
    }

    if (kind === 'document') {
      const existing = await prisma.leadDocument.findFirst({ where: { id: itemId, leadId: id } });
      if (!existing) return NextResponse.json({ error: 'Document item not found.' }, { status: 404 });
      await prisma.leadDocument.delete({ where: { id: itemId } });
      return NextResponse.json({ deleted: true, id: itemId }, { headers: { 'Cache-Control': 'no-store, private' } });
    }

    return NextResponse.json({ error: 'Invalid kind. Must be university or document.' }, { status: 400 });
  } catch {
    return NextResponse.json({ error: 'Failed to delete portal record' }, { status: 500 });
  }
}
