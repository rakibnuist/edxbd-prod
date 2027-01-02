'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bell,
  BookOpen,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileSignature,
  FolderKanban,
  LayoutGrid,
  LogOut,
  Menu,
  MessageCircle,
  ReceiptText,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  UserCircle2,
  Users,
  WalletCards,
  X,
} from 'lucide-react';
import type { SessionUser } from '@/lib/b2b-portal/auth';
import { SITE_CONFIG } from '@/lib/b2b-portal/constants';
import { isBrowserPortalHost, portalPath, stripPortalPrefix } from '@/lib/b2b-portal/portal-host';
import { AskAiModal } from '@/components/portal/AskAiModal';

interface SubItem {
  href: string;
  label: string;
  exact?: boolean;
}

const ACCOUNTS_TABS: SubItem[] = [
  { href: '/finance', label: 'Accounts Hub', exact: true },
  { href: '/bills', label: 'Bills' },
  { href: '/payments', label: 'Payments' },
  { href: '/ledger', label: 'Ledger' },
  { href: '/wallet', label: 'Wallet' },
];

const COURSES_TABS: SubItem[] = [
  { href: '/courses', label: 'Program Catalog' },
  { href: '/course-finder', label: 'Eligibility Finder' },
  { href: '/university-matrix', label: 'Entry Matrix' },
];

const WORKSPACE_SUB: SubItem[] = [
  { href: '/updates', label: 'Updates & bulletins' },
  { href: '/enquiries', label: 'Program enquiries' },
  { href: '/resources', label: 'Resources & SOPs' },
  { href: '/team', label: 'Team & activity' },
  { href: '/services', label: 'Allied services & CSCA' },
  { href: '/profile', label: 'Profile & payout settings' },
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'EP';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function PortalShell({
  user,
  children,
}: {
  user: SessionUser;
  children: React.ReactNode;
}) {
  const rawPathname = usePathname();
  const pathname = stripPortalPrefix(rawPathname);
  const router = useRouter();
  const isAdmin = user.role === 'SUPER_ADMIN' || user.role === 'OPS_ADMIN';
  const [isPortalHost] = useState<boolean>(() => isBrowserPortalHost());
  const toHref = (subpath: string) => portalPath(subpath, isPortalHost);

  const isInAccounts = ACCOUNTS_TABS.some(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`)
  );
  const isInCourses =
    COURSES_TABS.some((item) => pathname === item.href || pathname.startsWith(`${item.href}/`)) ||
    pathname === '/catalog';
  const isInWorkspace = WORKSPACE_SUB.some(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`)
  );

  const [workspaceOpen, setWorkspaceOpen] = useState(isInWorkspace);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [showAi, setShowAi] = useState(false);

  const isActive = (href: string, exact?: boolean) => {
    if (exact) return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await fetch('/api/portal/auth/logout', { method: 'POST' });
      router.replace(toHref('/login'));
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  };

  const topLinkClass = (active: boolean) =>
    `flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13.5px] font-medium transition ${
      active
        ? 'bg-brand-700 text-white font-semibold shadow-2xs'
        : 'text-ink-soft hover:bg-brand-50 hover:text-brand-800'
    }`;

  const subLinkClass = (active: boolean) =>
    `block rounded-lg py-1.5 pl-4 pr-3 text-[12.5px] transition ${
      active
        ? 'bg-brand-700 font-semibold text-white'
        : 'font-medium text-ink-soft hover:bg-brand-50 hover:text-brand-800'
    }`;

  const renderSidebarNav = () => (
    <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Partner portal">
      {/* 1. Dashboard */}
      <Link
        href={toHref('/')}
        onClick={() => setMobileOpen(false)}
        className={topLinkClass(isActive('/', true))}
      >
        <LayoutGrid className="h-[17px] w-[17px] shrink-0" />
        <span>Dashboard</span>
      </Link>

      {/* 2. Students */}
      <Link
        href={toHref('/students')}
        onClick={() => setMobileOpen(false)}
        className={topLinkClass(isActive('/students'))}
      >
        <Users className="h-[17px] w-[17px] shrink-0" />
        <span>Students</span>
      </Link>

      {/* 3. Applications */}
      <Link
        href={toHref('/applications')}
        onClick={() => setMobileOpen(false)}
        className={topLinkClass(isActive('/applications') || isActive('/apply'))}
      >
        <FolderKanban className="h-[17px] w-[17px] shrink-0" />
        <span>Applications</span>
      </Link>

      {/* 4. Courses & Eligibility (Unified Discovery Workspace) */}
      <Link
        href={toHref('/courses')}
        onClick={() => setMobileOpen(false)}
        className={topLinkClass(isInCourses)}
      >
        <Search className="h-[17px] w-[17px] shrink-0" />
        <span>Courses &amp; finder</span>
      </Link>

      {/* 5. Accounts & Wallet (Unified Finance Hub) */}
      <Link
        href={toHref('/finance')}
        onClick={() => setMobileOpen(false)}
        className={topLinkClass(isInAccounts)}
      >
        <WalletCards className="h-[17px] w-[17px] shrink-0" />
        <span>Accounts &amp; wallet</span>
      </Link>

      {/* 6. Live Schedule A Rate Card */}
      <Link
        href={toHref('/pricing')}
        onClick={() => setMobileOpen(false)}
        className={topLinkClass(isActive('/pricing'))}
      >
        <ReceiptText className="h-[17px] w-[17px] shrink-0" />
        <span>Rate card (Schedule A)</span>
      </Link>

      {/* 7. Master MOU & Certificate of Agentship */}
      <Link
        href={toHref('/agreement')}
        onClick={() => setMobileOpen(false)}
        className={topLinkClass(isActive('/agreement'))}
      >
        <FileSignature className="h-[17px] w-[17px] shrink-0" />
        <span>Agreement &amp; certificate</span>
      </Link>

      {/* 8. Updates */}
      <Link
        href={toHref('/updates')}
        onClick={() => setMobileOpen(false)}
        className={topLinkClass(isActive('/updates'))}
      >
        <Bell className="h-[17px] w-[17px] shrink-0" />
        <span>Updates</span>
      </Link>

      {/* Workspace Settings, Team, Resources & AI Copilot */}
      <div className="my-3 border-t border-rule pt-3">
        <button
          type="button"
          onClick={() => setWorkspaceOpen((v) => !v)}
          className="flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-xs font-semibold text-ink-mute transition hover:bg-surface-subtle hover:text-ink"
        >
          <span className="flex items-center gap-2">
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Workspace &amp; settings</span>
          </span>
          {workspaceOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </button>

        {workspaceOpen && (
          <div className="mt-1 ml-5 space-y-0.5 border-l border-rule">
            {WORKSPACE_SUB.filter((item) => item.href !== '/updates').map((item) => (
              <Link
                key={item.href}
                href={toHref(item.href)}
                onClick={() => setMobileOpen(false)}
                className={`${subLinkClass(isActive(item.href))} -ml-px`}
              >
                {item.label}
              </Link>
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            setMobileOpen(false);
            setShowAi(true);
          }}
          className="mt-1.5 flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-semibold text-brand-700 transition hover:bg-brand-50"
        >
          <Sparkles className="h-[16px] w-[16px] shrink-0" />
          <span>AI program copilot</span>
        </button>

        <Link
          href={toHref('/profile')}
          onClick={() => setMobileOpen(false)}
          className={`mt-0.5 ${topLinkClass(isActive('/profile'))}`}
        >
          <UserCircle2 className="h-[17px] w-[17px] shrink-0" />
          <span>Profile &amp; payouts</span>
        </Link>

        {isAdmin && (
          <a
            href={isPortalHost ? 'https://eduexpressint.com/admin/partnerships' : '/admin/partnerships'}
            onClick={() => setMobileOpen(false)}
            className={`mt-1 ${topLinkClass(false)}`}
          >
            <ShieldAlert className="h-[17px] w-[17px] shrink-0" />
            <span>Admin B2B Desk</span>
          </a>
        )}
      </div>
    </nav>
  );

  const activeSectionTabs = isInCourses ? COURSES_TABS : isInAccounts ? ACCOUNTS_TABS : null;

  return (
    <div className="flex min-h-screen bg-surface-subtle text-ink">
      {/* Crisp White Left Sidebar (Desktop) */}
      <aside className="sticky top-0 hidden h-screen w-[248px] shrink-0 flex-col border-r border-rule bg-white lg:flex print:hidden">
        {/* Brand Header */}
        <div className="border-b border-rule px-4 py-4">
          <Link href={toHref('/')} className="flex items-center gap-2.5">
            <img
              src="/emblem-icon.png"
              alt="EduExpress International"
              className="h-8 w-8 rounded-lg object-contain"
            />
            <div className="min-w-0">
              <div className="truncate font-display text-[14.5px] font-extrabold leading-tight text-ink">
                EduExpress International
              </div>
              <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-brand-700">
                B2B Partner Portal
              </div>
            </div>
          </Link>
        </div>

        {renderSidebarNav()}

        {/* Bottom Identity & Partner Desk Footer */}
        <div className="border-t border-rule px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-800">
              {getInitials(user.fullName)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-semibold text-ink">{user.fullName}</div>
              <div className="truncate text-[11.5px] text-ink-mute">
                {user.agencyName || 'EduExpress International HQ'}
              </div>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between gap-2 text-xs">
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="inline-flex items-center gap-1.5 font-medium text-ink-soft transition hover:text-clay-600"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{loggingOut ? 'Signing out...' : 'Log out'}</span>
            </button>
            <div className="flex items-center gap-2.5">
              <a
                href={`https://wa.me/${SITE_CONFIG.whatsappDigits}?text=${encodeURIComponent(
                  `Hi EduExpress Partner Desk, I need help on the B2B portal (${user.agencyCode || 'Partner'}).`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-[#0f7a3f] hover:underline"
                title="WhatsApp Partner Desk"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                <span>Desk</span>
              </a>
              <a
                href={isPortalHost ? 'https://eduexpressint.com/b2b' : '/b2b'}
                className="inline-flex items-center gap-0.5 text-ink-mute hover:text-brand-700"
                title="B2B Partner Desk"
              >
                <BookOpen className="h-3.5 w-3.5" />
                <ExternalLink className="h-2.5 w-2.5" />
              </a>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Header Only */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-rule bg-white px-4 py-3 lg:hidden print:hidden">
          <Link href={toHref('/')} className="flex items-center gap-2">
            <img src="/emblem-icon.png" alt="EduExpress International" className="h-7 w-7 rounded-md" />
            <div>
              <div className="font-display text-sm font-extrabold leading-tight text-ink">
                EduExpress International
              </div>
              <div className="text-[9.5px] font-bold uppercase tracking-[0.12em] text-brand-700">
                B2B Partner Portal
              </div>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="rounded-lg border border-rule p-1.5 text-ink"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </header>

        {mobileOpen && (
          <div className="border-b border-rule bg-white lg:hidden print:hidden">
            {renderSidebarNav()}
            <div className="flex items-center justify-between border-t border-rule px-4 py-3 text-xs">
              <div>
                <div className="font-semibold text-ink">{user.fullName}</div>
                <div className="text-ink-mute">{user.agencyName || 'EduExpress International HQ'}</div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 font-semibold text-clay-600"
              >
                <LogOut className="h-3.5 w-3.5" /> Log out
              </button>
            </div>
          </div>
        )}

        {/* Unified Sub-Tab Bar for Consolidated Courses & Accounts Modules */}
        {activeSectionTabs && (
          <div className="border-b border-rule bg-white/95 px-4 sm:px-7 lg:px-10 print:hidden">
            <div className="mx-auto flex max-w-[1180px] items-center gap-1 overflow-x-auto py-2">
              {activeSectionTabs.map((tab) => {
                const active = isActive(tab.href, tab.exact);
                return (
                  <Link
                    key={tab.href}
                    href={toHref(tab.href)}
                    className={`shrink-0 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'bg-brand-700 text-white shadow-2xs'
                        : 'text-ink-soft hover:bg-brand-50 hover:text-brand-800'
                    }`}
                  >
                    {tab.label}
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        <main className="mx-auto w-full max-w-[1180px] flex-1 px-4 py-6 sm:px-7 sm:py-8 lg:px-10">
          {children}
        </main>
      </div>

      {showAi && <AskAiModal onClose={() => setShowAi(false)} />}
    </div>
  );
}
