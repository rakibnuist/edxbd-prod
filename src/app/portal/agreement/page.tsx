import React from 'react';
import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/b2b-portal/auth';
import { PortalAgreementClient } from '@/components/portal/PortalAgreementClient';

export const dynamic = 'force-dynamic';

export default async function PortalAgreementPage() {
  const user = await getSessionUser();
  if (!user) redirect('/portal/login');
  return <PortalAgreementClient user={user} />;
}
