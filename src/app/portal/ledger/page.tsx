import React from 'react';
import { getSessionUser } from '@/lib/b2b-portal/auth';
import { redirectToPortalLogin } from '@/lib/b2b-portal/portal-nav-server';
import { PortalLedgerClient } from '@/components/portal/PortalLedgerClient';

export const dynamic = 'force-dynamic';

export default async function PortalLedgerPage() {
  const user = await getSessionUser();
  if (!user) return await redirectToPortalLogin();
  return <PortalLedgerClient user={user} />;
}
