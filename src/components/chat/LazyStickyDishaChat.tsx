'use client';

import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { isBrowserPortalHost } from '@/lib/b2b-portal/portal-host';

const StickyDishaChat = dynamic(() => import('./StickyDishaChat'), {
  ssr: false,
});

export default function LazyStickyDishaChat(props: { phoneNumber?: string }) {
  const pathname = usePathname();
  if (isBrowserPortalHost() || pathname?.startsWith('/embed') || pathname?.startsWith('/track') || pathname?.startsWith('/portal')) return null;
  return <StickyDishaChat {...props} />;
}
