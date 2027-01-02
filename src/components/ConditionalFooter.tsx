'use client';

import { usePathname } from 'next/navigation';
import { isStandaloneCampaignRoute } from '@/lib/campaign-routes';
import { isBrowserPortalHost } from '@/lib/b2b-portal/portal-host';

export default function ConditionalFooter({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const hidden = isBrowserPortalHost()
    || pathname.startsWith('/admin')
    || pathname.startsWith('/dashboard')
    || pathname.startsWith('/portal')
    || pathname.startsWith('/login')
    || pathname.startsWith('/track')
    || isStandaloneCampaignRoute(pathname);

  if (hidden) return null;
  return <>{children}</>;
}
