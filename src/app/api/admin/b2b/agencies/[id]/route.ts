import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { isAdminRole } from '@/lib/auth';
import { verifyLiveAdminUser } from '@/lib/auth-user';
import { prisma as b2bPrisma } from '@/lib/b2b-portal/prisma';
import { hashPassword } from '@/lib/b2b-portal/auth';
import { syncPortalAgencyToCrm } from '@/lib/b2b-alignment';
import { parseAgencyCommercialSchedule } from '@/lib/b2b-portal/commercial-schedule';

const CommercialTermsPatchSchema = z
  .object({
    profile: z.enum(['BANGLADESH_BDT', 'INTERNATIONAL_USD']).optional(),
    chinaJw202Bdt: z.number().int().min(0).max(5_000_000).optional(),
    chinaFullPackageBdt: z.number().int().min(0).max(5_000_000).optional(),
    chinaIncludesAppFeesCount: z.number().int().min(0).max(20).optional(),
    commissionShareMinPct: z.number().int().min(0).max(100).optional(),
    commissionShareMaxPct: z.number().int().min(0).max(100).optional(),
    commissionNegotiableNote: z.string().trim().max(400).optional(),
    otherCountriesB2cBdt: z.number().int().min(0).max(5_000_000).optional(),
    otherCountriesPartnerBdt: z.number().int().min(0).max(5_000_000).optional(),
    otherCountriesNote: z.string().trim().max(400).optional(),
    chinaStandardUsd: z.number().int().min(0).max(10_000).optional(),
    chinaSilverUsd: z.number().int().min(0).max(10_000).optional(),
    chinaGoldUsd: z.number().int().min(0).max(10_000).optional(),
    cancellationPreAdmissionBdt: z.number().int().min(0).max(1_000_000).optional(),
    cancellationJw202Bdt: z.number().int().min(0).max(1_000_000).optional(),
    cancellationVisaBdt: z.number().int().min(0).max(1_000_000).optional(),
    portalGovernanceEnabled: z.boolean().optional(),
    effectiveLabel: z.string().trim().max(80).optional(),
    customNote: z.string().trim().max(600).optional(),
  })
  .optional();

const UpdateAgencySchema = z.object({
  status: z.enum(['ACTIVE', 'SUSPENDED']).optional(),
  tier: z.enum(['STANDARD', 'SILVER', 'GOLD']).optional(),
  resetPassword: z.boolean().optional(),
  commercialTerms: CommercialTermsPatchSchema,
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
  const parsed = UpdateAgencySchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid agency update' },
      { status: 400 },
    );
  }

  const agency = await b2bPrisma.agency.findUnique({
    where: { id },
    include: { users: { where: { role: 'AGENCY_ADMIN' }, take: 1 } },
  });
  if (!agency) {
    return NextResponse.json({ error: 'Agency not found' }, { status: 404 });
  }

  let resetCredentials: { email: string; temporaryPassword: string; agencyCode: string } | null = null;

  if (parsed.data.resetPassword) {
    const tempPassword = `EE-${crypto.randomBytes(4).toString('hex')}!`;
    const passwordHash = await hashPassword(tempPassword);
    const primaryUser = agency.users[0];
    if (primaryUser) {
      await b2bPrisma.user.update({
        where: { id: primaryUser.id },
        data: { passwordHash, isActive: true },
      });
      resetCredentials = {
        email: primaryUser.email,
        temporaryPassword: tempPassword,
        agencyCode: agency.code,
      };
    } else {
      await b2bPrisma.user.create({
        data: {
          email: agency.contactEmail.toLowerCase(),
          passwordHash,
          fullName: agency.ownerName || agency.name,
          role: 'AGENCY_ADMIN',
          agencyId: agency.id,
          phone: agency.contactPhone,
          isActive: true,
        },
      });
      resetCredentials = {
        email: agency.contactEmail.toLowerCase(),
        temporaryPassword: tempPassword,
        agencyCode: agency.code,
      };
    }
  }

  let nextCommercialTermsJson: string | undefined;
  if (parsed.data.commercialTerms) {
    const existing = parseAgencyCommercialSchedule(agency.commercialTermsJson, agency.country);
    const merged = parseAgencyCommercialSchedule(
      JSON.stringify({ ...existing, ...parsed.data.commercialTerms }),
      agency.country,
    );
    nextCommercialTermsJson = JSON.stringify(merged);
  }

  const updated =
    parsed.data.status || parsed.data.tier || nextCommercialTermsJson
      ? await b2bPrisma.agency.update({
          where: { id },
          data: {
            ...(parsed.data.status ? { status: parsed.data.status } : {}),
            ...(parsed.data.tier ? { tier: parsed.data.tier } : {}),
            ...(nextCommercialTermsJson ? { commercialTermsJson: nextCommercialTermsJson } : {}),
          },
        })
      : agency;

  if (nextCommercialTermsJson) {
    await b2bPrisma.activityLog.create({
      data: {
        agencyId: agency.id,
        actorName: admin.email,
        actorRole: 'SUPER_ADMIN',
        action: 'UPDATE_COMMERCIAL_SCHEDULE',
        entityType: 'Agency',
        entityId: agency.id,
        summary: `Updated live Schedule A commercial terms for ${agency.name} (${agency.code})`,
      },
    });
  }

  if (parsed.data.status) {
    await syncPortalAgencyToCrm(updated, {
      actorEmail: admin.email,
      createIfMissing: false,
    }).catch((err) => console.error('CRM partnership sync warning on agency update:', err));
  }

  return NextResponse.json({ ok: true, agency: updated, resetCredentials });
}
