import React from 'react';
import QRCode from 'qrcode';
import { getSessionUser, isAdminRole } from '@/lib/b2b-portal/auth';
import { redirectToPortalLogin } from '@/lib/b2b-portal/portal-nav-server';
import { prisma } from '@/lib/b2b-portal/prisma';
import { countUnifiedPendingPartnerApplications } from '@/lib/b2b-alignment';
import { APPLICATION_STATUSES } from '@/lib/b2b-portal/constants';
import { resolvePortalBrand } from '@/lib/b2b-portal/branding';
import {
  PortalDashboardClient,
  type DashboardAttentionItem,
  type DashboardDeadlineItem,
  type DashboardStageBucket,
} from '@/components/portal/PortalDashboardClient';

export const dynamic = 'force-dynamic';

const STAGE_COLORS: Record<string, string> = {
  DRAFT: '#94a3b8',
  SUBMITTED: '#3b82f6',
  PRE_SCREENING: '#6366f1',
  DOCS_REQUIRED: '#f59e0b',
  SUBMITTED_TO_UNIVERSITY: '#2563eb',
  CONDITIONAL_OFFER: '#0d9488',
  DEPOSIT_PAID: '#0284c7',
  OFFICIAL_OFFER_JW: '#059669',
  VISA_APPROVED: '#10b981',
  ENROLLED: '#047857',
  REJECTED: '#e11d48',
  WITHDRAWN: '#64748b',
};

const MONTH_MAP: Record<string, number> = {
  jan: 0,
  feb: 1,
  mar: 2,
  apr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  aug: 7,
  sep: 8,
  oct: 9,
  nov: 10,
  dec: 11,
};

function parseUpcomingDate(raw: string | null | undefined, now: Date): Date | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  const direct = Date.parse(trimmed);
  if (!Number.isNaN(direct)) {
    const dt = new Date(direct);
    if (dt.getTime() >= now.getTime() - 86400_000) return dt;
  }
  const m = trimmed.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s*(\d{1,2})?/i);
  if (m) {
    const mon = MONTH_MAP[m[1].slice(0, 3).toLowerCase()];
    const day = m[2] ? Math.min(28, Math.max(1, Number(m[2]))) : 15;
    let yr = now.getFullYear();
    let candidate = new Date(yr, mon, day);
    if (candidate.getTime() < now.getTime() - 86400_000) {
      yr += 1;
      candidate = new Date(yr, mon, day);
    }
    return candidate;
  }
  return null;
}

export default async function PortalDashboardPage() {
  const user = await getSessionUser();
  if (!user) return await redirectToPortalLogin();

  const admin = isAdminRole(user.role);
  const scopeWhere = admin ? {} : { agencyId: user.agencyId ?? '__none__' };
  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const currentYear = now.getFullYear();

  const [
    agency,
    studentCount,
    applications,
    ledgerEntries,
    recentEvents,
    claims,
    programCount,
    uniCount,
    activeDestinations,
    deadlineUnis,
    deadlineAnnouncements,
    pendingPartnerApps,
    openAgreement,
  ] = await Promise.all([
    user.agencyId
      ? prisma.agency.findUnique({ where: { id: user.agencyId } })
      : user.previewAgencyId
        ? prisma.agency.findUnique({ where: { id: user.previewAgencyId } })
        : prisma.agency.findFirst({ where: { status: 'ACTIVE' } }),
    prisma.student.count({ where: { ...scopeWhere, isArchived: false } }),
    prisma.application.findMany({
      where: scopeWhere,
      orderBy: { updatedAt: 'desc' },
      include: {
        student: { select: { id: true, firstName: true, lastName: true, nationality: true } },
        university: { select: { name: true, city: true } },
      },
      take: 200,
    }),
    prisma.ledgerEntry.findMany({ where: scopeWhere }),
    prisma.applicationEvent.findMany({
      where: {
        ...(admin ? {} : { application: { agencyId: user.agencyId ?? '__none__' } }),
        createdAt: { gte: thirtyDaysAgo },
      },
      orderBy: { createdAt: 'desc' },
      take: 12,
      include: {
        application: {
          select: {
            id: true,
            applicationNo: true,
            university: { select: { name: true } },
            student: { select: { firstName: true, lastName: true } },
          },
        },
      },
    }),
    prisma.commissionClaim.findMany({
      where: scopeWhere,
      select: { id: true, claimCode: true, status: true, totalAmountUsd: true },
    }),
    prisma.program.count({
      where: { isActive: true, university: { isActive: true, destination: { status: 'ACTIVE' } } },
    }),
    prisma.university.count({ where: { isActive: true, destination: { status: 'ACTIVE' } } }),
    prisma.destination.findMany({
      where: { status: 'ACTIVE' },
      orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
      select: {
        slug: true,
        name: true,
        showServiceCharge: true,
        showCommission: true,
      },
    }),
    prisma.university.findMany({
      where: { isActive: true, destination: { status: 'ACTIVE' } },
      orderBy: [{ isFeatured: 'desc' }, { name: 'asc' }],
      select: {
        id: true,
        name: true,
        applicationDeadline: true,
        intakesJson: true,
        destination: { select: { name: true } },
      },
      take: 40,
    }),
    prisma.portalAnnouncement.findMany({
      where: {
        deadlineDate: { gte: new Date(now.getTime() - 86400_000) },
      },
      orderBy: { deadlineDate: 'asc' },
      take: 10,
      include: { destination: { select: { name: true, slug: true } } },
    }),
    admin
      ? countUnifiedPendingPartnerApplications().catch(() =>
          prisma.partnerApplication.count({ where: { status: 'PENDING' } })
        )
      : Promise.resolve(0),
    !admin && user.agencyId
      ? prisma.partnerAgreement.findFirst({
          where: { agencyId: user.agencyId, status: { in: ['SENT', 'REVISION_REQUIRED'] } },
          orderBy: { createdAt: 'desc' },
          select: { agreementNo: true, status: true },
        })
      : Promise.resolve(null),
  ]);

  // 1. KPI Computations (QE Group exact 4 metrics + Wallet)
  const newIn30Days = applications.filter((a) => a.createdAt >= thirtyDaysAgo).length;
  const offersReceived = applications.filter((a) =>
    ['CONDITIONAL_OFFER', 'DEPOSIT_PAID', 'OFFICIAL_OFFER_JW', 'VISA_APPROVED', 'ENROLLED'].includes(
      a.status
    )
  ).length;
  const finalOffersCount = applications.filter((a) =>
    ['OFFICIAL_OFFER_JW', 'VISA_APPROVED', 'ENROLLED'].includes(a.status)
  ).length;

  const visaSuccessApps = applications.filter(
    (a) => ['VISA_APPROVED', 'ENROLLED'].includes(a.status) || a.visaStatus === 'VISA_APPROVED'
  );
  const visaSuccessThisYear = visaSuccessApps.filter(
    (a) => new Date(a.updatedAt).getFullYear() === currentYear
  ).length;

  const commissionReceivedUsd = Math.round(
    ledgerEntries
      .filter((l) => l.direction === 'PAYABLE_TO_AGENCY' && l.status === 'PAID')
      .reduce((sum, l) => sum + l.amountUsd, 0)
  );
  const commissionPendingUsd = Math.round(
    ledgerEntries
      .filter((l) => l.direction === 'PAYABLE_TO_AGENCY' && ['PENDING', 'APPROVED'].includes(l.status))
      .reduce((sum, l) => sum + l.amountUsd, 0)
  );

  // 2. "Needs Your Attention" Queue (Most Urgent First)
  const attentionItems: DashboardAttentionItem[] = [];

  if (openAgreement) {
    attentionItems.push({
      id: `agr-${openAgreement.agreementNo}`,
      severity: 'urgent',
      title: `Partner Agreement ${openAgreement.agreementNo} awaiting your e-signature`,
      subtitle:
        openAgreement.status === 'REVISION_REQUIRED'
          ? 'Revision requested by HQ — please review and re-sign.'
          : 'Review commercial schedule and complete your online signature.',
      ctaLabel: 'Review & Sign',
      href: '/agreement',
    });
  }

  const docsRequiredApps = applications.filter((a) => a.status === 'DOCS_REQUIRED');
  for (const app of docsRequiredApps.slice(0, 4)) {
    attentionItems.push({
      id: `doc-${app.id}`,
      severity: 'urgent',
      title: `Supporting documents required — ${app.student.firstName} ${app.student.lastName}`,
      subtitle: `${app.applicationNo} · ${app.university.name} (${app.programNameSnapshot})`,
      ctaLabel: 'Upload docs',
      href: `/applications/${app.id}`,
    });
  }

  const claimsNeedingInfo = claims.filter((c) => c.status === 'NEED_MORE_INFO');
  for (const clm of claimsNeedingInfo.slice(0, 2)) {
    attentionItems.push({
      id: `clm-${clm.id}`,
      severity: 'warning',
      title: `Commission claim ${clm.claimCode} needs additional info`,
      subtitle: `Total $${Math.round(clm.totalAmountUsd).toLocaleString()} USD — respond to release payout.`,
      ctaLabel: 'View claim',
      href: '/finance?tab=claims',
    });
  }

  const openInvoicedBills = ledgerEntries.filter(
    (l) => l.direction === 'RECEIVABLE_FROM_AGENCY' && l.status === 'INVOICED'
  );
  if (openInvoicedBills.length > 0) {
    const dueSum = Math.round(openInvoicedBills.reduce((s, b) => s + b.amountUsd, 0));
    attentionItems.push({
      id: 'open-bills',
      severity: 'warning',
      title: `${openInvoicedBills.length} open ${openInvoicedBills.length === 1 ? 'invoice' : 'invoices'} waiting for settlement ($${dueSum.toLocaleString()} USD)`,
      subtitle: 'Pay in 1 click via Partner Wallet or upload transfer slip.',
      ctaLabel: 'Open bills',
      href: '/bills',
    });
  }

  if (!admin && (!agency?.tradeLicenseUrl || !agency?.bankAccountNumber)) {
    attentionItems.push({
      id: 'profile-setup',
      severity: 'info',
      title: 'Complete your business licence & payout bank account',
      subtitle: 'Required before submitting commission claims and speeds up offer/JW202 processing.',
      ctaLabel: 'Complete profile',
      href: '/profile#payout',
    });
  }

  // 3. "Where Your Applications Are" Stage Pipeline Buckets
  const statusCounts: Record<string, number> = {};
  for (const app of applications) {
    statusCounts[app.status] = (statusCounts[app.status] || 0) + 1;
  }
  const totalApps = applications.length;
  const stageBuckets: DashboardStageBucket[] = APPLICATION_STATUSES.filter(
    (st) => (statusCounts[st.code] || 0) > 0
  ).map((st) => {
    const count = statusCounts[st.code] || 0;
    return {
      code: st.code,
      label: st.label,
      count,
      pct: totalApps > 0 ? Math.round((count / totalApps) * 100) : 0,
      color: STAGE_COLORS[st.code] || '#0f3a5c',
    };
  });

  // 4. "Coming Up" Upcoming Deadlines (Announcements + University Deadlines)
  const rawDeadlines: Array<{ sortTs: number; item: DashboardDeadlineItem }> = [];

  for (const ann of deadlineAnnouncements) {
    if (!ann.deadlineDate) continue;
    const dt = new Date(ann.deadlineDate);
    const diffDays = Math.max(0, Math.ceil((dt.getTime() - now.getTime()) / 86400_000));
    rawDeadlines.push({
      sortTs: dt.getTime(),
      item: {
        id: `ann-${ann.id}`,
        monthShort: dt.toLocaleString('en-US', { month: 'short' }).toUpperCase(),
        dayNum: String(dt.getDate()).padStart(2, '0'),
        universityName: ann.title,
        subtitle: ann.intakeLabel || ann.summary,
        daysLabel: diffDays === 0 ? 'Today' : diffDays === 1 ? 'Tomorrow' : `In ${diffDays} days`,
        href: '/mailbox',
        badge: ann.category === 'DEADLINE' ? 'DEADLINE' : ann.category,
      },
    });
  }

  for (const uni of deadlineUnis) {
    const parsedDt = parseUpcomingDate(uni.applicationDeadline, now);
    if (!parsedDt) continue;
    const diffDays = Math.max(0, Math.ceil((parsedDt.getTime() - now.getTime()) / 86400_000));
    let intakes: string[] = [];
    try {
      intakes = JSON.parse(uni.intakesJson || '[]');
    } catch {
      intakes = [];
    }
    const intakeStr = intakes[0] ? `${intakes[0]} ${parsedDt.getFullYear()} intake` : `${uni.destination.name} intake`;
    rawDeadlines.push({
      sortTs: parsedDt.getTime(),
      item: {
        id: `uni-${uni.id}`,
        monthShort: parsedDt.toLocaleString('en-US', { month: 'short' }).toUpperCase(),
        dayNum: String(parsedDt.getDate()).padStart(2, '0'),
        universityName: uni.name,
        subtitle: `Applications close for ${intakeStr}`,
        daysLabel: diffDays === 0 ? 'Today' : diffDays === 1 ? 'Tomorrow' : `In ${diffDays} days`,
        href: `/apply?universityId=${encodeURIComponent(uni.id)}`,
        badge: 'DEADLINE',
      },
    });
  }

  // Fallback evergreen upcoming intake dates if few explicit university deadlines exist
  if (rawDeadlines.length < 5) {
    const fallbackDates = [
      { month: 2, day: 15, label: 'Spring 2027 Late Applications' },
      { month: 4, day: 30, label: 'September 2027 Scholarship Cutoff' },
      { month: 5, day: 15, label: 'September 2027 Standard Intake' },
      { month: 6, day: 30, label: 'Autumn 2027 Direct Admission Cutoff' },
    ];
    for (const [idx, uni] of deadlineUnis.slice(0, 8).entries()) {
      if (rawDeadlines.some((r) => r.item.id === `uni-${uni.id}`)) continue;
      const spec = fallbackDates[idx % fallbackDates.length];
      let yr = now.getFullYear();
      let dt = new Date(yr, spec.month, spec.day);
      if (dt.getTime() < now.getTime()) {
        yr += 1;
        dt = new Date(yr, spec.month, spec.day);
      }
      const diffDays = Math.max(1, Math.ceil((dt.getTime() - now.getTime()) / 86400_000));
      rawDeadlines.push({
        sortTs: dt.getTime(),
        item: {
          id: `fb-${uni.id}`,
          monthShort: dt.toLocaleString('en-US', { month: 'short' }).toUpperCase(),
          dayNum: String(dt.getDate()).padStart(2, '0'),
          universityName: uni.name,
          subtitle: spec.label,
          daysLabel: `In ${diffDays} days`,
          href: `/apply?universityId=${encodeURIComponent(uni.id)}`,
          badge: 'INTAKE',
        },
      });
    }
  }

  rawDeadlines.sort((a, b) => a.sortTs - b.sortTs);
  const deadlines = rawDeadlines.slice(0, 12).map((r) => r.item);

  // 5. Commission Claims Breakdown (4 mini counters)
  const claimCounts = {
    inReview: claims.filter((c) => ['SUBMITTED', 'PROCESSING'].includes(c.status)).length,
    needsInfo: claims.filter((c) => c.status === 'NEED_MORE_INFO').length,
    approved: claims.filter((c) => c.status === 'APPROVED').length,
    transferred: claims.filter((c) => c.status === 'TRANSFERRED').length,
    totalTransferredUsd: Math.round(
      claims
        .filter((c) => c.status === 'TRANSFERRED')
        .reduce((sum, c) => sum + c.totalAmountUsd, 0) + commissionReceivedUsd
    ),
  };

  const agencyCode = agency?.code || 'EE-PARTNER';
  const agencyName = agency?.name || user.agencyName || 'EduExpress International HQ';
  const tierLabel = (agency?.tier || 'STANDARD').toLowerCase();
  const tierDisplay = tierLabel.charAt(0).toUpperCase() + tierLabel.slice(1) + ' partner';

  const brand = resolvePortalBrand({ branding: user.branding, agencyName });
  const siteBase = process.env.NEXT_PUBLIC_SITE_URL || 'https://eduexpressint.com';
  const registerUrl = `${siteBase}/register/${agencyCode}`;
  const qrDataUrl = await QRCode.toDataURL(registerUrl, {
    width: 220,
    margin: 1,
    color: { dark: brand.primaryColor, light: '#ffffff' },
  });

  return (
    <PortalDashboardClient
      user={user}
      isAdmin={admin}
      agencyCode={agencyCode}
      agencyName={agencyName}
      tierDisplay={tierDisplay}
      pendingPartnerApps={pendingPartnerApps}
      kpis={{
        totalApplications: totalApps,
        newIn30Days,
        offersReceived,
        finalOffersCount,
        visaSuccessTotal: visaSuccessApps.length,
        visaSuccessThisYear,
        commissionReceivedUsd: claimCounts.totalTransferredUsd,
        commissionPendingUsd,
        walletBalanceUsd: agency?.walletBalanceUsd ?? 0,
        studentCount,
      }}
      attentionItems={attentionItems}
      stageBuckets={stageBuckets}
      deadlines={deadlines}
      recentUpdates={recentEvents.map((ev) => ({
        id: ev.id,
        applicationId: ev.application.id,
        applicationNo: ev.application.applicationNo,
        studentName: `${ev.application.student.firstName} ${ev.application.student.lastName}`.trim(),
        universityName: ev.application.university.name,
        message: ev.message,
        dateLabel: new Date(ev.createdAt).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
        }),
      }))}
      claimCounts={claimCounts}
      destinations={activeDestinations.map((d) => ({
        slug: d.slug,
        name: d.name,
        tag:
          d.showServiceCharge && d.showCommission
            ? 'Service + Comm.'
            : d.showCommission
              ? 'Commission'
              : d.showServiceCharge
                ? 'Service Charge'
                : 'Ask Desk',
        isCommissionOnly: Boolean(d.showCommission && !d.showServiceCharge),
      }))}
      programCount={programCount}
      uniCount={uniCount}
      registerUrl={registerUrl}
      qrDataUrl={qrDataUrl}
    />
  );
}
