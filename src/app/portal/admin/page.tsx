import React from 'react';
import { redirect } from 'next/navigation';
import { getSessionUser, isAdminRole } from '@/lib/b2b-portal/auth';
import { PortalAdminClient } from '@/components/portal/PortalAdminClient';

export const dynamic = 'force-dynamic';

export default async function PortalAdminPage() {
  const user = await getSessionUser();
  if (!user) redirect('/portal/login');
  if (!isAdminRole(user.role)) redirect('/portal');
  return <PortalAdminClient user={user} />;
}
