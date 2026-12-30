import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/b2b-portal/prisma';
import { getSessionUser, isAdminRole } from '@/lib/b2b-portal/auth';

const PatchStudentSchema = z.object({
  assignedCounselorId: z.string().nullable().optional(),
  isArchived: z.boolean().optional(),
  passportNumber: z.string().max(50).optional(),
  academicPercent: z.number().min(0).max(100).nullable().optional(),
  studyGapYears: z.number().min(0).max(30).nullable().optional(),
  englishProficiency: z.string().max(80).optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await context.params;
  const student = await prisma.student.findUnique({ where: { id } });
  if (!student) return NextResponse.json({ error: 'Student not found' }, { status: 404 });

  const admin = isAdminRole(user.role);
  if (!admin && student.agencyId !== user.agencyId) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const parsed = PatchStudentSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid student update' }, { status: 400 });
  }

  const updated = await prisma.student.update({
    where: { id },
    data: parsed.data,
  });

  return NextResponse.json({ ok: true, student: updated });
}
