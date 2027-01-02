import React from 'react';
import { getSessionUser } from '@/lib/b2b-portal/auth';
import { redirectToPortalLogin } from '@/lib/b2b-portal/portal-nav-server';
import { PortalBrandingClient } from '@/components/portal/PortalBrandingClient';

export const dynamic = 'force-dynamic';

export default async function PortalBrandingPage() {
  const user = await getSessionUser();
  if (!user) return await redirectToPortalLogin();
  return <PortalBrandingClient user={user} />;
}
