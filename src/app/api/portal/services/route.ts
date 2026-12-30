import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/b2b-portal/prisma';
import { getSessionUser, isAdminRole } from '@/lib/b2b-portal/auth';

const ServiceReqSchema = z.object({
  serviceType: z.enum([
    'CSCA_PREP',
    'AIRPORT_PICKUP',
    'DORMITORY_BOOKING',
    'APOSTILLE_TRANSLATION',
    'TUITION_REMITTANCE',
  ]),
  studentId: z.string().optional(),
  studentName: z.string().trim().min(2).max(120),
  destination: z.string().trim().default('China'),
  details: z.string().trim().min(5).max(1500),
  preferredDate: z.string().trim().max(40).optional(),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = isAdminRole(user.role);
  const requests = await prisma.alliedServiceRequest.findMany({
    where: admin ? {} : { agencyId: user.agencyId ?? '__none__' },
    orderBy: { createdAt: 'desc' },
    include: { agency: { select: { code: true, name: true } } },
    take: 80,
  });

  return NextResponse.json({ requests });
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

  const parsed = ServiceReqSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid service request' }, { status: 400 });
  }

  const count = await prisma.alliedServiceRequest.count();
  const requestNo = `SRV-2027-${String(count + 101).padStart(4, '0')}`;

  const reqRecord = await prisma.alliedServiceRequest.create({
    data: {
      requestNo,
      agencyId,
      studentId: parsed.data.studentId || null,
      serviceType: parsed.data.serviceType,
      studentName: parsed.data.studentName,
      destination: parsed.data.destination,
      details: parsed.data.details,
      preferredDate: parsed.data.preferredDate || null,
    },
  });

  return NextResponse.json({ ok: true, request: reqRecord }, { status: 201 });
}
