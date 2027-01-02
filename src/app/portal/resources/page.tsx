import React from 'react';
import { getSessionUser } from '@/lib/b2b-portal/auth';
import { redirectToPortalLogin } from '@/lib/b2b-portal/portal-nav-server';
import { PortalResourcesClient } from '@/components/portal/PortalResourcesClient';

export const dynamic = 'force-dynamic';

export default async function PortalResourcesPage() {
  const user = await getSessionUser();
  if (!user) return await redirectToPortalLogin();
  return <PortalResourcesClient user={user} />;
}
