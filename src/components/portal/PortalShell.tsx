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
  LayoutGrid,
  LogOut,
  Menu,
  MessageCircle,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  UserCircle2,
  Users,
  WalletCards,
  X,
} from 'lucide-react';
import type { SessionUser } from '@/lib/b2b-portal/auth';
import { SITE_CONFIG } from '@/lib/b2b-portal/constants';
import { AskAiModal } from '@/components/portal/AskAiModal';

interface SubItem {
  href: string;
  label: string;
  exact?: boolean;
}

const STUDENTS_SUB: SubItem[] = [
  { href: '/portal/students', label: 'Student list', exact: true },
  { href: '/portal/applications', label: 'Applications' },
  { href: '/portal/students/new', label: 'Add a student', exact: true },
];

const ACCOUNTS_SUB: SubItem[] = [
  { href: '/portal/bills', label: 'Bills' },
  { href: '/portal/payments', label: 'Payments' },
  { href: '/portal/ledger', label: 'Ledger' },
  { href: '/portal/pricing', label: 'Service charges' },
  { href: '/portal/wallet', label: 'Wallet' },
];

const MORE_TOOLS_SUB: SubItem[] = [
  { href: '/portal/course-finder', label: 'Eligibility finder' },
  { href: '/portal/enquiries', label: 'Program enquiries' },
  { href: '/portal/university-matrix', label: 'University entry matrix' },
  { href: '/portal/resources', label: 'Resources & bulletins' },
  { href: '/portal/agreement', label: 'Agreement & certificate' },
  { href: '/portal/team', label: 'Team & activity' },
  { href: '/portal/services', label: 'Allied services & CSCA' },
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
  const pathname = usePathname();
  const router = useRouter();
  const isAdmin = user.role === 'SUPER_ADMIN' || user.role === 'OPS_ADMIN';

  const isInMoreTools = MORE_TOOLS_SUB.some(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`)
  );

  const [studentsOpen, setStudentsOpen] = useState(true);
  const [accountsOpen, setAccountsOpen] = useState(true);
  const [moreOpen, setMoreOpen] = useState(isInMoreTools);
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
      router.push('/portal/login');
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  };

  const topLinkClass = (active: boolean) =>
    `flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13.5px] font-medium transition ${
      active
        ? 'bg-brand-700 text-white font-semibold'
        : 'text-ink-soft hover:bg-brand-50 hover:text-brand-800'
    }`;

  const subLinkClass = (active: boolean) =>
    `block rounded-lg py-1.5 pl-9 pr-3 text-[13px] transition ${
      active
        ? 'bg-brand-700 font-semibold text-white'
        : 'font-medium text-ink-soft hover:bg-brand-50 hover:text-brand-800'
    }`;

  const renderSidebarNav = () => (
    <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Partner portal">
      {/* 1. Dashboard */}
      <Link
        href="/portal"
        onClick={() => setMobileOpen(false)}
        className={topLinkClass(isActive('/portal', true))}
      >
        <LayoutGrid className="h-[17px] w-[17px] shrink-0" />
        <span>Dashboard</span>
      </Link>

      {/* 2. My students (collapsible, expanded by default) */}
      <div className="pt-0.5">
        <button
          type="button"
          onClick={() => setStudentsOpen((v) => !v)}
          className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-[13.5px] font-medium text-ink-soft transition hover:bg-brand-50 hover:text-brand-800"
        >
          <span className="flex items-center gap-2.5">
            <Users className="h-[17px] w-[17px] shrink-0 text-brand-700" />
            <span>My students</span>
          </span>
          {studentsOpen ? (
            <ChevronUp className="h-3.5 w-3.5 text-ink-mute" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5 text-ink-mute" />
          )}
        </button>
        {studentsOpen && (
          <div className="mt-0.5 space-y-0.5 border-l border-rule ml-5 pl-0">
            {STUDENTS_SUB.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`${subLinkClass(isActive(item.href, item.exact))} -ml-px pl-4`}
              >
                {item.label}
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* 3. Updates */}
      <Link
        href="/portal/updates"
        onClick={() => setMobileOpen(false)}
        className={topLinkClass(isActive('/portal/updates'))}
      >
        <Bell className="h-[17px] w-[17px] shrink-0" />
        <span>Updates</span>
      </Link>

      {/* 4. Accounts (collapsible, expanded by default) */}
      <div className="pt-0.5">
        <button
          type="button"
          onClick={() => setAccountsOpen((v) => !v)}
          className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-[13.5px] font-medium text-ink-soft transition hover:bg-brand-50 hover:text-brand-800"
        >
          <span className="flex items-center gap-2.5">
            <WalletCards className="h-[17px] w-[17px] shrink-0 text-brand-700" />
            <span>Accounts</span>
          </span>
          {accountsOpen ? (
            <ChevronUp className="h-3.5 w-3.5 text-ink-mute" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5 text-ink-mute" />
          )}
        </button>
        {accountsOpen && (
          <div className="mt-0.5 space-y-0.5 border-l border-rule ml-5 pl-0">
            {ACCOUNTS_SUB.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`${subLinkClass(isActive(item.href, item.exact))} -ml-px pl-4`}
              >
                {item.label}
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* 5. Browse courses */}
      <Link
        href="/portal/courses"
        onClick={() => setMobileOpen(false)}
        className={topLinkClass(isActive('/portal/courses') || isActive('/portal/catalog'))}
      >
        <Search className="h-[17px] w-[17px] shrink-0" />
        <span>Browse courses</span>
      </Link>

      {/* 6. Profile & settings */}
      <Link
        href="/portal/profile"
        onClick={() => setMobileOpen(false)}
        className={topLinkClass(isActive('/portal/profile'))}
      >
        <UserCircle2 className="h-[17px] w-[17px] shrink-0" />
        <span>Profile &amp; settings</span>
      </Link>

      {/* Subtle Divider + Collapsible Power Tools & Ops Admin */}
      <div className="my-3 border-t border-rule pt-3">
        <button
          type="button"
          onClick={() => setMoreOpen((v) => !v)}
          className="flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-xs font-semibold text-ink-mute transition hover:bg-surface-subtle hover:text-ink"
        >
          <span className="flex items-center gap-2">
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>More tools</span>
          </span>
          {moreOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </button>

        {moreOpen && (
          <div className="mt-1 space-y-0.5 border-l border-rule ml-5">
            {MORE_TOOLS_SUB.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`${subLinkClass(isActive(item.href))} -ml-px pl-4 text-xs`}
              >
                {item.label}
              </Link>
            ))}
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                setShowAi(true);
              }}
              className="-ml-px block w-full rounded-lg py-1.5 pl-4 pr-3 text-left text-xs font-medium text-brand-700 transition hover:bg-brand-50"
            >
              AI program copilot
            </button>
          </div>
        )}

        {isAdmin && (
          <Link
            href="/portal/admin"
            onClick={() => setMobileOpen(false)}
            className={`mt-1.5 ${topLinkClass(isActive('/portal/admin'))}`}
          >
            <ShieldAlert className="h-[17px] w-[17px] shrink-0" />
            <span>Ops admin</span>
          </Link>
        )}
      </div>
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-surface-subtle text-ink">
      {/* Crisp White Left Sidebar (Desktop) */}
      <aside className="sticky top-0 hidden h-screen w-[248px] shrink-0 flex-col border-r border-rule bg-white lg:flex print:hidden">
        {/* Brand Header */}
        <div className="border-b border-rule px-4 py-4">
          <Link href="/portal" className="flex items-center gap-2.5">
            <img
              src="/emblem-icon.png"
              alt="EduExpress Global"
              className="h-8 w-8 rounded-lg object-contain"
            />
            <div className="min-w-0">
              <div className="truncate font-display text-[15px] font-extrabold leading-tight text-ink">
                EduExpress Global
              </div>
              <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-brand-700">
                Partner Portal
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
                {user.agencyName || 'EduExpress Global HQ'}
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
              <Link
                href="/"
                className="inline-flex items-center gap-0.5 text-ink-mute hover:text-brand-700"
                title="Public catalog"
              >
                <BookOpen className="h-3.5 w-3.5" />
                <ExternalLink className="h-2.5 w-2.5" />
              </Link>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Header Only */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-rule bg-white px-4 py-3 lg:hidden print:hidden">
          <Link href="/portal" className="flex items-center gap-2">
            <img src="/emblem-icon.png" alt="EduExpress" className="h-7 w-7 rounded-md" />
            <div>
              <div className="font-display text-sm font-extrabold leading-tight text-ink">
                EduExpress Global
              </div>
              <div className="text-[9.5px] font-bold uppercase tracking-[0.12em] text-brand-700">
                Partner Portal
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
                <div className="text-ink-mute">{user.agencyName || 'EduExpress HQ'}</div>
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

        <main className="mx-auto w-full max-w-[1180px] flex-1 px-4 py-6 sm:px-7 sm:py-8 lg:px-10">
          {children}
        </main>
      </div>

      {showAi && <AskAiModal onClose={() => setShowAi(false)} />}
    </div>
  );
}
