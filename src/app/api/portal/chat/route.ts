import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/b2b-portal/prisma';
import { getSessionUser, isAdminRole } from '@/lib/b2b-portal/auth';

const SendChatSchema = z.object({
  channel: z.enum(['SUPPORT', 'APPLICATION', 'UNIVERSITY', 'STUDENT']),
  roomKey: z.string().trim().min(1).max(160),
  roomTitle: z.string().trim().min(1).max(200),
  body: z.string().trim().min(1, 'Message cannot be empty').max(3000),
  agencyId: z.string().trim().optional(),
});

export interface ChatThreadSummary {
  channel: 'SUPPORT' | 'APPLICATION' | 'UNIVERSITY' | 'STUDENT';
  roomKey: string;
  title: string;
  subtitle: string;
  badge?: string;
  lastMessage?: string;
  lastAt?: string;
  href?: string;
  agencyId: string;
}

export async function GET(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = isAdminRole(user.role);
  const defaultAgencyId =
    user.agencyId ||
    user.previewAgencyId ||
    (admin ? (await prisma.agency.findFirst({ where: { status: 'ACTIVE' }, select: { id: true } }))?.id : null) ||
    '__none__';
  const scopeWhere = admin ? {} : { agencyId: defaultAgencyId };

  const selectedChannel = (request.nextUrl.searchParams.get('channel') || 'APPLICATION').toUpperCase();
  const selectedRoom = (request.nextUrl.searchParams.get('roomKey') || '').trim();

  const [applications, students, universities, directMessages] = await Promise.all([
    prisma.application.findMany({
      where: scopeWhere,
      orderBy: { updatedAt: 'desc' },
      include: {
        student: { select: { firstName: true, lastName: true } },
        university: { select: { name: true } },
        destination: { select: { name: true } },
        events: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: { message: true, createdAt: true },
        },
      },
      take: 60,
    }),
    prisma.student.findMany({
      where: { ...scopeWhere, isArchived: false },
      orderBy: { updatedAt: 'desc' },
      select: { id: true, studentCode: true, firstName: true, lastName: true, nationality: true, agencyId: true, updatedAt: true },
      take: 60,
    }),
    prisma.university.findMany({
      where: { isActive: true, destination: { status: 'ACTIVE' } },
      orderBy: [{ isFeatured: 'desc' }, { name: 'asc' }],
      select: { id: true, name: true, city: true, destination: { select: { name: true } } },
      take: 40,
    }),
    prisma.portalChatMessage.findMany({
      where: scopeWhere,
      orderBy: { createdAt: 'desc' },
      take: 250,
    }),
  ]);

  const latestByRoom = new Map<string, { body: string; createdAt: string }>();
  for (const m of directMessages) {
    const key = `${m.channel}:${m.roomKey}`;
    if (!latestByRoom.has(key)) {
      latestByRoom.set(key, { body: m.body, createdAt: m.createdAt.toISOString() });
    }
  }

  const threads: Record<'SUPPORT' | 'APPLICATION' | 'UNIVERSITY' | 'STUDENT', ChatThreadSummary[]> = {
    SUPPORT: [
      {
        channel: 'SUPPORT',
        roomKey: `support:${defaultAgencyId}`,
        title: 'Partner Support & Account Manager',
        subtitle: user.accountManager.name,
        badge: 'Desk',
        lastMessage:
          latestByRoom.get(`SUPPORT:support:${defaultAgencyId}`)?.body ||
          'Start a direct support thread with your dedicated Account Manager.',
        lastAt: latestByRoom.get(`SUPPORT:support:${defaultAgencyId}`)?.createdAt,
        agencyId: defaultAgencyId,
      },
      {
        channel: 'SUPPORT',
        roomKey: `finance:${defaultAgencyId}`,
        title: 'Accounts, Wallet & Commission Desk',
        subtitle: 'Invoices, top-ups & payout verification',
        badge: 'Finance',
        lastMessage:
          latestByRoom.get(`SUPPORT:finance:${defaultAgencyId}`)?.body ||
          'Ask about wallet top-ups, invoices, or commission claims.',
        lastAt: latestByRoom.get(`SUPPORT:finance:${defaultAgencyId}`)?.createdAt,
        agencyId: defaultAgencyId,
      },
    ],
    APPLICATION: applications.map((app) => ({
      channel: 'APPLICATION',
      roomKey: app.id,
      title: `${app.student.firstName} ${app.student.lastName}`.trim(),
      subtitle: `${app.university.name}, ${app.destination.name}`,
      badge: app.applicationNo,
      lastMessage: app.events[0]?.message || `${app.programNameSnapshot} · ${app.status.replace(/_/g, ' ')}`,
      lastAt: (app.events[0]?.createdAt ?? app.updatedAt).toISOString(),
      href: `/portal/applications/${app.id}`,
      agencyId: app.agencyId,
    })),
    UNIVERSITY: universities.map((uni) => {
      const rk = `uni:${uni.id}`;
      const last = latestByRoom.get(`UNIVERSITY:${rk}`);
      return {
        channel: 'UNIVERSITY',
        roomKey: rk,
        title: uni.name,
        subtitle: `${uni.city}, ${uni.destination.name}`,
        badge: uni.destination.name,
        lastMessage: last?.body || 'Ask about quotas, scholarships, or entry rules.',
        lastAt: last?.createdAt,
        agencyId: defaultAgencyId,
      };
    }),
    STUDENT: students.map((st) => {
      const rk = `student:${st.id}`;
      const last = latestByRoom.get(`STUDENT:${rk}`);
      return {
        channel: 'STUDENT',
        roomKey: rk,
        title: `${st.firstName} ${st.lastName}`.trim(),
        subtitle: st.nationality,
        badge: st.studentCode,
        lastMessage: last?.body || 'Counselor & admissions notes for this student.',
        lastAt: last?.createdAt || st.updatedAt.toISOString(),
        agencyId: st.agencyId,
      };
    }),
  };

  let messages: Array<{
    id: string;
    authorName: string;
    authorRole: string;
    body: string;
    eventType?: string;
    createdAt: string;
  }> = [];

  if (selectedRoom) {
    if (selectedChannel === 'APPLICATION') {
      const app = await prisma.application.findUnique({
        where: { id: selectedRoom },
        select: { id: true, agencyId: true },
      });
      if (app && (admin || app.agencyId === user.agencyId)) {
        const events = await prisma.applicationEvent.findMany({
          where: { applicationId: app.id },
          orderBy: { createdAt: 'asc' },
          take: 120,
        });
        messages = events.map((ev) => ({
          id: ev.id,
          authorName: ev.authorName,
          authorRole: ev.authorRole,
          body: ev.message,
          eventType: ev.eventType,
          createdAt: ev.createdAt.toISOString(),
        }));
      }
    } else if (['SUPPORT', 'UNIVERSITY', 'STUDENT'].includes(selectedChannel)) {
      const rows = await prisma.portalChatMessage.findMany({
        where: {
          ...scopeWhere,
          channel: selectedChannel,
          roomKey: selectedRoom,
        },
        orderBy: { createdAt: 'asc' },
        take: 120,
      });
      messages = rows.map((r) => ({
        id: r.id,
        authorName: r.authorName,
        authorRole: r.authorRole,
        body: r.body,
        createdAt: r.createdAt.toISOString(),
      }));
    }
  }

  return NextResponse.json({
    threads,
    messages,
  });
}

export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const parsed = SendChatSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid chat message' },
      { status: 400 }
    );
  }

  const admin = isAdminRole(user.role);
  const { channel, roomKey, roomTitle, body, agencyId: requestedAgencyId } = parsed.data;

  if (channel === 'APPLICATION') {
    const app = await prisma.application.findUnique({ where: { id: roomKey } });
    if (!app) return NextResponse.json({ error: 'Application thread not found' }, { status: 404 });
    if (!admin && app.agencyId !== user.agencyId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    const created = await prisma.applicationEvent.create({
      data: {
        applicationId: app.id,
        authorId: user.id,
        authorName: user.fullName,
        authorRole: user.role,
        eventType: 'MESSAGE',
        message: body,
      },
    });
    return NextResponse.json({
      ok: true,
      message: {
        id: created.id,
        authorName: created.authorName,
        authorRole: created.authorRole,
        body: created.message,
        eventType: created.eventType,
        createdAt: created.createdAt.toISOString(),
      },
    });
  }

  const targetAgencyId =
    user.agencyId ||
    (admin ? requestedAgencyId || user.previewAgencyId : null) ||
    (admin ? (await prisma.agency.findFirst({ where: { status: 'ACTIVE' }, select: { id: true } }))?.id : null);

  if (!targetAgencyId) {
    return NextResponse.json({ error: 'Partner agency context required' }, { status: 400 });
  }

  const created = await prisma.portalChatMessage.create({
    data: {
      agencyId: targetAgencyId,
      channel,
      roomKey,
      roomTitle,
      authorId: user.id,
      authorName: user.fullName,
      authorRole: user.role,
      body,
    },
  });

  return NextResponse.json({
    ok: true,
    message: {
      id: created.id,
      authorName: created.authorName,
      authorRole: created.authorRole,
      body: created.body,
      createdAt: created.createdAt.toISOString(),
    },
  });
}
