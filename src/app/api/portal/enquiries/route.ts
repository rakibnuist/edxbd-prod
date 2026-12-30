import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/b2b-portal/prisma';
import { getSessionUser, isAdminRole } from '@/lib/b2b-portal/auth';
import { logActivity } from '@/lib/b2b-portal/activity';

const CreateEnquirySchema = z.object({
  studentId: z.string().optional(),
  studentName: z.string().trim().min(2).max(120),
  nationality: z.string().trim().min(2).max(80),
  highestQualification: z.string().trim().min(2).max(120),
  academicPercent: z.number().min(0).max(100).nullable().optional(),
  englishScore: z.string().trim().max(80).optional(),
  studyGapYears: z.number().min(0).max(30).nullable().optional(),
  preferredDestination: z.string().trim().default('china'),
  preferredLevel: z.string().trim().min(2).max(60),
  preferredStudyArea: z.string().trim().min(2).max(120),
  preferredIntake: z.string().trim().min(2).max(60),
  budgetMaxUsd: z.number().int().min(0).max(100000).nullable().optional(),
  fundingPreference: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(2000).optional(),
});

export async function GET(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = isAdminRole(user.role);
  const status = (request.nextUrl.searchParams.get('status') || '').trim();

  const enquiries = await prisma.enquiry.findMany({
    where: {
      ...(admin ? {} : { agencyId: user.agencyId ?? '__none__' }),
      ...(status ? { status } : {}),
    },
    orderBy: { updatedAt: 'desc' },
    include: {
      agency: { select: { name: true, code: true } },
      options: {
        include: {
          university: { select: { id: true, name: true, city: true, logo: true } },
        },
      },
      messages: { orderBy: { createdAt: 'asc' } },
    },
    take: 100,
  });

  return NextResponse.json({ enquiries });
}

export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await request.json();
  const parsed = CreateEnquirySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid enquiry fields' },
      { status: 400 }
    );
  }

  let agencyId = user.agencyId;
  if (!agencyId && isAdminRole(user.role)) {
    const first = await prisma.agency.findFirst({ where: { status: 'ACTIVE' } });
    agencyId = first?.id ?? null;
  }
  if (!agencyId) {
    return NextResponse.json({ error: 'Agency context required' }, { status: 400 });
  }

  const count = await prisma.enquiry.count();
  const enquiryNo = `ENQ-2027-${String(count + 101).padStart(4, '0')}`;

  const d = parsed.data;
  const enquiry = await prisma.enquiry.create({
    data: {
      enquiryNo,
      agencyId,
      studentId: d.studentId || null,
      studentName: d.studentName,
      nationality: d.nationality,
      highestQualification: d.highestQualification,
      academicPercent: d.academicPercent ?? null,
      englishScore: d.englishScore || null,
      studyGapYears: d.studyGapYears ?? null,
      preferredDestination: d.preferredDestination,
      preferredLevel: d.preferredLevel,
      preferredStudyArea: d.preferredStudyArea,
      preferredIntake: d.preferredIntake,
      budgetMaxUsd: d.budgetMaxUsd ?? null,
      fundingPreference: d.fundingPreference || 'Self-Funded / Open to Scholarship',
      notes: d.notes || null,
      messages: {
        create: {
          authorId: user.id,
          authorName: user.fullName,
          authorRole: user.role,
          message: `Requested tailored program options for ${d.studentName} (${d.preferredLevel} — ${d.preferredStudyArea}, ${d.preferredIntake}).`,
        },
      },
    },
    include: { options: true, messages: true },
  });

  await logActivity({
    agencyId,
    userId: user.id,
    actorName: user.fullName,
    actorRole: user.role,
    action: 'CREATE_ENQUIRY',
    entityType: 'Enquiry',
    entityId: enquiry.id,
    summary: `Requested program options (${enquiryNo}) for ${d.studentName}`,
  });

  return NextResponse.json({ ok: true, enquiry }, { status: 201 });
}
