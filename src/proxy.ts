import { NextResponse, NextRequest } from 'next/server';
import { normalizeHostHeader, resolveProxyRedirect } from '@/lib/proxy-redirect';

const PORTAL_SUBDOMAIN_HOSTS = new Set([
  'portal.eduexpressint.com',
  'www.portal.eduexpressint.com',
]);

export function proxy(request: NextRequest) {
  const hostHeader = request.headers.get('host');
  const normalizedHost = normalizeHostHeader(hostHeader);

  // Dedicated B2B Partner Portal subdomain support (portal.eduexpressint.com)
  // Mirrors global industry standard (app.applyboard.com / iagent.cucas.cn)
  // while keeping eduexpressint.com/portal working seamlessly.
  if (normalizedHost && PORTAL_SUBDOMAIN_HOSTS.has(normalizedHost)) {
    const pathname = request.nextUrl.pathname;
    // Public marketing or staff admin links clicked from inside the portal
    // bounce cleanly back to the main eduexpressint.com host instead of 404ing.
    if (
      pathname === '/b2b' ||
      pathname.startsWith('/b2b/') ||
      pathname === '/admin' ||
      pathname.startsWith('/admin/')
    ) {
      return NextResponse.redirect(
        `https://eduexpressint.com${pathname}${request.nextUrl.search}`,
        307,
      );
    }
    if (
      !pathname.startsWith('/portal') &&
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

  const redirectUrl = resolveProxyRedirect({
    hostHeader,
    forwardedProtoHeader: request.headers.get('x-forwarded-proto'),
    pathname: request.nextUrl.pathname,
    search: request.nextUrl.search,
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
