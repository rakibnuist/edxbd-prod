import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/b2b-portal/prisma';
import { getSessionUser, isAdminRole } from '@/lib/b2b-portal/auth';
import { dispatchWebhook } from '@/lib/b2b-portal/webhook';
import { commissionToUsd, localToUsd } from '@/lib/b2b-portal/currency';

const CreateApplicationSchema = z.object({
  studentId: z.string().min(1, 'Please select a student'),
  universityId: z.string().min(1, 'Please select a university'),
  programId: z.string().optional(),
  programNameFallback: z.string().trim().max(160).optional(),
  levelFallback: z.string().trim().max(60).optional(),
  intake: z.string().trim().min(2, 'Please select an intake').max(60),
  fundingTrack: z
    .enum(['SELF_FUNDED', 'UNIVERSITY_SCHOLARSHIP', 'PROVINCIAL_SCHOLARSHIP', 'CSC_SCHOLARSHIP'])
    .default('SELF_FUNDED'),
  agencyNotes: z.string().trim().max(1500).optional(),
});

export async function GET(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = isAdminRole(user.role);
  const status = (request.nextUrl.searchParams.get('status') || '').trim();
  const offer = (request.nextUrl.searchParams.get('offer') || '').trim().toLowerCase();
  const q = (request.nextUrl.searchParams.get('q') || '').trim();

  const OFFER_STATUSES = [
    'CONDITIONAL_OFFER',
    'DEPOSIT_PAID',
    'OFFICIAL_OFFER_JW',
    'VISA_APPROVED',
    'ENROLLED',
  ];

  const applications = await prisma.application.findMany({
    where: {
      ...(admin ? {} : { agencyId: user.agencyId ?? '__none__' }),
      ...(status ? { status } : offer === 'issued' ? { status: { in: OFFER_STATUSES } } : {}),
      ...(q
        ? {
            OR: [
              { applicationNo: { contains: q } },
              { programNameSnapshot: { contains: q } },
              { student: { firstName: { contains: q } } },
              { student: { lastName: { contains: q } } },
              { university: { name: { contains: q } } },
            ],
          }
        : {}),
    },
    orderBy: { updatedAt: 'desc' },
    include: {
      student: { select: { id: true, studentCode: true, firstName: true, lastName: true, nationality: true, email: true } },
      university: { select: { id: true, name: true, slug: true, city: true, logo: true } },
      destination: { select: { id: true, name: true, slug: true, currencyCode: true, localPerUsd: true } },
      agency: { select: { id: true, name: true, code: true, country: true } },
      _count: { select: { documents: true, events: true } },
    },
    take: 200,
  });

  return NextResponse.json({ applications });
}

export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await request.json();
  const parsed = CreateApplicationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid application payload' },
      { status: 400 }
    );
  }

  const admin = isAdminRole(user.role);
  const student = await prisma.student.findUnique({ where: { id: parsed.data.studentId } });
  if (!student) {
    return NextResponse.json({ error: 'Student not found' }, { status: 404 });
  }
  if (!admin && student.agencyId !== user.agencyId) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const university = await prisma.university.findUnique({
    where: { id: parsed.data.universityId },
    include: { destination: true },
  });
  if (!university) {
    return NextResponse.json({ error: 'University not found' }, { status: 404 });
  }

  let program = null;
  if (parsed.data.programId) {
    program = await prisma.program.findUnique({ where: { id: parsed.data.programId } });
  }

  // Commercial model determination:
  // - China: commissions ONLY apply if marked COMMISSIONABLE AND fundingTrack === SELF_FUNDED.
  //   Scholarship / public China tracks always operate on NET_SERVICE_FEE.
  // - Cyprus (EU) & North Cyprus (and other commissionable markets): baseline 50%-75% university
  //   tuition waivers remain COMMISSIONABLE on enrollment.
  const isChina = university.destination.slug === 'china';
  const programModel = program?.commercialModel || university.commercialModel || 'NET_SERVICE_FEE';
  const effectiveCommercialModel = isChina
    ? programModel === 'COMMISSIONABLE' && parsed.data.fundingTrack === 'SELF_FUNDED'
      ? 'COMMISSIONABLE'
      : 'NET_SERVICE_FEE'
    : programModel === 'COMMISSIONABLE'
      ? 'COMMISSIONABLE'
      : 'NET_SERVICE_FEE';

  const appFeeLocal =
    program?.applicationFeeLocal ?? university.applicationFeeLocal ?? (isChina ? 400 : 0);
  const serviceFeeUsd =
    effectiveCommercialModel === 'NET_SERVICE_FEE' ? (program?.b2bServiceFeeUsd ?? 350) : 0;
  const rawCommissionVal =
    effectiveCommercialModel === 'COMMISSIONABLE' ? (program?.b2bCommissionValue ?? null) : null;
  const commissionType = program?.b2bCommissionType ?? 'FIXED_USD';
  const commissionUsd =
    rawCommissionVal != null
      ? commissionToUsd(rawCommissionVal, commissionType, university.destination.localPerUsd)
      : null;

  const appCount = await prisma.application.count();
  const applicationNo = `APP-2027-${String(appCount + 101).padStart(4, '0')}`;

  const application = await prisma.application.create({
    data: {
      applicationNo,
      agencyId: student.agencyId,
      studentId: student.id,
      submittedById: user.id,
      destinationId: university.destinationId,
      universityId: university.id,
      programId: program?.id ?? null,
      programNameSnapshot: program?.name || parsed.data.programNameFallback || 'General Degree Program',
      levelSnapshot: program?.level || parsed.data.levelFallback || 'Bachelor',
      intake: parsed.data.intake,
      fundingTrack: parsed.data.fundingTrack,
      status: 'SUBMITTED',
      commercialModelSnapshot: effectiveCommercialModel,
      universityAppFeeLocal: appFeeLocal,
      b2bServiceFeeUsd: serviceFeeUsd,
      commissionUsd,
      agencyNotes: parsed.data.agencyNotes || null,
      events: {
        create: {
          authorId: user.id,
          authorName: user.fullName,
          authorRole: user.role,
          eventType: 'STATUS_CHANGE',
          message: `Application ${applicationNo} submitted for ${university.name} (${program?.name || parsed.data.programNameFallback || 'General Program'}) — ${parsed.data.intake}.`,
        },
      },
    },
    include: {
      student: true,
      university: true,
      destination: true,
    },
  });

  // Auto-generate transparent 2-bucket ClearCost ledger records
  let ledgerSeq = (await prisma.ledgerEntry.count()) + 101;
  const nextEntryNo = () => `LED-2027-${String(ledgerSeq++).padStart(4, '0')}`;

  // Bucket 1: Pass-through official university application fee (CNY or EUR)
  if (appFeeLocal && appFeeLocal > 0) {
    await prisma.ledgerEntry.create({
      data: {
        entryNo: nextEntryNo(),
        agencyId: student.agencyId,
        applicationId: application.id,
        entryType: 'APPLICATION_FEE',
        direction: 'RECEIVABLE_FROM_AGENCY',
        description: `University Application Fee (${university.destination.currencyCode} ${appFeeLocal.toLocaleString()}) — ${student.firstName} ${student.lastName} · ${university.name}`,
        currencyCode: university.destination.currencyCode,
        amount: appFeeLocal,
        amountUsd: localToUsd(appFeeLocal, university.destination.localPerUsd),
        status: 'INVOICED',
        billingTrigger: 'Due at Application',
        referenceNote: `Official non-refundable university portal fee (${university.destination.currencyCode} ${appFeeLocal}).`,
      },
    });
  }

  // Bucket 2: Commercial Track — EduExpress B2B Service Charge OR Partner Commission
  if (effectiveCommercialModel === 'COMMISSIONABLE' && commissionUsd && commissionUsd > 0) {
    const isEurCommission = commissionType === 'FIXED_EUR' && rawCommissionVal != null;
    await prisma.ledgerEntry.create({
      data: {
        entryNo: nextEntryNo(),
        agencyId: student.agencyId,
        applicationId: application.id,
        entryType: 'PARTNER_COMMISSION',
        direction: 'PAYABLE_TO_AGENCY',
        description: `Partner Commission (${university.destination.name}) — ${student.firstName} ${student.lastName} · ${university.name}`,
        currencyCode: isEurCommission ? 'EUR' : 'USD',
        amount: isEurCommission ? rawCommissionVal : commissionUsd,
        amountUsd: commissionUsd,
        status: 'PENDING',
        billingTrigger: program?.serviceFeeTrigger || 'After Enrolment',
        referenceNote: isEurCommission
          ? `Partner Commission (€${rawCommissionVal.toLocaleString()} EUR · est. $${commissionUsd.toLocaleString()} USD). ${program?.serviceFeeTrigger || 'Payable upon verified student enrollment & tuition settlement.'}`
          : 'Payable upon verified student enrollment & first-semester tuition settlement.',
      },
    });
  } else if (serviceFeeUsd > 0) {
    const triggerLabel = program?.serviceFeeTrigger || 'Due on JW201/202';
    await prisma.ledgerEntry.create({
      data: {
        entryNo: nextEntryNo(),
        agencyId: student.agencyId,
        applicationId: application.id,
        entryType: 'B2B_SERVICE_FEE',
        direction: 'RECEIVABLE_FROM_AGENCY',
        description: `EduExpress B2B Service Charge — ${student.firstName} ${student.lastName} · ${university.name}`,
        currencyCode: 'USD',
        amount: serviceFeeUsd,
        amountUsd: serviceFeeUsd,
        status: 'PENDING',
        billingTrigger: triggerLabel,
        referenceNote: `Written billing trigger: ${triggerLabel}. Partner retains 100% of own student retail margin.`,
      },
    });
  }

  await dispatchWebhook('application.created', {
    applicationNo: application.applicationNo,
    university: university.name,
    program: application.programNameSnapshot,
    commercialModel: effectiveCommercialModel,
  });

  return NextResponse.json({ ok: true, application }, { status: 201 });
}
