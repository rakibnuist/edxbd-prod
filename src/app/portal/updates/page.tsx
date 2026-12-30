import React from 'react';
import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/b2b-portal/auth';
import { PortalUpdatesClient } from '@/components/portal/PortalUpdatesClient';

export const dynamic = 'force-dynamic';

export default async function PortalUpdatesPage() {
  const user = await getSessionUser();
  if (!user) redirect('/portal/login');

  return <PortalUpdatesClient user={user} />;
}
