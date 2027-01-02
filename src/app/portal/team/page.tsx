import React from 'react';
import { getSessionUser } from '@/lib/b2b-portal/auth';
import { redirectToPortalLogin } from '@/lib/b2b-portal/portal-nav-server';
import { PortalTeamClient } from '@/components/portal/PortalTeamClient';

export const dynamic = 'force-dynamic';

export default async function PortalTeamPage() {
  const user = await getSessionUser();
  if (!user) return await redirectToPortalLogin();
  return <PortalTeamClient user={user} />;
}
