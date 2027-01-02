import React from 'react';
import { getSessionUser } from '@/lib/b2b-portal/auth';
import { redirectToPortalLogin } from '@/lib/b2b-portal/portal-nav-server';
import { PortalAppointmentsClient } from '@/components/portal/PortalAppointmentsClient';

export const dynamic = 'force-dynamic';

export default async function PortalAppointmentsPage() {
  const user = await getSessionUser();
  if (!user) return await redirectToPortalLogin();
  return <PortalAppointmentsClient user={user} />;
}
