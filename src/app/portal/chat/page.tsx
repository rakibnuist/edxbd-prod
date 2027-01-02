import React from 'react';
import { getSessionUser } from '@/lib/b2b-portal/auth';
import { redirectToPortalLogin } from '@/lib/b2b-portal/portal-nav-server';
import { PortalChatClient } from '@/components/portal/PortalChatClient';

export const dynamic = 'force-dynamic';

export default async function PortalChatPage() {
  const user = await getSessionUser();
  if (!user) return await redirectToPortalLogin();
  return <PortalChatClient user={user} />;
}
