import 'server-only';

import crypto from 'node:crypto';
import type { Partnership } from '@prisma/client';
import mainPrisma from '@/lib/prisma';
import { prisma as b2bPrisma } from '@/lib/b2b-portal/prisma';
import { hashPassword } from '@/lib/b2b-portal/auth';
import { getDefaultCommercialScheduleForCountry } from '@/lib/b2b-portal/commercial-schedule';
import { formatPartnershipTypeLabel } from '@/lib/b2b-catalog';
import {
  computePortalAlignmentState,
  countryToIsoPrefix,
  isB2BTrackerRow,
  isDemoAgencyRecord,
  isGenericTrackerAgentName,
  mapCrmStatusToAgencyStatus,
  mapCrmStatusToPortalAppStatus,
  mapPortalStatusToCrmStatus,
  matchesTrackerReferrerToPartner,
  normalizeAgentEmail,
  normalizeAgentNameKey,
  parseTargetCountriesList,
  resolveUnifiedPartnerStatus,
  type B2BPortalAlignmentState,
  type PartnerAgentOption,
  type PartnerPortalLinkSummary,
  type UnifiedPartnerStatus,
} from '@/lib/b2b-alignment-shared';

export interface ProvisionedCredentialsPayload {
  email: string;
  temporaryPassword: string | null;
  agencyCode: string;
  agreementNo: string | null;
  companyName: string;
  phone: string;
  inviteMessage: string;
  whatsappInviteUrl: string | null;
}

export interface TrackerAgentSummary {
  key: string;
  name: string;
  totalFiles: number;
  activeFiles: number;
  withdrawnFiles: number;
  countries: string[];
  intakes: string[];
  latestFileAt: string;
  isGeneric: boolean;
  matchedAgency: {
    id: string;
    code: string;
    name: string;
    status: string;
    tier: string;
  } | null;
  matchedPartnership: {
    id: string;
    companyName: string;
    email: string;
    status: string;
  } | null;
}

export interface CrmB2BStudentFileRow {
  id: string;
  leadRef: string | null;
  name: string;
  phone: string;
  country: string;
  university: string | null;
  program: string | null;
  assessIntake: string | null;
  applicationStage: string;
  referrer: string | null;
  isApplication: boolean;
  createdAt: string;
  updatedAt: string;
  matchedAgencyCode: string | null;
  matchedAgencyName: string | null;
}

export interface AlignmentHealthReport {
  isFullyAligned: boolean;
  unmirroredCrmCount: number;
  unprovisionedApprovedCount: number;
  statusDriftCount: number;
  unlinkedPortalAgencyCount: number;
  trackerOnlyAgentCount: number;
}

export async function generateUniqueAgencyCode(country: string): Promise<string> {
  const prefix = countryToIsoPrefix(country);
  const existing = await b2bPrisma.agency.findMany({ select: { code: true } });
  const used = new Set(existing.map((a) => a.code.toUpperCase()));

  let seq = existing.length + 101;
  while (used.has(`EE-${prefix}-${String(seq).padStart(3, '0')}`)) {
    seq += 1;
  }
  return `EE-${prefix}-${String(seq).padStart(3, '0')}`;
}

export async function generateUniqueAgreementNo(): Promise<string> {
  const existing = await b2bPrisma.partnerAgreement.findMany({ select: { agreementNo: true } });
  const used = new Set(existing.map((a) => a.agreementNo.toUpperCase()));

  let seq = existing.length + 101;
  while (used.has(`AGR-2027-${String(seq).padStart(4, '0')}`)) {
    seq += 1;
  }
  return `AGR-2027-${String(seq).padStart(4, '0')}`;
}

export async function findPortalAgencyByEmail(email: string) {
  const normalized = normalizeAgentEmail(email);
  if (!normalized) return null;

  const agencies = await b2bPrisma.agency.findMany({
    include: {
      users: {
        select: { id: true, email: true, fullName: true, role: true, isActive: true, lastLoginAt: true },
      },
      agreements: {
        orderBy: { createdAt: 'desc' },
        select: { id: true, agreementNo: true, status: true, signedAt: true },
        take: 1,
      },
      certificates: {
        where: { status: 'ACTIVE' },
        select: { certificateCode: true, validUntil: true },
        take: 1,
      },
    },
  });

  return (
    agencies.find(
      (a) =>
        normalizeAgentEmail(a.contactEmail) === normalized ||
        a.users.some((u) => normalizeAgentEmail(u.email) === normalized),
    ) ?? null
  );
}

export async function findPortalUserByEmail(email: string) {
  const normalized = normalizeAgentEmail(email);
  if (!normalized) return null;
  const users = await b2bPrisma.user.findMany({
    select: { id: true, email: true, fullName: true, role: true, agencyId: true, isActive: true },
  });
  return users.find((u) => normalizeAgentEmail(u.email) === normalized) ?? null;
}

export async function findPortalApplicationByEmail(email: string) {
  const normalized = normalizeAgentEmail(email);
  if (!normalized) return null;
  const apps = await b2bPrisma.partnerApplication.findMany({
    orderBy: { createdAt: 'desc' },
  });
  return apps.find((a) => normalizeAgentEmail(a.email) === normalized) ?? null;
}

export async function findCrmPartnershipByEmail(email: string) {
  const normalized = normalizeAgentEmail(email);
  if (!normalized) return null;
  const rows = await mainPrisma.partnership.findMany({
    orderBy: { createdAt: 'desc' },
  });
  return rows.find((p) => normalizeAgentEmail(p.email) === normalized) ?? null;
}

export function buildPartnerInviteCredentials(input: {
  companyName: string;
  agencyCode: string;
  email: string;
  phone: string;
  temporaryPassword: string | null;
  agreementNo: string | null;
}): ProvisionedCredentialsPayload {
  const inviteMessage = [
    `Congratulations! Your agency (${input.companyName}) has been approved as an EduExpress International B2B Partner.`,
    '',
    `Portal Login: https://portal.eduexpressint.com/login`,
    `Agency Code: ${input.agencyCode}`,
    `Email: ${input.email}`,
    input.temporaryPassword
      ? `Temporary Password: ${input.temporaryPassword}`
      : `Password: Use your existing portal password (or ask HQ to reset)`,
    input.agreementNo
      ? `Your B2B Partner Agreement (${input.agreementNo}) has been sent inside your portal. Please sign in and e-sign online at: https://portal.eduexpressint.com/agreement`
      : '',
  ]
    .filter(Boolean)
    .join('\n');

  const waDigits = (input.phone || '').replace(/\D/g, '');
  const whatsappInviteUrl = waDigits
    ? `https://wa.me/${waDigits}?text=${encodeURIComponent(inviteMessage)}`
    : null;

  return {
    email: input.email,
    temporaryPassword: input.temporaryPassword,
    agencyCode: input.agencyCode,
    agreementNo: input.agreementNo,
    companyName: input.companyName,
    phone: input.phone,
    inviteMessage,
    whatsappInviteUrl,
  };
}

export async function provisionPortalAccessForPartner(input: {
  partnershipId?: string | null;
  portalApplicationId?: string | null;
  companyName: string;
  contactName: string;
  email: string;
  phone: string;
  city?: string | null;
  country?: string | null;
  address?: string | null;
  website?: string | null;
  registrationNumber?: string | null;
  destinations?: string[];
  serviceTrack?: string | null;
  tier?: 'STANDARD' | 'SILVER' | 'GOLD';
  reviewNotes?: string | null;
  actorEmail: string;
  sendAgreement?: boolean;
}) {
  const email = normalizeAgentEmail(input.email);
  const companyName = (input.companyName || input.contactName || 'Partner Agency').trim();
  const contactName = (input.contactName || companyName).trim();
  const phone = (input.phone || '').trim();
  const city = (input.city || 'Dhaka').trim() || 'Dhaka';
  const country = (input.country || 'Bangladesh').trim() || 'Bangladesh';
  const address = (input.address || `${city}, ${country}`).trim();
  const website = input.website?.trim() || null;
  const registrationNumber = input.registrationNumber?.trim() || null;
  const destinations =
    input.destinations && input.destinations.length > 0 ? input.destinations : ['China', 'Malaysia'];
  const destinationsText = destinations.join(', ');
  const serviceTrack = input.serviceTrack?.trim() || 'Multi-Destination B2B Desk';
  const tier = input.tier || 'STANDARD';

  const existingAgency = await findPortalAgencyByEmail(email);
  const existingUser = await findPortalUserByEmail(email);

  let temporaryPassword: string | null = null;
  let createdAgency = false;
  let createdUser = false;
  let agencyId: string;
  let agencyCode: string;

  if (!existingAgency) {
    const code = await generateUniqueAgencyCode(country);
    if (!existingUser) {
      temporaryPassword = `EE-${crypto.randomBytes(4).toString('hex')}!`;
      const passwordHash = await hashPassword(temporaryPassword);
      const created = await b2bPrisma.agency.create({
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
          tier,
          status: 'ACTIVE',
          notes: input.reviewNotes || null,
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
      agencyId = created.id;
      agencyCode = created.code;
      createdAgency = true;
      createdUser = true;
    } else {
      const created = await b2bPrisma.agency.create({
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
          tier,
          status: 'ACTIVE',
          notes: input.reviewNotes || null,
        },
      });
      await b2bPrisma.user.update({
        where: { id: existingUser.id },
        data: { agencyId: created.id, isActive: true },
      });
      agencyId = created.id;
      agencyCode = created.code;
      createdAgency = true;
    }
  } else {
    agencyId = existingAgency.id;
    agencyCode = existingAgency.code;
    if (existingAgency.status !== 'ACTIVE') {
      await b2bPrisma.agency.update({
        where: { id: existingAgency.id },
        data: { status: 'ACTIVE' },
      });
    }
    if (!existingUser) {
      temporaryPassword = `EE-${crypto.randomBytes(4).toString('hex')}!`;
      const passwordHash = await hashPassword(temporaryPassword);
      await b2bPrisma.user.create({
        data: {
          email,
          passwordHash,
          fullName: contactName,
          role: 'AGENCY_ADMIN',
          agencyId: existingAgency.id,
          phone,
          isActive: true,
        },
      });
      createdUser = true;
    } else if (!existingUser.isActive || existingUser.agencyId !== existingAgency.id) {
      await b2bPrisma.user.update({
        where: { id: existingUser.id },
        data: { agencyId: existingAgency.id, isActive: true },
      });
    }
  }

  // Ensure main CRM Partnership record exists and is marked approved/active
  let crmRecord = input.partnershipId
    ? await mainPrisma.partnership.findUnique({ where: { id: input.partnershipId } })
    : await findCrmPartnershipByEmail(email);

  if (crmRecord) {
    crmRecord = await mainPrisma.partnership.update({
      where: { id: crmRecord.id },
      data: {
        status: crmRecord.status === 'active' ? 'active' : 'approved',
        reviewNotes:
          input.reviewNotes ||
          crmRecord.reviewNotes ||
          `Approved in /admin by ${input.actorEmail} (${agencyCode})`,
      },
    });
  } else {
    crmRecord = await mainPrisma.partnership.create({
      data: {
        companyName,
        businessType: 'consultancy',
        businessRegistrationNumber: registrationNumber,
        website,
        yearsInBusiness: 1,
        contactPerson: contactName,
        email,
        phone: phone || '0000000000',
        address,
        city,
        state: country,
        country,
        postalCode: '00000',
        partnershipType: 'b2b_multi_destination',
        targetCountries: JSON.stringify(destinations),
        currentClients: 0,
        monthlyTarget: 5,
        experience: `${serviceTrack} · Provisioned via B2B Portal alignment`,
        investmentCapacity: 'custom-mou',
        expectedCommission: 'Custom MOU / Written Schedule',
        marketingChannels: JSON.stringify(['B2B Partner Portal']),
        socialMediaPresence: JSON.stringify({}),
        localNetwork: `${city}, ${country}`,
        referralSources: JSON.stringify(['b2b_portal']),
        documents: JSON.stringify({}),
        motivation: input.reviewNotes || 'Onboarded into EduExpress B2B Partner Portal.',
        expectations: 'Written bilateral MOU & Portal access.',
        status: 'approved',
        priority: 'medium',
        reviewNotes: `Provisioned by ${input.actorEmail} (${agencyCode})`,
        source: 'b2b_portal_sync',
      },
    });
  }

  // Ensure Portal PartnerApplication exists and is APPROVED + linked to agencyId
  const linkedPortalApp = input.portalApplicationId
    ? await b2bPrisma.partnerApplication.findUnique({ where: { id: input.portalApplicationId } })
    : await findPortalApplicationByEmail(email);

  // Check if another PartnerApplication already holds this unique agencyId
  const existingHolder = await b2bPrisma.partnerApplication.findFirst({
    where: { agencyId },
    select: { id: true },
  });

  if (linkedPortalApp) {
    const canAttachAgencyId = !existingHolder || existingHolder.id === linkedPortalApp.id;
    await b2bPrisma.partnerApplication.update({
      where: { id: linkedPortalApp.id },
      data: {
        companyName,
        contactName,
        email,
        phone,
        whatsapp: phone || linkedPortalApp.whatsapp,
        website,
        country,
        city,
        businessType: serviceTrack,
        registrationNumber,
        targetDestinationsJson: JSON.stringify(destinations),
        status: 'APPROVED',
        reviewNotes: input.reviewNotes || linkedPortalApp.reviewNotes || `Approved in /admin by ${input.actorEmail}`,
        reviewedAt: linkedPortalApp.reviewedAt ?? new Date(),
        ...(canAttachAgencyId ? { agencyId } : {}),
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
        targetDestinationsJson: JSON.stringify(destinations),
        status: 'APPROVED',
        reviewNotes: input.reviewNotes || `Approved in /admin by ${input.actorEmail}`,
        reviewedAt: new Date(),
        createdAt: crmRecord.createdAt,
        ...(existingHolder ? {} : { agencyId }),
      },
    });
  }

  // Automatically issue SENT Agreement inside the B2B Portal if requested and none open/approved
  let agreement = await b2bPrisma.partnerAgreement.findFirst({
    where: { agencyId, status: { in: ['SENT', 'SUBMITTED', 'APPROVED', 'REVISION_REQUIRED'] } },
    orderBy: { createdAt: 'desc' },
  });
  let createdAgreement = false;

  if (input.sendAgreement !== false && !agreement) {
    const agreementNo = await generateUniqueAgreementNo();
    const defaultSchedule = getDefaultCommercialScheduleForCountry(country);
    agreement = await b2bPrisma.partnerAgreement.create({
      data: {
        agreementNo,
        agencyId,
        version: '2027.2',
        legalName: companyName,
        ownerName: contactName,
        contactName,
        address: address.includes(country) ? address : `${address}, ${city}, ${country}`,
        recruitmentCountries: destinationsText,
        territorialScope: 'Non-Exclusive Academic Recruitment',
        tradeLicenseNumber: registrationNumber,
        bankSnapshot: 'To be completed by partner during online e-signing',
        serviceTrack,
        selectedPackage: 'LIVE_PORTAL_ANNEX',
        includeCommercialSchedule: false,
        commercialTermsJson: JSON.stringify(defaultSchedule),
        reviewNote:
          input.reviewNotes ||
          'Approved by EduExpress International HQ. Please log in to portal.eduexpressint.com/agreement to review & e-sign your Master MOU. Your live country-wise service charges and commission schedule are maintained at portal.eduexpressint.com/pricing.',
        status: 'SENT',
      },
    });
    createdAgreement = true;

    await b2bPrisma.activityLog.create({
      data: {
        agencyId,
        actorName: input.actorEmail,
        actorRole: 'SUPER_ADMIN',
        action: 'APPROVE_AND_SEND_AGREEMENT',
        entityType: 'PartnerAgreement',
        entityId: agreement.id,
        summary: `Approved ${companyName} (${agencyCode}) and sent Agreement ${agreementNo} inside Portal`,
      },
    });
  }

  const agency = await b2bPrisma.agency.findUnique({ where: { id: agencyId } });
  const credentials = buildPartnerInviteCredentials({
    companyName,
    agencyCode,
    email,
    phone,
    temporaryPassword,
    agreementNo: agreement?.agreementNo ?? null,
  });

  return {
    agency: agency!,
    agreement,
    partnership: crmRecord,
    temporaryPassword,
    createdAgency,
    createdUser,
    createdAgreement,
    credentials,
  };
}

/**
 * Syncs a CRM `Partnership` create/update into `b2b-portal.db` (`PartnerApplication` & `Agency`).
 */
export async function syncPartnershipRecordToPortal(
  partnership: Partnership,
  options: {
    actorEmail?: string;
    previousEmail?: string | null;
    provisionIfApproved?: boolean;
    sendAgreement?: boolean;
  } = {},
): Promise<{
  mirroredApp: boolean;
  updatedAgency: boolean;
  credentials: ProvisionedCredentialsPayload | null;
}> {
  const email = normalizeAgentEmail(partnership.email);
  if (!email) return { mirroredApp: false, updatedAgency: false, credentials: null };

  const previousEmail = normalizeAgentEmail(options.previousEmail);
  const companyName = (partnership.companyName || partnership.contactPerson || 'Unnamed Partner').trim();
  const contactName = (partnership.contactPerson || companyName).trim();
  const city = (partnership.city || 'N/A').trim() || 'N/A';
  const country = (partnership.country || 'Bangladesh').trim() || 'Bangladesh';
  const destinations = parseTargetCountriesList(partnership.targetCountries);
  const serviceTrack = formatPartnershipTypeLabel(partnership.partnershipType);
  const targetPortalAppStatus = mapCrmStatusToPortalAppStatus(partnership.status);
  const targetAgencyStatus = mapCrmStatusToAgencyStatus(partnership.status);

  const existingPortalApp =
    (await findPortalApplicationByEmail(email)) ||
    (previousEmail && previousEmail !== email ? await findPortalApplicationByEmail(previousEmail) : null);

  const existingAgency =
    (await findPortalAgencyByEmail(email)) ||
    (previousEmail && previousEmail !== email ? await findPortalAgencyByEmail(previousEmail) : null);

  // If approved/active in CRM and provisioning requested, provision full Agency + User + MOU
  if (
    options.provisionIfApproved &&
    targetPortalAppStatus === 'APPROVED' &&
    (!existingAgency || existingAgency.users.length === 0)
  ) {
    const provisioned = await provisionPortalAccessForPartner({
      partnershipId: partnership.id,
      portalApplicationId: existingPortalApp?.id ?? null,
      companyName,
      contactName,
      email,
      phone: partnership.phone,
      city,
      country,
      address: partnership.address,
      website: partnership.website,
      registrationNumber: partnership.businessRegistrationNumber,
      destinations,
      serviceTrack,
      reviewNotes: partnership.reviewNotes,
      actorEmail: options.actorEmail || 'admin@eduexpressint.com',
      sendAgreement: options.sendAgreement ?? true,
    });
    return {
      mirroredApp: true,
      updatedAgency: true,
      credentials: provisioned.credentials,
    };
  }

  let updatedAgency = false;
  if (existingAgency) {
    const agencyPatch: Record<string, unknown> = {
      name: companyName,
      ownerName: contactName,
      country,
      city,
      address: partnership.address || existingAgency.address,
      website: partnership.website ?? existingAgency.website,
      registrationNumber: partnership.businessRegistrationNumber ?? existingAgency.registrationNumber,
      contactEmail: email,
      contactPhone: partnership.phone || existingAgency.contactPhone,
      whatsapp: partnership.phone || existingAgency.whatsapp,
    };
    if (targetAgencyStatus && existingAgency.status !== targetAgencyStatus) {
      agencyPatch.status = targetAgencyStatus;
    }
    await b2bPrisma.agency.update({
      where: { id: existingAgency.id },
      data: agencyPatch,
    });
    updatedAgency = true;

    // Keep primary AGENCY_ADMIN login email synced if email changed and new email isn't taken
    if (previousEmail && previousEmail !== email) {
      const oldAdmin = existingAgency.users.find(
        (u) => u.role === 'AGENCY_ADMIN' && normalizeAgentEmail(u.email) === previousEmail,
      );
      const emailTaken = await findPortalUserByEmail(email);
      if (oldAdmin && !emailTaken) {
        await b2bPrisma.user.update({
          where: { id: oldAdmin.id },
          data: { email, fullName: contactName, phone: partnership.phone || undefined },
        });
      }
    }
  }

  // Upsert PartnerApplication mirror
  const annualStudentVolume =
    partnership.monthlyTarget && partnership.monthlyTarget > 0
      ? `${partnership.monthlyTarget * 12} students/year (~${partnership.monthlyTarget}/mo)`
      : null;

  if (existingPortalApp) {
    const existingHolder = existingAgency
      ? await b2bPrisma.partnerApplication.findFirst({
          where: { agencyId: existingAgency.id },
          select: { id: true },
        })
      : null;
    const canAttachAgency =
      existingAgency && (!existingHolder || existingHolder.id === existingPortalApp.id);

    await b2bPrisma.partnerApplication.update({
      where: { id: existingPortalApp.id },
      data: {
        companyName,
        contactName,
        email,
        phone: partnership.phone,
        whatsapp: partnership.phone || existingPortalApp.whatsapp,
        website: partnership.website ?? existingPortalApp.website,
        country,
        city,
        businessType: serviceTrack,
        registrationNumber: partnership.businessRegistrationNumber ?? existingPortalApp.registrationNumber,
        ...(annualStudentVolume ? { annualStudentVolume } : {}),
        targetDestinationsJson: JSON.stringify(destinations),
        message: partnership.motivation ?? existingPortalApp.message,
        status: targetPortalAppStatus,
        ...(partnership.reviewNotes ? { reviewNotes: partnership.reviewNotes } : {}),
        ...(targetPortalAppStatus !== 'PENDING' && !existingPortalApp.reviewedAt
          ? { reviewedAt: new Date() }
          : {}),
        ...(canAttachAgency ? { agencyId: existingAgency.id } : {}),
      },
    });
  } else {
    const existingHolder = existingAgency
      ? await b2bPrisma.partnerApplication.findFirst({
          where: { agencyId: existingAgency.id },
          select: { id: true },
        })
      : null;

    await b2bPrisma.partnerApplication.create({
      data: {
        companyName,
        contactName,
        email,
        phone: partnership.phone,
        whatsapp: partnership.phone,
        website: partnership.website || null,
        country,
        city,
        businessType: serviceTrack,
        registrationNumber: partnership.businessRegistrationNumber || null,
        annualStudentVolume,
        targetDestinationsJson: JSON.stringify(destinations),
        studentNationalities: country,
        message: partnership.motivation || null,
        status: targetPortalAppStatus,
        reviewNotes: partnership.reviewNotes || null,
        reviewedAt: targetPortalAppStatus !== 'PENDING' ? partnership.updatedAt : null,
        createdAt: partnership.createdAt,
        ...(existingAgency && !existingHolder ? { agencyId: existingAgency.id } : {}),
      },
    });
  }

  return { mirroredApp: true, updatedAgency, credentials: null };
}

/**
 * Syncs a B2B Portal `Agency` status/profile change back to `mainPrisma.partnership`.
 */
export async function syncPortalAgencyToCrm(
  agency: {
    id: string;
    code: string;
    name: string;
    ownerName?: string | null;
    country: string;
    city: string;
    address?: string | null;
    website?: string | null;
    registrationNumber?: string | null;
    contactEmail: string;
    contactPhone: string;
    status: string;
    notes?: string | null;
    createdAt?: Date;
  },
  options: { actorEmail?: string; createIfMissing?: boolean } = {},
): Promise<{ updated: boolean; created: boolean }> {
  const email = normalizeAgentEmail(agency.contactEmail);
  if (!email || isDemoAgencyRecord(agency)) {
    return { updated: false, created: false };
  }

  const crmStatus = mapPortalStatusToCrmStatus('APPROVED', agency.status);
  const existingCrm = await findCrmPartnershipByEmail(email);

  if (existingCrm) {
    await mainPrisma.partnership.update({
      where: { id: existingCrm.id },
      data: {
        companyName: agency.name,
        contactPerson: agency.ownerName || existingCrm.contactPerson,
        phone: agency.contactPhone || existingCrm.phone,
        city: agency.city || existingCrm.city,
        country: agency.country || existingCrm.country,
        address: agency.address ?? existingCrm.address,
        website: agency.website ?? existingCrm.website,
        businessRegistrationNumber: agency.registrationNumber ?? existingCrm.businessRegistrationNumber,
        status: crmStatus,
        reviewNotes: options.actorEmail
          ? `Synced with B2B Portal (${agency.code} · ${agency.status}) by ${options.actorEmail}`
          : existingCrm.reviewNotes,
      },
    });
    return { updated: true, created: false };
  }

  if (!options.createIfMissing) {
    return { updated: false, created: false };
  }

  await mainPrisma.partnership.create({
    data: {
      companyName: agency.name,
      businessType: 'consultancy',
      businessRegistrationNumber: agency.registrationNumber || null,
      website: agency.website || null,
      yearsInBusiness: 1,
      contactPerson: agency.ownerName || agency.name,
      email,
      phone: agency.contactPhone || '0000000000',
      address: agency.address || `${agency.city}, ${agency.country}`,
      city: agency.city,
      state: agency.country,
      country: agency.country,
      postalCode: '00000',
      partnershipType: 'b2b_multi_destination',
      targetCountries: JSON.stringify(['China', 'Malaysia']),
      currentClients: 0,
      monthlyTarget: 5,
      experience: `Synced from B2B Portal Agency ${agency.code}`,
      investmentCapacity: 'custom-mou',
      expectedCommission: 'Custom MOU / Written Schedule',
      marketingChannels: JSON.stringify(['B2B Partner Portal']),
      socialMediaPresence: JSON.stringify({}),
      localNetwork: `${agency.city}, ${agency.country}`,
      referralSources: JSON.stringify(['b2b_portal']),
      documents: JSON.stringify({}),
      motivation: agency.notes || `Registered B2B Portal Agency (${agency.code}).`,
      expectations: 'Active B2B Portal cooperation.',
      status: crmStatus,
      priority: 'medium',
      reviewNotes: `Mirrored from B2B Portal (${agency.code})`,
      source: 'b2b_portal_sync',
      ...(agency.createdAt ? { createdAt: agency.createdAt } : {}),
    },
  });
  return { updated: false, created: true };
}

/**
 * Cleans up or suspends B2B Portal records when a CRM `Partnership` is deleted.
 */
export async function syncPartnershipDeletionToPortal(partnership: { email: string; companyName?: string | null }) {
  const email = normalizeAgentEmail(partnership.email);
  if (!email) return;

  const agency = await findPortalAgencyByEmail(email);
  if (agency) {
    await b2bPrisma.agency.update({
      where: { id: agency.id },
      data: {
        status: 'SUSPENDED',
        notes: [agency.notes, 'CRM Partnership record deleted by HQ admin — agency suspended automatically.']
          .filter(Boolean)
          .join(' | '),
      },
    });
  }

  const portalApps = await b2bPrisma.partnerApplication.findMany();
  for (const app of portalApps) {
    if (normalizeAgentEmail(app.email) === email) {
      if (app.agencyId) {
        await b2bPrisma.partnerApplication.update({
          where: { id: app.id },
          data: { status: 'REJECTED', reviewNotes: 'Linked CRM partnership deleted by admin' },
        });
      } else {
        await b2bPrisma.partnerApplication.delete({ where: { id: app.id } }).catch(() => undefined);
      }
    }
  }
}

/**
 * Loads the complete aligned B2B workspace spanning CRM Partnerships, B2B Portal Agencies/MOUs/Files,
 * and CRM Application Tracker B2B partner agents.
 */
export async function getAlignedB2BAgentWorkspace() {
  const [crmPartnerships, portalApps, agencies, agreements, certificates, partnerStudentApps, crmB2BLeads] =
    await Promise.all([
      mainPrisma.partnership.findMany({
        orderBy: { createdAt: 'desc' },
      }),
      b2bPrisma.partnerApplication.findMany({
        orderBy: { createdAt: 'desc' },
        include: { agency: { select: { id: true, code: true, name: true, status: true } } },
      }),
      b2bPrisma.agency.findMany({
        orderBy: { createdAt: 'desc' },
        include: {
          users: {
            where: { role: 'AGENCY_ADMIN' },
            select: { id: true, email: true, fullName: true, lastLoginAt: true },
            take: 1,
          },
          agreements: {
            orderBy: { createdAt: 'desc' },
            select: { id: true, agreementNo: true, status: true, signedAt: true },
            take: 1,
          },
          certificates: {
            where: { status: 'ACTIVE' },
            select: { certificateCode: true, validUntil: true },
            take: 1,
          },
          _count: { select: { users: true, students: true, applications: true } },
        },
      }),
      b2bPrisma.partnerAgreement.findMany({
        orderBy: { createdAt: 'desc' },
        include: {
          agency: {
            select: { id: true, code: true, name: true, country: true, contactEmail: true, contactPhone: true },
          },
        },
      }),
      b2bPrisma.partnerCertificate.findMany({
        orderBy: { createdAt: 'desc' },
        include: {
          agency: {
            select: { code: true, name: true, contactPhone: true, whatsapp: true, contactEmail: true },
          },
        },
      }),
      b2bPrisma.application.findMany({
        orderBy: { updatedAt: 'desc' },
        include: {
          agency: { select: { code: true, name: true } },
          student: { select: { firstName: true, lastName: true, nationality: true } },
          university: { select: { name: true, city: true } },
        },
        take: 250,
      }),
      mainPrisma.lead.findMany({
        where: {
          OR: [
            { channelType: 'B2B' },
            { channelType: 'b2b' },
            { source: { in: ['B2B', 'b2b', 'Agent', 'agent', 'b2b_agent', 'B2B_AGENT'] } },
            { source: { startsWith: 'b2b_' } },
          ],
        },
        orderBy: { updatedAt: 'desc' },
        select: {
          id: true,
          leadRef: true,
          name: true,
          phone: true,
          country: true,
          university: true,
          program: true,
          assessIntake: true,
          applicationStage: true,
          channelType: true,
          source: true,
          referrer: true,
          isApplication: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
    ]);

  const agencyByEmail = new Map<string, (typeof agencies)[number]>();
  for (const ag of agencies) {
    agencyByEmail.set(normalizeAgentEmail(ag.contactEmail), ag);
    if (ag.users[0]?.email) {
      agencyByEmail.set(normalizeAgentEmail(ag.users[0].email), ag);
    }
  }
  const portalAppByEmail = new Map(portalApps.map((p) => [normalizeAgentEmail(p.email), p]));
  const crmByEmail = new Map(crmPartnerships.map((p) => [normalizeAgentEmail(p.email), p]));

  // Aggregate CRM B2B Tracker Agents (from Lead.referrer)
  const trackerAgentMap = new Map<
    string,
    {
      name: string;
      totalFiles: number;
      activeFiles: number;
      withdrawnFiles: number;
      countries: Set<string>;
      intakes: Set<string>;
      latestFileAt: Date;
    }
  >();

  const crmB2BFiles: CrmB2BStudentFileRow[] = [];

  for (const lead of crmB2BLeads) {
    if (!isB2BTrackerRow(lead)) continue;
    const rawRef = (lead.referrer || 'Partner Agent').trim();
    const key = normalizeAgentNameKey(rawRef) || 'partner_agent';
    const isWithdrawn =
      lead.applicationStage === 'application_withdraw' || lead.applicationStage === 'documents_withdraw';

    let bucket = trackerAgentMap.get(key);
    if (!bucket) {
      bucket = {
        name: rawRef,
        totalFiles: 0,
        activeFiles: 0,
        withdrawnFiles: 0,
        countries: new Set<string>(),
        intakes: new Set<string>(),
        latestFileAt: lead.updatedAt,
      };
      trackerAgentMap.set(key, bucket);
    }
    bucket.totalFiles += 1;
    if (isWithdrawn) bucket.withdrawnFiles += 1;
    else bucket.activeFiles += 1;
    if (lead.country) bucket.countries.add(lead.country);
    if (lead.assessIntake) bucket.intakes.add(lead.assessIntake);
    if (lead.updatedAt > bucket.latestFileAt) bucket.latestFileAt = lead.updatedAt;

    const matchedAgency = agencies.find((ag) =>
      matchesTrackerReferrerToPartner(rawRef, {
        code: ag.code,
        name: ag.name,
        contactName: ag.ownerName,
        email: ag.contactEmail,
      }),
    );

    crmB2BFiles.push({
      id: lead.id,
      leadRef: lead.leadRef,
      name: lead.name,
      phone: lead.phone,
      country: lead.country,
      university: lead.university,
      program: lead.program,
      assessIntake: lead.assessIntake,
      applicationStage: lead.applicationStage,
      referrer: lead.referrer,
      isApplication: lead.isApplication,
      createdAt: lead.createdAt.toISOString(),
      updatedAt: lead.updatedAt.toISOString(),
      matchedAgencyCode: matchedAgency?.code ?? null,
      matchedAgencyName: matchedAgency?.name ?? null,
    });
  }

  const trackerAgents: TrackerAgentSummary[] = Array.from(trackerAgentMap.entries())
    .map(([key, item]) => {
      const matchedAgency =
        agencies.find((ag) =>
          matchesTrackerReferrerToPartner(item.name, {
            code: ag.code,
            name: ag.name,
            contactName: ag.ownerName,
            email: ag.contactEmail,
          }),
        ) ?? null;

      const matchedPartnership =
        crmPartnerships.find((p) =>
          matchesTrackerReferrerToPartner(item.name, {
            name: p.companyName,
            contactName: p.contactPerson,
            email: p.email,
          }),
        ) ?? null;

      return {
        key,
        name: item.name,
        totalFiles: item.totalFiles,
        activeFiles: item.activeFiles,
        withdrawnFiles: item.withdrawnFiles,
        countries: Array.from(item.countries).sort(),
        intakes: Array.from(item.intakes).sort(),
        latestFileAt: item.latestFileAt.toISOString(),
        isGeneric: isGenericTrackerAgentName(item.name),
        matchedAgency: matchedAgency
          ? {
              id: matchedAgency.id,
              code: matchedAgency.code,
              name: matchedAgency.name,
              status: matchedAgency.status,
              tier: matchedAgency.tier,
            }
          : null,
        matchedPartnership: matchedPartnership
          ? {
              id: matchedPartnership.id,
              companyName: matchedPartnership.companyName || matchedPartnership.contactPerson,
              email: normalizeAgentEmail(matchedPartnership.email),
              status: matchedPartnership.status,
            }
          : null,
      };
    })
    .sort((a, b) => b.totalFiles - a.totalFiles || a.name.localeCompare(b.name));

  // Count matched tracker files per agency / partnership
  const trackerCountByAgencyId = new Map<string, number>();
  const trackerCountByPartnershipId = new Map<string, number>();
  for (const ta of trackerAgents) {
    if (ta.matchedAgency) {
      trackerCountByAgencyId.set(
        ta.matchedAgency.id,
        (trackerCountByAgencyId.get(ta.matchedAgency.id) || 0) + ta.totalFiles,
      );
    }
    if (ta.matchedPartnership) {
      trackerCountByPartnershipId.set(
        ta.matchedPartnership.id,
        (trackerCountByPartnershipId.get(ta.matchedPartnership.id) || 0) + ta.totalFiles,
      );
    }
  }

  // Build unified deduplicated applications queue combining main CRM Partnerships + Portal PartnerApplications
  const unifiedApps: Array<{
    key: string;
    partnershipId: string | null;
    portalApplicationId: string | null;
    companyName: string;
    contactName: string;
    email: string;
    phone: string;
    city: string;
    country: string;
    serviceTrack: string;
    targetCountries: string[];
    volumeLabel: string;
    registrationNumber: string | null;
    motivation: string | null;
    status: UnifiedPartnerStatus;
    crmStatus: string | null;
    portalStatus: string | null;
    alignmentState: B2BPortalAlignmentState;
    trackerFileCount: number;
    priority: string;
    source: string;
    createdAt: string;
    linkedAgency: {
      id: string;
      code: string;
      name: string;
      status: string;
      tier: string;
      latestAgreementNo: string | null;
      latestAgreementStatus: string | null;
    } | null;
  }> = [];

  const seenEmails = new Set<string>();
  let unmirroredCrmCount = 0;
  let unprovisionedApprovedCount = 0;
  let statusDriftCount = 0;

  for (const crm of crmPartnerships) {
    const emailKey = normalizeAgentEmail(crm.email);
    seenEmails.add(emailKey);
    const matchedPortal = portalAppByEmail.get(emailKey);
    const matchedAgency = agencyByEmail.get(emailKey);

    if (!matchedPortal) unmirroredCrmCount += 1;

    const expectedPortalStatus = mapCrmStatusToPortalAppStatus(crm.status);
    if (matchedPortal && matchedPortal.status !== expectedPortalStatus) {
      statusDriftCount += 1;
    }
    const expectedAgencyStatus = mapCrmStatusToAgencyStatus(crm.status);
    if (matchedAgency && expectedAgencyStatus && matchedAgency.status !== expectedAgencyStatus) {
      statusDriftCount += 1;
    }

    const normalizedStatus = resolveUnifiedPartnerStatus({
      crmStatus: crm.status,
      portalAppStatus: matchedPortal?.status ?? null,
      agencyStatus: matchedAgency?.status ?? null,
    });

    const alignmentState = computePortalAlignmentState({
      crmStatus: crm.status,
      portalAppStatus: matchedPortal?.status ?? null,
      agencyStatus: matchedAgency?.status ?? null,
      latestAgreementStatus: matchedAgency?.agreements[0]?.status ?? null,
      hasActiveCertificate: Boolean(matchedAgency?.certificates[0]),
    });

    if (alignmentState === 'NEEDS_PORTAL_PROVISIONING') {
      unprovisionedApprovedCount += 1;
    }

    const trackerFileCount =
      (matchedAgency ? trackerCountByAgencyId.get(matchedAgency.id) || 0 : 0) ||
      trackerCountByPartnershipId.get(crm.id) ||
      0;

    unifiedApps.push({
      key: `crm:${crm.id}`,
      partnershipId: crm.id,
      portalApplicationId: matchedPortal?.id ?? null,
      companyName: crm.companyName || matchedPortal?.companyName || crm.contactPerson || 'Unnamed Partner',
      contactName: crm.contactPerson,
      email: emailKey,
      phone: crm.phone,
      city: crm.city || matchedPortal?.city || '',
      country: crm.country || matchedPortal?.country || '',
      serviceTrack: formatPartnershipTypeLabel(crm.partnershipType),
      targetCountries: parseTargetCountriesList(crm.targetCountries),
      volumeLabel: crm.monthlyTarget ? `~${crm.monthlyTarget} files/mo` : '—',
      registrationNumber: crm.businessRegistrationNumber || null,
      motivation: crm.motivation || null,
      status: normalizedStatus,
      crmStatus: crm.status,
      portalStatus: matchedPortal?.status ?? null,
      alignmentState,
      trackerFileCount,
      priority: crm.priority || 'medium',
      source: crm.source || 'b2b_page',
      createdAt: crm.createdAt.toISOString(),
      linkedAgency: matchedAgency
        ? {
            id: matchedAgency.id,
            code: matchedAgency.code,
            name: matchedAgency.name,
            status: matchedAgency.status,
            tier: matchedAgency.tier,
            latestAgreementNo: matchedAgency.agreements[0]?.agreementNo ?? null,
            latestAgreementStatus: matchedAgency.agreements[0]?.status ?? null,
          }
        : null,
    });
  }

  for (const pApp of portalApps) {
    const emailKey = normalizeAgentEmail(pApp.email);
    if (seenEmails.has(emailKey)) continue;
    seenEmails.add(emailKey);
    const matchedAgency = agencyByEmail.get(emailKey);
    const normalizedStatus = resolveUnifiedPartnerStatus({
      crmStatus: null,
      portalAppStatus: pApp.status,
      agencyStatus: matchedAgency?.status ?? null,
    });
    const alignmentState = computePortalAlignmentState({
      crmStatus: null,
      portalAppStatus: pApp.status,
      agencyStatus: matchedAgency?.status ?? null,
      latestAgreementStatus: matchedAgency?.agreements[0]?.status ?? null,
      hasActiveCertificate: Boolean(matchedAgency?.certificates[0]),
    });

    if (alignmentState === 'NEEDS_PORTAL_PROVISIONING') {
      unprovisionedApprovedCount += 1;
    }

    unifiedApps.push({
      key: `portal:${pApp.id}`,
      partnershipId: null,
      portalApplicationId: pApp.id,
      companyName: pApp.companyName,
      contactName: pApp.contactName,
      email: emailKey,
      phone: pApp.phone,
      city: pApp.city,
      country: pApp.country,
      serviceTrack: pApp.businessType || 'B2B Agency Desk',
      targetCountries: parseTargetCountriesList(pApp.targetDestinationsJson),
      volumeLabel: pApp.annualStudentVolume || '—',
      registrationNumber: pApp.registrationNumber || null,
      motivation: pApp.message || null,
      status: normalizedStatus,
      crmStatus: null,
      portalStatus: pApp.status,
      alignmentState,
      trackerFileCount: matchedAgency ? trackerCountByAgencyId.get(matchedAgency.id) || 0 : 0,
      priority: 'medium',
      source: 'portal_application',
      createdAt: pApp.createdAt.toISOString(),
      linkedAgency: matchedAgency
        ? {
            id: matchedAgency.id,
            code: matchedAgency.code,
            name: matchedAgency.name,
            status: matchedAgency.status,
            tier: matchedAgency.tier,
            latestAgreementNo: matchedAgency.agreements[0]?.agreementNo ?? null,
            latestAgreementStatus: matchedAgency.agreements[0]?.status ?? null,
          }
        : null,
    });
  }

  unifiedApps.sort((a, b) => {
    const order: Record<UnifiedPartnerStatus, number> = {
      PENDING: 0,
      APPROVED: 1,
      SUSPENDED: 2,
      REJECTED: 3,
    };
    // Bubble approved-but-missing-portal records to the top of APPROVED
    if (a.alignmentState === 'NEEDS_PORTAL_PROVISIONING' && b.alignmentState !== 'NEEDS_PORTAL_PROVISIONING') {
      return -1;
    }
    if (b.alignmentState === 'NEEDS_PORTAL_PROVISIONING' && a.alignmentState !== 'NEEDS_PORTAL_PROVISIONING') {
      return 1;
    }
    if (order[a.status] !== order[b.status]) return order[a.status] - order[b.status];
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  let unlinkedPortalAgencyCount = 0;
  const enrichedAgencies = agencies.map((ag) => {
    const emailKey = normalizeAgentEmail(ag.contactEmail);
    const crm = crmByEmail.get(emailKey) ?? null;
    const isDemo = isDemoAgencyRecord(ag);
    if (!isDemo && !crm) unlinkedPortalAgencyCount += 1;

    return {
      ...ag,
      isDemo,
      crmPartnershipId: crm?.id ?? null,
      crmStatus: crm?.status ?? null,
      trackerFileCount: trackerCountByAgencyId.get(ag.id) || 0,
    };
  });

  const trackerOnlyAgents = trackerAgents.filter((ta) => !ta.isGeneric && !ta.matchedAgency);

  const alignmentHealth: AlignmentHealthReport = {
    isFullyAligned:
      unmirroredCrmCount === 0 &&
      unprovisionedApprovedCount === 0 &&
      statusDriftCount === 0 &&
      unlinkedPortalAgencyCount === 0,
    unmirroredCrmCount,
    unprovisionedApprovedCount,
    statusDriftCount,
    unlinkedPortalAgencyCount,
    trackerOnlyAgentCount: trackerOnlyAgents.length,
  };

  const summary = {
    pendingApplications: unifiedApps.filter((a) => a.status === 'PENDING').length,
    agreementsAwaitingReview: agreements.filter((a) => a.status === 'SUBMITTED').length,
    agreementsSentPendingSign: agreements.filter((a) => a.status === 'SENT').length,
    activeAgencies: enrichedAgencies.filter((a) => a.status === 'ACTIVE' && !a.isDemo).length,
    totalPortalAgencies: enrichedAgencies.filter((a) => a.status === 'ACTIVE').length,
    unalignedApprovedPartners: unprovisionedApprovedCount,
    trackerOnlyAgents: trackerOnlyAgents.length,
    partnerStudentFiles: partnerStudentApps.length,
    crmB2BStudentFiles: crmB2BFiles.length,
    totalPartnerStudentFiles: partnerStudentApps.length + crmB2BFiles.length,
  };

  return {
    summary,
    alignmentHealth,
    applications: unifiedApps,
    agreements,
    certificates,
    agencies: enrichedAgencies,
    partnerStudentApps,
    trackerAgents,
    crmB2BFiles,
  };
}

/**
 * Enriches a list of CRM `Partnership` records with live B2B Portal alignment metadata.
 */
export async function buildPortalLinkMapForPartnerships(
  partnerships: Array<{ id: string; email: string; companyName?: string | null; contactPerson: string; status: string }>,
): Promise<Map<string, PartnerPortalLinkSummary>> {
  const [agencies, portalApps, crmB2BLeads] = await Promise.all([
    b2bPrisma.agency.findMany({
      include: {
        users: {
          where: { role: 'AGENCY_ADMIN' },
          select: { email: true, lastLoginAt: true },
          take: 1,
        },
        agreements: {
          orderBy: { createdAt: 'desc' },
          select: { id: true, agreementNo: true, status: true },
          take: 1,
        },
        certificates: {
          where: { status: 'ACTIVE' },
          select: { certificateCode: true },
          take: 1,
        },
        _count: { select: { students: true, applications: true } },
      },
    }),
    b2bPrisma.partnerApplication.findMany({
      orderBy: { createdAt: 'desc' },
      select: { id: true, email: true, status: true, agencyId: true },
    }),
    mainPrisma.lead.findMany({
      where: {
        OR: [
          { channelType: 'B2B' },
          { source: { in: ['B2B', 'Agent', 'b2b_agent'] } },
        ],
      },
      select: { referrer: true },
    }),
  ]);

  const agencyByEmail = new Map<string, (typeof agencies)[number]>();
  for (const ag of agencies) {
    agencyByEmail.set(normalizeAgentEmail(ag.contactEmail), ag);
    if (ag.users[0]?.email) {
      agencyByEmail.set(normalizeAgentEmail(ag.users[0].email), ag);
    }
  }
  const portalAppByEmail = new Map(portalApps.map((p) => [normalizeAgentEmail(p.email), p]));

  const result = new Map<string, PartnerPortalLinkSummary>();

  for (const p of partnerships) {
    const emailKey = normalizeAgentEmail(p.email);
    const ag = agencyByEmail.get(emailKey) ?? null;
    const pApp = portalAppByEmail.get(emailKey) ?? null;

    let trackerFiles = 0;
    for (const lead of crmB2BLeads) {
      if (
        matchesTrackerReferrerToPartner(lead.referrer, {
          code: ag?.code,
          name: ag?.name || p.companyName,
          contactName: ag?.ownerName || p.contactPerson,
          email: p.email,
        })
      ) {
        trackerFiles += 1;
      }
    }

    const latestAgr = ag?.agreements[0] ?? null;
    const activeCert = ag?.certificates[0] ?? null;
    const alignmentState = computePortalAlignmentState({
      crmStatus: p.status,
      portalAppStatus: pApp?.status ?? null,
      agencyStatus: ag?.status ?? null,
      latestAgreementStatus: latestAgr?.status ?? null,
      hasActiveCertificate: Boolean(activeCert),
    });

    result.set(p.id, {
      agencyId: ag?.id ?? null,
      agencyCode: ag?.code ?? null,
      agencyName: ag?.name ?? null,
      agencyStatus: ag?.status ?? null,
      agencyTier: ag?.tier ?? null,
      portalEmail: ag?.users[0]?.email ?? ag?.contactEmail ?? null,
      lastLoginAt: ag?.users[0]?.lastLoginAt?.toISOString() ?? null,
      portalAppId: pApp?.id ?? null,
      portalAppStatus: pApp?.status ?? null,
      latestAgreementId: latestAgr?.id ?? null,
      latestAgreementNo: latestAgr?.agreementNo ?? null,
      latestAgreementStatus: latestAgr?.status ?? null,
      certificateCode: activeCert?.certificateCode ?? null,
      portalStudents: ag?._count.students ?? 0,
      portalApplications: ag?._count.applications ?? 0,
      trackerFiles,
      alignmentState,
    });
  }

  return result;
}

/**
 * Returns a unified list of B2B partner agent options for CRM/Application Tracker dropdowns & datalists,
 * pulling from B2B Portal Agencies, Approved/Active CRM Partnerships, and historical Tracker referrers.
 */
export async function getPartnerAgentPickerOptions(existingReferrers: Iterable<string> = []): Promise<{
  referrers: string[];
  partnerAgents: PartnerAgentOption[];
}> {
  const [agencies, partnerships] = await Promise.all([
    b2bPrisma.agency.findMany({
      orderBy: { name: 'asc' },
      select: { code: true, name: true, status: true, contactEmail: true },
    }),
    mainPrisma.partnership.findMany({
      where: { status: { in: ['approved', 'active', 'under_review', 'pending'] } },
      orderBy: { companyName: 'asc' },
      select: { companyName: true, contactPerson: true, status: true, email: true },
    }),
  ]);

  const options: PartnerAgentOption[] = [];
  const seenKeys = new Set<string>();
  const referrerSet = new Set<string>();

  for (const ag of agencies) {
    if (isDemoAgencyRecord(ag)) continue;
    const val = ag.name.trim();
    if (!val) continue;
    const key = normalizeAgentNameKey(val);
    seenKeys.add(key);
    referrerSet.add(val);
    options.push({
      label: `${val} (${ag.code})`,
      value: val,
      agencyCode: ag.code,
      agencyStatus: ag.status,
      source: 'portal',
    });
  }

  for (const p of partnerships) {
    const val = (p.companyName || p.contactPerson || '').trim();
    if (!val) continue;
    const key = normalizeAgentNameKey(val);
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    referrerSet.add(val);
    options.push({
      label: `${val} (CRM · ${p.status.replace('_', ' ')})`,
      value: val,
      agencyCode: null,
      agencyStatus: null,
      source: 'crm',
    });
  }

  for (const ref of existingReferrers) {
    const val = (ref || '').trim();
    if (!val) continue;
    referrerSet.add(val);
    const key = normalizeAgentNameKey(val);
    if (seenKeys.has(key) || isGenericTrackerAgentName(val)) continue;
    seenKeys.add(key);
    options.push({
      label: `${val} (Tracker Agent)`,
      value: val,
      agencyCode: null,
      agencyStatus: null,
      source: 'tracker',
    });
  }

  return {
    referrers: Array.from(referrerSet).sort((a, b) => a.localeCompare(b)),
    partnerAgents: options,
  };
}

/**
 * Counts deduplicated pending partner applications across BOTH CRM Partnerships and B2B Portal.
 */
export async function countUnifiedPendingPartnerApplications(): Promise<number> {
  const [crmPending, portalPending, agencies] = await Promise.all([
    mainPrisma.partnership.findMany({
      where: { status: { in: ['pending', 'under_review'] } },
      select: { email: true },
    }),
    b2bPrisma.partnerApplication.findMany({
      where: { status: 'PENDING' },
      select: { email: true },
    }),
    b2bPrisma.agency.findMany({
      select: { contactEmail: true },
    }),
  ]);

  const activeEmails = new Set(agencies.map((a) => normalizeAgentEmail(a.contactEmail)));
  const pendingEmails = new Set<string>();
  for (const row of crmPending) {
    const key = normalizeAgentEmail(row.email);
    if (key && !activeEmails.has(key)) pendingEmails.add(key);
  }
  for (const row of portalPending) {
    const key = normalizeAgentEmail(row.email);
    if (key && !activeEmails.has(key)) pendingEmails.add(key);
  }
  return pendingEmails.size;
}

/**
 * Safe, idempotent reconciliation aligning ALL CRM `Partnership` records with `b2b-portal.db`
 * (`PartnerApplication`, `Agency`, `User`, `PartnerAgreement`) and vice versa.
 */
export async function reconcileAllB2BAgentsWithPortal(
  actorEmail = 'system@eduexpressint.com',
  options: { sendAgreementForNewlyProvisioned?: boolean } = {},
): Promise<{
  mirroredApplications: number;
  updatedApplications: number;
  provisionedAgencies: number;
  syncedAgencyStatuses: number;
  mirroredAgenciesToCrm: number;
  provisionedCredentials: ProvisionedCredentialsPayload[];
}> {
  const [crmPartnerships, agencies] = await Promise.all([
    mainPrisma.partnership.findMany({ orderBy: { createdAt: 'asc' } }),
    b2bPrisma.agency.findMany({ orderBy: { createdAt: 'asc' } }),
  ]);

  let mirroredApplications = 0;
  let updatedApplications = 0;
  let provisionedAgencies = 0;
  let syncedAgencyStatuses = 0;
  let mirroredAgenciesToCrm = 0;
  const provisionedCredentials: ProvisionedCredentialsPayload[] = [];

  for (const crm of crmPartnerships) {
    const emailKey = normalizeAgentEmail(crm.email);
    if (!emailKey) continue;

    const hadPortalApp = Boolean(await findPortalApplicationByEmail(emailKey));
    const hadAgency = Boolean(await findPortalAgencyByEmail(emailKey));
    const crmApproved = crm.status === 'approved' || crm.status === 'active';

    const res = await syncPartnershipRecordToPortal(crm, {
      actorEmail,
      provisionIfApproved: crmApproved,
      sendAgreement: options.sendAgreementForNewlyProvisioned ?? true,
    });

    if (!hadPortalApp && res.mirroredApp) mirroredApplications += 1;
    else if (hadPortalApp && res.mirroredApp) updatedApplications += 1;

    if (!hadAgency && crmApproved && res.credentials) {
      provisionedAgencies += 1;
      provisionedCredentials.push(res.credentials);
    } else if (hadAgency && res.updatedAgency) {
      syncedAgencyStatuses += 1;
    }
  }

  for (const ag of agencies) {
    if (isDemoAgencyRecord(ag)) continue;
    const res = await syncPortalAgencyToCrm(ag, {
      actorEmail,
      createIfMissing: true,
    });
    if (res.created) mirroredAgenciesToCrm += 1;
  }

  return {
    mirroredApplications,
    updatedApplications,
    provisionedAgencies,
    syncedAgencyStatuses,
    mirroredAgenciesToCrm,
    provisionedCredentials,
  };
}
