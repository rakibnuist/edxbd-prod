import React from 'react';
import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/b2b-portal/auth';
import { PortalPaymentsClient } from '@/components/portal/PortalPaymentsClient';

export const dynamic = 'force-dynamic';

export default async function PortalPaymentsPage() {
  const user = await getSessionUser();
  if (!user) redirect('/portal/login');
  return <PortalPaymentsClient user={user} />;
}
