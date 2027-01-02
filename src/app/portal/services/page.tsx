import React from 'react';
import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/b2b-portal/auth';
import { PortalServicesClient } from '@/components/portal/PortalServicesClient';

export const dynamic = 'force-dynamic';

export default async function PortalServicesPage() {
  const user = await getSessionUser();
  if (!user) redirect('/portal/login');
  return <PortalServicesClient user={user} />;
}
