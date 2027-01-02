import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { prisma } from '@/lib/b2b-portal/prisma';
import { getSessionUser, isAdminRole } from '@/lib/b2b-portal/auth';
import { logActivity } from '@/lib/b2b-portal/activity';
import { commissionToUsd } from '@/lib/b2b-portal/currency';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await context.params;
  const { optionId } = await request.json();

  const enquiry = await prisma.enquiry.findUnique({
    where: { id },
    include: { options: true },
  });
  if (!enquiry) return NextResponse.json({ error: 'Enquiry not found' }, { status: 404 });

  const admin = isAdminRole(user.role);
  if (!admin && enquiry.agencyId !== user.agencyId) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const option = enquiry.options.find((o) => o.id === optionId);
  if (!option) return NextResponse.json({ error: 'Program option not found' }, { status: 404 });
  if (option.convertedAppId) {
    return NextResponse.json({ ok: true, applicationId: option.convertedAppId });
  }

  const university = await prisma.university.findUnique({
    where: { id: option.universityId },
    include: { destination: true },
  });
  if (!university) return NextResponse.json({ error: 'University not found' }, { status: 404 });

  const program = option.programId
    ? await prisma.program.findUnique({ where: { id: option.programId } })
    : null;

  // Ensure student exists (reuse linked studentId or create one from enquiry)
  let studentId = enquiry.studentId;
  if (!studentId) {
    const [firstName, ...rest] = enquiry.studentName.trim().split(/\s+/);
    const lastName = rest.join(' ') || 'Applicant';
    const stuCount = await prisma.student.count();
    const stu = await prisma.student.create({
      data: {
        agencyId: enquiry.agencyId,
        assignedCounselorId: user.id,
        studentCode: `STU-2027-${String(stuCount + 101).padStart(4, '0')}`,
        registrationToken: crypto.randomBytes(8).toString('hex'),
        firstName,
        lastName,
        email: `${firstName.toLowerCase().replace(/[^a-z0-9]/g, '')}.${stuCount + 101}@student.eduexpressint.com`,
        nationality: enquiry.nationality,
        highestQualification: enquiry.highestQualification,
        academicPercent: enquiry.academicPercent,
        studyGapYears: enquiry.studyGapYears,
        englishProficiency: enquiry.englishScore,
      },
    });
    studentId = stu.id;
  }

  const isChina = university.destination.slug === 'china';
  const isSelfFunded = enquiry.fundingPreference.toLowerCase().includes('self');
  const rawModel = program?.commercialModel || university.commercialModel;
  const effectiveModel = isChina
    ? rawModel === 'COMMISSIONABLE' && isSelfFunded
      ? 'COMMISSIONABLE'
      : 'NET_SERVICE_FEE'
    : rawModel === 'COMMISSIONABLE'
      ? 'COMMISSIONABLE'
      : 'NET_SERVICE_FEE';
  const serviceFeeUsd = effectiveModel === 'NET_SERVICE_FEE' ? (program?.b2bServiceFeeUsd ?? 350) : 0;
  const commissionUsd =
    effectiveModel === 'COMMISSIONABLE' && program?.b2bCommissionValue != null
      ? commissionToUsd(
          program.b2bCommissionValue,
          program.b2bCommissionType,
          university.destination.localPerUsd
        )
      : null;

  const appCount = await prisma.application.count();
  const appNo = `APP-2027-${String(appCount + 101).padStart(4, '0')}`;

  const app = await prisma.application.create({
    data: {
      applicationNo: appNo,
      agencyId: enquiry.agencyId,
      studentId,
      submittedById: user.id,
      destinationId: university.destinationId,
      universityId: university.id,
      programId: program?.id ?? null,
      programNameSnapshot: option.programTitle,
      levelSnapshot: option.level,
      intake: enquiry.preferredIntake,
      fundingTrack: isSelfFunded ? 'SELF_FUNDED' : 'UNIVERSITY_SCHOLARSHIP',
      status: 'SUBMITTED',
      commercialModelSnapshot: effectiveModel,
      universityAppFeeLocal: program?.applicationFeeLocal ?? university.applicationFeeLocal ?? 400,
      tuitionTotalLocal: program?.tuitionMinLocal ?? university.tuitionMinLocal ?? null,
      b2bServiceFeeUsd: serviceFeeUsd,
      commissionUsd,
      agencyNotes: `Converted from Enquiry ${enquiry.enquiryNo}.`,
      events: {
        create: {
          authorId: user.id,
          authorName: user.fullName,
          authorRole: user.role,
          eventType: 'STATUS_CHANGE',
          message: `Application ${appNo} created directly from Enquiry ${enquiry.enquiryNo}.`,
        },
      },
    },
  });

  await prisma.enquiryOption.update({
    where: { id: option.id },
    data: { convertedAppId: app.id },
  });
  await prisma.enquiry.update({
    where: { id: enquiry.id },
    data: { status: 'CONVERTED', studentId },
  });

  await logActivity({
    agencyId: enquiry.agencyId,
    userId: user.id,
    actorName: user.fullName,
    actorRole: user.role,
    action: 'CONVERT_ENQUIRY',
    entityType: 'Application',
    entityId: app.id,
    summary: `Converted Enquiry ${enquiry.enquiryNo} into Application ${appNo}`,
  });

  return NextResponse.json({ ok: true, applicationId: app.id, applicationNo: appNo });
}
