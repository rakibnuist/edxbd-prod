import React from 'react';
import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/b2b-portal/auth';
import { PortalStudentsClient } from '@/components/portal/PortalStudentsClient';

export const dynamic = 'force-dynamic';

export default async function PortalStudentsPage() {
  const user = await getSessionUser();
  if (!user) redirect('/portal/login');
  return <PortalStudentsClient user={user} />;
}
