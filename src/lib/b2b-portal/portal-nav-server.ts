import 'server-only';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { isPortalHostName, portalPath } from './portal-host';

export async function isServerPortalHost(): Promise<boolean> {
  const h = await headers();
  return isPortalHostName(h.get('x-forwarded-host') || h.get('host'));
}

export async function serverPortalPath(subpath: string): Promise<string> {
  const isPortal = await isServerPortalHost();
  return portalPath(subpath, isPortal);
}

export async function redirectToPortalLogin(): Promise<never> {
  const target = await serverPortalPath('/login');
  redirect(target);
}
