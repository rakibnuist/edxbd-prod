import React from 'react';
import { getSessionUser } from '@/lib/b2b-portal/auth';
import { redirectToPortalLogin } from '@/lib/b2b-portal/portal-nav-server';
import { PortalPaymentsClient } from '@/components/portal/PortalPaymentsClient';

export const dynamic = 'force-dynamic';

export default async function PortalPaymentsPage() {
  const user = await getSessionUser();
  if (!user) return await redirectToPortalLogin();
  return <PortalPaymentsClient user={user} />;
}
