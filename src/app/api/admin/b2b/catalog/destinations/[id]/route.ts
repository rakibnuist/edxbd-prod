import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { isAdminRole } from '@/lib/auth';
import { verifyLiveAdminUser } from '@/lib/auth-user';
import { prisma as b2bPrisma } from '@/lib/b2b-portal/prisma';
import { parseDestinationPricingConfig } from '@/lib/b2b-portal/commercial-schedule';

const PricingPatchSchema = z
  .object({
    bdJw202Bdt: z.number().int().min(0).max(5_000_000).nullable().optional(),
    bdFullPackageBdt: z.number().int().min(0).max(5_000_000).nullable().optional(),
    bdServiceFeeBdt: z.number().int().min(0).max(5_000_000).nullable().optional(),
    b2cReferenceBdt: z.number().int().min(0).max(5_000_000).nullable().optional(),
    includesAppFeesCount: z.number().int().min(0).max(20).nullable().optional(),
    serviceChargeLabel: z.string().trim().max(300).optional(),
    serviceChargeTrigger: z.string().trim().max(300).optional(),
    commissionShareMinPct: z.number().int().min(0).max(100).nullable().optional(),
    commissionShareMaxPct: z.number().int().min(0).max(100).nullable().optional(),
    commissionLabel: z.string().trim().max(300).optional(),
    commissionTrigger: z.string().trim().max(300).optional(),
    usdSummary: z.string().trim().max(300).optional(),
    partnerNotes: z.string().trim().max(600).optional(),
  })
  .optional();

const DestinationPatchSchema = z.object({
  status: z.enum(['ACTIVE', 'COMING_SOON']).optional(),
  defaultCommercialModel: z.enum(['NET_SERVICE_FEE', 'COMMISSIONABLE', 'HYBRID']).optional(),
  showServiceCharge: z.boolean().optional(),
  showCommission: z.boolean().optional(),
  commercialSummary: z.string().trim().max(500).optional(),
  pricing: PricingPatchSchema,
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const admin = await verifyLiveAdminUser(request);
  if (!admin || !isAdminRole(admin.role)) {
    return NextResponse.json({ error: 'Unauthorized — Admin access required' }, { status: 403 });
  }

  const { id } = await context.params;
  const parsed = DestinationPatchSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid destination update' },
      { status: 400 },
    );
  }

  const existing = await b2bPrisma.destination.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: 'Destination not found' }, { status: 404 });
  }

  const showServiceCharge = parsed.data.showServiceCharge ?? existing.showServiceCharge;
  const showCommission = parsed.data.showCommission ?? existing.showCommission;

  const currentPricing = parseDestinationPricingConfig(existing.slug, existing.b2bPricingJson, {
    showServiceCharge: existing.showServiceCharge,
    showCommission: existing.showCommission,
  });

  const nextPricing = parseDestinationPricingConfig(
    existing.slug,
    JSON.stringify({
      ...currentPricing,
      ...(parsed.data.pricing ?? {}),
      showServiceCharge,
      showCommission,
    }),
    { showServiceCharge, showCommission },
  );

  const autoModel =
    parsed.data.defaultCommercialModel ??
    (showServiceCharge && showCommission
      ? 'HYBRID'
      : showCommission && !showServiceCharge
        ? 'COMMISSIONABLE'
        : showServiceCharge && !showCommission
          ? 'NET_SERVICE_FEE'
          : existing.defaultCommercialModel);

  const updated = await b2bPrisma.destination.update({
    where: { id },
    data: {
      ...(parsed.data.status ? { status: parsed.data.status } : {}),
      defaultCommercialModel: autoModel,
      showServiceCharge,
      showCommission,
      b2bPricingJson: JSON.stringify(nextPricing),
      commercialSummary:
        parsed.data.commercialSummary ||
        (showCommission && !showServiceCharge
          ? nextPricing.commissionLabel
          : nextPricing.serviceChargeLabel),
    },
  });

  return NextResponse.json({
    ok: true,
    destination: {
      ...updated,
      pricing: nextPricing,
    },
  });
}
