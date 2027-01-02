import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/b2b-portal/prisma';
import { getSessionUser, isAdminRole } from '@/lib/b2b-portal/auth';
import { logActivity } from '@/lib/b2b-portal/activity';

const CreateAppointmentSchema = z.object({
  applicationId: z.string().trim().optional(),
  studentName: z.string().trim().min(2, 'Student name is required').max(140),
  passportNumber: z.string().trim().max(40).optional(),
  studentEmail: z.string().trim().email('Enter a valid email').max(140).optional().or(z.literal('')),
  studentPhone: z.string().trim().max(40).optional(),
  universityName: z.string().trim().min(2, 'University is required').max(180),
  programName: z.string().trim().max(180).optional(),
  intake: z.string().trim().max(60).optional(),
  appointmentType: z
    .enum(['ADMISSIONS_INTERVIEW', 'VISA_EMBASSY', 'PRE_DEPARTURE', 'UNIVERSITY_REP'])
    .default('ADMISSIONS_INTERVIEW'),
  preferredDate: z.string().trim().max(40).optional(),
  preferredSlot: z.string().trim().max(60).optional(),
  notes: z.string().trim().max(1500).optional(),
});

const UpdateAppointmentSchema = z.object({
  id: z.string().min(1),
  status: z.enum(['REQUESTED', 'CONFIRMED', 'COMPLETED', 'CANCELLED']),
  opsReply: z.string().trim().max(1500).optional(),
});

export async function GET(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = isAdminRole(user.role);
  const scopeWhere = admin ? {} : { agencyId: user.agencyId ?? '__none__' };
  const q = (request.nextUrl.searchParams.get('q') || '').trim().toLowerCase();
  const status = (request.nextUrl.searchParams.get('status') || '').trim();
  const type = (request.nextUrl.searchParams.get('type') || '').trim();

  const [appointments, applications] = await Promise.all([
    prisma.appointmentRequest.findMany({
      where: {
        ...scopeWhere,
        ...(status ? { status } : {}),
        ...(type ? { appointmentType: type } : {}),
      },
      orderBy: { createdAt: 'desc' },
      include: {
        agency: { select: { code: true, name: true, accountManagerName: true } },
      },
      take: 200,
    }),
    prisma.application.findMany({
      where: scopeWhere,
      orderBy: { updatedAt: 'desc' },
      include: {
        student: { select: { firstName: true, lastName: true, passportNumber: true, email: true, phone: true } },
        university: { select: { name: true } },
      },
      take: 100,
    }),
  ]);

  const filtered = q
    ? appointments.filter((a) =>
        `${a.requestNo} ${a.studentName} ${a.passportNumber || ''} ${a.universityName} ${a.programName || ''} ${a.studentEmail || ''} ${a.studentPhone || ''}`
          .toLowerCase()
          .includes(q)
      )
    : appointments;

  return NextResponse.json({
    appointments: filtered,
    applications: applications.map((a) => ({
      id: a.id,
      applicationNo: a.applicationNo,
      studentName: `${a.student.firstName} ${a.student.lastName}`.trim(),
      passportNumber: a.student.passportNumber || '',
      studentEmail: a.student.email || '',
      studentPhone: a.student.phone || '',
      universityName: a.university.name,
      programName: a.programNameSnapshot,
      intake: a.intake,
    })),
  });
}

export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = isAdminRole(user.role);
  const agencyId =
    user.agencyId ||
    user.previewAgencyId ||
    (admin ? (await prisma.agency.findFirst({ where: { status: 'ACTIVE' }, select: { id: true } }))?.id : null);

  if (!agencyId) {
    return NextResponse.json({ error: 'Partner agency account required.' }, { status: 400 });
  }

  const parsed = CreateAppointmentSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid appointment request' },
      { status: 400 }
    );
  }

  const agency = await prisma.agency.findUnique({
    where: { id: agencyId },
    select: { id: true, accountManagerName: true },
  });
  if (!agency) return NextResponse.json({ error: 'Agency not found.' }, { status: 404 });

  const count = await prisma.appointmentRequest.count();
  const requestNo = `APT-2027-${String(count + 101).padStart(4, '0')}`;
  const d = parsed.data;

  const created = await prisma.appointmentRequest.create({
    data: {
      requestNo,
      agencyId: agency.id,
      applicationId: d.applicationId || null,
      studentName: d.studentName,
      passportNumber: d.passportNumber || null,
      studentEmail: d.studentEmail || null,
      studentPhone: d.studentPhone || null,
      universityName: d.universityName,
      programName: d.programName || null,
      intake: d.intake || null,
      appointmentType: d.appointmentType,
      preferredDate: d.preferredDate || null,
      preferredSlot: d.preferredSlot || null,
      regionalManager: agency.accountManagerName || 'Admissions Desk',
      notes: d.notes || null,
      status: 'REQUESTED',
    },
  });

  await logActivity({
    agencyId: agency.id,
    userId: user.id,
    actorName: user.fullName,
    actorRole: user.role,
    action: 'REQUEST_APPOINTMENT',
    entityType: 'AppointmentRequest',
    entityId: created.id,
    summary: `Requested ${d.appointmentType.replace(/_/g, ' ')} (${requestNo}) for ${d.studentName} — ${d.universityName}`,
  });

  return NextResponse.json({ ok: true, appointment: created }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const parsed = UpdateAppointmentSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid update' },
      { status: 400 }
    );
  }

  const existing = await prisma.appointmentRequest.findUnique({ where: { id: parsed.data.id } });
  if (!existing) return NextResponse.json({ error: 'Appointment request not found.' }, { status: 404 });

  const admin = isAdminRole(user.role);
  if (!admin && existing.agencyId !== user.agencyId) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }
  if (!admin && parsed.data.status !== 'CANCELLED') {
    return NextResponse.json(
      { error: 'Only Admissions Ops can confirm or complete appointments.' },
      { status: 403 }
    );
  }

  const updated = await prisma.appointmentRequest.update({
    where: { id: existing.id },
    data: {
      status: parsed.data.status,
      ...(parsed.data.opsReply !== undefined ? { opsReply: parsed.data.opsReply || null } : {}),
    },
  });

  return NextResponse.json({ ok: true, appointment: updated });
}
