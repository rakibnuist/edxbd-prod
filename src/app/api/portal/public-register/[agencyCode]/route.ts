import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { z } from 'zod';
import { prisma } from '@/lib/b2b-portal/prisma';
import { checkRateLimit, getClientIp } from '@/lib/b2b-portal/rate-limit';

const SelfRegisterSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required').max(80),
  lastName: z.string().trim().min(1, 'Last name is required').max(80),
  email: z.string().trim().email('Valid email is required'),
  phone: z.string().trim().min(6, 'Phone / WhatsApp is required').max(40),
  nationality: z.string().trim().min(2, 'Nationality is required').max(80),
  residenceCountry: z.string().trim().max(80).optional(),
  passportNumber: z.string().trim().max(50).optional(),
  highestQualification: z.string().trim().max(120).optional(),
  academicPercent: z.number().min(0).max(100).nullable().optional(),
  englishProficiency: z.string().trim().max(80).optional(),
  notes: z.string().trim().max(1000).optional(),
  companyWebsite: z.string().max(0).optional(),
});

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ agencyCode: string }> }
) {
  const { agencyCode } = await context.params;
  const agency = await prisma.agency.findFirst({
    where: { code: agencyCode.toUpperCase(), status: 'ACTIVE' },
    select: { code: true, name: true, city: true, country: true },
  });
  if (!agency) return NextResponse.json({ error: 'Agency not found' }, { status: 404 });
  return NextResponse.json({ agency });
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ agencyCode: string }> }
) {
  const ip = getClientIp(request);
  const rate = checkRateLimit(`qr-reg:${ip}`, 10, 60_000);
  if (!rate.allowed) {
    return NextResponse.json({ error: 'Too many requests. Please try again shortly.' }, { status: 429 });
  }

  const { agencyCode } = await context.params;
  const agency = await prisma.agency.findFirst({
    where: { code: agencyCode.toUpperCase(), status: 'ACTIVE' },
  });
  if (!agency) return NextResponse.json({ error: 'Invalid agency registration link' }, { status: 404 });

  const body = await request.json();
  if (body?.companyWebsite) return NextResponse.json({ ok: true, studentCode: 'ACCEPTED' });

  const parsed = SelfRegisterSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Please check required fields' },
      { status: 400 }
    );
  }

  const randomSuffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  const studentCode = `STU-2027-${randomSuffix}`;

  const d = parsed.data;
  const student = await prisma.student.create({
    data: {
      agencyId: agency.id,
      studentCode,
      registrationToken: crypto.randomBytes(8).toString('hex'),
      firstName: d.firstName,
      lastName: d.lastName,
      email: d.email.toLowerCase(),
      phone: d.phone,
      nationality: d.nationality,
      residenceCountry: d.residenceCountry || d.nationality,
      passportNumber: d.passportNumber || null,
      highestQualification: d.highestQualification || null,
      academicPercent: d.academicPercent ?? null,
      englishProficiency: d.englishProficiency || null,
      notes: d.notes || null,
      selfRegistered: true,
    },
  });

  return NextResponse.json({ ok: true, studentCode: student.studentCode }, { status: 201 });
}
