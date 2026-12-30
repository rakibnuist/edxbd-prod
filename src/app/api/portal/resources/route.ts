import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/b2b-portal/prisma';
import { getSessionUser, isAdminRole } from '@/lib/b2b-portal/auth';

const CreateResourceSchema = z.object({
  destinationId: z.string().nullable().optional(),
  resourceType: z.enum(['COUNTRY_GUIDE', 'BROCHURE', 'PRESENTATION', 'VISA_SOP', 'VIDEO', 'CHECKLIST']),
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().min(5).max(500),
  fileUrl: z.string().trim().min(2).max(500),
});

export async function GET(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const destinationSlug = (request.nextUrl.searchParams.get('destination') || '').trim();
  const [destinations, resources] = await Promise.all([
    prisma.destination.findMany({
      orderBy: { displayOrder: 'asc' },
      select: { id: true, slug: true, name: true, status: true },
    }),
    prisma.partnerResource.findMany({
      where: destinationSlug ? { destination: { slug: destinationSlug } } : {},
      orderBy: { createdAt: 'desc' },
      include: { destination: { select: { name: true, slug: true } } },
    }),
  ]);

  return NextResponse.json({ destinations, resources });
}

export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user || !isAdminRole(user.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }
  const parsed = CreateResourceSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: 'Invalid resource' }, { status: 400 });

  const resource = await prisma.partnerResource.create({ data: parsed.data });
  return NextResponse.json({ ok: true, resource }, { status: 201 });
}
