import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/b2b-portal/prisma';
import { getSessionUser, isAdminRole } from '@/lib/b2b-portal/auth';

const CreateAnnouncementSchema = z.object({
  destinationId: z.string().nullable().optional(),
  category: z.enum(['DEADLINE', 'FEE_WAIVER', 'SCHOLARSHIP', 'POLICY', 'UPDATE']).default('UPDATE'),
  title: z.string().trim().min(4).max(200),
  summary: z.string().trim().min(4).max(320),
  body: z.string().trim().min(6).max(3000),
  intakeLabel: z.string().trim().max(60).optional(),
  deadlineDate: z.string().optional(),
  isPinned: z.boolean().optional(),
});

export async function GET(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const category = (request.nextUrl.searchParams.get('category') || '').trim();
  const announcements = await prisma.portalAnnouncement.findMany({
    where: category ? { category } : {},
    orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
    include: { destination: { select: { name: true, slug: true } } },
    take: 60,
  });

  return NextResponse.json({ announcements });
}

export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user || !isAdminRole(user.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const parsed = CreateAnnouncementSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid announcement' }, { status: 400 });
  }

  const d = parsed.data;
  const announcement = await prisma.portalAnnouncement.create({
    data: {
      destinationId: d.destinationId || null,
      category: d.category,
      title: d.title,
      summary: d.summary,
      body: d.body,
      intakeLabel: d.intakeLabel || null,
      deadlineDate: d.deadlineDate ? new Date(d.deadlineDate) : null,
      isPinned: Boolean(d.isPinned),
    },
  });

  return NextResponse.json({ ok: true, announcement }, { status: 201 });
}
