import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (p) => fs.readFileSync(p, 'utf8');

test('Phase 1 — Student tracking lookup closes 4-char name leak & enforces second factor', () => {
  const src = read('src/app/api/public/track/lookup/route.ts');
  assert.equal(/name:\s*\{\s*contains/.test(src), false, 'lookup must never match students by 4-char name substring');
  assert.match(src, /matchesSecondFactor/, 'lookup must enforce phone/email second factor for ref/passport lookups');
  assert.match(src, /needsVerification:\s*true/, 'lookup must request verification when ref/passport has no verify param');
  assert.match(src, /Cache-Control':\s*'no-store'/, 'lookup must disable caching');
});

test('Phase 1 — Portal export enforces counselorHideCommissions & country visibility toggles', () => {
  const src = read('src/app/api/portal/export/route.ts');
  assert.match(src, /counselorHideCommissions/, 'export must check agency counselorHideCommissions');
  assert.match(src, /destination\.showCommission/, 'export must respect per-country showCommission');
  assert.match(src, /destination\.showServiceCharge/, 'export must respect per-country showServiceCharge');
});

test('Phase 1 — Portal login avoids full-table user scan & QR self-registration uses collision-proof codes', () => {
  const loginSrc = read('src/app/api/portal/auth/login/route.ts');
  assert.equal(loginSrc.includes('prisma.user.findMany'), false, 'portal login must not scan all users into memory');
  assert.match(loginSrc, /prisma\.user\.findUnique/, 'portal login must use indexed findUnique');

  const regSrc = read('src/app/api/portal/public-register/[agencyCode]/route.ts');
  assert.equal(regSrc.includes('prisma.student.count()'), false, 'QR registration must not generate studentCode via count+101');
  assert.match(regSrc, /crypto\.randomBytes/, 'QR registration must use random suffix for studentCode');
});

test('Phase 1 — Single /b2b surface with zero public USD wholesale pricing leaks', () => {
  const nextConfig = read('next.config.ts');
  assert.match(nextConfig, /source:\s*'\/partnership'[\s\S]*destination:\s*'\/b2b'/, 'next.config.ts must 301 /partnership -> /b2b');
  assert.match(nextConfig, /source:\s*'\/become-a-partner'[\s\S]*destination:\s*'\/b2b'/, 'next.config.ts must 301 /become-a-partner -> /b2b');

  for (const file of [
    'src/components/home/B2BHomeBanner.tsx',
    'src/lib/pdf-partner-pack.ts',
    'src/lib/machine-readable.ts',
    'public/llms.txt',
  ]) {
    const content = read(file);
    assert.equal(/\$800|\$600|\$500/.test(content), false, `${file} must not leak outdated USD wholesale pricing`);
    assert.equal(content.includes('/partnership'), false, `${file} must not link to retired /partnership`);
  }
});

test('Phase 2 — Dead packages removed & server caches wired for RootLayout & /universities', () => {
  const pkg = JSON.parse(read('package.json'));
  for (const removed of ['@vercel/analytics', '@vercel/speed-insights', 'critters', 'framer-motion', 'node-fetch']) {
    assert.equal(pkg.dependencies?.[removed], undefined, `package.json should not include ${removed}`);
  }

  assert.match(read('src/app/layout.tsx'), /getPrimaryOfficeRecord/, 'RootLayout must use lightweight getPrimaryOfficeRecord');
  assert.match(read('src/components/Footer.tsx'), /getPrimaryOfficeRecord/, 'Footer must use lightweight getPrimaryOfficeRecord');
  assert.match(read('src/app/universities/page.tsx'), /getUniversityRankingsMap/, '/universities must use O(1) rankings Map');
  assert.match(read('src/app/universities/[slug]/page.tsx'), /getFlagshipUniversityRouteSlugs/, 'universities/[slug] must prebuild only flagship slugs + ISR');
});

test('Phase 3 — Unified EduExpress International portal branding, orphan cleanup & subdomain routing', () => {
  const shell = read('src/components/portal/PortalShell.tsx');
  assert.equal(shell.includes('EduExpress Global'), false, 'PortalShell must not use mismatched EduExpress Global name');
  assert.match(shell, /EduExpress International/, 'PortalShell must use EduExpress International');
  assert.match(shell, /COURSES_TABS/, 'PortalShell must render unified Courses sub-tabs');
  assert.match(shell, /ACCOUNTS_TABS/, 'PortalShell must render unified Accounts sub-tabs');

  assert.equal(fs.existsSync('src/app/portal/mailbox/page.tsx'), false, 'orphan /portal/mailbox must be removed');
  assert.equal(fs.existsSync('src/app/portal/visa-tracker/page.tsx'), false, 'orphan /portal/visa-tracker must be removed');
  const proxySrc = read('src/proxy.ts');
  assert.match(proxySrc, /portal\.eduexpressint\.com/, 'proxy.ts must support portal.eduexpressint.com subdomain');
  assert.match(proxySrc, /pathname === '\/portal' \|\| pathname\.startsWith\('\/portal\/'\)/, 'proxy.ts must 301-redirect legacy /portal paths to canonical portal.eduexpressint.com root');
});
