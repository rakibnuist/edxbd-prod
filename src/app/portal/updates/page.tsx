import React from 'react';
import { getSessionUser } from '@/lib/b2b-portal/auth';
import { redirectToPortalLogin } from '@/lib/b2b-portal/portal-nav-server';
import { PortalUpdatesClient } from '@/components/portal/PortalUpdatesClient';

export const dynamic = 'force-dynamic';

export default async function PortalUpdatesPage() {
  const user = await getSessionUser();
  if (!user) return await redirectToPortalLogin();

  return <PortalUpdatesClient user={user} />;
}
