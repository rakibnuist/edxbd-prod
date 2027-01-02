import React from 'react';
import { getSessionUser } from '@/lib/b2b-portal/auth';
import { redirectToPortalLogin } from '@/lib/b2b-portal/portal-nav-server';
import { PortalAgreementClient } from '@/components/portal/PortalAgreementClient';

export const dynamic = 'force-dynamic';

export default async function PortalAgreementPage() {
  const user = await getSessionUser();
  if (!user) return await redirectToPortalLogin();
  return <PortalAgreementClient user={user} />;
}
