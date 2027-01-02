import React from 'react';
import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/b2b-portal/auth';
import { PortalLedgerClient } from '@/components/portal/PortalLedgerClient';

export const dynamic = 'force-dynamic';

export default async function PortalLedgerPage() {
  const user = await getSessionUser();
  if (!user) redirect('/portal/login');
  return <PortalLedgerClient user={user} />;
}
