import React from 'react';
import { getSessionUser } from '@/lib/b2b-portal/auth';
import { redirectToPortalLogin } from '@/lib/b2b-portal/portal-nav-server';
import { PortalApplicationDetailClient } from '@/components/portal/PortalApplicationDetailClient';

export const dynamic = 'force-dynamic';

export default async function PortalApplicationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getSessionUser();
  if (!user) return await redirectToPortalLogin();
  const { id } = await params;
  return <PortalApplicationDetailClient user={user} applicationId={id} />;
}
