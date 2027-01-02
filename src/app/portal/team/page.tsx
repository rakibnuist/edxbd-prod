import React from 'react';
import { getSessionUser } from '@/lib/b2b-portal/auth';
import { redirectToPortalLogin } from '@/lib/b2b-portal/portal-nav-server';
import { PortalTeamClient } from '@/components/portal/PortalTeamClient';

export const dynamic = 'force-dynamic';

export default async function PortalTeamPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; scope?: string; openModal?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) return await redirectToPortalLogin();
  const sp = await searchParams;
  return (
    <PortalTeamClient
      user={user}
      initialTab={sp.tab}
      initialLogScope={sp.scope}
      highlightAddUser={sp.openModal === 'addUser'}
    />
  );
}
