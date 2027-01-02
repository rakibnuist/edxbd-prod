export const PORTAL_ORIGIN = 'https://portal.eduexpressint.com';
export const MAIN_ORIGIN = 'https://eduexpressint.com';

export const PORTAL_HOSTS = new Set([
  'portal.eduexpressint.com',
  'www.portal.eduexpressint.com',
]);

export function normalizePortalHost(hostHeader: string | null | undefined): string {
  return (hostHeader || '').trim().replace(/:\d+$/, '').replace(/\.$/, '').toLowerCase();
}

export function isPortalHostName(hostHeader: string | null | undefined): boolean {
  const host = normalizePortalHost(hostHeader);
  return Boolean(host && PORTAL_HOSTS.has(host));
}

export function isBrowserPortalHost(): boolean {
  if (typeof window === 'undefined') return false;
  return isPortalHostName(window.location.hostname);
}

/**
 * Formats an internal portal path cleanly:
 * - On `portal.eduexpressint.com`: `/login`, `/students`, `/` (zero redundant `/portal` prefix)
 * - On `localhost` dev: `/portal/login`, `/portal/students`, `/portal`
 */
export function portalPath(subpath: string, isPortalHost: boolean): string {
  const normalized = subpath.startsWith('/') ? subpath : `/${subpath}`;
  const stripped = normalized.replace(/^\/portal(?=\/|$|\?|#)/, '') || '/';
  if (isPortalHost) {
    return stripped;
  }
  return stripped === '/' ? '/portal' : `/portal${stripped}`;
}

/** Absolute public link to the canonical Partner Portal origin (`https://portal.eduexpressint.com`). */
export function canonicalPortalUrl(subpath = '/'): string {
  const normalized = subpath.startsWith('/') ? subpath : `/${subpath}`;
  const stripped = normalized.replace(/^\/portal(?=\/|$|\?|#)/, '') || '/';
  return stripped === '/' ? PORTAL_ORIGIN : `${PORTAL_ORIGIN}${stripped}`;
}

/**
 * Strips any `/portal` prefix so active-link matching works identically whether
 * `usePathname()` returns `/students` (on portal.eduexpressint.com) or `/portal/students` (localhost).
 */
export function stripPortalPrefix(pathname: string | null | undefined): string {
  if (!pathname) return '/';
  const stripped = pathname.replace(/^\/portal(?=\/|$)/, '');
  return stripped || '/';
}
