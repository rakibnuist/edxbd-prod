export const IMAGE_REMOTE_PATTERNS = [
  { protocol: 'https' as const, hostname: 'eduexpressint.com' },
  { protocol: 'https' as const, hostname: 'www.eduexpressint.com' },
  { protocol: 'https' as const, hostname: 'images.unsplash.com' },
  { protocol: 'https' as const, hostname: 'i.ibb.co.com' },
  { protocol: 'https' as const, hostname: 'subsites.chinadaily.com.cn' },
  { protocol: 'https' as const, hostname: 'www.polito.it' },
  { protocol: 'https' as const, hostname: '**.edu.cn' },
];

export const PERMISSIONS_POLICY =
  'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()';

export const ADMIN_PERMISSIONS_POLICY =
  'camera=(), microphone=(), geolocation=(self), payment=(), usb=(), browsing-topics=()';

export function buildContentSecurityPolicy(options: {
  isProduction: boolean;
  frameAncestors?: string;
}): string {
  const scriptSrc = [
    "'self'",
    "'unsafe-inline'",
    ...(options.isProduction ? [] : ["'unsafe-eval'"]),
    'https://www.googletagmanager.com',
    'https://www.google-analytics.com',
    'https://connect.facebook.net',
    'https://va.vercel-scripts.com',
    'https://static.cloudflareinsights.com',
  ].join(' ');

  const directives = [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    "connect-src 'self' https://www.google-analytics.com https://*.google-analytics.com https://analytics.google.com https://*.analytics.google.com https://www.googletagmanager.com https://www.facebook.com https://connect.facebook.net https://*.conversionsapigateway.com https://*.run.app https://vitals.vercel-insights.com https://va.vercel-scripts.com https://cloudflareinsights.com https://static.cloudflareinsights.com",
    'frame-src https://www.googletagmanager.com https://www.facebook.com https://www.google.com https://maps.google.com',
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self' https://www.facebook.com",
    `frame-ancestors ${options.frameAncestors ?? "'none'"}`,
    ...(options.isProduction ? ['upgrade-insecure-requests'] : []),
  ];

  return directives.join('; ');
}

export function buildGlobalSecurityHeaders(options: { isProduction: boolean }) {
  return [
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'Permissions-Policy', value: PERMISSIONS_POLICY },
    { key: 'Content-Security-Policy', value: buildContentSecurityPolicy(options) },
  ];
}

export function buildEmbedSecurityHeaders(options: { isProduction: boolean }) {
  return [
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'Permissions-Policy', value: PERMISSIONS_POLICY },
    { key: 'X-Robots-Tag', value: 'noindex, follow' },
    {
      key: 'Content-Security-Policy',
      value: buildContentSecurityPolicy({ ...options, frameAncestors: '*' }),
    },
  ];
}

export const NO_STORE_CACHE_CONTROL = 'no-store, no-cache, must-revalidate, max-age=0';

export function buildNoStoreHeaders() {
  return [
    { key: 'Cache-Control', value: NO_STORE_CACHE_CONTROL },
    { key: 'Pragma', value: 'no-cache' },
    { key: 'Expires', value: '0' },
  ];
}

export function buildAdminSecurityHeaders() {
  return [
    { key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive' },
    { key: 'Permissions-Policy', value: ADMIN_PERMISSIONS_POLICY },
    ...buildNoStoreHeaders(),
  ];
}
