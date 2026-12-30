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
  unit: 'CNY' | 'MYR' | 'BDT_LAKH';
};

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
  if (currency === 'MYR') return `RM ${rounded}`;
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
  const isChina = (university.country || '').trim().toLowerCase() === 'china';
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

  // Pick the lowest annual cost (normalized to indicative BDT)
  parsedList.sort((a, b) => a.bdtAnnual - b.bdtAnnual);
  return parsedList[0];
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
      { id: 'myr-0', label: 'Under RM 15,000 / yr', shortLabel: '<15k', subLabel: '≈ under ৳4.1L', min: 0, max: 15_000, unit: 'MYR' },
      { id: 'myr-1', label: 'RM 15,000 – 20,000 / yr', shortLabel: '15–20k', subLabel: '≈ ৳4.1–5.5L', min: 15_000, max: 20_000, unit: 'MYR' },
      { id: 'myr-2', label: 'RM 20,000 – 25,000 / yr', shortLabel: '20–25k', subLabel: '≈ ৳5.5–6.9L', min: 20_000, max: 25_000, unit: 'MYR' },
      { id: 'myr-3', label: 'RM 25,000 – 32,000 / yr', shortLabel: '25–32k', subLabel: '≈ ৳6.9–8.8L', min: 25_000, max: 32_000, unit: 'MYR' },
      { id: 'myr-4', label: 'RM 32,000 – 40,000 / yr', shortLabel: '32–40k', subLabel: '≈ ৳8.8–11.0L', min: 32_000, max: 40_000, unit: 'MYR' },
      { id: 'myr-5', label: 'RM 40,000 – 55,000 / yr', shortLabel: '40–55k', subLabel: '≈ ৳11.0–15.1L', min: 40_000, max: 55_000, unit: 'MYR' },
      { id: 'myr-6', label: 'RM 55,000+ / yr', shortLabel: '55k+', subLabel: '≈ ৳15.1L+', min: 55_000, max: Number.POSITIVE_INFINITY, unit: 'MYR' },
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
  if (unit === 'CNY') return tuition.currency === 'CNY' ? tuition.amount : tuition.bdtAnnual / INDICATIVE_BDT_RATES.CNY;
  if (unit === 'MYR') return tuition.currency === 'MYR' ? tuition.amount : tuition.bdtAnnual / INDICATIVE_BDT_RATES.MYR;
  return tuition.bdtLakh;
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
