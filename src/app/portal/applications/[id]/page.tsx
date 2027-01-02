import React from 'react';
import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/b2b-portal/auth';
import { PortalApplicationDetailClient } from '@/components/portal/PortalApplicationDetailClient';

export const dynamic = 'force-dynamic';

export default async function PortalApplicationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect('/portal/login');
  const { id } = await params;
  return <PortalApplicationDetailClient user={user} applicationId={id} />;
}
