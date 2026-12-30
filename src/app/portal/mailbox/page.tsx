import React from 'react';
import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/b2b-portal/auth';
import { PortalMailboxClient } from '@/components/portal/PortalMailboxClient';

export const dynamic = 'force-dynamic';

export default async function PortalMailboxPage() {
  const user = await getSessionUser();
  if (!user) redirect('/portal/login');
  return <PortalMailboxClient user={user} />;
}
