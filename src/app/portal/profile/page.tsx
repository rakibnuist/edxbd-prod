import React from 'react';
import { getSessionUser } from '@/lib/b2b-portal/auth';
import { redirectToPortalLogin } from '@/lib/b2b-portal/portal-nav-server';
import { PortalProfileClient } from '@/components/portal/PortalProfileClient';

export const dynamic = 'force-dynamic';

export default async function PortalProfilePage() {
  const user = await getSessionUser();
  if (!user) return await redirectToPortalLogin();
  return <PortalProfileClient user={user} />;
}
