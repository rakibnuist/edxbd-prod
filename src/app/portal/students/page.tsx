import React from 'react';
import { getSessionUser } from '@/lib/b2b-portal/auth';
import { redirectToPortalLogin } from '@/lib/b2b-portal/portal-nav-server';
import { PortalStudentsClient } from '@/components/portal/PortalStudentsClient';

export const dynamic = 'force-dynamic';

export default async function PortalStudentsPage() {
  const user = await getSessionUser();
  if (!user) return await redirectToPortalLogin();
  return <PortalStudentsClient user={user} />;
}
