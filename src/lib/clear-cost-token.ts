import 'server-only';
import crypto from 'node:crypto';

function getSecret(): string {
  return (
    process.env.CLEARCOST_HMAC_SECRET ||
    process.env.JWT_SECRET ||
    'dev-only-eduexpress-clearcost-hmac-secret-2027'
  );
}

export function signClearCostToken(sheetCode: string): string {
  return crypto
    .createHmac('sha256', getSecret())
    .update(`clearcost-pdf:${sheetCode.trim().toUpperCase()}`)
    .digest('hex')
    .slice(0, 32);
}

export function verifyClearCostToken(sheetCode: string, token: string): boolean {
  if (!token || token.length !== 32) return false;
  const expected = signClearCostToken(sheetCode);
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(token, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
