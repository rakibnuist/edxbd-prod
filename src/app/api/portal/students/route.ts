import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/b2b-portal/prisma';
import { getSessionUser, isAdminRole } from '@/lib/b2b-portal/auth';

const CreateStudentSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required').max(80),
  lastName: z.string().trim().min(1, 'Last name is required').max(80),
  email: z.string().trim().email('Valid student email is required'),
  phone: z.string().trim().max(40).optional(),
  nationality: z.string().trim().min(2, 'Nationality is required').max(80),
  residenceCountry: z.string().trim().max(80).optional(),
  passportNumber: z.string().trim().max(50).optional(),
  passportExpiry: z.string().trim().max(30).optional(),
  dateOfBirth: z.string().trim().max(30).optional(),
  gender: z.string().trim().max(20).optional(),
  highestQualification: z.string().trim().max(120).optional(),
  gpaScore: z.string().trim().max(40).optional(),
  englishProficiency: z.string().trim().max(80).optional(),
  chineseProficiency: z.string().trim().max(80).optional(),
  notes: z.string().trim().max(1000).optional(),
  agencyId: z.string().optional(),
});

export async function GET(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = isAdminRole(user.role);
  const q = (request.nextUrl.searchParams.get('q') || '').trim();
  const archived = request.nextUrl.searchParams.get('archived') === 'true';

  const [students, counselors] = await Promise.all([
    prisma.student.findMany({
      where: {
        ...(admin ? {} : { agencyId: user.agencyId ?? '__none__' }),
        isArchived: archived,
        ...(q
          ? {
              OR: [
                { firstName: { contains: q } },
                { lastName: { contains: q } },
                { email: { contains: q } },
                { nationality: { contains: q } },
                { studentCode: { contains: q } },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: 'desc' },
      include: {
        agency: { select: { name: true, code: true } },
        assignedCounselor: { select: { id: true, fullName: true } },
        _count: { select: { applications: true } },
      },
      take: 150,
    }),
    prisma.user.findMany({
      where: admin ? {} : { agencyId: user.agencyId ?? '__none__' },
      select: { id: true, fullName: true, role: true },
      orderBy: { fullName: 'asc' },
    }),
  ]);

  return NextResponse.json({ students, counselors });
}

export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await request.json();
  const parsed = CreateStudentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid student data' },
      { status: 400 }
    );
  }

  const admin = isAdminRole(user.role);
  let targetAgencyId = user.agencyId;
  if (admin && parsed.data.agencyId) {
    targetAgencyId = parsed.data.agencyId;
  }
  if (!targetAgencyId) {
    const firstAgency = await prisma.agency.findFirst({ where: { status: 'ACTIVE' } });
    if (!firstAgency) {
      return NextResponse.json(
        { error: 'An active partner agency must be selected to create a student.' },
        { status: 400 }
      );
    }
    targetAgencyId = firstAgency.id;
  }

  const count = await prisma.student.count();
  const studentCode = `STU-2027-${String(count + 101).padStart(4, '0')}`;

  const student = await prisma.student.create({
    data: {
      agencyId: targetAgencyId,
      studentCode,
      firstName: parsed.data.firstName,
      lastName: parsed.data.lastName,
      email: parsed.data.email.toLowerCase(),
      phone: parsed.data.phone || null,
      nationality: parsed.data.nationality,
      residenceCountry: parsed.data.residenceCountry || null,
      passportNumber: parsed.data.passportNumber || null,
      passportExpiry: parsed.data.passportExpiry || null,
      dateOfBirth: parsed.data.dateOfBirth || null,
      gender: parsed.data.gender || null,
      highestQualification: parsed.data.highestQualification || null,
      gpaScore: parsed.data.gpaScore || null,
      englishProficiency: parsed.data.englishProficiency || null,
      chineseProficiency: parsed.data.chineseProficiency || null,
      notes: parsed.data.notes || null,
    },
  });

  return NextResponse.json({ ok: true, student }, { status: 201 });
}
