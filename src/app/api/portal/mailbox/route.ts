import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/b2b-portal/prisma';
import { getSessionUser, isAdminRole } from '@/lib/b2b-portal/auth';

const PatchMailboxSchema = z.object({
  ids: z.array(z.string().min(1)).min(1),
  action: z.enum(['MARK_READ', 'MARK_UNREAD', 'STAR', 'UNSTAR', 'TOGGLE_STAR']),
});

const CreateBroadcastSchema = z.object({
  destinationId: z.string().nullable().optional(),
  category: z.enum(['DEADLINE', 'FEE_WAIVER', 'SCHOLARSHIP', 'POLICY', 'UPDATE']).default('UPDATE'),
  senderName: z.string().trim().max(100).optional(),
  title: z.string().trim().min(4).max(200),
  summary: z.string().trim().min(4).max(320),
  body: z.string().trim().min(6).max(5000),
  intakeLabel: z.string().trim().max(60).optional(),
  deadlineDate: z.string().optional(),
  attachmentUrl: z.string().trim().max(400).optional(),
  isPinned: z.boolean().optional(),
});

export async function GET(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const q = (request.nextUrl.searchParams.get('q') || '').trim().toLowerCase();
  const filter = (request.nextUrl.searchParams.get('filter') || 'all').toLowerCase();
  const summaryOnly = request.nextUrl.searchParams.get('summary') === '1';

  const [announcements, states, destinations] = await Promise.all([
    prisma.portalAnnouncement.findMany({
      orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
      include: { destination: { select: { id: true, name: true, slug: true } } },
      take: 100,
    }),
    prisma.announcementState.findMany({
      where: { userId: user.id },
    }),
    summaryOnly
      ? Promise.resolve([])
      : prisma.destination.findMany({
          where: { status: 'ACTIVE' },
          orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
          select: { id: true, name: true, slug: true },
        }),
  ]);

  const stateMap = new Map(states.map((s) => [s.announcementId, s]));

  const items = announcements.map((a) => {
    const st = stateMap.get(a.id);
    return {
      id: a.id,
      category: a.category,
      senderName: a.senderName || 'Admissions Desk',
      title: a.title,
      summary: a.summary,
      body: a.body,
      intakeLabel: a.intakeLabel,
      deadlineDate: a.deadlineDate ? a.deadlineDate.toISOString() : null,
      attachmentUrl: a.attachmentUrl,
      isPinned: a.isPinned,
      destination: a.destination,
      isRead: Boolean(st?.isRead),
      isStarred: Boolean(st?.isStarred),
      createdAt: a.createdAt.toISOString(),
    };
  });

  const unreadCount = items.filter((i) => !i.isRead).length;
  const starredCount = items.filter((i) => i.isStarred).length;

  if (summaryOnly) {
    return NextResponse.json({ unreadCount, totalCount: items.length });
  }

  const filtered = items.filter((item) => {
    if (filter === 'unread' && item.isRead) return false;
    if (filter === 'starred' && !item.isStarred) return false;
    if (
      ['deadline', 'scholarship', 'fee_waiver', 'policy', 'update'].includes(filter) &&
      item.category.toLowerCase() !== filter
    ) {
      return false;
    }
    if (q) {
      const hay = `${item.title} ${item.summary} ${item.body} ${item.senderName} ${item.destination?.name || ''} ${item.intakeLabel || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return NextResponse.json({
    unreadCount,
    starredCount,
    totalCount: items.length,
    items: filtered,
    destinations,
  });
}

export async function PATCH(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const parsed = PatchMailboxSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid mailbox action' },
      { status: 400 }
    );
  }

  const { ids, action } = parsed.data;
  const now = new Date();

  for (const announcementId of ids) {
    const existing = await prisma.announcementState.findUnique({
      where: { announcementId_userId: { announcementId, userId: user.id } },
    });

    const nextIsRead =
      action === 'MARK_READ'
        ? true
        : action === 'MARK_UNREAD'
          ? false
          : existing?.isRead ?? false;

    const nextIsStarred =
      action === 'STAR'
        ? true
        : action === 'UNSTAR'
          ? false
          : action === 'TOGGLE_STAR'
            ? !(existing?.isStarred ?? false)
            : existing?.isStarred ?? false;

    await prisma.announcementState.upsert({
      where: { announcementId_userId: { announcementId, userId: user.id } },
      create: {
        announcementId,
        userId: user.id,
        isRead: nextIsRead,
        isStarred: nextIsStarred,
        readAt: nextIsRead ? now : null,
      },
      update: {
        isRead: nextIsRead,
        isStarred: nextIsStarred,
        readAt: nextIsRead ? (existing?.readAt ?? now) : null,
      },
    });
  }

  return NextResponse.json({ ok: true });
}

export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user || !isAdminRole(user.role)) {
    return NextResponse.json({ error: 'Only HQ Ops Admins can publish partner mail broadcasts.' }, { status: 403 });
  }

  const parsed = CreateBroadcastSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid broadcast fields' },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const created = await prisma.portalAnnouncement.create({
    data: {
      destinationId: d.destinationId || null,
      category: d.category,
      senderName: d.senderName || 'Admissions Desk',
      title: d.title,
      summary: d.summary,
      body: d.body,
      intakeLabel: d.intakeLabel || null,
      deadlineDate: d.deadlineDate ? new Date(d.deadlineDate) : null,
      attachmentUrl: d.attachmentUrl || null,
      isPinned: Boolean(d.isPinned),
    },
  });

  return NextResponse.json({ ok: true, announcement: created }, { status: 201 });
}
