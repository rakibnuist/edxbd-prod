import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildAdminSecurityHeaders,
  buildEmbedSecurityHeaders,
  buildGlobalSecurityHeaders,
  buildNoStoreHeaders,
} from './security-headers.ts';

test('global security headers lock down framing while embed headers allow iframe embedding with noindex, follow', () => {
  const globalHeaders = buildGlobalSecurityHeaders({ isProduction: true });
  const globalMap = Object.fromEntries(globalHeaders.map((h) => [h.key, h.value]));

  assert.equal(globalMap['X-Frame-Options'], 'DENY');
  assert.match(globalMap['Content-Security-Policy'], /frame-ancestors 'none'/);

  const embedHeaders = buildEmbedSecurityHeaders({ isProduction: true });
  const embedMap = Object.fromEntries(embedHeaders.map((h) => [h.key, h.value]));

  assert.equal(embedMap['X-Frame-Options'], undefined);
  assert.equal(embedMap['X-Robots-Tag'], 'noindex, follow');
  assert.match(embedMap['Content-Security-Policy'], /frame-ancestors \*/);
});

test('admin and no-store security headers disable HTML and auth caching', () => {
  const adminMap = Object.fromEntries(buildAdminSecurityHeaders().map((h) => [h.key, h.value]));
  assert.equal(adminMap['X-Robots-Tag'], 'noindex, nofollow, noarchive');
  assert.match(adminMap['Cache-Control'], /no-store/);
  assert.equal(adminMap['Pragma'], 'no-cache');

  const noStoreMap = Object.fromEntries(buildNoStoreHeaders().map((h) => [h.key, h.value]));
  assert.match(noStoreMap['Cache-Control'], /no-store/);
  assert.equal(noStoreMap['Expires'], '0');
});
