'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Activity,
  Award,
  Bell,
  BookOpen,
  CalendarClock,
  ChevronDown,
  ChevronRight,
  Compass,
  CreditCard,
  EyeOff,
  FileSignature,
  FileSpreadsheet,
  FolderKanban,
  HandCoins,
  HelpCircle,
  KeyRound,
  LayoutGrid,
  Library,
  LogOut,
  Mail,
  Menu,
  MessageSquare,
  Palette,
  Plane,
  Plus,
  ReceiptText,
  Search,
  Settings,
  ShieldAlert,
  Sparkles,
  UserCircle2,
  UserPlus,
  Users,
  WalletCards,
  X,
} from 'lucide-react';
import type { SessionUser } from '@/lib/b2b-portal/auth';
import { resolvePortalBrand } from '@/lib/b2b-portal/branding';
import { isBrowserPortalHost, portalPath, stripPortalPrefix } from '@/lib/b2b-portal/portal-host';
import { AskAiModal } from '@/components/portal/AskAiModal';

interface SubItem {
  href: string;
  label: string;
  exact?: boolean;
}

interface SidebarLeaf {
  id: string;
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  exact?: boolean;
  badge?: string;
  keywords?: string;
  children?: Array<{ href: string; label: string; keywords?: string }>;
}

interface SidebarSection {
  title?: string;
  items: SidebarLeaf[];
}

const ACCOUNTS_TABS: SubItem[] = [
  { href: '/finance', label: 'Accounts Hub', exact: true },
  { href: '/bills', label: 'Application Fees & Bills' },
  { href: '/payments', label: 'Payments & Refunds' },
  { href: '/ledger', label: 'Ledger' },
  { href: '/wallet', label: 'Transactions & Wallet' },
];

const COURSES_TABS: SubItem[] = [
  { href: '/courses', label: 'Program Catalog' },
  { href: '/course-finder', label: 'Course Finder' },
  { href: '/university-matrix', label: 'Info & Entry Guide' },
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'PP';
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
  const canManageAgency = user.role !== 'AGENCY_COUNSELOR';
  const [isPortalHost] = useState<boolean>(() => isBrowserPortalHost());
  const toHref = (subpath: string) => portalPath(subpath, isPortalHost);

  const brand = useMemo(
    () =>
      resolvePortalBrand({
        branding: user.branding,
        agencyName: user.agencyName,
      }),
    [user.branding, user.agencyName]
  );

  const isInAccounts = ACCOUNTS_TABS.some(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`)
  );
  const isInCourses =
    COURSES_TABS.some((item) => pathname === item.href || pathname.startsWith(`${item.href}/`)) ||
    pathname === '/catalog';

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuQuery, setMenuQuery] = useState('');
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    transactions: isInAccounts,
    users: pathname === '/team',
    logs: pathname === '/team',
  });
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [exitingPreview, setExitingPreview] = useState(false);
  const [showAi, setShowAi] = useState(false);
  const [unreadMailbox, setUnreadMailbox] = useState<number>(0);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);

  // Sync browser document title with White-Label brand name
  useEffect(() => {
    if (brand.isWhiteLabel) {
      const current = document.title || '';
      const pagePrefix = current.split('|')[0]?.trim() || 'Partner Portal';
      document.title = `${pagePrefix} | ${brand.brandName}`;
    }
  }, [brand.isWhiteLabel, brand.brandName]);

  // Fetch unread mailbox badge count
  useEffect(() => {
    let active = true;
    fetch('/api/portal/mailbox?summary=1', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((d) => {
        if (active && typeof d?.unreadCount === 'number') {
          setUnreadMailbox(d.unreadCount);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [pathname]);

  // `/` shortcut focuses sidebar "Find a page..." input (matching QE Group UX)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      setSidebarOpen(true);
      searchInputRef.current?.focus();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Close account dropdown on outside click
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const isActive = (href: string, exact?: boolean) => {
    const cleanHref = href.split('?')[0].split('#')[0] || '/';
    if (exact) return pathname === cleanHref;
    return pathname === cleanHref || pathname.startsWith(`${cleanHref}/`);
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

  const exitPreview = async () => {
    setExitingPreview(true);
    try {
      await fetch('/api/portal/branding', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ previewInShell: false }),
      });
      router.refresh();
      window.location.reload();
    } finally {
      setExitingPreview(false);
    }
  };

  const sections: SidebarSection[] = useMemo(
    () => [
      {
        items: [
          {
            id: 'dashboard',
            href: '/',
            label: 'Dashboard',
            icon: LayoutGrid,
            exact: true,
            keywords: 'home overview kpi summary pipeline',
          },
          {
            id: 'applications',
            href: '/applications',
            label: 'Applications',
            icon: FolderKanban,
            keywords: 'apply track dossier offers files',
          },
          {
            id: 'course-finder',
            href: '/course-finder',
            label: 'Course Finder',
            icon: Compass,
            badge: 'NEW',
            keywords: 'eligibility match qualify programs ielts',
          },
          {
            id: 'visa-success',
            href: '/visa-success',
            label: 'Visa Success',
            icon: Plane,
            keywords: 'approved visas jw202 success rate',
          },
          {
            id: 'students',
            href: '/students',
            label: 'Students',
            icon: Users,
            keywords: 'profiles passport scan portfolio',
          },
        ],
      },
      {
        title: 'RECRUITMENT',
        items: [
          {
            id: 'agreement',
            href: '/agreement',
            label: 'Agreement',
            icon: FileSignature,
            keywords: 'mou contract sign legal',
          },
          {
            id: 'certificate',
            href: '/agreement#certificate',
            label: 'Certificate',
            icon: Award,
            keywords: 'agentship badge verify pdf',
          },
          {
            id: 'appointments',
            href: '/appointments',
            label: 'Request for Appointment',
            icon: CalendarClock,
            keywords: 'interview embassy visa booking slot',
          },
          {
            id: 'enquiries',
            href: '/enquiries',
            label: 'Program Enquiries',
            icon: HelpCircle,
            keywords: 'custom options shortlist recommendation',
          },
        ],
      },
      {
        title: 'INSTITUTES',
        items: [
          {
            id: 'university-matrix',
            href: '/university-matrix',
            label: 'Info & Destination Guide',
            icon: FileSpreadsheet,
            keywords: 'university updates entry matrix tat deposit prospectus',
          },
          {
            id: 'courses',
            href: '/courses',
            label: 'Course Catalog',
            icon: BookOpen,
            keywords: 'browse universities tuition scholarships china malaysia cyprus greece',
          },
          {
            id: 'resources',
            href: '/resources',
            label: 'Resources & Events',
            icon: Library,
            keywords: 'guides sops webinars fairs brochures',
          },
          {
            id: 'services',
            href: '/services',
            label: 'Allied Services & CSCA',
            icon: Sparkles,
            keywords: 'csca airport pickup dormitory apostille',
          },
        ],
      },
      {
        title: 'FINANCE',
        items: [
          {
            id: 'commission-partner',
            href: '/pricing',
            label: 'Commission For Partner',
            icon: ReceiptText,
            keywords: 'schedule a rate card pricing splits bdt usd',
          },
          {
            id: 'commission-claims',
            href: '/finance?tab=claims',
            label: 'Commission Claims',
            icon: HandCoins,
            keywords: 'claim payout earnings invoice',
          },
          {
            id: 'application-fees',
            href: '/bills',
            label: 'Application Fees',
            icon: CreditCard,
            keywords: 'bills invoices cny pay remit',
          },
          {
            id: 'transactions',
            href: '/wallet',
            label: 'Transactions',
            icon: WalletCards,
            keywords: 'wallet ledger refunds history payments',
            children: [
              { href: '/finance', label: 'Accounts Hub', keywords: 'finance summary' },
              { href: '/wallet', label: 'Transaction History', keywords: 'wallet topup' },
              { href: '/payments', label: 'Refund & Payments', keywords: 'refund remittance' },
              { href: '/ledger', label: 'Full Ledger', keywords: 'statement csv' },
            ],
          },
          {
            id: 'payout-method',
            href: '/profile#payout',
            label: 'Payout Method',
            icon: Settings,
            keywords: 'bank swift wise sepa iban',
          },
        ],
      },
      {
        title: 'COMMUNICATION',
        items: [
          {
            id: 'mailbox',
            href: '/mailbox',
            label: 'Mailbox',
            icon: Mail,
            badge: unreadMailbox > 0 ? String(unreadMailbox) : undefined,
            keywords: 'inbox announcements emails alerts deadlines',
          },
          {
            id: 'chat',
            href: '/chat',
            label: 'Chat',
            icon: MessageSquare,
            keywords: 'support application university student messaging',
          },
          {
            id: 'updates',
            href: '/updates',
            label: 'Live Activity Feed',
            icon: Bell,
            keywords: 'timeline stages documents notifications',
          },
        ],
      },
      {
        title: 'ADMINISTRATION',
        items: [
          {
            id: 'users',
            href: '/team',
            label: 'User & Roles',
            icon: Users,
            keywords: 'counselors staff add user permissions',
            children: [
              { href: '/team', label: 'User Accounts', keywords: 'counselor invite' },
              { href: '/team?tab=roles', label: 'Role & Permission', keywords: 'hide commissions access' },
            ],
          },
          {
            id: 'logs',
            href: '/team?tab=logs',
            label: 'Activity Logs',
            icon: Activity,
            keywords: 'audit history my log staff logs',
            children: [
              { href: '/team?tab=logs&scope=mine', label: 'My Log', keywords: 'personal audit' },
              { href: '/team?tab=logs&scope=staff', label: 'Staff Logs', keywords: 'team audit' },
            ],
          },
        ],
      },
      {
        title: 'ACCOUNT & BRANDING',
        items: [
          {
            id: 'branding',
            href: '/branding',
            label: 'White-Label & Logo',
            icon: Palette,
            badge: brand.isWhiteLabel ? 'ON' : undefined,
            keywords: 'logo upload white label branding theme color custom',
          },
          {
            id: 'profile',
            href: '/profile',
            label: 'My Profile',
            icon: UserCircle2,
            keywords: 'agency business license account settings',
          },
          {
            id: 'password',
            href: '/profile#password',
            label: 'Change Password',
            icon: KeyRound,
            keywords: 'security reset password login',
          },
        ],
      },
    ],
    [unreadMailbox, brand.isWhiteLabel]
  );

  const normalizedQuery = menuQuery.trim().toLowerCase();

  const filteredSections = useMemo(() => {
    if (!normalizedQuery) return sections;
    return sections
      .map((sec) => ({
        ...sec,
        items: sec.items
          .map((item) => {
            const selfMatches = `${item.label} ${item.keywords || ''}`
              .toLowerCase()
              .includes(normalizedQuery);
            const matchingChildren = item.children?.filter((c) =>
              `${c.label} ${c.keywords || ''}`.toLowerCase().includes(normalizedQuery)
            );
            if (selfMatches) return item;
            if (matchingChildren && matchingChildren.length > 0) {
              return { ...item, children: matchingChildren };
            }
            return null;
          })
          .filter(Boolean) as SidebarLeaf[],
      }))
      .filter((sec) => sec.items.length > 0);
  }, [sections, normalizedQuery]);

  const toggleGroup = (id: string) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const renderBrandIdentity = (compact = false) => (
    <Link
      href={toHref('/')}
      className="flex min-w-0 items-center gap-2.5 text-white transition hover:opacity-95"
      title={brand.brandName}
    >
      {brand.logoUrl ? (
        <div
          className={`flex shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white/95 px-2 py-1 shadow-xs ${
            compact ? 'h-8 max-w-[132px]' : 'h-9 max-w-[168px]'
          }`}
        >
          <img
            src={brand.logoUrl}
            alt={brand.brandName}
            className="h-full max-h-7 w-auto max-w-full object-contain"
          />
        </div>
      ) : (
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/15 text-xs font-extrabold tracking-wide text-white ring-1 ring-white/25">
          {getInitials(brand.brandName)}
        </div>
      )}
      {(!brand.logoUrl || !compact) && (
        <div className="min-w-0">
          <div className="truncate font-display text-[13.5px] font-extrabold leading-tight text-white">
            {brand.brandName}
          </div>
          <div className="truncate text-[9.5px] font-semibold uppercase tracking-[0.11em] text-white/75">
            {brand.tagline}
          </div>
        </div>
      )}
    </Link>
  );

  const renderSidebarNav = () => (
    <div className="flex h-full flex-col">
      {/* Quick Menu Search ("Find a page..." + `/` badge) */}
      <div className="border-b border-slate-200/80 px-3 py-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            ref={searchInputRef}
            type="search"
            value={menuQuery}
            onChange={(e) => setMenuQuery(e.target.value)}
            placeholder="Find a page..."
            aria-label="Find a page in the menu"
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-7 text-xs text-slate-800 placeholder-slate-400 transition focus:border-[var(--ap-brand)] focus:bg-white focus:outline-none"
          />
          {menuQuery ? (
            <button
              type="button"
              onClick={() => setMenuQuery('')}
              aria-label="Clear menu search"
              className="absolute right-2 top-2 text-slate-400 hover:text-slate-600"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : (
            <kbd className="pointer-events-none absolute right-2 top-1.5 rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-400">
              /
            </kbd>
          )}
        </div>
      </div>

      {/* Scrollable Sections */}
      <nav className="flex-1 space-y-4 overflow-y-auto px-2.5 py-3" aria-label="Partner portal">
        {filteredSections.length === 0 ? (
          <div className="px-3 py-6 text-center text-xs text-slate-400">
            No pages matching &ldquo;{menuQuery}&rdquo;
          </div>
        ) : (
          filteredSections.map((sec, sIdx) => (
            <div key={sec.title || `sec-${sIdx}`}>
              {sec.title && (
                <div className="mb-1.5 px-2.5 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
                  {sec.title}
                </div>
              )}
              <div className="space-y-0.5">
                {sec.items.map((item) => {
                  const Icon = item.icon;
                  const hasChildren = Boolean(item.children && item.children.length > 0);
                  const active = hasChildren
                    ? item.children!.some((c) => isActive(c.href))
                    : item.id === 'certificate' || item.id === 'payout-method' || item.id === 'password'
                      ? false
                      : isActive(item.href, item.exact);
                  const isExpanded = Boolean(normalizedQuery) || Boolean(openGroups[item.id]);

                  if (hasChildren) {
                    return (
                      <div key={item.id}>
                        <button
                          type="button"
                          onClick={() => toggleGroup(item.id)}
                          aria-expanded={isExpanded}
                          className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-[13px] font-medium transition ${
                            active
                              ? 'bg-[var(--ap-tint)] font-semibold text-[var(--ap-brand)]'
                              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-2.5">
                            <Icon className="h-4 w-4 shrink-0" />
                            <span className="truncate">{item.label}</span>
                          </span>
                          {isExpanded ? (
                            <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-70" />
                          ) : (
                            <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-70" />
                          )}
                        </button>
                        {isExpanded && (
                          <div className="mt-0.5 ml-4 space-y-0.5 border-l border-slate-200 pl-2.5">
                            {item.children!.map((sub) => {
                              const subActive = isActive(sub.href, sub.href === '/finance');
                              return (
                                <Link
                                  key={sub.href + sub.label}
                                  href={toHref(sub.href)}
                                  onClick={() => setMobileOpen(false)}
                                  className={`block rounded-md px-2.5 py-1.5 text-[12.5px] transition ${
                                    subActive
                                      ? 'bg-[var(--ap-tint)] font-semibold text-[var(--ap-brand)]'
                                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                                  }`}
                                >
                                  {sub.label}
                                </Link>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  }

                  return (
                    <Link
                      key={item.id}
                      href={toHref(item.href)}
                      onClick={() => setMobileOpen(false)}
                      className={`flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-[13px] transition ${
                        active
                          ? 'bg-[var(--ap-tint)] font-semibold text-[var(--ap-brand)]'
                          : 'font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.badge && (
                        <span
                          className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9.5px] font-extrabold uppercase ${
                            item.id === 'mailbox'
                              ? 'bg-rose-500 text-white'
                              : item.id === 'branding'
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))
        )}

        {/* Quick AI Copilot + HQ Admin + Logout */}
        <div className="space-y-0.5 border-t border-slate-200/80 pt-3">
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              setShowAi(true);
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-semibold text-[var(--ap-brand)] transition hover:bg-[var(--ap-tint)]"
          >
            <Sparkles className="h-4 w-4 shrink-0" />
            <span>AI Program Copilot</span>
          </button>

          {isAdmin && (
            <a
              href={isPortalHost ? 'https://eduexpressint.com/admin/partnerships' : '/admin/partnerships'}
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
            >
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span>HQ Admin B2B Desk</span>
            </a>
          )}

          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium text-rose-600 transition hover:bg-rose-50"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span>{loggingOut ? 'Signing out…' : 'Logout'}</span>
          </button>
        </div>
      </nav>
    </div>
  );

  const activeSectionTabs = isInCourses ? COURSES_TABS : isInAccounts ? ACCOUNTS_TABS : null;

  const scopeStyle = {
    '--ap-brand': brand.primaryColor,
    '--ap-brand-dark': brand.primaryDarkColor,
    '--ap-brand-rgb': brand.primaryRgb,
    '--ap-tint': brand.primaryTintColor,
  } as React.CSSProperties;

  return (
    <div style={scopeStyle} className="flex min-h-screen flex-col bg-[var(--ap-canvas)] text-ink">
      {/* HQ White-Label Preview Banner (only shown when HQ Admin previews an agency) */}
      {isAdmin && user.previewAgencyId && (
        <div className="flex flex-wrap items-center justify-between gap-2 bg-amber-500 px-4 py-1.5 text-xs font-bold text-slate-950 print:hidden">
          <span>
            Live White-Label Preview active for <strong>{user.agencyName}</strong> ({user.agencyCode})
          </span>
          <button
            type="button"
            disabled={exitingPreview}
            onClick={() => void exitPreview()}
            className="inline-flex items-center gap-1 rounded-md bg-slate-950 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-slate-800"
          >
            <EyeOff className="h-3 w-3" /> {exitingPreview ? 'Exiting…' : 'Exit Preview'}
          </button>
        </div>
      )}

      {/* QE Group Style Full-Width Top Command Bar */}
      <header
        style={{
          background: `linear-gradient(135deg, ${brand.primaryDarkColor} 0%, ${brand.primaryColor} 100%)`,
        }}
        className="sticky top-0 z-40 flex h-[58px] items-center justify-between gap-3 px-3 text-white shadow-sm sm:px-4 print:hidden"
      >
        {/* Left: Brand Logo + Menu Toggle + Core Quick Actions */}
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <div className="flex w-auto items-center gap-2 lg:w-[236px] lg:shrink-0">
            {renderBrandIdentity(false)}
          </div>

          <button
            type="button"
            onClick={() => {
              if (typeof window !== 'undefined' && window.innerWidth < 1024) {
                setMobileOpen((v) => !v);
              } else {
                setSidebarOpen((v) => !v);
              }
            }}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/12 text-white transition hover:bg-white/22"
            aria-label="Show or hide the menu"
            title="Show or hide the menu"
          >
            {mobileOpen ? <X className="h-4 w-4 lg:hidden" /> : <Menu className="h-4 w-4" />}
          </button>

          {/* Primary Quick Actions (Apply Now, Applications, Course Finder NEW) */}
          <div className="hidden items-center gap-2 md:flex">
            <Link
              href={toHref('/apply')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-extrabold text-[var(--ap-brand-dark)] shadow-xs transition hover:bg-slate-100"
            >
              <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
              <span>Apply now</span>
            </Link>

            <Link
              href={toHref('/applications')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/12 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/22"
            >
              <FolderKanban className="h-3.5 w-3.5" />
              <span>Applications</span>
            </Link>

            <Link
              href={toHref('/course-finder')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/12 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/22"
            >
              <Compass className="h-3.5 w-3.5" />
              <span>Course Finder</span>
              <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-slate-950">
                NEW
              </span>
            </Link>
          </div>
        </div>

        {/* Right: Chat, Mailbox [badge], Add User, Account Menu */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <Link
            href={toHref('/chat')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white/12 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-white/22"
            title="Partner Chat"
          >
            <MessageSquare className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Chat</span>
          </Link>

          <Link
            href={toHref('/mailbox')}
            className="relative inline-flex items-center gap-1.5 rounded-lg bg-white/12 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-white/22"
            title="Mailbox & Partner Bulletins"
          >
            <Mail className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Mailbox</span>
            {unreadMailbox > 0 && (
              <span className="inline-flex min-w-[18px] items-center justify-center rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-extrabold leading-none text-white shadow-xs">
                {unreadMailbox > 99 ? '99+' : unreadMailbox}
              </span>
            )}
          </Link>

          {canManageAgency && (
            <Link
              href={toHref('/team?openModal=addUser')}
              className="hidden items-center gap-1.5 rounded-lg bg-white/12 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-white/22 xl:inline-flex"
              title="Add a new counselor or team member"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>Add user</span>
            </Link>
          )}

          {/* Account Menu Dropdown */}
          <div ref={accountMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setAccountMenuOpen((v) => !v)}
              aria-expanded={accountMenuOpen}
              aria-label={`Account menu for ${user.fullName}`}
              className="flex items-center gap-2 rounded-full bg-white/14 py-1 pl-1 pr-2.5 text-left transition hover:bg-white/24"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-[11px] font-extrabold text-[var(--ap-brand-dark)]">
                {getInitials(user.fullName)}
              </span>
              <span className="hidden max-w-[130px] leading-tight sm:block">
                <span className="block truncate text-xs font-bold text-white">{user.fullName}</span>
                <span className="block truncate text-[10px] text-white/75">
                  {isAdmin ? 'HQ Admin' : user.role === 'AGENCY_COUNSELOR' ? 'Counselor' : 'Partner'}
                </span>
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-white/80" />
            </button>

            {accountMenuOpen && (
              <div className="absolute right-0 mt-2 w-60 overflow-hidden rounded-xl border border-slate-200 bg-white py-1.5 text-xs text-slate-700 shadow-xl">
                <div className="border-b border-slate-100 px-3.5 py-2.5">
                  <div className="truncate font-bold text-slate-900">{user.fullName}</div>
                  <div className="truncate text-[11px] text-slate-500">
                    {user.agencyName || brand.brandName}
                  </div>
                </div>
                <div className="py-1">
                  <Link
                    href={toHref('/applications')}
                    onClick={() => setAccountMenuOpen(false)}
                    className="flex items-center gap-2.5 px-3.5 py-2 font-medium hover:bg-slate-50"
                  >
                    <FolderKanban className="h-3.5 w-3.5 text-slate-400" /> Applications
                  </Link>
                  <Link
                    href={toHref('/course-finder')}
                    onClick={() => setAccountMenuOpen(false)}
                    className="flex items-center justify-between px-3.5 py-2 font-medium hover:bg-slate-50"
                  >
                    <span className="flex items-center gap-2.5">
                      <Compass className="h-3.5 w-3.5 text-slate-400" /> Course Finder
                    </span>
                    <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[9.5px] font-extrabold text-amber-800">
                      NEW
                    </span>
                  </Link>
                  {canManageAgency && (
                    <Link
                      href={toHref('/team?openModal=addUser')}
                      onClick={() => setAccountMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3.5 py-2 font-medium hover:bg-slate-50"
                    >
                      <UserPlus className="h-3.5 w-3.5 text-slate-400" /> Add user
                    </Link>
                  )}
                </div>
                <div className="border-t border-slate-100 py-1">
                  <Link
                    href={toHref('/branding')}
                    onClick={() => setAccountMenuOpen(false)}
                    className="flex items-center justify-between px-3.5 py-2 font-semibold text-[var(--ap-brand)] hover:bg-slate-50"
                  >
                    <span className="flex items-center gap-2.5">
                      <Palette className="h-3.5 w-3.5" /> White-Label &amp; Logo
                    </span>
                    {brand.isWhiteLabel && (
                      <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[9px] font-bold text-emerald-700">
                        ACTIVE
                      </span>
                    )}
                  </Link>
                  <Link
                    href={toHref('/profile')}
                    onClick={() => setAccountMenuOpen(false)}
                    className="flex items-center gap-2.5 px-3.5 py-2 font-medium hover:bg-slate-50"
                  >
                    <UserCircle2 className="h-3.5 w-3.5 text-slate-400" /> My profile
                  </Link>
                  <Link
                    href={toHref('/profile#password')}
                    onClick={() => setAccountMenuOpen(false)}
                    className="flex items-center gap-2.5 px-3.5 py-2 font-medium hover:bg-slate-50"
                  >
                    <KeyRound className="h-3.5 w-3.5 text-slate-400" /> Change password
                  </Link>
                  <Link
                    href={toHref('/profile#notifications')}
                    onClick={() => setAccountMenuOpen(false)}
                    className="flex items-center gap-2.5 px-3.5 py-2 font-medium hover:bg-slate-50"
                  >
                    <Bell className="h-3.5 w-3.5 text-slate-400" /> Notification settings
                  </Link>
                </div>
                <div className="border-t border-slate-100 py-1">
                  <button
                    type="button"
                    onClick={() => {
                      setAccountMenuOpen(false);
                      void handleLogout();
                    }}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2 font-semibold text-rose-600 hover:bg-rose-50"
                  >
                    <LogOut className="h-3.5 w-3.5" /> Log out
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 top-[58px] z-30 flex lg:hidden print:hidden">
          <div className="flex w-[272px] max-w-[85vw] flex-col border-r border-slate-200 bg-white shadow-xl">
            <div className="flex items-center gap-2 border-b border-slate-100 px-3 py-2.5 md:hidden">
              <Link
                href={toHref('/apply')}
                onClick={() => setMobileOpen(false)}
                className="btn-primary flex-1 py-1.5 text-xs"
              >
                <Plus className="h-3.5 w-3.5" /> Apply now
              </Link>
              <Link
                href={toHref('/course-finder')}
                onClick={() => setMobileOpen(false)}
                className="btn-outline py-1.5 text-xs"
              >
                Finder
              </Link>
            </div>
            {renderSidebarNav()}
          </div>
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setMobileOpen(false)}
            className="flex-1 bg-slate-900/40"
          />
        </div>
      )}

      {/* Body: Collapsible Desktop Sidebar + Main Canvas */}
      <div className="flex min-h-0 flex-1">
        {sidebarOpen && (
          <aside className="sticky top-[58px] hidden h-[calc(100vh-58px)] w-[252px] shrink-0 flex-col border-r border-slate-200/90 bg-white lg:flex print:hidden">
            {renderSidebarNav()}
          </aside>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Sub-Tab Bar for Consolidated Courses & Accounts Modules */}
          {activeSectionTabs && (
            <div className="border-b border-slate-200 bg-white/95 px-4 sm:px-6 lg:px-8 print:hidden">
              <div className="mx-auto flex max-w-[1320px] items-center gap-1 overflow-x-auto py-2">
                {activeSectionTabs.map((tab) => {
                  const active = isActive(tab.href, tab.exact);
                  return (
                    <Link
                      key={tab.href}
                      href={toHref(tab.href)}
                      className={`shrink-0 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                        active
                          ? 'bg-[var(--ap-brand)] text-white shadow-2xs'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                    >
                      {tab.label}
                    </Link>
                  );
                })}
              </div>
            </div>
          )}

          <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-5 sm:px-6 sm:py-6 lg:px-8">
            {children}
          </main>

          {/* Clean White-Label Footer */}
          <footer className="mt-auto border-t border-slate-200/80 bg-white px-6 py-3.5 text-center text-xs text-slate-500 print:hidden">
            <span>{brand.footerText}</span>
            {(brand.supportEmail || brand.supportPhone) && (
              <span className="ml-2 text-slate-400">
                · {[brand.supportPhone, brand.supportEmail].filter(Boolean).join(' · ')}
              </span>
            )}
          </footer>
        </div>
      </div>

      {showAi && <AskAiModal onClose={() => setShowAi(false)} />}
    </div>
  );
}
