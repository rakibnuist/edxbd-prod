import { availablePrograms, type DirectoryUniversity } from './university-directory';

export type SupportedCurrency = 'CNY' | 'MYR' | 'USD' | 'EUR' | 'GBP' | 'KRW' | 'THB' | 'BDT';

// Indicative BDT conversion rates used strictly for visual budget brackets and
// approximate "≈ ৳ lakh/yr" family orientation. Official university fees are
// always displayed in their original published currency first.
export const INDICATIVE_BDT_RATES: Record<SupportedCurrency, number> = {
  CNY: 17,
  MYR: 27.5,
  USD: 122,
  EUR: 132,
  GBP: 155,
  KRW: 0.088,
  THB: 3.6,
  BDT: 1,
};

export type ParsedAnnualTuition = {
  currency: SupportedCurrency;
  amount: number;
  highAmount?: number;
  bdtAnnual: number;
  bdtLakh: number;
  fromLabel: string;
  bdtApproxLabel: string;
  note?: string;
};

export type BudgetBracket = {
  id: string;
  label: string;
  shortLabel: string;
  subLabel: string;
  min: number;
  max: number; // Infinity for the top bucket
  unit: 'CNY' | 'MYR' | 'GBP' | 'EUR' | 'USD' | 'KRW' | 'THB' | 'BDT_LAKH';
};

export const COUNTRY_DEFAULT_CURRENCY: Record<string, SupportedCurrency> = {
  china: 'CNY',
  malaysia: 'MYR',
  'united kingdom': 'GBP',
  uk: 'GBP',
  hungary: 'EUR',
  finland: 'EUR',
  cyprus: 'EUR',
  malta: 'EUR',
  greece: 'EUR',
  croatia: 'EUR',
  'south korea': 'KRW',
  korea: 'KRW',
  thailand: 'THB',
  georgia: 'USD',
};

export function getCountryNativeCurrency(country: string): SupportedCurrency | null {
  return COUNTRY_DEFAULT_CURRENCY[country.trim().toLowerCase()] || null;
}

export const VERIFIED_CAMPUS_IMAGES: Record<string, { src: string; alt: string }> = {
  nuist: {
    src: '/images/universities/nuist-campus.webp',
    alt: 'Nanjing University of Information Science and Technology campus',
  },
};

export function getVerifiedCampusImage(slug: string): { src: string; alt: string } | undefined {
  return VERIFIED_CAMPUS_IMAGES[slug.toLowerCase()];
}

function normalizeCurrency(raw: string): SupportedCurrency | null {
  const token = raw.trim().toUpperCase();
  if (token === 'RMB' || token === 'CNY' || token === '¥') return 'CNY';
  if (token === 'RM' || token === 'MYR') return 'MYR';
  if (token === 'USD' || token === 'US$' || token === '$') return 'USD';
  if (token === 'EUR' || token === '€') return 'EUR';
  if (token === 'GBP' || token === '£') return 'GBP';
  if (token === 'KRW' || token === '₩') return 'KRW';
  if (token === 'THB' || token === '฿') return 'THB';
  if (token === 'BDT' || token === 'TK') return 'BDT';
  return null;
}

export function formatCurrencyAmount(currency: SupportedCurrency, amount: number): string {
  const rounded = Math.round(amount).toLocaleString('en-US');
  return `${currency} ${rounded}`;
}

export function formatBdtLakh(bdtLakh: number): string {
  if (!Number.isFinite(bdtLakh) || bdtLakh <= 0) return '';
  if (bdtLakh >= 10) return `≈ ৳${bdtLakh.toFixed(1).replace(/\.0$/, '')} lakh`;
  return `≈ ৳${bdtLakh.toFixed(1)} lakh`;
}

const AWKWARD_FEE = /dated official fee|next-cycle|require confirmation|research below|not recorded|contact|request|not specified|not confirmed|unknown/i;

/**
 * Parse an annual tuition figure from a published fee string.
 * Handles formats like:
 * - "22,000 CNY/Year"
 * - "19,500 – 25,000 CNY/Year"
 * - "RM 18,500 / yr (~BDT 5.0L)"
 * - "GBP 27,720 / year"
 * - "KRW 6,200,000 / year (approx. KRW 3,100,000 / semester)"
 * - "THB 170,000 / year"
 * - "EUR 4,500 – EUR 6,000 / year"
 */
export function parseAnnualTuitionText(raw: string | null | undefined): ParsedAnnualTuition | null {
  if (!raw || AWKWARD_FEE.test(raw)) return null;
  const cleaned = raw.trim();
  if (!cleaned) return null;

  // Reject pure total-programme or per-credit or per-month fees when no annual figure is given
  const hasAnnualUnit = /(?:\bper\s+(?:academic\s+)?year\b|\/\s*(?:academic\s+)?(?:year|yr)\b)/i.test(cleaned);
  if (!hasAnnualUnit) return null;

  // Look for currency-first pattern: "RM 14,000 – RM 24,000 / yr", "GBP 24,000 / year"
  const prefixMatch = cleaned.match(
    /\b(CNY|RMB|MYR|RM|USD|EUR|GBP|KRW|THB|BDT)\s*(\d[\d,]*(?:\.\d+)?)(?:\s*[–—-]\s*(?:(?:CNY|RMB|MYR|RM|USD|EUR|GBP|KRW|THB|BDT)\s*)?(\d[\d,]*(?:\.\d+)?))?\s*(?:\/|per)\s*(?:academic\s+)?(?:year|yr)\b/i,
  );
  // Look for amount-first pattern: "22,000 CNY/Year", "19,500 – 25,000 CNY/Year"
  const suffixMatch = !prefixMatch
    ? cleaned.match(
        /(\d[\d,]*(?:\.\d+)?)(?:\s*[–—-]\s*(\d[\d,]*(?:\.\d+)?))?\s*(CNY|RMB|MYR|RM|USD|EUR|GBP|KRW|THB|BDT)\s*(?:\/|per)\s*(?:academic\s+)?(?:year|yr)\b/i,
      )
    : null;

  let currency: SupportedCurrency | null = null;
  let low = 0;
  let high: number | undefined;

  if (prefixMatch) {
    currency = normalizeCurrency(prefixMatch[1]);
    low = Number(prefixMatch[2].replaceAll(',', ''));
    if (prefixMatch[3]) high = Number(prefixMatch[3].replaceAll(',', ''));
  } else if (suffixMatch) {
    currency = normalizeCurrency(suffixMatch[3]);
    low = Number(suffixMatch[1].replaceAll(',', ''));
    if (suffixMatch[2]) high = Number(suffixMatch[2].replaceAll(',', ''));
  }

  if (!currency || !Number.isFinite(low) || low <= 0) return null;
  const bdtAnnual = low * INDICATIVE_BDT_RATES[currency];
  const bdtLakh = bdtAnnual / 100_000;

  return {
    currency,
    amount: low,
    ...(high && high > low ? { highAmount: high } : {}),
    bdtAnnual,
    bdtLakh,
    fromLabel: `From ${formatCurrencyAmount(currency, low)} / yr`,
    bdtApproxLabel: `${formatBdtLakh(bdtLakh)} / yr`,
  };
}

/**
 * Extract the lowest verifiable annual tuition for a university across a given
 * list of matching programs, falling back to `university.details.tuition` when
 * programs have no annual tuition string.
 */
export function extractUniversityAnnualTuition(
  university: Pick<DirectoryUniversity, 'programs' | 'details' | 'country'>,
  programsSubset?: DirectoryUniversity['programs'],
): ParsedAnnualTuition | null {
  const sourcePrograms = programsSubset && programsSubset.length ? programsSubset : availablePrograms(university as DirectoryUniversity);
  const nativeCurrency = getCountryNativeCurrency(university.country || '');
  const isChina = nativeCurrency === 'CNY';
  const fallback = parseAnnualTuitionText(university.details?.tuition);
  const parsedList: ParsedAnnualTuition[] = [];

  for (const program of sourcePrograms) {
    const parsed = parseAnnualTuitionText(program.tuition);
    if (!parsed) continue;
    // Guard against legacy profile-detail imports that defaulted non-China fees to CNY
    if (!isChina && parsed.currency === 'CNY' && fallback && fallback.currency !== 'CNY') {
      continue;
    }
    parsedList.push(parsed);
  }

  if (!parsedList.length && fallback) {
    parsedList.push(fallback);
  }

  if (!parsedList.length) return null;

  // Prefer the country's native currency when available (e.g., MYR for Malaysia, CNY for China)
  const nativeMatches = nativeCurrency ? parsedList.filter((item) => item.currency === nativeCurrency) : [];
  const pool = nativeMatches.length ? nativeMatches : parsedList;

  // Pick the lowest annual cost (normalized to indicative BDT)
  pool.sort((a, b) => a.bdtAnnual - b.bdtAnnual);
  return pool[0];
}

export function getBudgetBrackets(country: string): BudgetBracket[] {
  const normalized = country.trim().toLowerCase();

  if (normalized === 'china') {
    return [
      { id: 'cny-0', label: 'Under CNY 15,000 / yr', shortLabel: '<15k', subLabel: '≈ under ৳2.6L', min: 0, max: 15_000, unit: 'CNY' },
      { id: 'cny-1', label: 'CNY 15,000 – 20,000 / yr', shortLabel: '15–20k', subLabel: '≈ ৳2.6–3.4L', min: 15_000, max: 20_000, unit: 'CNY' },
      { id: 'cny-2', label: 'CNY 20,000 – 25,000 / yr', shortLabel: '20–25k', subLabel: '≈ ৳3.4–4.3L', min: 20_000, max: 25_000, unit: 'CNY' },
      { id: 'cny-3', label: 'CNY 25,000 – 30,000 / yr', shortLabel: '25–30k', subLabel: '≈ ৳4.3–5.1L', min: 25_000, max: 30_000, unit: 'CNY' },
      { id: 'cny-4', label: 'CNY 30,000 – 40,000 / yr', shortLabel: '30–40k', subLabel: '≈ ৳5.1–6.8L', min: 30_000, max: 40_000, unit: 'CNY' },
      { id: 'cny-5', label: 'CNY 40,000 – 55,000 / yr', shortLabel: '40–55k', subLabel: '≈ ৳6.8–9.4L', min: 40_000, max: 55_000, unit: 'CNY' },
      { id: 'cny-6', label: 'CNY 55,000+ / yr', shortLabel: '55k+', subLabel: '≈ ৳9.4L+', min: 55_000, max: Number.POSITIVE_INFINITY, unit: 'CNY' },
    ];
  }

  if (normalized === 'malaysia') {
    return [
      { id: 'myr-0', label: 'Under MYR 15,000 / yr', shortLabel: '<15k', subLabel: '≈ under ৳4.1L', min: 0, max: 15_000, unit: 'MYR' },
      { id: 'myr-1', label: 'MYR 15,000 – 20,000 / yr', shortLabel: '15–20k', subLabel: '≈ ৳4.1–5.5L', min: 15_000, max: 20_000, unit: 'MYR' },
      { id: 'myr-2', label: 'MYR 20,000 – 25,000 / yr', shortLabel: '20–25k', subLabel: '≈ ৳5.5–6.9L', min: 20_000, max: 25_000, unit: 'MYR' },
      { id: 'myr-3', label: 'MYR 25,000 – 32,000 / yr', shortLabel: '25–32k', subLabel: '≈ ৳6.9–8.8L', min: 25_000, max: 32_000, unit: 'MYR' },
      { id: 'myr-4', label: 'MYR 32,000 – 40,000 / yr', shortLabel: '32–40k', subLabel: '≈ ৳8.8–11.0L', min: 32_000, max: 40_000, unit: 'MYR' },
      { id: 'myr-5', label: 'MYR 40,000 – 55,000 / yr', shortLabel: '40–55k', subLabel: '≈ ৳11.0–15.1L', min: 40_000, max: 55_000, unit: 'MYR' },
      { id: 'myr-6', label: 'MYR 55,000+ / yr', shortLabel: '55k+', subLabel: '≈ ৳15.1L+', min: 55_000, max: Number.POSITIVE_INFINITY, unit: 'MYR' },
    ];
  }

  if (normalized === 'united kingdom' || normalized === 'uk') {
    return [
      { id: 'gbp-0', label: 'Under GBP 18,000 / yr', shortLabel: '<£18k', subLabel: '≈ under ৳27.9L', min: 0, max: 18_000, unit: 'GBP' },
      { id: 'gbp-1', label: 'GBP 18,000 – 22,000 / yr', shortLabel: '£18–22k', subLabel: '≈ ৳27.9–34.1L', min: 18_000, max: 22_000, unit: 'GBP' },
      { id: 'gbp-2', label: 'GBP 22,000 – 25,000 / yr', shortLabel: '£22–25k', subLabel: '≈ ৳34.1–38.8L', min: 22_000, max: 25_000, unit: 'GBP' },
      { id: 'gbp-3', label: 'GBP 25,000 – 28,000 / yr', shortLabel: '£25–28k', subLabel: '≈ ৳38.8–43.4L', min: 25_000, max: 28_000, unit: 'GBP' },
      { id: 'gbp-4', label: 'GBP 28,000 – 32,000 / yr', shortLabel: '£28–32k', subLabel: '≈ ৳43.4–49.6L', min: 28_000, max: 32_000, unit: 'GBP' },
      { id: 'gbp-5', label: 'GBP 32,000 – 38,000 / yr', shortLabel: '£32–38k', subLabel: '≈ ৳49.6–58.9L', min: 32_000, max: 38_000, unit: 'GBP' },
      { id: 'gbp-6', label: 'GBP 38,000+ / yr', shortLabel: '£38k+', subLabel: '≈ ৳58.9L+', min: 38_000, max: Number.POSITIVE_INFINITY, unit: 'GBP' },
    ];
  }

  if (['hungary', 'finland', 'cyprus', 'malta', 'greece', 'croatia'].includes(normalized)) {
    return [
      { id: 'eur-0', label: 'Under EUR 3,500 / yr', shortLabel: '<€3.5k', subLabel: '≈ under ৳4.6L', min: 0, max: 3_500, unit: 'EUR' },
      { id: 'eur-1', label: 'EUR 3,500 – 5,000 / yr', shortLabel: '€3.5–5k', subLabel: '≈ ৳4.6–6.6L', min: 3_500, max: 5_000, unit: 'EUR' },
      { id: 'eur-2', label: 'EUR 5,000 – 6,500 / yr', shortLabel: '€5–6.5k', subLabel: '≈ ৳6.6–8.6L', min: 5_000, max: 6_500, unit: 'EUR' },
      { id: 'eur-3', label: 'EUR 6,500 – 8,500 / yr', shortLabel: '€6.5–8.5k', subLabel: '≈ ৳8.6–11.2L', min: 6_500, max: 8_500, unit: 'EUR' },
      { id: 'eur-4', label: 'EUR 8,500 – 11,000 / yr', shortLabel: '€8.5–11k', subLabel: '≈ ৳11.2–14.5L', min: 8_500, max: 11_000, unit: 'EUR' },
      { id: 'eur-5', label: 'EUR 11,000 – 15,000 / yr', shortLabel: '€11–15k', subLabel: '≈ ৳14.5–19.8L', min: 11_000, max: 15_000, unit: 'EUR' },
      { id: 'eur-6', label: 'EUR 15,000+ / yr', shortLabel: '€15k+', subLabel: '≈ ৳19.8L+', min: 15_000, max: Number.POSITIVE_INFINITY, unit: 'EUR' },
    ];
  }

  if (normalized === 'south korea' || normalized === 'korea') {
    return [
      { id: 'krw-0', label: 'Under KRW 5,000,000 / yr', shortLabel: '<₩5M', subLabel: '≈ under ৳4.4L', min: 0, max: 5_000_000, unit: 'KRW' },
      { id: 'krw-1', label: 'KRW 5M – 6M / yr', shortLabel: '₩5–6M', subLabel: '≈ ৳4.4–5.3L', min: 5_000_000, max: 6_000_000, unit: 'KRW' },
      { id: 'krw-2', label: 'KRW 6M – 7M / yr', shortLabel: '₩6–7M', subLabel: '≈ ৳5.3–6.2L', min: 6_000_000, max: 7_000_000, unit: 'KRW' },
      { id: 'krw-3', label: 'KRW 7M – 8M / yr', shortLabel: '₩7–8M', subLabel: '≈ ৳6.2–7.0L', min: 7_000_000, max: 8_000_000, unit: 'KRW' },
      { id: 'krw-4', label: 'KRW 8M – 9.5M / yr', shortLabel: '₩8–9.5M', subLabel: '≈ ৳7.0–8.4L', min: 8_000_000, max: 9_500_000, unit: 'KRW' },
      { id: 'krw-5', label: 'KRW 9.5M – 12M / yr', shortLabel: '₩9.5–12M', subLabel: '≈ ৳8.4–10.6L', min: 9_500_000, max: 12_000_000, unit: 'KRW' },
      { id: 'krw-6', label: 'KRW 12,000,000+ / yr', shortLabel: '₩12M+', subLabel: '≈ ৳10.6L+', min: 12_000_000, max: Number.POSITIVE_INFINITY, unit: 'KRW' },
    ];
  }

  if (normalized === 'thailand') {
    return [
      { id: 'thb-0', label: 'Under THB 120,000 / yr', shortLabel: '<฿120k', subLabel: '≈ under ৳4.3L', min: 0, max: 120_000, unit: 'THB' },
      { id: 'thb-1', label: 'THB 120k – 160k / yr', shortLabel: '฿120–160k', subLabel: '≈ ৳4.3–5.8L', min: 120_000, max: 160_000, unit: 'THB' },
      { id: 'thb-2', label: 'THB 160k – 200k / yr', shortLabel: '฿160–200k', subLabel: '≈ ৳5.8–7.2L', min: 160_000, max: 200_000, unit: 'THB' },
      { id: 'thb-3', label: 'THB 200k – 250k / yr', shortLabel: '฿200–250k', subLabel: '≈ ৳7.2–9.0L', min: 200_000, max: 250_000, unit: 'THB' },
      { id: 'thb-4', label: 'THB 250k – 320k / yr', shortLabel: '฿250–320k', subLabel: '≈ ৳9.0–11.5L', min: 250_000, max: 320_000, unit: 'THB' },
      { id: 'thb-5', label: 'THB 320k – 400k / yr', shortLabel: '฿320–400k', subLabel: '≈ ৳11.5–14.4L', min: 320_000, max: 400_000, unit: 'THB' },
      { id: 'thb-6', label: 'THB 400,000+ / yr', shortLabel: '฿400k+', subLabel: '≈ ৳14.4L+', min: 400_000, max: Number.POSITIVE_INFINITY, unit: 'THB' },
    ];
  }

  if (normalized === 'georgia') {
    return [
      { id: 'usd-0', label: 'Under USD 3,500 / yr', shortLabel: '<$3.5k', subLabel: '≈ under ৳4.3L', min: 0, max: 3_500, unit: 'USD' },
      { id: 'usd-1', label: 'USD 3,500 – 4,500 / yr', shortLabel: '$3.5–4.5k', subLabel: '≈ ৳4.3–5.5L', min: 3_500, max: 4_500, unit: 'USD' },
      { id: 'usd-2', label: 'USD 4,500 – 5,500 / yr', shortLabel: '$4.5–5.5k', subLabel: '≈ ৳5.5–6.7L', min: 4_500, max: 5_500, unit: 'USD' },
      { id: 'usd-3', label: 'USD 5,500 – 6,500 / yr', shortLabel: '$5.5–6.5k', subLabel: '≈ ৳6.7–7.9L', min: 5_500, max: 6_500, unit: 'USD' },
      { id: 'usd-4', label: 'USD 6,500 – 8,000 / yr', shortLabel: '$6.5–8k', subLabel: '≈ ৳7.9–9.8L', min: 6_500, max: 8_000, unit: 'USD' },
      { id: 'usd-5', label: 'USD 8,000 – 10,000 / yr', shortLabel: '$8–10k', subLabel: '≈ ৳9.8–12.2L', min: 8_000, max: 10_000, unit: 'USD' },
      { id: 'usd-6', label: 'USD 10,000+ / yr', shortLabel: '$10k+', subLabel: '≈ ৳12.2L+', min: 10_000, max: Number.POSITIVE_INFINITY, unit: 'USD' },
    ];
  }

  return [
    { id: 'bdt-0', label: 'Under ৳2.5 lakh / yr', shortLabel: '<৳2.5L', subLabel: 'Most affordable', min: 0, max: 2.5, unit: 'BDT_LAKH' },
    { id: 'bdt-1', label: '৳2.5 – 3.5 lakh / yr', shortLabel: '৳2.5–3.5L', subLabel: 'China & Asia value', min: 2.5, max: 3.5, unit: 'BDT_LAKH' },
    { id: 'bdt-2', label: '৳3.5 – 4.5 lakh / yr', shortLabel: '৳3.5–4.5L', subLabel: 'Public & mid-tier', min: 3.5, max: 4.5, unit: 'BDT_LAKH' },
    { id: 'bdt-3', label: '৳4.5 – 6.0 lakh / yr', shortLabel: '৳4.5–6L', subLabel: 'China top & Malaysia', min: 4.5, max: 6, unit: 'BDT_LAKH' },
    { id: 'bdt-4', label: '৳6.0 – 10.0 lakh / yr', shortLabel: '৳6–10L', subLabel: 'Malaysia, Korea, EU', min: 6, max: 10, unit: 'BDT_LAKH' },
    { id: 'bdt-5', label: '৳10.0 – 20.0 lakh / yr', shortLabel: '৳10–20L', subLabel: 'Europe & MBBS', min: 10, max: 20, unit: 'BDT_LAKH' },
    { id: 'bdt-6', label: '৳20.0 lakh+ / yr', shortLabel: '৳20L+', subLabel: 'UK & Russell Group', min: 20, max: Number.POSITIVE_INFINITY, unit: 'BDT_LAKH' },
  ];
}

export function valueInBracketUnit(tuition: ParsedAnnualTuition, unit: BudgetBracket['unit']): number {
  if (unit === 'BDT_LAKH') return tuition.bdtLakh;
  return tuition.currency === unit ? tuition.amount : tuition.bdtAnnual / INDICATIVE_BDT_RATES[unit];
}

export function findBracketIndex(tuition: ParsedAnnualTuition | null, brackets: BudgetBracket[]): number {
  if (!tuition) return -1;
  const val = valueInBracketUnit(tuition, brackets[0]?.unit || 'BDT_LAKH');
  const idx = brackets.findIndex((b) => val >= b.min && val < b.max);
  return idx >= 0 ? idx : brackets.length - 1;
}

export function parseWorldRankNumber(
  ranking?: { publisher: string; rank: string; scope: string },
): number | null {
  if (!ranking || ranking.scope !== 'world') return null;
  const match = ranking.rank.match(/=?(\d+)/);
  return match ? Number(match[1]) : null;
}

export function formatRankPill(ranking?: { publisher: string; rank: string; scope: string }): {
  label: string;
  isWorld: boolean;
  isTop200: boolean;
  numericRank: number | null;
} | null {
  if (!ranking) return null;
  const cleanRank = String(ranking.rank).replace(/^#/, '').trim();
  const match = cleanRank.match(/=?(\d+)/);
  const numericRank = match ? Number(match[1]) : null;
  const isWorld = ranking.scope === 'world';
  const pub = /qs/i.test(ranking.publisher)
    ? 'QS'
    : /times|the\b/i.test(ranking.publisher)
      ? 'THE'
      : /shanghai|arwu/i.test(ranking.publisher)
        ? 'ARWU'
        : isWorld
          ? 'World'
          : ranking.publisher;
  const formatted = /\+|\-/.test(cleanRank) ? `${pub} ${cleanRank}` : `${pub} #${cleanRank}`;
  return {
    label: formatted,
    isWorld,
    isTop200: isWorld && numericRank !== null && numericRank <= 200,
    numericRank,
  };
}

export type RankTier = {
  id: string;
  title: string;
  subtitle: string;
};

export const RANK_TIERS: RankTier[] = [
  { id: 'top-200', title: 'World Top 200', subtitle: 'Globally elite research institutions' },
  { id: 'top-500', title: 'World Rank 201 – 500', subtitle: 'High-standing international universities' },
  { id: 'top-1000', title: 'World Rank 501 – 1,000', subtitle: 'Recognized global & national leaders' },
  { id: 'other-ranked', title: 'World 1,001+ & National Ranked', subtitle: 'Published world or national standing' },
  { id: 'accredited', title: 'Other Accredited Universities', subtitle: 'Ministry-recognized institutions on file' },
];

export function getRankTierId(ranking?: { publisher: string; rank: string; scope: string }): string {
  if (!ranking) return 'accredited';
  const worldNum = parseWorldRankNumber(ranking);
  if (worldNum !== null) {
    if (worldNum <= 200) return 'top-200';
    if (worldNum <= 500) return 'top-500';
    if (worldNum <= 1000) return 'top-1000';
    return 'other-ranked';
  }
  return 'other-ranked';
}
