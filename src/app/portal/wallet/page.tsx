import React from 'react';
import { getSessionUser } from '@/lib/b2b-portal/auth';
import { redirectToPortalLogin } from '@/lib/b2b-portal/portal-nav-server';
import { PortalWalletClient } from '@/components/portal/PortalWalletClient';

export const dynamic = 'force-dynamic';

export default async function PortalWalletPage() {
  const user = await getSessionUser();
  if (!user) return await redirectToPortalLogin();
  return <PortalWalletClient user={user} />;
}
