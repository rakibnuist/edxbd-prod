'use client';

import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import LightHeader from './LightHeader';
import { isStandaloneCampaignRoute } from '@/lib/campaign-routes';
import { isBrowserPortalHost } from '@/lib/b2b-portal/portal-host';

type ConditionalHeaderOffice = { phonePrimary: string; phoneSecondary?: string | null; hours: string };

const ConditionalHeader = ({ office }: { office?: ConditionalHeaderOffice }) => {
  const pathname = usePathname();

  // Hide header for admin, dashboard, and B2B Partner Portal (both /portal and portal.eduexpressint.com)
  const shouldHideHeader = isBrowserPortalHost()
    || pathname.startsWith('/admin')
    || pathname.startsWith('/dashboard')
    || pathname.startsWith('/portal')
    || pathname.startsWith('/login')
    || pathname.startsWith('/track')
    || isStandaloneCampaignRoute(pathname);


  // Add/remove class to body for dashboard routes - this only runs on client
  useEffect(() => {
    if (shouldHideHeader) {
      document.body.classList.add('dashboard-mode');
    } else {
      document.body.classList.remove('dashboard-mode');
    }
  }, [shouldHideHeader]);

  // Render appropriate header based on route
  if (shouldHideHeader) {
    return null;
  }


  return <LightHeader office={office} />;
};

export default ConditionalHeader;
