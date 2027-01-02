import React from 'react';
import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/b2b-portal/auth';
import { PortalTeamClient } from '@/components/portal/PortalTeamClient';

export const dynamic = 'force-dynamic';

export default async function PortalTeamPage() {
  const user = await getSessionUser();
  if (!user) redirect('/portal/login');
  return <PortalTeamClient user={user} />;
}
