import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/b2b-portal/prisma';
import { getSessionUser, isAdminRole } from '@/lib/b2b-portal/auth';

const EventReqSchema = z.object({
  universityId: z.string().min(1),
  eventType: z.enum([
    'ONLINE_WEBINAR',
    'ON_SITE_FAIR',
    'COUNSELOR_TRAINING',
    'ONE_ON_ONE_ASSESSMENT',
  ]),
  preferredDate: z.string().trim().min(4).max(40),
  expectedSeats: z.number().int().min(1).max(2000).default(25),
  notes: z.string().trim().max(1000).optional(),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = isAdminRole(user.role);
  const [universities, requests] = await Promise.all([
    prisma.university.findMany({
      where: { isActive: true, hasEnglishPrograms: true },
      orderBy: [{ isFeatured: 'desc' }, { rankingWorld: 'asc' }],
      take: 36,
      select: {
        id: true,
        name: true,
        city: true,
        logo: true,
        isCscDesignated: true,
        isMoeMbbsListed: true,
        commercialModel: true,
        repContactName: true,
        repContactEmail: true,
        repContactWhatsapp: true,
        destination: { select: { name: true } },
      },
    }),
    prisma.universityEventRequest.findMany({
      where: admin ? {} : { agencyId: user.agencyId ?? '__none__' },
      orderBy: { createdAt: 'desc' },
      include: {
        university: { select: { name: true, city: true } },
        agency: { select: { code: true, name: true } },
      },
      take: 50,
    }),
  ]);

  return NextResponse.json({ universities, requests });
}

export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let agencyId = user.agencyId;
  if (!agencyId && isAdminRole(user.role)) {
    const first = await prisma.agency.findFirst({ where: { status: 'ACTIVE' } });
    agencyId = first?.id ?? null;
  }
  if (!agencyId) return NextResponse.json({ error: 'Agency required' }, { status: 400 });

  const parsed = EventReqSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: 'Invalid event request' }, { status: 400 });

  const eventRequest = await prisma.universityEventRequest.create({
    data: {
      agencyId,
      universityId: parsed.data.universityId,
      eventType: parsed.data.eventType,
      preferredDate: parsed.data.preferredDate,
      expectedSeats: parsed.data.expectedSeats,
      notes: parsed.data.notes || null,
    },
  });

  return NextResponse.json({ ok: true, eventRequest }, { status: 201 });
}
