import { redirect } from 'next/navigation';
import { serverPortalPath } from '@/lib/b2b-portal/portal-nav-server';

export const dynamic = 'force-dynamic';

export default async function PortalCatalogRedirectPage() {
  redirect(await serverPortalPath('/courses'));
}
