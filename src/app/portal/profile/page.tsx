import React from 'react';
import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/b2b-portal/auth';
import { PortalProfileClient } from '@/components/portal/PortalProfileClient';

export const dynamic = 'force-dynamic';

export default async function PortalProfilePage() {
  const user = await getSessionUser();
  if (!user) redirect('/portal/login');
  return <PortalProfileClient user={user} />;
}
