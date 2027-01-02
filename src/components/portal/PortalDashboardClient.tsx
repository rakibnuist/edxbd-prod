'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  Award,
  Bell,
  BookOpen,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileCheck2,
  FileText,
  HandCoins,
  Inbox,
  Mail,
  MessageCircle,
  Palette,
  Phone,
  Plane,
  Plus,
  Send,
  User,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react';
import type { SessionUser } from '@/lib/b2b-portal/auth';
import { resolvePortalBrand } from '@/lib/b2b-portal/branding';
import { isBrowserPortalHost, portalPath } from '@/lib/b2b-portal/portal-host';
import { PortalShell } from '@/components/portal/PortalShell';
import { CopyReferralCard } from '@/components/portal/CopyReferralCard';
import { formatUsd } from '@/lib/b2b-portal/currency';

export interface DashboardAttentionItem {
  id: string;
  severity: 'urgent' | 'warning' | 'info';
  title: string;
  subtitle: string;
  ctaLabel: string;
  href: string;
}

export interface DashboardStageBucket {
  code: string;
  label: string;
  count: number;
  pct: number;
  color: string;
}

export interface DashboardDeadlineItem {
  id: string;
  monthShort: string;
  dayNum: string;
  universityName: string;
  subtitle: string;
  daysLabel: string;
  href: string;
  badge: string;
}

export interface DashboardUpdateItem {
  id: string;
  applicationId: string;
  applicationNo: string;
  studentName: string;
  universityName: string;
  message: string;
  dateLabel: string;
}

export interface DashboardDestinationChip {
  slug: string;
  name: string;
  tag: string;
  isCommissionOnly: boolean;
}

export interface PortalDashboardProps {
  user: SessionUser;
  isAdmin: boolean;
  agencyCode: string;
  agencyName: string;
  tierDisplay: string;
  pendingPartnerApps: number;
  kpis: {
    totalApplications: number;
    newIn30Days: number;
    offersReceived: number;
    finalOffersCount: number;
    visaSuccessTotal: number;
    visaSuccessThisYear: number;
    commissionReceivedUsd: number;
    commissionPendingUsd: number;
    walletBalanceUsd: number;
    studentCount: number;
  };
  attentionItems: DashboardAttentionItem[];
  stageBuckets: DashboardStageBucket[];
  deadlines: DashboardDeadlineItem[];
  recentUpdates: DashboardUpdateItem[];
  claimCounts: {
    inReview: number;
    needsInfo: number;
    approved: number;
    transferred: number;
    totalTransferredUsd: number;
  };
  destinations: DashboardDestinationChip[];
  programCount: number;
  uniCount: number;
  registerUrl: string;
  qrDataUrl: string;
}

export function PortalDashboardClient({
  user,
  isAdmin,
  agencyCode,
  agencyName,
  tierDisplay,
  pendingPartnerApps,
  kpis,
  attentionItems,
  stageBuckets,
  deadlines,
  recentUpdates,
  claimCounts,
  destinations,
  programCount,
  uniCount,
  registerUrl,
  qrDataUrl,
}: PortalDashboardProps) {
  const [isPortalHost] = useState<boolean>(() => isBrowserPortalHost());
  const toHref = (subpath: string) => portalPath(subpath, isPortalHost);
  const brand = resolvePortalBrand({ branding: user.branding, agencyName: user.agencyName });

  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [showManagerModal, setShowManagerModal] = useState(false);

  const copyValue = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(key);
      setTimeout(() => setCopiedField(null), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const mgr = user.accountManager;
  const waDigits = (mgr.whatsapp || '').replace(/\D/g, '');
  const currentYear = new Date().getFullYear();

  return (
    <PortalShell user={user}>
      <div className="space-y-5">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-xl font-extrabold uppercase tracking-wide text-slate-900 sm:text-[22px]">
                Dashboard
              </h1>
              <span className="inline-flex items-center rounded-full border border-slate-200 bg-white px-2.5 py-0.5 font-mono text-[11px] font-bold text-slate-700">
                {agencyCode}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                <Award className="h-3 w-3 text-amber-600" /> {tierDisplay}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              {isAdmin
                ? 'B2B Partner Operations — monitor applications, offers, visas, and commissions across partner agencies.'
                : `${brand.isWhiteLabel ? brand.brandName : agencyName} · Live applications, deadlines & partner settlements`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!user.branding?.logoUrl && user.role !== 'AGENCY_COUNSELOR' && (
              <Link
                href={toHref('/branding')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100"
              >
                <Palette className="h-3.5 w-3.5" /> Upload Your Logo
              </Link>
            )}
            <Link href={toHref('/students/new')} className="btn-outline py-2 text-xs">
              <UserPlus className="h-3.5 w-3.5" /> Add student
            </Link>
            <Link href={toHref('/apply')} className="btn-primary py-2 text-xs">
              <Plus className="h-3.5 w-3.5" /> Apply now
            </Link>
            {isAdmin && pendingPartnerApps > 0 && (
              <a
                href={isPortalHost ? 'https://eduexpressint.com/admin/partnerships' : '/admin/partnerships'}
                className="btn-marigold py-2 text-xs"
              >
                {pendingPartnerApps} partner {pendingPartnerApps === 1 ? 'request' : 'requests'}
              </a>
            )}
          </div>
        </div>

        {/* ROW 1: 4 Crisp QE Group Style KPI Tiles */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Link
            href={toHref('/applications')}
            className="group relative flex items-center gap-4 rounded-xl border border-slate-200/90 bg-white p-4 shadow-2xs transition hover:border-indigo-300 hover:shadow-sm"
          >
            <ArrowUpRight className="absolute right-3.5 top-3.5 h-3.5 w-3.5 text-slate-300 transition group-hover:text-indigo-600" />
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <FileText className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Applications
              </div>
              <div className="mt-0.5 font-display text-2xl font-extrabold text-slate-900 ap-num">
                {kpis.totalApplications}
              </div>
              <div className="text-[11.5px] text-slate-500">
                {kpis.newIn30Days > 0
                  ? `${kpis.newIn30Days} new in 30 days`
                  : 'None new in 30 days'}
              </div>
            </div>
          </Link>

          <Link
            href={toHref('/applications?offer=issued')}
            className="group relative flex items-center gap-4 rounded-xl border border-slate-200/90 bg-white p-4 shadow-2xs transition hover:border-violet-300 hover:shadow-sm"
          >
            <ArrowUpRight className="absolute right-3.5 top-3.5 h-3.5 w-3.5 text-slate-300 transition group-hover:text-violet-600" />
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
              <FileCheck2 className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Offers Received
              </div>
              <div className="mt-0.5 font-display text-2xl font-extrabold text-slate-900 ap-num">
                {kpis.offersReceived}
              </div>
              <div className="text-[11.5px] text-slate-500">
                {kpis.finalOffersCount} with a final letter
              </div>
            </div>
          </Link>

          <Link
            href={toHref('/visa-success')}
            className="group relative flex items-center gap-4 rounded-xl border border-slate-200/90 bg-white p-4 shadow-2xs transition hover:border-teal-300 hover:shadow-sm"
          >
            <ArrowUpRight className="absolute right-3.5 top-3.5 h-3.5 w-3.5 text-slate-300 transition group-hover:text-teal-600" />
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
              <Plane className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Visa Success
              </div>
              <div className="mt-0.5 font-display text-2xl font-extrabold text-slate-900 ap-num">
                {kpis.visaSuccessTotal}
              </div>
              <div className="text-[11.5px] text-slate-500">
                {kpis.visaSuccessThisYear} approved in {currentYear}
              </div>
            </div>
          </Link>

          <Link
            href={toHref('/finance?tab=claims')}
            className="group relative flex items-center gap-4 rounded-xl border border-slate-200/90 bg-white p-4 shadow-2xs transition hover:border-emerald-300 hover:shadow-sm"
          >
            <ArrowUpRight className="absolute right-3.5 top-3.5 h-3.5 w-3.5 text-slate-300 transition group-hover:text-emerald-600" />
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <HandCoins className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Commission Received
              </div>
              <div className="mt-0.5 font-display text-2xl font-extrabold text-slate-900 ap-num">
                {kpis.commissionReceivedUsd > 0 ? formatUsd(kpis.commissionReceivedUsd, false) : '—'}
              </div>
              <div className="text-[11.5px] text-slate-500">
                {kpis.commissionPendingUsd > 0
                  ? `${formatUsd(kpis.commissionPendingUsd, false)} in pipeline`
                  : 'Nothing earned yet'}
              </div>
            </div>
          </Link>
        </div>

        {/* ROW 2: Needs Your Attention (8 cols) + Your Account Manager (4 cols) */}
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Needs Your Attention */}
          <div className="flex flex-col rounded-xl border border-slate-200/90 bg-white shadow-2xs lg:col-span-8">
            <div className="border-b border-slate-100 px-5 py-4">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-slate-700" />
                <h2 className="font-display text-[15px] font-bold text-slate-900">
                  Needs your attention
                </h2>
                {attentionItems.length > 0 && (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10.5px] font-bold text-amber-800">
                    {attentionItems.length}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                Requests and deadlines waiting on you, most urgent first.
              </p>
            </div>

            {attentionItems.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <div className="mt-3 font-display text-sm font-bold text-slate-900">
                  You&apos;re all caught up
                </div>
                <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500">
                  Nothing is waiting on you right now. When the admissions team asks for a document,
                  agreement signature, or payment, it shows up here.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {attentionItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 transition hover:bg-slate-50/70"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <span
                        className={`mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                          item.severity === 'urgent'
                            ? 'bg-rose-100 text-rose-600'
                            : item.severity === 'warning'
                              ? 'bg-amber-100 text-amber-700'
                              : 'bg-sky-100 text-sky-700'
                        }`}
                      >
                        <AlertCircle className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900">{item.title}</div>
                        <div className="mt-0.5 text-[11.5px] text-slate-500">{item.subtitle}</div>
                      </div>
                    </div>
                    <Link
                      href={toHref(item.href)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-[var(--ap-brand)] transition hover:border-[var(--ap-brand)] hover:bg-[var(--ap-tint)]"
                    >
                      {item.ctaLabel} <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Your Account Manager */}
          <div className="flex flex-col rounded-xl border border-slate-200/90 bg-white shadow-2xs lg:col-span-4">
            <div className="flex items-start justify-between gap-2 border-b border-slate-100 px-5 py-4">
              <div>
                <div className="flex items-center gap-2">
                  <User className="h-4 w-4 text-slate-700" />
                  <h2 className="font-display text-[15px] font-bold text-slate-900">
                    Your Account Manager
                  </h2>
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  Looking after your agency — reach out any time.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowManagerModal(true)}
                className="shrink-0 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-100"
              >
                Profile
              </button>
            </div>

            <div className="flex-1 space-y-3 p-5">
              <div className="flex items-center gap-3">
                <div
                  style={{ backgroundColor: brand.primaryTintColor, color: brand.primaryColor }}
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full font-display text-sm font-extrabold"
                >
                  {mgr.name
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((w) => w[0])
                    .join('')
                    .toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="truncate font-display text-sm font-bold text-slate-900">
                    {mgr.name}
                  </div>
                  <div className="text-xs text-slate-500">Account Manager</div>
                </div>
              </div>

              <div className="space-y-2 pt-1">
                {/* Phone */}
                <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-slate-500 shadow-2xs">
                      <Phone className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Phone
                      </div>
                      <a
                        href={`tel:${mgr.phone.replace(/[^\d+]/g, '')}`}
                        className="block truncate text-xs font-semibold text-slate-800 hover:underline"
                      >
                        {mgr.phone || 'Not provided'}
                      </a>
                    </div>
                  </div>
                  {mgr.phone && (
                    <button
                      type="button"
                      onClick={() => void copyValue('phone', mgr.phone)}
                      className="rounded-md p-1.5 text-slate-400 hover:bg-white hover:text-slate-700"
                      title="Copy phone"
                    >
                      {copiedField === 'phone' ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  )}
                </div>

                {/* WhatsApp */}
                <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                      <MessageCircle className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        WhatsApp
                      </div>
                      {waDigits ? (
                        <a
                          href={`https://wa.me/${waDigits}?text=${encodeURIComponent(
                            `Hello ${mgr.name}, I need assistance regarding partner account ${agencyCode}.`
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block truncate text-xs font-semibold text-emerald-700 hover:underline"
                        >
                          {mgr.whatsapp}
                        </a>
                      ) : (
                        <span className="text-xs text-slate-400">Not provided</span>
                      )}
                    </div>
                  </div>
                  {mgr.whatsapp && (
                    <button
                      type="button"
                      onClick={() => void copyValue('wa', mgr.whatsapp)}
                      className="rounded-md p-1.5 text-slate-400 hover:bg-white hover:text-slate-700"
                      title="Copy WhatsApp"
                    >
                      {copiedField === 'wa' ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  )}
                </div>

                {/* Email */}
                <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                      <Mail className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Email
                      </div>
                      <a
                        href={`mailto:${mgr.email}`}
                        className="block truncate text-xs font-semibold text-slate-800 hover:underline"
                      >
                        {mgr.email}
                      </a>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void copyValue('email', mgr.email)}
                    className="rounded-md p-1.5 text-slate-400 hover:bg-white hover:text-slate-700"
                    title="Copy email"
                  >
                    {copiedField === 'email' ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ROW 3: Where Your Applications Are (Full-Width Pipeline Bar + Stage Chips) */}
        <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-2xs">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-[15px] font-bold text-slate-900">
                Where your applications are
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {kpis.totalApplications}{' '}
                {kpis.totalApplications === 1 ? 'application' : 'applications'} moving through the
                process. Click a stage to see its applications.
              </p>
            </div>
            <Link
              href={toHref('/applications')}
              className="inline-flex items-center gap-1 text-xs font-bold text-[var(--ap-brand)] hover:underline"
            >
              All applications <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {stageBuckets.length === 0 ? (
            <div className="mt-5 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-8 text-center">
              <p className="text-xs font-semibold text-slate-700">No applications filed yet</p>
              <p className="mt-1 text-xs text-slate-500">
                Submit your first student application to track offers, JW201/202, and visa stages
                live.
              </p>
              <div className="mt-3.5 flex flex-wrap justify-center gap-2">
                <Link href={toHref('/apply')} className="btn-primary py-1.5 text-xs">
                  <Plus className="h-3.5 w-3.5" /> Apply now
                </Link>
                <Link href={toHref('/course-finder')} className="btn-outline py-1.5 text-xs">
                  Open Program Matcher
                </Link>
              </div>
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              {/* Segmented Horizontal Progress Bar */}
              <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100">
                {stageBuckets.map((b) => (
                  <Link
                    key={b.code}
                    href={toHref(`/applications?status=${encodeURIComponent(b.code)}`)}
                    style={{ width: `${Math.max(b.pct, 4)}%`, backgroundColor: b.color }}
                    title={`${b.label}: ${b.count} (${b.pct}%)`}
                    className="h-full transition-opacity hover:opacity-85"
                  />
                ))}
              </div>

              {/* Clickable Stage Breakdown Pills */}
              <div className="flex flex-wrap gap-2.5">
                {stageBuckets.map((b) => (
                  <Link
                    key={b.code}
                    href={toHref(`/applications?status=${encodeURIComponent(b.code)}`)}
                    className="min-w-[148px] rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 transition hover:border-slate-300 hover:bg-slate-50"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: b.color }}
                      />
                      <span className="font-display text-sm font-extrabold text-slate-900 ap-num">
                        {b.count}
                      </span>
                      <span className="text-[11px] font-semibold text-slate-400 ap-num">
                        {b.pct}%
                      </span>
                    </div>
                    <div className="mt-1 text-xs font-medium text-slate-600">{b.label}</div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* ROW 4: 3-Column Bottom Grid — Coming Up | Recent Updates | Commission */}
        <div className="grid gap-5 lg:grid-cols-3">
          {/* Col 1: Coming up (Intake Deadlines) */}
          <div className="flex flex-col rounded-xl border border-slate-200/90 bg-white shadow-2xs">
            <div className="flex items-start justify-between gap-2 border-b border-slate-100 px-5 py-4">
              <div>
                <div className="flex items-center gap-2">
                  <CalendarDays className="h-4 w-4 text-slate-700" />
                  <h2 className="font-display text-[15px] font-bold text-slate-900">Coming up</h2>
                </div>
                <p className="mt-0.5 text-xs text-slate-500">Intake deadlines and course starts.</p>
              </div>
              <Link
                href={toHref('/university-matrix')}
                className="text-[11px] font-bold text-[var(--ap-brand)] hover:underline"
              >
                All dates →
              </Link>
            </div>

            <div className="max-h-[410px] divide-y divide-slate-100 overflow-y-auto">
              {deadlines.length === 0 ? (
                <div className="px-5 py-12 text-center text-xs text-slate-400">
                  Upcoming university intake deadlines will appear here.
                </div>
              ) : (
                deadlines.map((d) => (
                  <div
                    key={d.id}
                    className="flex items-start justify-between gap-3 px-4 py-3 transition hover:bg-slate-50/70"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <div className="w-11 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-white text-center shadow-2xs">
                        <div className="bg-amber-500 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-white">
                          {d.monthShort}
                        </div>
                        <div className="py-1 font-display text-sm font-extrabold leading-none text-slate-900 ap-num">
                          {d.dayNum}
                        </div>
                      </div>
                      <div className="min-w-0">
                        <Link
                          href={toHref(d.href)}
                          className="block truncate text-xs font-bold text-slate-900 hover:text-[var(--ap-brand)] hover:underline"
                        >
                          {d.universityName}
                        </Link>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                          <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[9.5px] font-extrabold uppercase text-amber-800">
                            {d.badge}
                          </span>
                          <span className="truncate">{d.subtitle}</span>
                        </div>
                      </div>
                    </div>
                    <span className="shrink-0 whitespace-nowrap rounded-full bg-slate-100 px-2 py-0.5 text-[10.5px] font-semibold text-slate-600">
                      {d.daysLabel}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Col 2: Recent Updates */}
          <div className="flex flex-col rounded-xl border border-slate-200/90 bg-white shadow-2xs">
            <div className="flex items-start justify-between gap-2 border-b border-slate-100 px-5 py-4">
              <div>
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-slate-700" />
                  <h2 className="font-display text-[15px] font-bold text-slate-900">
                    Recent updates
                  </h2>
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  From the admissions team, last 30 days.
                </p>
              </div>
              <Link
                href={toHref('/updates')}
                className="text-[11px] font-bold text-[var(--ap-brand)] hover:underline"
              >
                All updates →
              </Link>
            </div>

            {recentUpdates.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                  <Inbox className="h-5 w-5" />
                </div>
                <div className="mt-3 text-xs font-bold text-slate-800">No updates this month</div>
                <p className="mt-1 max-w-xs text-[11.5px] leading-relaxed text-slate-500">
                  Status changes, letters and notes from the admissions team will appear here.
                </p>
              </div>
            ) : (
              <div className="max-h-[410px] divide-y divide-slate-100 overflow-y-auto">
                {recentUpdates.map((u) => (
                  <Link
                    key={u.id}
                    href={toHref(`/applications/${u.applicationId}`)}
                    className="block px-5 py-3.5 transition hover:bg-slate-50/80"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-bold text-slate-900">
                        {u.studentName}{' '}
                        <span className="font-mono font-normal text-slate-400">
                          ({u.applicationNo})
                        </span>
                      </span>
                      <span className="shrink-0 text-[10.5px] text-slate-400 ap-num">
                        {u.dateLabel}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-[11.5px] leading-relaxed text-slate-600">
                      {u.message}
                    </p>
                    <div className="mt-1 text-[10.5px] font-medium text-slate-400">
                      {u.universityName}
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Col 3: Commission Summary + 4 Mini Counters + Claims CTAs */}
          <div className="flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white shadow-2xs">
            <div>
              <div className="border-b border-slate-100 px-5 py-4">
                <div className="flex items-center gap-2">
                  <HandCoins className="h-4 w-4 text-slate-700" />
                  <h2 className="font-display text-[15px] font-bold text-slate-900">Commission</h2>
                </div>
                <p className="mt-0.5 text-xs text-slate-500">Earned, received and in review.</p>
              </div>

              <div className="p-5">
                {claimCounts.totalTransferredUsd > 0 ||
                claimCounts.inReview > 0 ||
                claimCounts.approved > 0 ? (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 text-center">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                      Total Commission Transferred
                    </div>
                    <div className="mt-1 font-display text-2xl font-extrabold text-slate-900 ap-num">
                      {formatUsd(claimCounts.totalTransferredUsd)}
                    </div>
                  </div>
                ) : (
                  <div className="py-5 text-center">
                    <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                      <HandCoins className="h-5 w-5" />
                    </div>
                    <div className="mt-2.5 text-xs font-bold text-slate-900">
                      No commission recorded yet
                    </div>
                    <p className="mx-auto mt-1 max-w-[230px] text-[11.5px] leading-relaxed text-slate-500">
                      Once an application qualifies, claim its commission and follow it here.
                    </p>
                  </div>
                )}

                {/* 4 QE Group Mini Claim Status Counters */}
                <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
                  <Link
                    href={toHref('/finance?tab=claims')}
                    className="rounded-lg border border-slate-200 bg-slate-50/70 px-2 py-2.5 text-center transition hover:border-slate-300 hover:bg-white"
                  >
                    <div className="font-display text-base font-extrabold text-slate-900 ap-num">
                      {claimCounts.inReview}
                    </div>
                    <div className="mt-0.5 text-[10.5px] font-medium text-slate-500">In review</div>
                  </Link>
                  <Link
                    href={toHref('/finance?tab=claims')}
                    className="rounded-lg border border-slate-200 bg-slate-50/70 px-2 py-2.5 text-center transition hover:border-slate-300 hover:bg-white"
                  >
                    <div className="font-display text-base font-extrabold text-slate-900 ap-num">
                      {claimCounts.needsInfo}
                    </div>
                    <div className="mt-0.5 text-[10.5px] font-medium text-slate-500">
                      Needs info
                    </div>
                  </Link>
                  <Link
                    href={toHref('/finance?tab=claims')}
                    className="rounded-lg border border-slate-200 bg-slate-50/70 px-2 py-2.5 text-center transition hover:border-slate-300 hover:bg-white"
                  >
                    <div className="font-display text-base font-extrabold text-slate-900 ap-num">
                      {claimCounts.approved}
                    </div>
                    <div className="mt-0.5 text-[10.5px] font-medium text-slate-500">Approved</div>
                  </Link>
                  <Link
                    href={toHref('/finance?tab=claims')}
                    className="rounded-lg border border-slate-200 bg-slate-50/70 px-2 py-2.5 text-center transition hover:border-slate-300 hover:bg-white"
                  >
                    <div className="font-display text-base font-extrabold text-emerald-700 ap-num">
                      {claimCounts.transferred}
                    </div>
                    <div className="mt-0.5 text-[10.5px] font-medium text-slate-500">
                      Transferred
                    </div>
                  </Link>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-100 px-5 py-3.5">
              <Link href={toHref('/finance?tab=claims')} className="btn-outline py-1.5 text-xs">
                All claims
              </Link>
              <Link
                href={toHref('/finance?tab=claims&new=1')}
                className="btn-primary py-1.5 text-xs"
              >
                <Plus className="h-3.5 w-3.5" /> Start a claim
              </Link>
            </div>
          </div>
        </div>

        {/* ROW 5: Preserved Partner Essentials — Destinations & Wallet + White-Labeled Intake Link */}
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-2xs lg:col-span-7">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-[15px] font-bold text-slate-900">
                  Active destinations &amp; partner wallet
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Compare <strong className="text-slate-800">{programCount.toLocaleString()}</strong>{' '}
                  programs across <strong className="text-slate-800">{uniCount}</strong> approved
                  universities · Wallet balance:{' '}
                  <strong className="text-emerald-700 ap-num">
                    {formatUsd(kpis.walletBalanceUsd)}
                  </strong>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Link href={toHref('/wallet')} className="btn-outline py-1.5 text-xs">
                  <Wallet className="h-3.5 w-3.5" /> Wallet
                </Link>
                <Link href={toHref('/pricing')} className="btn-outline py-1.5 text-xs">
                  <BookOpen className="h-3.5 w-3.5" /> Rate card
                </Link>
              </div>
            </div>

            <div className="mt-3.5 flex flex-wrap gap-1.5">
              {destinations.map((d) => (
                <Link
                  key={d.slug}
                  href={toHref(`/courses?destination=${d.slug}`)}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                    d.isCommissionOnly
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {d.name} ({d.tag})
                </Link>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5">
            <CopyReferralCard
              agencyCode={agencyCode}
              registerUrl={registerUrl}
              qrDataUrl={qrDataUrl}
              brandName={brand.brandName}
              isWhiteLabel={brand.isWhiteLabel}
            />
          </div>
        </div>
      </div>

      {/* Account Manager Profile Modal */}
      {showManagerModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div
              style={{
                background: `linear-gradient(135deg, ${brand.primaryDarkColor} 0%, ${brand.primaryColor} 100%)`,
              }}
              className="flex items-center justify-between px-5 py-4 text-white"
            >
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-white/75">
                  Dedicated Partner Support
                </div>
                <h3 className="font-display text-base font-extrabold">{mgr.name}</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowManagerModal(false)}
                className="rounded-lg bg-white/15 p-1.5 text-white hover:bg-white/25"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 p-5 text-xs">
              <p className="leading-relaxed text-slate-600">
                Your dedicated Account Manager supports university shortlisting, offer &amp; visa
                escalation, agreement approvals, and commission settlements for{' '}
                <strong className="text-slate-900">{agencyName}</strong>.
              </p>
              <div className="space-y-2 rounded-xl border border-slate-100 bg-slate-50 p-3.5">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Email</span>
                  <strong className="text-slate-900">{mgr.email}</strong>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">WhatsApp</span>
                  <strong className="text-slate-900">{mgr.whatsapp}</strong>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">WeChat ID</span>
                  <strong className="font-mono text-slate-900">{mgr.wechat}</strong>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Support Hours</span>
                  <strong className="text-slate-900">Sat–Thu · 11:00–18:00 (GMT+6)</strong>
                </div>
              </div>
              <div className="flex flex-wrap justify-end gap-2 pt-2">
                <Link
                  href={toHref('/chat')}
                  onClick={() => setShowManagerModal(false)}
                  className="btn-primary py-2 text-xs"
                >
                  <Send className="h-3.5 w-3.5" /> Open Direct Chat
                </Link>
                {waDigits && (
                  <a
                    href={`https://wa.me/${waDigits}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-wa py-2 text-xs"
                  >
                    <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </PortalShell>
  );
}
