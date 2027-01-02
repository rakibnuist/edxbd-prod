import { NextResponse, NextRequest } from 'next/server';
import { isLocalHostname, normalizeHostHeader, resolveProxyRedirect } from '@/lib/proxy-redirect';
import { PORTAL_ORIGIN, MAIN_ORIGIN } from '@/lib/b2b-portal/portal-host';

const PORTAL_SUBDOMAIN_HOSTS = new Set([
  'portal.eduexpressint.com',
  'www.portal.eduexpressint.com',
]);

export function proxy(request: NextRequest) {
  const hostHeader = request.headers.get('host');
  const normalizedHost = normalizeHostHeader(hostHeader);
  const pathname = request.nextUrl.pathname;
  const search = request.nextUrl.search;

  // 1. Dedicated canonical B2B Partner Portal subdomain: https://portal.eduexpressint.com
  //    Clean root paths (/, /login, /students, /courses, /finance, /pricing, /agreement)
  //    with ZERO redundant `/portal` prefix in the browser URL.
  if (normalizedHost && PORTAL_SUBDOMAIN_HOSTS.has(normalizedHost)) {
    // Strip www.portal.eduexpressint.com -> portal.eduexpressint.com
    if (normalizedHost === 'www.portal.eduexpressint.com') {
      const stripped = pathname.replace(/^\/portal(?=\/|$)/, '') || '/';
      return NextResponse.redirect(`${PORTAL_ORIGIN}${stripped}${search}`, 301);
    }

    // Strip redundant /portal or /portal/* prefix on the portal subdomain -> clean root URL
    if (pathname === '/portal' || pathname.startsWith('/portal/')) {
      const stripped = pathname.replace(/^\/portal(?=\/|$)/, '') || '/';
      return NextResponse.redirect(`${PORTAL_ORIGIN}${stripped}${search}`, 301);
    }

    // Public B2B marketing or internal HQ admin links clicked from inside the portal
    // bounce cleanly back to the main eduexpressint.com host instead of 404ing.
    if (
      pathname === '/b2b' ||
      pathname.startsWith('/b2b/') ||
      pathname === '/admin' ||
      pathname.startsWith('/admin/')
    ) {
      return NextResponse.redirect(`${MAIN_ORIGIN}${pathname}${search}`, 307);
    }

    if (
      !pathname.startsWith('/api') &&
      !pathname.startsWith('/verify') &&
      !pathname.startsWith('/register') &&
      !pathname.startsWith('/_next') &&
      !pathname.startsWith('/images') &&
      !/\.[a-z0-9]+$/i.test(pathname)
    ) {
      const targetUrl = request.nextUrl.clone();
      targetUrl.pathname = pathname === '/' ? '/portal' : `/portal${pathname}`;
      return NextResponse.rewrite(targetUrl);
    }
    return NextResponse.next();
  }

  // 2. Canonicalize legacy eduexpressint.com/portal* traffic -> https://portal.eduexpressint.com/*
  //    (Skip on localhost so local development keeps working without editing /etc/hosts.)
  if (
    normalizedHost &&
    !isLocalHostname(normalizedHost) &&
    (pathname === '/portal' || pathname.startsWith('/portal/'))
  ) {
    const stripped = pathname.replace(/^\/portal(?=\/|$)/, '') || '/';
    return NextResponse.redirect(`${PORTAL_ORIGIN}${stripped}${search}`, 301);
  }

  const redirectUrl = resolveProxyRedirect({
    hostHeader,
    forwardedProtoHeader: request.headers.get('x-forwarded-proto'),
    pathname,
    search,
  });

  if (redirectUrl) {
    return NextResponse.redirect(redirectUrl, 301);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|api/health).*)',
  ],
};
