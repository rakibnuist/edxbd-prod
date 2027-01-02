'use client';

import { usePathname } from 'next/navigation';
import { isStandaloneCampaignRoute } from '@/lib/campaign-routes';
import { isBrowserPortalHost } from '@/lib/b2b-portal/portal-host';

export default function ConditionalMain({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '';

  const hideMobileLeadPadding =
    isBrowserPortalHost() ||
    pathname === '/' ||
    pathname.startsWith('/admin') ||
    pathname.startsWith('/dashboard') ||
    pathname.startsWith('/portal') ||
    pathname.startsWith('/track') ||
    pathname.startsWith('/login') ||
    pathname.startsWith('/sitemap-submission') ||
    isStandaloneCampaignRoute(pathname);

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className={hideMobileLeadPadding ? undefined : 'pb-[calc(76px+env(safe-area-inset-bottom,0px))] lg:pb-0'}
    >
      {children}
    </main>
  );
}
