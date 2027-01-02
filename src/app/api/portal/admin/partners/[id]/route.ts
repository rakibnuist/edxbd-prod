import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { z } from 'zod';
import { prisma } from '@/lib/b2b-portal/prisma';
import { getSessionUser, hashPassword, isAdminRole } from '@/lib/b2b-portal/auth';
import { logActivity } from '@/lib/b2b-portal/activity';
import mainPrisma from '@/lib/prisma';
import {
  findCrmPartnershipByEmail,
  generateUniqueAgencyCode,
  generateUniqueAgreementNo,
  syncPortalAgencyToCrm,
} from '@/lib/b2b-alignment';

const ActionSchema = z.object({
  action: z.enum(['APPROVE', 'REJECT']),
  tier: z.enum(['STANDARD', 'SILVER', 'GOLD']).optional(),
  reviewNotes: z.string().max(1000).optional(),
  sendAgreement: z.boolean().optional().default(true),
  serviceTrack: z.string().max(140).optional(),
});

function parseDestinationsList(jsonStr: string | null | undefined): string {
  if (!jsonStr) return 'China, Malaysia';
  try {
    const arr = JSON.parse(jsonStr);
    if (Array.isArray(arr) && arr.length > 0) {
      return arr.map((x) => String(x)).join(', ');
    }
  } catch {
    // ignore malformed json
  }
  return 'China, Malaysia';
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getSessionUser();
  if (!user || !isAdminRole(user.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { id } = await context.params;
  const application = await prisma.partnerApplication.findUnique({ where: { id } });
  if (!application) {
    return NextResponse.json({ error: 'Partner application not found' }, { status: 404 });
  }

  const body = await request.json();
  const parsed = ActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  }

  if (parsed.data.action === 'REJECT') {
    const updated = await prisma.partnerApplication.update({
      where: { id },
      data: {
        status: 'REJECTED',
        reviewNotes: parsed.data.reviewNotes || null,
        reviewedAt: new Date(),
      },
    });
    const crmMatch = await findCrmPartnershipByEmail(application.email).catch(() => null);
    if (crmMatch) {
      await mainPrisma.partnership
        .update({
          where: { id: crmMatch.id },
          data: {
            status: 'rejected',
            reviewNotes: parsed.data.reviewNotes || `Rejected in Portal by ${user.email}`,
          },
        })
        .catch(() => undefined);
    }
    return NextResponse.json({ ok: true, application: updated });
  }

  if (application.status === 'APPROVED' && application.agencyId) {
    return NextResponse.json({ error: 'Already approved' }, { status: 409 });
  }

  const existingUser = await prisma.user.findUnique({
    where: { email: application.email.toLowerCase() },
  });
  if (existingUser) {
    return NextResponse.json(
      { error: `A portal account already exists for ${application.email}` },
      { status: 409 },
    );
  }

  const code = await generateUniqueAgencyCode(application.country);
  const tempPassword = `EE-${crypto.randomBytes(4).toString('hex')}!`;
  const passwordHash = await hashPassword(tempPassword);

  const agency = await prisma.agency.create({
    data: {
      code,
      name: application.companyName,
      ownerName: application.contactName,
      country: application.country,
      city: application.city,
      website: application.website,
      registrationNumber: application.registrationNumber,
      contactEmail: application.email.toLowerCase(),
      contactPhone: application.phone,
      whatsapp: application.whatsapp || application.phone,
      wechat: application.wechat,
      tier: parsed.data.tier || 'STANDARD',
      status: 'ACTIVE',
      notes: parsed.data.reviewNotes || null,
      users: {
        create: {
          email: application.email.toLowerCase(),
          passwordHash,
          fullName: application.contactName,
          role: 'AGENCY_ADMIN',
          phone: application.phone,
          isActive: true,
        },
      },
    },
  });

  await prisma.partnerApplication.update({
    where: { id },
    data: {
      status: 'APPROVED',
      reviewNotes: parsed.data.reviewNotes || 'Approved — portal account provisioned & B2B Agreement sent.',
      reviewedAt: new Date(),
      agencyId: agency.id,
    },
  });

  // Automatically send the B2B Partner Agreement through the B2B Portal upon HQ approval
  let sentAgreement = null;
  if (parsed.data.sendAgreement !== false) {
    const agreementNo = await generateUniqueAgreementNo();
    const destinationsText = parseDestinationsList(application.targetDestinationsJson);

    sentAgreement = await prisma.partnerAgreement.create({
      data: {
        agreementNo,
        agencyId: agency.id,
        version: '2027.1',
        legalName: application.companyName,
        ownerName: application.contactName,
        contactName: application.contactName,
        address: `${application.city}, ${application.country}`,
        recruitmentCountries: destinationsText,
        territorialScope: 'Non-Exclusive Academic Recruitment',
        tradeLicenseNumber: application.registrationNumber || null,
        bankSnapshot: 'To be completed by partner during e-signing',
        serviceTrack: parsed.data.serviceTrack || application.businessType || 'Multi-Destination B2B Desk',
        reviewNote:
          parsed.data.reviewNotes ||
          'Approved by EduExpress HQ. Please complete your legal & payout details and e-sign inside your Partner Portal.',
        status: 'SENT',
      },
    });

    await logActivity({
      agencyId: agency.id,
      userId: user.id,
      actorName: user.fullName,
      actorRole: user.role,
      action: 'SEND_AGREEMENT',
      entityType: 'PartnerAgreement',
      entityId: sentAgreement.id,
      summary: `Approved ${agency.name} (${agency.code}) and sent B2B Agreement ${agreementNo} through the Partner Portal`,
    });
  }

  await syncPortalAgencyToCrm(agency, {
    actorEmail: user.email,
    createIfMissing: true,
  }).catch((err) => console.error('CRM partnership mirror warning on portal partner approve:', err));

  return NextResponse.json({
    ok: true,
    agency,
    agreement: sentAgreement,
    credentials: {
      email: application.email.toLowerCase(),
      temporaryPassword: tempPassword,
      agencyCode: agency.code,
      agreementNo: sentAgreement?.agreementNo ?? null,
      portalLoginUrl: 'https://eduexpressint.com/portal/login',
      agreementUrl: 'https://eduexpressint.com/portal/agreement',
    },
  });
}
