import React from 'react';
import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/b2b-portal/auth';
import { PortalPricingClient } from '@/components/portal/PortalPricingClient';

export const dynamic = 'force-dynamic';

export default async function PortalPricingPage() {
  const user = await getSessionUser();
  if (!user) redirect('/portal/login');
  return <PortalPricingClient user={user} />;
}
