import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/b2b-portal/prisma';
import { getSessionUser, isAdminRole } from '@/lib/b2b-portal/auth';
import { logActivity } from '@/lib/b2b-portal/activity';

const CreateClaimSchema = z.object({
  applicationIds: z.array(z.string().min(1)).min(1, 'Select at least one eligible application'),
  paymentProofUrl: z.string().max(500).optional(),
  agencyNote: z.string().max(1500).optional(),
});

export async function GET(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = isAdminRole(user.role);
  const status = (request.nextUrl.searchParams.get('status') || '').trim();
  const scope = admin ? {} : { agencyId: user.agencyId ?? '__none__' };

  const [agency, claims, eligibleApps] = await Promise.all([
    user.agencyId ? prisma.agency.findUnique({ where: { id: user.agencyId } }) : Promise.resolve(null),
    prisma.commissionClaim.findMany({
      where: { ...scope, ...(status ? { status } : {}) },
      orderBy: { submittedAt: 'desc' },
      include: {
        agency: { select: { code: true, name: true } },
        items: {
          include: {
            application: {
              select: {
                id: true,
                applicationNo: true,
                programNameSnapshot: true,
                student: { select: { firstName: true, lastName: true } },
                university: { select: { name: true } },
              },
            },
          },
        },
      },
    }),
    prisma.application.findMany({
      where: {
        ...scope,
        commercialModelSnapshot: 'COMMISSIONABLE',
        commissionUsd: { gt: 0 },
        commissionClaimItems: { none: {} },
      },
      include: {
        student: { select: { firstName: true, lastName: true } },
        university: { select: { name: true } },
      },
    }),
  ]);

  const bankReady = Boolean(
    agency?.bankAccountName && agency?.bankAccountNumber && agency?.bankName && agency?.swiftCode
  );

  return NextResponse.json({
    bankReady,
    claims,
    eligibleApplications: eligibleApps,
  });
}

export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const parsed = CreateClaimSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid claim payload' },
      { status: 400 }
    );
  }

  const agencyId = user.agencyId;
  if (!agencyId) {
    return NextResponse.json({ error: 'Partner agency account required' }, { status: 400 });
  }

  const agency = await prisma.agency.findUnique({ where: { id: agencyId } });
  if (!agency) return NextResponse.json({ error: 'Agency not found' }, { status: 404 });

  if (!agency.bankAccountName || !agency.bankAccountNumber || !agency.bankName) {
    return NextResponse.json(
      { error: 'Please complete your Payout Bank Settings before submitting a commission claim.' },
      { status: 400 }
    );
  }

  const apps = await prisma.application.findMany({
    where: {
      id: { in: parsed.data.applicationIds },
      agencyId,
      commercialModelSnapshot: 'COMMISSIONABLE',
      commissionUsd: { gt: 0 },
      commissionClaimItems: { none: {} },
    },
  });

  if (apps.length === 0) {
    return NextResponse.json(
      { error: 'No unclaimed commissionable applications matched your selection.' },
      { status: 400 }
    );
  }

  const totalAmountUsd = apps.reduce((sum, a) => sum + (a.commissionUsd || 0), 0);
  const count = await prisma.commissionClaim.count();
  const claimCode = `CLM-2027-${String(count + 101).padStart(4, '0')}`;

  const bankSnapshot = `${agency.payoutMethod || 'SWIFT'} · ${agency.bankAccountName} · ${agency.bankName} (${agency.bankAccountNumber}, SWIFT: ${agency.swiftCode || 'N/A'})`;

  const claim = await prisma.commissionClaim.create({
    data: {
      claimCode,
      agencyId,
      totalAmountUsd,
      status: 'SUBMITTED',
      bankSnapshot,
      paymentProofUrl: parsed.data.paymentProofUrl || null,
      agencyNote: parsed.data.agencyNote || null,
      items: {
        create: apps.map((a) => ({
          applicationId: a.id,
          amountUsd: a.commissionUsd || 0,
        })),
      },
    },
    include: { items: true },
  });

  await logActivity({
    agencyId,
    userId: user.id,
    actorName: user.fullName,
    actorRole: user.role,
    action: 'SUBMIT_COMMISSION_CLAIM',
    entityType: 'CommissionClaim',
    entityId: claim.id,
    summary: `Submitted commission claim ${claimCode} totaling $${totalAmountUsd} USD (${apps.length} applications)`,
  });

  return NextResponse.json({ ok: true, claim }, { status: 201 });
}
