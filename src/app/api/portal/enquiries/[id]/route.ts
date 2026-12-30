import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/b2b-portal/prisma';
import { getSessionUser, isAdminRole } from '@/lib/b2b-portal/auth';

const UpdateSchema = z.object({
  status: z.enum(['REQUESTED', 'OPTIONS_SENT', 'CONVERTED', 'ARCHIVED']).optional(),
  message: z.string().trim().min(1).max(2000).optional(),
  addOption: z
    .object({
      universityId: z.string().min(1),
      programId: z.string().optional(),
      programTitle: z.string().trim().min(2).max(160),
      level: z.string().trim().min(2).max(60),
      tuitionNote: z.string().trim().min(2).max(200),
      scholarshipNote: z.string().trim().max(300).optional(),
      commercialNote: z.string().trim().max(300).optional(),
      opsRecommendation: z.string().trim().max(500).optional(),
    })
    .optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await context.params;
  const existing = await prisma.enquiry.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: 'Enquiry not found' }, { status: 404 });

  const admin = isAdminRole(user.role);
  if (!admin && existing.agencyId !== user.agencyId) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const parsed = UpdateSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid enquiry update' }, { status: 400 });
  }

  if (parsed.data.addOption && admin) {
    const opt = parsed.data.addOption;
    await prisma.enquiryOption.create({
      data: {
        enquiryId: id,
        universityId: opt.universityId,
        programId: opt.programId || null,
        programTitle: opt.programTitle,
        level: opt.level,
        tuitionNote: opt.tuitionNote,
        scholarshipNote: opt.scholarshipNote || null,
        commercialNote: opt.commercialNote || null,
        opsRecommendation: opt.opsRecommendation || null,
      },
    });
    await prisma.enquiry.update({
      where: { id },
      data: { status: 'OPTIONS_SENT' },
    });
  }

  if (parsed.data.message) {
    await prisma.enquiryMessage.create({
      data: {
        enquiryId: id,
        authorId: user.id,
        authorName: user.fullName,
        authorRole: user.role,
        message: parsed.data.message,
      },
    });
  }

  if (parsed.data.status) {
    await prisma.enquiry.update({
      where: { id },
      data: { status: parsed.data.status },
    });
  }

  const updated = await prisma.enquiry.findUnique({
    where: { id },
    include: {
      options: { include: { university: { select: { id: true, name: true, city: true, logo: true } } } },
      messages: { orderBy: { createdAt: 'asc' } },
    },
  });

  return NextResponse.json({ ok: true, enquiry: updated });
}
