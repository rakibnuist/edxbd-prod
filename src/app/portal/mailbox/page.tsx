import React from 'react';
import { getSessionUser } from '@/lib/b2b-portal/auth';
import { redirectToPortalLogin } from '@/lib/b2b-portal/portal-nav-server';
import { PortalMailboxClient } from '@/components/portal/PortalMailboxClient';

export const dynamic = 'force-dynamic';

export default async function PortalMailboxPage() {
  const user = await getSessionUser();
  if (!user) return await redirectToPortalLogin();
  return <PortalMailboxClient user={user} />;
}
