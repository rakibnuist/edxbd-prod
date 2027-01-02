import React from 'react';
import Link from 'next/link';
import QRCode from 'qrcode';
import {
  AlertCircle,
  ArrowRight,
  Award,
  Bell,
  BookOpen,
  FileSignature,
  FileText,
  Plane,
  Plus,
  ReceiptText,
  ShieldCheck,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import { getSessionUser, isAdminRole } from '@/lib/b2b-portal/auth';
import { isServerPortalHost, redirectToPortalLogin } from '@/lib/b2b-portal/portal-nav-server';
import { portalPath } from '@/lib/b2b-portal/portal-host';
import { prisma } from '@/lib/b2b-portal/prisma';
import { countUnifiedPendingPartnerApplications } from '@/lib/b2b-alignment';
import { PortalShell } from '@/components/portal/PortalShell';
import { CopyReferralCard } from '@/components/portal/CopyReferralCard';
import { formatUsd } from '@/lib/b2b-portal/currency';

export const dynamic = 'force-dynamic';

function stagePill(status: string): { label: string; cls: string } {
  switch (status) {
    case 'DOCS_REQUIRED':
      return { label: 'Docs needed', cls: 'bg-amberx-100 text-amberx-600' };
    case 'CONDITIONAL_OFFER':
      return { label: 'Conditional offer', cls: 'bg-brand-100 text-brand-800' };
    case 'DEPOSIT_PAID':
      return { label: 'Deposit paid', cls: 'bg-brand-100 text-brand-800' };
    case 'OFFICIAL_OFFER_JW':
      return { label: 'Offer & JW201/202', cls: 'bg-jade-100 text-jade-700' };
    case 'VISA_APPROVED':
      return { label: 'Visa approved', cls: 'bg-jade-100 text-jade-700' };
    case 'ENROLLED':
      return { label: 'Enrolled', cls: 'bg-jade-100 text-jade-700' };
    case 'REJECTED':
      return { label: 'Unsuccessful', cls: 'bg-clay-100 text-clay-700' };
    default:
      return { label: status.replace(/_/g, ' ').toLowerCase(), cls: 'bg-surface-muted text-ink-soft' };
  }
}

export default async function PortalDashboardPage() {
  const user = await getSessionUser();
  if (!user) return await redirectToPortalLogin();

  const isPortalHost = await isServerPortalHost();
  const toPortal = (subpath: string) => portalPath(subpath, isPortalHost);
  const admin = isAdminRole(user.role);
  const scopeWhere = admin ? {} : { agencyId: user.agencyId ?? '__none__' };

  const [
    agency,
    studentCount,
    applications,
    ledgerEntries,
    recentEvents,
    programCount,
    uniCount,
    activeDestinations,
    pendingPartnerApps,
    openAgreement,
  ] = await Promise.all([
    user.agencyId
      ? prisma.agency.findUnique({ where: { id: user.agencyId } })
      : prisma.agency.findFirst({ where: { status: 'ACTIVE' } }),
    prisma.student.count({ where: { ...scopeWhere, isArchived: false } }),
    prisma.application.findMany({
      where: scopeWhere,
      orderBy: { updatedAt: 'desc' },
      include: {
        student: { select: { id: true, firstName: true, lastName: true, nationality: true } },
        university: { select: { name: true, city: true } },
        agency: { select: { name: true, code: true } },
      },
      take: 40,
    }),
    prisma.ledgerEntry.findMany({ where: scopeWhere }),
    prisma.applicationEvent.findMany({
      where: admin ? {} : { application: { agencyId: user.agencyId ?? '__none__' } },
      orderBy: { createdAt: 'desc' },
      take: 5,
      include: {
        application: {
          select: {
            id: true,
            applicationNo: true,
            student: { select: { firstName: true, lastName: true } },
          },
        },
      },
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
        _count: { select: { universities: { where: { isActive: true } } } },
      },
    }),
    admin
      ? countUnifiedPendingPartnerApplications().catch(() =>
          prisma.partnerApplication.count({ where: { status: 'PENDING' } }),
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

  const offersCount = applications.filter((a) =>
    ['CONDITIONAL_OFFER', 'DEPOSIT_PAID', 'OFFICIAL_OFFER_JW', 'VISA_APPROVED', 'ENROLLED'].includes(
      a.status
    )
  ).length;
  const jwIssuedCount = applications.filter((a) =>
    ['JW_ISSUED', 'VISA_APPLIED', 'VISA_APPROVED'].includes(a.visaStatus)
  ).length;
  const docsNeededCount = applications.filter((a) => a.status === 'DOCS_REQUIRED').length;

  const payableNowUsd = Math.round(
    ledgerEntries
      .filter((l) => l.direction === 'RECEIVABLE_FROM_AGENCY' && ['PENDING', 'INVOICED'].includes(l.status))
      .reduce((sum, l) => sum + l.amountUsd, 0)
  );

  const commissionPipelineUsd = Math.round(
    ledgerEntries
      .filter((l) => l.direction === 'PAYABLE_TO_AGENCY' && ['PENDING', 'APPROVED'].includes(l.status))
      .reduce((sum, l) => sum + l.amountUsd, 0)
  );

  const walletBalanceUsd = agency?.walletBalanceUsd ?? 0;
  const agencyCode = agency?.code || 'EE-PARTNER';
  const tierLabel = (agency?.tier || 'STANDARD').toLowerCase();
  const tierDisplay = tierLabel.charAt(0).toUpperCase() + tierLabel.slice(1) + ' partner';

  const siteBase = process.env.NEXT_PUBLIC_SITE_URL || 'https://eduexpressint.com';
  const registerUrl = `${siteBase}/register/${agencyCode}`;
  const qrDataUrl = await QRCode.toDataURL(registerUrl, {
    width: 220,
    margin: 1,
    color: { dark: '#0c3733', light: '#ffffff' },
  });

  const firstName = user.fullName.split(/\s+/)[0] || user.fullName;
  const needsProfileCompletion = !admin && (!agency?.tradeLicenseUrl || !agency?.bankAccountNumber);

  return (
    <PortalShell user={user}>
      <div className="space-y-6">
        {/* Top Greeting Header */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-2xl font-extrabold text-ink sm:text-[26px]">
                {admin ? 'Operations overview' : `Welcome, ${firstName}`}
              </h1>
              <span className="inline-flex items-center rounded-full border border-brand-200 bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-800 ap-num">
                Partner code {agencyCode}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-marigold-200 bg-marigold-50 px-2.5 py-0.5 text-xs font-semibold text-marigold-700">
                <Award className="h-3 w-3 text-marigold-600" /> {tierDisplay}
              </span>
            </div>
            <p className="mt-1 text-sm text-ink-soft">
              {admin
                ? 'EduExpress International B2B Operations — approve partner applications, dispatch agreements, and manage student files.'
                : `${agency?.name || user.agencyName} · EduExpress International B2B Desk (China CNY · Malaysia MYR · Europe & Global)`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link href={toPortal('/apply')} className="btn-primary text-xs sm:text-sm">
              <Plus className="h-4 w-4" /> New application
            </Link>
            <Link href={toPortal('/students/new')} className="btn-outline text-xs sm:text-sm">
              <UserPlus className="h-4 w-4" /> Add a student
            </Link>
            {admin && pendingPartnerApps > 0 && (
              <Link href={isPortalHost ? 'https://eduexpressint.com/admin/partnerships' : '/admin/partnerships'} className="btn-marigold text-xs sm:text-sm">
                {pendingPartnerApps} partner {pendingPartnerApps === 1 ? 'request' : 'requests'}
              </Link>
            )}
          </div>
        </div>

        {/* Pending Agreement Banner (Issued by EduExpress HQ upon Partner Approval) */}
        {openAgreement && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-brand-600/30 bg-brand-50 px-4 py-3.5 text-sm">
            <div className="flex items-center gap-2.5 text-brand-900">
              <FileSignature className="h-5 w-5 shrink-0 text-brand-700" />
              <span>
                <strong>Action Required:</strong> EduExpress HQ has sent your B2B Partner Agreement (
                <strong className="font-mono">{openAgreement.agreementNo}</strong>) for online e-signing.
              </span>
            </div>
            <Link href={toPortal('/agreement')} className="btn-primary py-2 text-xs">
              Review &amp; Sign Agreement <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        )}

        {/* Conditional Action Banner */}
        {docsNeededCount > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amberx-500/30 bg-amberx-50 px-4 py-3 text-sm">
            <div className="flex items-center gap-2.5 text-amberx-600">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span className="font-medium">
                <strong>{docsNeededCount}</strong>{' '}
                {docsNeededCount === 1 ? 'application needs' : 'applications need'} supporting
                documents before university submission.
              </span>
            </div>
            <Link
              href={toPortal('/applications?status=DOCS_REQUIRED')}
              className="text-xs font-bold text-amberx-600 underline-offset-2 hover:underline"
            >
              Review now →
            </Link>
          </div>
        ) : needsProfileCompletion ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-200 bg-brand-50/70 px-4 py-3 text-sm">
            <div className="flex items-center gap-2.5 text-brand-900">
              <ShieldCheck className="h-4 w-4 shrink-0 text-brand-700" />
              <span>
                Complete your business licence and payout/refund bank account to speed up JW201/202
                approvals and settlements.
              </span>
            </div>
            <Link
              href={toPortal('/profile#payout')}
              className="shrink-0 text-xs font-bold text-brand-700 hover:underline"
            >
              Complete profile →
            </Link>
          </div>
        ) : null}

        {/* 4 Tinted KPI Stat Cards (GAConnt calm rhythm, China-first metrics) */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Link href={toPortal('/students')} className="ap-stat ap-hue-petrol block p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-ink-soft">My students</span>
              <span className="ap-chip-icon flex h-8 w-8 items-center justify-center">
                <Users className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-3 font-display text-3xl font-extrabold text-ink ap-num">
              {studentCount}
            </div>
            <div className="mt-1 flex items-center justify-between text-xs text-ink-mute">
              <span>{applications.length} applications filed</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </div>
          </Link>

          <Link href={toPortal('/bills')} className="ap-stat ap-hue-amber block p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-ink-soft">Payable now</span>
              <span className="ap-chip-icon flex h-8 w-8 items-center justify-center">
                <ReceiptText className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-3 font-display text-3xl font-extrabold text-ink ap-num">
              {payableNowUsd > 0 ? formatUsd(payableNowUsd, false) : 'Nothing'}
            </div>
            <div className="mt-1 flex items-center justify-between text-xs text-ink-mute">
              <span>{payableNowUsd > 0 ? 'USD · App & service bills' : 'Open bills'}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </div>
          </Link>

          <Link href={toPortal('/wallet')} className="ap-stat ap-hue-jade block p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-ink-soft">Wallet balance</span>
              <span className="ap-chip-icon flex h-8 w-8 items-center justify-center">
                <Wallet className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-3 font-display text-3xl font-extrabold text-ink ap-num">
              ${Math.round(walletBalanceUsd).toLocaleString()}
              <span className="ml-1 text-sm font-semibold text-ink-mute">USD</span>
            </div>
            <div className="mt-1 flex items-center justify-between text-xs text-ink-mute">
              <span>Open wallet · Fast CNY app fees</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </div>
          </Link>

          <Link href={toPortal('/applications')} className="ap-stat ap-hue-blue block p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-ink-soft">Offers &amp; JW201/202</span>
              <span className="ap-chip-icon flex h-8 w-8 items-center justify-center">
                <Plane className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-3 font-display text-3xl font-extrabold text-ink ap-num">
              {offersCount > 0 || jwIssuedCount > 0 ? `${offersCount} / ${jwIssuedCount}` : 'None yet'}
            </div>
            <div className="mt-1 flex items-center justify-between text-xs text-ink-mute">
              <span>
                {commissionPipelineUsd > 0
                  ? `Commissions: $${commissionPipelineUsd}`
                  : 'Offers issued / JW forms'}
              </span>
              <ArrowRight className="h-3.5 w-3.5" />
            </div>
          </Link>
        </div>

        {/* Main 2-Column Workspace */}
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Column (7 cols): Active Files + Recent Updates */}
          <div className="space-y-6 lg:col-span-7">
            {/* Active Student Applications */}
            <div className="ap-card overflow-hidden">
              <div className="flex items-center justify-between border-b border-rule px-5 py-4">
                <div>
                  <h2 className="font-display text-base font-bold text-ink">
                    My students &amp; applications
                  </h2>
                  <p className="text-xs text-ink-mute">
                    Latest admissions files moving through China universities.
                  </p>
                </div>
                <Link
                  href={toPortal('/applications')}
                  className="text-xs font-semibold text-brand-700 hover:underline"
                >
                  View all →
                </Link>
              </div>

              {applications.length === 0 ? (
                <div className="px-6 py-10 text-center">
                  <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                    <FileText className="h-5 w-5" />
                  </div>
                  <p className="mt-3 font-display text-sm font-bold text-ink">
                    No student files yet
                  </p>
                  <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-ink-soft">
                    Start by scanning a student&apos;s passport or creating their file, then pick
                    any Chinese university program with transparent CNY tuition and USD service
                    charge.
                  </p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    <Link href={toPortal('/students/new')} className="btn-primary py-2 text-xs">
                      <UserPlus className="h-3.5 w-3.5" /> Add a student
                    </Link>
                    <Link href={toPortal('/courses')} className="btn-outline py-2 text-xs">
                      Browse courses
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="divide-y divide-rule">
                  {applications.slice(0, 6).map((app) => {
                    const pill = stagePill(app.status);
                    return (
                      <Link
                        key={app.id}
                        href={`/portal/applications/${app.id}`}
                        className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 transition hover:bg-surface-subtle"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="truncate text-sm font-semibold text-ink">
                              {app.student.firstName} {app.student.lastName}
                            </span>
                            <span className="text-[11px] font-mono text-ink-mute">
                              {app.applicationNo}
                            </span>
                          </div>
                          <div className="mt-0.5 truncate text-xs text-ink-soft">
                            {app.university.name} · {app.programNameSnapshot} ({app.intake})
                          </div>
                        </div>
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${pill.cls}`}
                          >
                            {pill.label}
                          </span>
                          <ArrowRight className="h-3.5 w-3.5 text-ink-mute" />
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Recent Updates Feed */}
            <div className="ap-card overflow-hidden">
              <div className="flex items-center justify-between border-b border-rule px-5 py-4">
                <div className="flex items-center gap-2">
                  <Bell className="h-4 w-4 text-brand-700" />
                  <h2 className="font-display text-base font-bold text-ink">Recent updates</h2>
                </div>
                <Link
                  href={toPortal('/updates')}
                  className="text-xs font-semibold text-brand-700 hover:underline"
                >
                  All updates →
                </Link>
              </div>

              {recentEvents.length === 0 ? (
                <div className="px-5 py-8 text-center text-xs text-ink-mute">
                  Stage movements, uploaded documents, JW201/202 forms, and bill updates will appear
                  here automatically.
                </div>
              ) : (
                <div className="divide-y divide-rule">
                  {recentEvents.map((ev) => (
                    <Link
                      key={ev.id}
                      href={`/portal/applications/${ev.application.id}`}
                      className="flex items-start justify-between gap-3 px-5 py-3.5 transition hover:bg-surface-subtle"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-ink">
                          {ev.application.student.firstName} {ev.application.student.lastName}{' '}
                          <span className="font-mono font-normal text-ink-mute">
                            ({ev.application.applicationNo})
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-ink-soft">{ev.message}</p>
                      </div>
                      <span className="shrink-0 text-[11px] text-ink-mute ap-num">
                        {new Date(ev.createdAt).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                        })}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Column (5 cols): Browse Courses + Referral Link + China Service Charge Guide */}
          <div className="space-y-5 lg:col-span-5">
            {/* Browse Courses & Active Destinations Card */}
            <div className="ap-card p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-[15px] font-bold text-ink">
                    Courses across {activeDestinations.length} active destinations
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-ink-soft">
                    Compare <strong className="text-ink">{programCount.toLocaleString()}</strong>{' '}
                    programs across <strong className="text-ink">{uniCount}</strong> approved
                    universities with live country-wise service charges and commission splits.
                  </p>
                </div>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                  <BookOpen className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {activeDestinations.map((d) => {
                  const tag =
                    d.showServiceCharge && d.showCommission
                      ? 'Service + Comm.'
                      : d.showCommission
                        ? 'Commission'
                        : d.showServiceCharge
                          ? 'Service Charge'
                          : 'Ask Desk';
                  const pillCls =
                    d.showCommission && !d.showServiceCharge
                      ? 'border-jade-600/20 bg-jade-50 text-jade-700 hover:bg-jade-100'
                      : 'border-brand-200 bg-brand-50 text-brand-800 hover:bg-brand-100';
                  return (
                    <Link
                      key={d.slug}
                      href={`/portal/courses?destination=${d.slug}`}
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${pillCls}`}
                    >
                      {d.name} ({tag})
                    </Link>
                  );
                })}
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link href={toPortal('/courses')} className="btn-primary py-2 text-xs">
                  Browse all courses →
                </Link>
                <Link href={toPortal('/pricing')} className="btn-outline py-2 text-xs">
                  Schedule A &amp; commissions
                </Link>
              </div>
            </div>

            {/* Agency Referral Link & QR */}
            <CopyReferralCard
              agencyCode={agencyCode}
              registerUrl={registerUrl}
              qrDataUrl={qrDataUrl}
            />

            {/* How B2B Partner Billing & Schedule A Work */}
            <div className="ap-card p-5">
              <h3 className="font-display text-[15px] font-bold text-ink">
                How EduExpress B2B billing works
              </h3>
              <p className="mt-1 text-xs text-ink-soft">
                Transparent written Schedule A commercial tracks across every active destination:
              </p>

              <div className="mt-3.5 space-y-3 text-xs">
                <div className="rounded-lg border border-rule bg-surface-subtle p-3">
                  <div className="font-semibold text-ink">1. China Partner Packages (BD Agencies)</div>
                  <p className="mt-0.5 leading-relaxed text-ink-soft">
                    <strong>JW202 Package: 50,000 BDT</strong> or{' '}
                    <strong>Full Package: 1,00,000 BDT</strong> — both include{' '}
                    <strong>1 university application fee</strong>. International USD tier schedules apply for non-BD agencies.
                  </p>
                </div>

                <div className="rounded-lg border border-jade-600/20 bg-jade-50/70 p-3">
                  <div className="font-semibold text-jade-700">
                    2. Commission-Based Destinations
                  </div>
                  <p className="mt-0.5 leading-relaxed text-ink-soft">
                    Malaysia, Cyprus, North Cyprus, Greece &amp; eligible partner universities share{' '}
                    <strong>30%–70% commission</strong> (or mutually agreed split) after verified enrollment.
                  </p>
                </div>

                <div className="rounded-lg border border-rule bg-surface-subtle p-3">
                  <div className="font-semibold text-ink">
                    3. Other Service-Charge Destinations
                  </div>
                  <p className="mt-0.5 leading-relaxed text-ink-soft">
                    Where our standard B2C charge is 1,00,000 BDT, approved Bangladeshi partners receive the discounted{' '}
                    <strong>60,000 BDT</strong> partner rate.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </PortalShell>
  );
}
