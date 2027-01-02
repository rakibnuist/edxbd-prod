import React from 'react';
import { getSessionUser } from '@/lib/b2b-portal/auth';
import { redirectToPortalLogin } from '@/lib/b2b-portal/portal-nav-server';
import { PortalVisaSuccessClient } from '@/components/portal/PortalVisaSuccessClient';

export const dynamic = 'force-dynamic';

export default async function PortalVisaSuccessPage() {
  const user = await getSessionUser();
  if (!user) return await redirectToPortalLogin();
  return <PortalVisaSuccessClient user={user} />;
}
