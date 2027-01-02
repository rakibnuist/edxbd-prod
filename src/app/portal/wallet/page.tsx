import React from 'react';
import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/b2b-portal/auth';
import { PortalWalletClient } from '@/components/portal/PortalWalletClient';

export const dynamic = 'force-dynamic';

export default async function PortalWalletPage() {
  const user = await getSessionUser();
  if (!user) redirect('/portal/login');
  return <PortalWalletClient user={user} />;
}
