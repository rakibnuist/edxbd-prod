import React from 'react';
import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/b2b-portal/auth';
import { PortalFinanceClient } from '@/components/portal/PortalFinanceClient';

export const dynamic = 'force-dynamic';

export default async function PortalFinancePage() {
  const user = await getSessionUser();
  if (!user) redirect('/portal/login');
  return <PortalFinanceClient user={user} />;
}
