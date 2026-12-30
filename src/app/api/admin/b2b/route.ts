import { NextRequest, NextResponse } from 'next/server';
import { isAdminRole } from '@/lib/auth';
import { verifyLiveAdminUser } from '@/lib/auth-user';
import mainPrisma from '@/lib/prisma';
import { prisma as b2bPrisma } from '@/lib/b2b-portal/prisma';
import { formatPartnershipTypeLabel } from '@/lib/b2b-catalog';

export const dynamic = 'force-dynamic';

function parseTargetCountries(raw: string | null | undefined): string[] {
  if (!raw) return ['China'];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.map((v) => String(v).trim()).filter(Boolean);
    }
  } catch {
    // comma-separated fallback
    const split = raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (split.length > 0) return split;
  }
  return ['China'];
}

export async function GET(request: NextRequest) {
  const admin = await verifyLiveAdminUser(request);
  if (!admin || !isAdminRole(admin.role)) {
    return NextResponse.json({ error: 'Unauthorized — Admin access required' }, { status: 403 });
  }

  try {
    const [crmPartnerships, portalApps, agencies, agreements, certificates, partnerStudentApps] =
      await Promise.all([
        mainPrisma.partnership.findMany({
          orderBy: { createdAt: 'desc' },
          take: 120,
        }),
        b2bPrisma.partnerApplication.findMany({
          orderBy: { createdAt: 'desc' },
          include: { agency: { select: { id: true, code: true, name: true, status: true } } },
          take: 120,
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
          include: { agency: { select: { id: true, code: true, name: true, country: true, contactEmail: true, contactPhone: true } } },
          take: 150,
        }),
        b2bPrisma.partnerCertificate.findMany({
          orderBy: { createdAt: 'desc' },
          include: { agency: { select: { code: true, name: true } } },
          take: 100,
        }),
        b2bPrisma.application.findMany({
          orderBy: { updatedAt: 'desc' },
          include: {
            agency: { select: { code: true, name: true } },
            student: { select: { firstName: true, lastName: true, nationality: true } },
            university: { select: { name: true, city: true } },
          },
          take: 80,
        }),
      ]);

    const agencyByEmail = new Map(agencies.map((a) => [a.contactEmail.toLowerCase(), a]));
    const portalAppByEmail = new Map(portalApps.map((p) => [p.email.toLowerCase(), p]));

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
      status: 'PENDING' | 'APPROVED' | 'REJECTED';
      priority: string;
      source: string;
      createdAt: string;
      linkedAgency: {
        id: string;
        code: string;
        name: string;
        latestAgreementNo: string | null;
        latestAgreementStatus: string | null;
      } | null;
    }> = [];

    const seenEmails = new Set<string>();

    for (const crm of crmPartnerships) {
      const emailKey = crm.email.toLowerCase();
      seenEmails.add(emailKey);
      const matchedPortal = portalAppByEmail.get(emailKey);
      const matchedAgency = agencyByEmail.get(emailKey);
      const rawStatus = (matchedPortal?.status || crm.status || 'pending').toLowerCase();
      const normalizedStatus: 'PENDING' | 'APPROVED' | 'REJECTED' =
        matchedAgency || rawStatus === 'approved' || rawStatus === 'active'
          ? 'APPROVED'
          : rawStatus === 'rejected'
            ? 'REJECTED'
            : 'PENDING';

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
        targetCountries: parseTargetCountries(crm.targetCountries),
        volumeLabel: crm.monthlyTarget ? `~${crm.monthlyTarget} files/mo` : '—',
        registrationNumber: crm.businessRegistrationNumber || null,
        motivation: crm.motivation || null,
        status: normalizedStatus,
        priority: crm.priority || 'medium',
        source: crm.source || 'b2b_page',
        createdAt: crm.createdAt.toISOString(),
        linkedAgency: matchedAgency
          ? {
              id: matchedAgency.id,
              code: matchedAgency.code,
              name: matchedAgency.name,
              latestAgreementNo: matchedAgency.agreements[0]?.agreementNo ?? null,
              latestAgreementStatus: matchedAgency.agreements[0]?.status ?? null,
            }
          : null,
      });
    }

    for (const pApp of portalApps) {
      const emailKey = pApp.email.toLowerCase();
      if (seenEmails.has(emailKey)) continue;
      seenEmails.add(emailKey);
      const matchedAgency = agencyByEmail.get(emailKey);
      const normalizedStatus: 'PENDING' | 'APPROVED' | 'REJECTED' =
        matchedAgency || pApp.status === 'APPROVED'
          ? 'APPROVED'
          : pApp.status === 'REJECTED'
            ? 'REJECTED'
            : 'PENDING';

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
        targetCountries: parseTargetCountries(pApp.targetDestinationsJson),
        volumeLabel: pApp.annualStudentVolume || '—',
        registrationNumber: pApp.registrationNumber || null,
        motivation: pApp.message || null,
        status: normalizedStatus,
        priority: 'medium',
        source: 'portal_application',
        createdAt: pApp.createdAt.toISOString(),
        linkedAgency: matchedAgency
          ? {
              id: matchedAgency.id,
              code: matchedAgency.code,
              name: matchedAgency.name,
              latestAgreementNo: matchedAgency.agreements[0]?.agreementNo ?? null,
              latestAgreementStatus: matchedAgency.agreements[0]?.status ?? null,
            }
          : null,
      });
    }

    unifiedApps.sort((a, b) => {
      const order = { PENDING: 0, APPROVED: 1, REJECTED: 2 };
      if (order[a.status] !== order[b.status]) return order[a.status] - order[b.status];
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    const summary = {
      pendingApplications: unifiedApps.filter((a) => a.status === 'PENDING').length,
      agreementsAwaitingReview: agreements.filter((a) => a.status === 'SUBMITTED').length,
      agreementsSentPendingSign: agreements.filter((a) => a.status === 'SENT').length,
      activeAgencies: agencies.filter((a) => a.status === 'ACTIVE').length,
      partnerStudentFiles: partnerStudentApps.length,
    };

    return NextResponse.json({
      summary,
      applications: unifiedApps,
      agreements,
      certificates,
      agencies,
      partnerStudentApps,
    });
  } catch (err) {
    console.error('GET /api/admin/b2b error:', err);
    return NextResponse.json({ error: 'Failed to load B2B desk data' }, { status: 500 });
  }
}
