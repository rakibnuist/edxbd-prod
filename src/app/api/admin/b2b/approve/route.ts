import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { isAdminRole } from '@/lib/auth';
import { verifyLiveAdminUser } from '@/lib/auth-user';
import mainPrisma from '@/lib/prisma';
import { prisma as b2bPrisma } from '@/lib/b2b-portal/prisma';
import { formatPartnershipTypeLabel } from '@/lib/b2b-catalog';
import { logActivityEvent } from '@/lib/crm-operations';
import {
  findPortalAgencyByEmail,
  provisionPortalAccessForPartner,
} from '@/lib/b2b-alignment';
import { normalizeAgentEmail, parseTargetCountriesList } from '@/lib/b2b-alignment-shared';

const DirectOnboardSchema = z.object({
  companyName: z.string().trim().min(2).max(200),
  contactName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  phone: z.string().trim().min(6).max(40),
  city: z.string().trim().max(100).optional().default('Dhaka'),
  country: z.string().trim().max(100).optional().default('Bangladesh'),
  destinations: z.array(z.string().trim().min(1)).max(15).optional(),
  serviceTrack: z.string().trim().max(140).optional(),
});

const ApproveSchema = z.object({
  partnershipId: z.string().optional().nullable(),
  portalApplicationId: z.string().optional().nullable(),
  directOnboard: DirectOnboardSchema.optional().nullable(),
  action: z.enum(['APPROVE', 'REJECT']),
  tier: z.enum(['STANDARD', 'SILVER', 'GOLD']).optional().default('STANDARD'),
  serviceTrack: z.string().trim().max(140).optional(),
  reviewNotes: z.string().trim().max(1000).optional(),
  sendAgreement: z.boolean().optional().default(true),
});

export async function POST(request: NextRequest) {
  const admin = await verifyLiveAdminUser(request);
  if (!admin || !isAdminRole(admin.role)) {
    return NextResponse.json({ error: 'Unauthorized — Admin access required' }, { status: 403 });
  }

  try {
    const parsed = ApproveSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid approval payload' },
        { status: 400 },
      );
    }

    const d = parsed.data;
    if (!d.partnershipId && !d.portalApplicationId && !d.directOnboard) {
      return NextResponse.json(
        { error: 'Either partnershipId, portalApplicationId, or directOnboard details are required' },
        { status: 400 },
      );
    }

    const [crmRecord, portalAppInitial] = await Promise.all([
      d.partnershipId
        ? mainPrisma.partnership.findUnique({ where: { id: d.partnershipId } })
        : Promise.resolve(null),
      d.portalApplicationId
        ? b2bPrisma.partnerApplication.findUnique({ where: { id: d.portalApplicationId } })
        : Promise.resolve(null),
    ]);

    if (!crmRecord && !portalAppInitial && !d.directOnboard) {
      return NextResponse.json({ error: 'Partner application record not found' }, { status: 404 });
    }

    const direct = d.directOnboard ?? null;
    const email = normalizeAgentEmail(crmRecord?.email || portalAppInitial?.email || direct?.email);
    const contactName =
      crmRecord?.contactPerson || portalAppInitial?.contactName || direct?.contactName || 'Partner Contact';
    const companyName =
      crmRecord?.companyName || portalAppInitial?.companyName || direct?.companyName || contactName;
    const phone = crmRecord?.phone || portalAppInitial?.phone || direct?.phone || '';
    const city = crmRecord?.city || portalAppInitial?.city || direct?.city || 'Dhaka';
    const country = crmRecord?.country || portalAppInitial?.country || direct?.country || 'Bangladesh';
    const address = crmRecord?.address || `${city}, ${country}`;
    const website = crmRecord?.website || portalAppInitial?.website || null;
    const registrationNumber =
      crmRecord?.businessRegistrationNumber || portalAppInitial?.registrationNumber || null;
    const destinations =
      direct?.destinations && direct.destinations.length > 0
        ? direct.destinations
        : parseTargetCountriesList(crmRecord?.targetCountries || portalAppInitial?.targetDestinationsJson);
    const serviceTrack =
      d.serviceTrack ||
      direct?.serviceTrack ||
      (crmRecord ? formatPartnershipTypeLabel(crmRecord.partnershipType) : portalAppInitial?.businessType) ||
      'Multi-Destination B2B Desk';

    // Handle REJECT across both stores (case-insensitive email matching)
    if (d.action === 'REJECT') {
      if (crmRecord) {
        await mainPrisma.partnership.update({
          where: { id: crmRecord.id },
          data: {
            status: 'rejected',
            reviewNotes: d.reviewNotes || `Rejected by ${admin.email}`,
          },
        });
      } else if (email) {
        const allCrm = await mainPrisma.partnership.findMany({ select: { id: true, email: true } });
        for (const row of allCrm) {
          if (normalizeAgentEmail(row.email) === email) {
            await mainPrisma.partnership.update({
              where: { id: row.id },
              data: { status: 'rejected', reviewNotes: d.reviewNotes || `Rejected by ${admin.email}` },
            });
          }
        }
      }

      const allPortalApps = await b2bPrisma.partnerApplication.findMany({ select: { id: true, email: true } });
      for (const p of allPortalApps) {
        if (p.id === d.portalApplicationId || (email && normalizeAgentEmail(p.email) === email)) {
          await b2bPrisma.partnerApplication.update({
            where: { id: p.id },
            data: {
              status: 'REJECTED',
              reviewNotes: d.reviewNotes || `Rejected by ${admin.email}`,
              reviewedAt: new Date(),
            },
          });
        }
      }

      if (email) {
        const existingAgency = await findPortalAgencyByEmail(email);
        if (existingAgency && existingAgency.status !== 'SUSPENDED') {
          await b2bPrisma.agency.update({
            where: { id: existingAgency.id },
            data: { status: 'SUSPENDED' },
          });
        }
      }

      return NextResponse.json({ ok: true, status: 'REJECTED' });
    }

    // APPROVE flow: unified provisioning across CRM Partnership + B2B Portal Agency + User + MOU
    const provisioned = await provisionPortalAccessForPartner({
      partnershipId: crmRecord?.id ?? null,
      portalApplicationId: portalAppInitial?.id ?? null,
      companyName,
      contactName,
      email,
      phone,
      city,
      country,
      address,
      website,
      registrationNumber,
      destinations,
      serviceTrack,
      tier: d.tier,
      reviewNotes: d.reviewNotes,
      actorEmail: admin.email,
      sendAgreement: d.sendAgreement,
    });

    await logActivityEvent({
      type: 'b2b_partner_approved',
      actorName: admin.email,
      toValue: `${companyName} (${provisioned.agency.code})`,
      details: `Approved & sent Portal Agreement ${provisioned.agreement?.agreementNo || 'pending'} (${serviceTrack})`,
    }).catch(() => undefined);

    return NextResponse.json({
      ok: true,
      agency: provisioned.agency,
      agreement: provisioned.agreement,
      partnership: provisioned.partnership,
      credentials: provisioned.credentials,
    });
  } catch (err) {
    console.error('POST /api/admin/b2b/approve error:', err);
    return NextResponse.json({ error: 'Failed to approve partner application' }, { status: 500 });
  }
}
