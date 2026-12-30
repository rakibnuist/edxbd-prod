import React from 'react';
import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/b2b-portal/auth';
import { PortalBillsClient } from '@/components/portal/PortalBillsClient';

export const dynamic = 'force-dynamic';

export default async function PortalBillsPage() {
  const user = await getSessionUser();
  if (!user) redirect('/portal/login');
  return <PortalBillsClient user={user} />;
}
