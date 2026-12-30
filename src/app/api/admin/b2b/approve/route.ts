import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { isAdminRole } from '@/lib/auth';
import { verifyLiveAdminUser } from '@/lib/auth-user';
import mainPrisma from '@/lib/prisma';
import { prisma as b2bPrisma } from '@/lib/b2b-portal/prisma';
import { hashPassword } from '@/lib/b2b-portal/auth';
import { formatPartnershipTypeLabel } from '@/lib/b2b-catalog';
import { logActivityEvent } from '@/lib/crm-operations';

const ApproveSchema = z.object({
  partnershipId: z.string().optional().nullable(),
  portalApplicationId: z.string().optional().nullable(),
  action: z.enum(['APPROVE', 'REJECT']),
  tier: z.enum(['STANDARD', 'SILVER', 'GOLD']).optional().default('STANDARD'),
  serviceTrack: z.string().trim().max(140).optional(),
  reviewNotes: z.string().trim().max(1000).optional(),
  sendAgreement: z.boolean().optional().default(true),
});

function parseDestinations(raw: string | null | undefined): string {
  if (!raw) return 'China, Malaysia';
  try {
    const arr = JSON.parse(raw);
    if (Array.isArray(arr) && arr.length > 0) return arr.map((x) => String(x)).join(', ');
  } catch {
    if (raw.trim()) return raw.trim();
  }
  return 'China, Malaysia';
}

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
    if (!d.partnershipId && !d.portalApplicationId) {
      return NextResponse.json(
        { error: 'Either partnershipId or portalApplicationId is required' },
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

    if (!crmRecord && !portalAppInitial) {
      return NextResponse.json({ error: 'Partner application record not found' }, { status: 404 });
    }

    const email = (crmRecord?.email || portalAppInitial!.email).trim().toLowerCase();
    const contactName = crmRecord?.contactPerson || portalAppInitial?.contactName || 'Partner Contact';
    const companyName = crmRecord?.companyName || portalAppInitial?.companyName || contactName;
    const phone = crmRecord?.phone || portalAppInitial?.phone || '';
    const city = crmRecord?.city || portalAppInitial?.city || 'N/A';
    const country = crmRecord?.country || portalAppInitial?.country || 'Bangladesh';
    const address = crmRecord?.address || `${city}, ${country}`;
    const website = crmRecord?.website || portalAppInitial?.website || null;
    const registrationNumber =
      crmRecord?.businessRegistrationNumber || portalAppInitial?.registrationNumber || null;
    const destinationsText = parseDestinations(
      crmRecord?.targetCountries || portalAppInitial?.targetDestinationsJson,
    );
    const serviceTrack =
      d.serviceTrack ||
      (crmRecord ? formatPartnershipTypeLabel(crmRecord.partnershipType) : portalAppInitial?.businessType) ||
      'Multi-Destination B2B Desk';

    // Handle REJECT across both stores
    if (d.action === 'REJECT') {
      if (crmRecord) {
        await mainPrisma.partnership.update({
          where: { id: crmRecord.id },
          data: { status: 'rejected' },
        });
      }
      const matchingPortalApps = await b2bPrisma.partnerApplication.findMany({
        where: { email },
        select: { id: true },
      });
      for (const p of matchingPortalApps) {
        await b2bPrisma.partnerApplication.update({
          where: { id: p.id },
          data: {
            status: 'REJECTED',
            reviewNotes: d.reviewNotes || `Rejected by ${admin.email}`,
            reviewedAt: new Date(),
          },
        });
      }
      return NextResponse.json({ ok: true, status: 'REJECTED' });
    }

    // APPROVE flow: Provision (or locate) Agency + Portal Login + Send Agreement through B2B Portal
    let agency = await b2bPrisma.agency.findFirst({
      where: { contactEmail: email },
    });

    let temporaryPassword: string | null = null;
    const existingPortalUser = await b2bPrisma.user.findUnique({ where: { email } });

    if (!agency) {
      const agencyCount = await b2bPrisma.agency.count();
      const countryPrefix =
        country
          .replace(/[^A-Za-z]/g, '')
          .slice(0, 2)
          .toUpperCase() || 'BD';
      const code = `EE-${countryPrefix}-${String(agencyCount + 101).padStart(3, '0')}`;

      if (!existingPortalUser) {
        temporaryPassword = `EE-${crypto.randomBytes(4).toString('hex')}!`;
        const passwordHash = await hashPassword(temporaryPassword);
        agency = await b2bPrisma.agency.create({
          data: {
            code,
            name: companyName,
            ownerName: contactName,
            country,
            city,
            address,
            website,
            registrationNumber,
            contactEmail: email,
            contactPhone: phone,
            whatsapp: phone,
            tier: d.tier,
            status: 'ACTIVE',
            notes: d.reviewNotes || null,
            users: {
              create: {
                email,
                passwordHash,
                fullName: contactName,
                role: 'AGENCY_ADMIN',
                phone,
                isActive: true,
              },
            },
          },
        });
      } else {
        agency = await b2bPrisma.agency.create({
          data: {
            code,
            name: companyName,
            ownerName: contactName,
            country,
            city,
            address,
            website,
            registrationNumber,
            contactEmail: email,
            contactPhone: phone,
            whatsapp: phone,
            tier: d.tier,
            status: 'ACTIVE',
            notes: d.reviewNotes || null,
          },
        });
        await b2bPrisma.user.update({
          where: { id: existingPortalUser.id },
          data: { agencyId: agency.id, isActive: true },
        });
      }
    } else if (!existingPortalUser) {
      temporaryPassword = `EE-${crypto.randomBytes(4).toString('hex')}!`;
      const passwordHash = await hashPassword(temporaryPassword);
      await b2bPrisma.user.create({
        data: {
          email,
          passwordHash,
          fullName: contactName,
          role: 'AGENCY_ADMIN',
          agencyId: agency.id,
          phone,
          isActive: true,
        },
      });
    }

    // Update main CRM Partnership record if present
    if (crmRecord) {
      await mainPrisma.partnership.update({
        where: { id: crmRecord.id },
        data: {
          status: 'approved',
          reviewNotes: d.reviewNotes || `Approved in /admin by ${admin.email} (${agency.code})`,
        },
      });
    }

    // Update or create linked Portal PartnerApplication
    const linkedPortalApp =
      portalAppInitial || (await b2bPrisma.partnerApplication.findFirst({ where: { email } }));
    if (linkedPortalApp) {
      await b2bPrisma.partnerApplication.update({
        where: { id: linkedPortalApp.id },
        data: {
          status: 'APPROVED',
          reviewNotes: d.reviewNotes || `Approved in /admin by ${admin.email}`,
          reviewedAt: new Date(),
          agencyId: agency.id,
        },
      });
    } else {
      await b2bPrisma.partnerApplication.create({
        data: {
          companyName,
          contactName,
          email,
          phone,
          whatsapp: phone,
          website,
          country,
          city,
          businessType: serviceTrack,
          registrationNumber,
          targetDestinationsJson: JSON.stringify(
            destinationsText.split(',').map((s) => s.trim()).filter(Boolean),
          ),
          status: 'APPROVED',
          reviewNotes: d.reviewNotes || `Approved in /admin by ${admin.email}`,
          reviewedAt: new Date(),
          agencyId: agency.id,
        },
      });
    }

    // Automatically issue SENT Agreement inside the B2B Portal if requested and none open
    let agreement = await b2bPrisma.partnerAgreement.findFirst({
      where: { agencyId: agency.id, status: { in: ['SENT', 'REVISION_REQUIRED'] } },
      orderBy: { createdAt: 'desc' },
    });

    if (d.sendAgreement && !agreement) {
      const agrCount = await b2bPrisma.partnerAgreement.count();
      const agreementNo = `AGR-2027-${String(agrCount + 101).padStart(4, '0')}`;
      agreement = await b2bPrisma.partnerAgreement.create({
        data: {
          agreementNo,
          agencyId: agency.id,
          version: '2027.1',
          legalName: companyName,
          ownerName: contactName,
          contactName,
          address: `${address}, ${city}, ${country}`,
          recruitmentCountries: destinationsText,
          territorialScope: 'Non-Exclusive Academic Recruitment',
          tradeLicenseNumber: registrationNumber,
          bankSnapshot: 'To be completed by partner during online e-signing',
          serviceTrack,
          reviewNote:
            d.reviewNotes ||
            'Approved by EduExpress International HQ. Please log in to eduexpressint.com/portal/agreement, confirm your legal & payout details, and e-sign online.',
          status: 'SENT',
        },
      });

      await b2bPrisma.activityLog.create({
        data: {
          agencyId: agency.id,
          actorName: admin.email,
          actorRole: 'SUPER_ADMIN',
          action: 'APPROVE_AND_SEND_AGREEMENT',
          entityType: 'PartnerAgreement',
          entityId: agreement.id,
          summary: `Approved ${companyName} (${agency.code}) from /admin and sent Agreement ${agreementNo} inside Portal`,
        },
      });
    }

    await logActivityEvent({
      type: 'b2b_partner_approved',
      actorName: admin.email,
      toValue: `${companyName} (${agency.code})`,
      details: `Approved & sent Portal Agreement ${agreement?.agreementNo || 'pending'} (${serviceTrack})`,
    }).catch(() => undefined);

    const inviteMessage = [
      `Congratulations! Your agency (${companyName}) has been approved as an EduExpress International B2B Partner.`,
      '',
      `Portal Login: https://eduexpressint.com/portal/login`,
      `Agency Code: ${agency.code}`,
      `Email: ${email}`,
      temporaryPassword
        ? `Temporary Password: ${temporaryPassword}`
        : `Password: Use your existing portal password (or ask HQ to reset)`,
      agreement
        ? `Your B2B Partner Agreement (${agreement.agreementNo}) has been sent inside your portal. Please sign in and e-sign online at: https://eduexpressint.com/portal/agreement`
        : '',
    ]
      .filter(Boolean)
      .join('\n');

    const waDigits = phone.replace(/\D/g, '');
    const whatsappInviteUrl = waDigits
      ? `https://wa.me/${waDigits}?text=${encodeURIComponent(inviteMessage)}`
      : null;

    return NextResponse.json({
      ok: true,
      agency,
      agreement,
      credentials: {
        email,
        temporaryPassword,
        agencyCode: agency.code,
        agreementNo: agreement?.agreementNo ?? null,
        companyName,
        phone,
        inviteMessage,
        whatsappInviteUrl,
      },
    });
  } catch (err) {
    console.error('POST /api/admin/b2b/approve error:', err);
    return NextResponse.json({ error: 'Failed to approve partner application' }, { status: 500 });
  }
}
