import React from 'react';
import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/b2b-portal/auth';
import { PortalResourcesClient } from '@/components/portal/PortalResourcesClient';

export const dynamic = 'force-dynamic';

export default async function PortalResourcesPage() {
  const user = await getSessionUser();
  if (!user) redirect('/portal/login');
  return <PortalResourcesClient user={user} />;
}
