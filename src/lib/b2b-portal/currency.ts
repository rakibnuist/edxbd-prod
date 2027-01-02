export type CurrencyMode = 'LOCAL' | 'BOTH' | 'USD';

export interface CurrencyConfig {
  currencyCode: string;
  currencySymbol: string;
  localPerUsd: number;
}

export const DEFAULT_CHINA_CURRENCY: CurrencyConfig = {
  currencyCode: 'CNY',
  currencySymbol: '¥',
  localPerUsd: 7.25,
};

export function localToUsd(amountLocal: number, localPerUsd: number): number {
  if (!Number.isFinite(amountLocal) || !Number.isFinite(localPerUsd) || localPerUsd <= 0) {
    return 0;
  }
  return Math.round(amountLocal / localPerUsd);
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(Math.round(n));
}

export function formatLocal(amount: number, currencyCode = 'CNY'): string {
  return `${currencyCode} ${formatNumber(amount)}`;
}

export function formatUsd(amount: number, withCode = true): string {
  const formatted = `$${formatNumber(amount)}`;
  return withCode ? `${formatted} USD` : formatted;
}

export function formatEur(amount: number, withCode = true): string {
  const formatted = `€${formatNumber(amount)}`;
  return withCode ? `${formatted} EUR` : formatted;
}

export function formatCommissionAmount(
  amount: number | null | undefined,
  commissionType?: string | null,
  options?: { withCode?: boolean }
): string | null {
  if (amount == null || !Number.isFinite(amount) || amount <= 0) return null;
  const withCode = options?.withCode ?? true;
  const type = (commissionType || 'FIXED_USD').toUpperCase();
  if (type === 'FIXED_EUR') return formatEur(amount, withCode);
  if (type === 'PERCENT_TUITION') return `${amount}% tuition`;
  return formatUsd(amount, withCode);
}

export function commissionToUsd(
  amount: number | null | undefined,
  commissionType?: string | null,
  localPerUsd = 0.92
): number | null {
  if (amount == null || !Number.isFinite(amount) || amount <= 0) return null;
  const type = (commissionType || 'FIXED_USD').toUpperCase();
  if (type === 'FIXED_EUR') {
    return localToUsd(amount, localPerUsd > 0 ? localPerUsd : 0.92);
  }
  return Math.round(amount);
}

export const PARTNER_COMMISSION_BAND = '$800–$1,800 USD/student';
export const PARTNER_COMMISSION_BAND_ASCII = '$800 - $1,800 USD/student';

export function formatCommissionShareRange(
  minPct: number | null | undefined,
  maxPct: number | null | undefined,
  sep = '–'
): string | null {
  if (minPct == null && maxPct == null) return null;
  return sep === '-' ? PARTNER_COMMISSION_BAND_ASCII : PARTNER_COMMISSION_BAND;
}

/**
 * Pure International B2B University Fee Formatter:
 * Official CNY primary for Chinese university fees; optional ≈ USD estimate only when requested.
 */
export function formatUniversityFee(
  amountLocal: number | null | undefined,
  options?: {
    currency?: CurrencyConfig;
    showUsdEstimate?: boolean;
    suffix?: string;
    fallback?: string;
  }
): { primary: string; estimate: string | null } {
  const currency = options?.currency ?? DEFAULT_CHINA_CURRENCY;
  const suffix = options?.suffix ?? '';
  if (amountLocal == null || !Number.isFinite(amountLocal) || amountLocal <= 0) {
    return { primary: options?.fallback ?? 'On official schedule', estimate: null };
  }
  const primary = `${currency.currencyCode} ${formatNumber(amountLocal)}${suffix}`;
  const estimate = options?.showUsdEstimate
    ? `≈ $${formatNumber(localToUsd(amountLocal, currency.localPerUsd))} USD${suffix}`
    : null;
  return { primary, estimate };
}

export function formatDualRange(
  minLocal: number | null | undefined,
  maxLocal: number | null | undefined,
  currency: CurrencyConfig,
  mode: CurrencyMode = 'LOCAL',
  suffix = '/yr'
): { primary: string; secondary: string | null } {
  if (minLocal == null && maxLocal == null) {
    return { primary: 'Official schedule on request', secondary: null };
  }
  const low = minLocal ?? maxLocal ?? 0;
  const high = maxLocal ?? minLocal ?? low;
  const isRange = high > low;

  const localStr = isRange
    ? `${currency.currencyCode} ${formatNumber(low)}–${formatNumber(high)}${suffix}`
    : `${currency.currencyCode} ${formatNumber(low)}${suffix}`;

  const lowUsd = localToUsd(low, currency.localPerUsd);
  const highUsd = localToUsd(high, currency.localPerUsd);
  const usdStr = isRange
    ? `$${formatNumber(lowUsd)}–$${formatNumber(highUsd)} USD${suffix}`
    : `$${formatNumber(lowUsd)} USD${suffix}`;

  if (mode === 'USD') {
    return { primary: `≈ ${usdStr}`, secondary: localStr };
  }
  if (mode === 'LOCAL') {
    return { primary: localStr, secondary: null };
  }
  return { primary: localStr, secondary: `≈ ${usdStr}` };
}

export function formatDualSingle(
  amountLocal: number | null | undefined,
  currency: CurrencyConfig,
  mode: CurrencyMode = 'LOCAL'
): string {
  if (amountLocal == null) return 'Refer to schedule';
  const localStr = formatLocal(amountLocal, currency.currencyCode);
  const usdStr = `≈ $${formatNumber(localToUsd(amountLocal, currency.localPerUsd))} USD`;
  if (mode === 'USD') return `${usdStr} (${localStr})`;
  if (mode === 'LOCAL') return localStr;
  return `${localStr} (${usdStr})`;
}
