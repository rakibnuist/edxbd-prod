import React from 'react';
import { getSessionUser } from '@/lib/b2b-portal/auth';
import { redirectToPortalLogin } from '@/lib/b2b-portal/portal-nav-server';
import { PortalFinanceClient } from '@/components/portal/PortalFinanceClient';

export const dynamic = 'force-dynamic';

export default async function PortalFinancePage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; new?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) return await redirectToPortalLogin();
  const sp = await searchParams;
  return <PortalFinanceClient user={user} initialTab={sp.tab} />;
}
