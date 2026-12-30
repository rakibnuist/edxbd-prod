'use client';

import { Fragment, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  Gift,
  Globe2,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { evergreenText } from '@/lib/university-profile-public';
import { activeCountries } from '@/lib/countries';
import { trackConversion } from '@/lib/conversion-events';
import {
  availablePrograms,
  directoryOptions,
  directoryRankingSortKey,
  directoryTuitionSummary,
  emptyDirectoryFilters,
  evergreenIntakes,
  filterUniversities,
  fundingMatchesProgram,
  matchingPrograms,
  programIsCscaFree,
  readDirectoryFilters,
  universityMatchesFilters,
  writeDirectoryFilters,
  type DirectoryFilters,
  type DirectoryUniversity,
} from '@/lib/university-directory';
import { expandDirectory, type CompactUniversity } from '@/lib/university-directory-compact';
import {
  extractUniversityAnnualTuition,
  findBracketIndex,
  getBudgetBrackets,
  getRankTierId,
  RANK_TIERS,
} from '@/lib/university-cost-brackets';
import UniversityBudgetHero, { type HistogramEntry } from '@/components/universities/UniversityBudgetHero';
import UniversityPortraitCard, { type UniversityCardRow } from '@/components/universities/UniversityPortraitCard';

type Props = {
  directory: CompactUniversity[];
  showHero?: boolean;
};

const unique = (values: string[]) => Array.from(new Set(values.filter(Boolean)));
const levelLabel = (level: string) =>
  /phd|doctor/i.test(level)
    ? 'PhD'
    : /master|postgraduate/i.test(level)
      ? 'Master’s'
      : /bachelor|undergraduate|mbbs/i.test(level)
        ? 'Bachelor’s'
        : /language|chinese studies|non.?degree/i.test(level)
          ? 'Language'
          : level;
const levelOrder = ['Bachelor’s', 'Master’s', 'PhD', 'Language', 'Foundation', 'Diploma'];

const flagFor = (country?: string) => {
  if (!country) return '🌐';
  const c = country.toLowerCase();
  if (c.includes('malaysia')) return '🇲🇾';
  if (c.includes('china')) return '🇨🇳';
  if (c.includes('united kingdom') || c === 'uk') return '🇬🇧';
  if (c.includes('hungary')) return '🇭🇺';
  if (c.includes('finland')) return '🇫🇮';
  if (c.includes('korea')) return '🇰🇷';
  if (c.includes('cyprus')) return '🇨🇾';
  if (c.includes('croatia')) return '🇭🇷';
  if (c.includes('georgia')) return '🇬🇪';
  if (c.includes('malta')) return '🇲🇹';
  if (c.includes('greece')) return '🇬🇷';
  if (c.includes('thailand')) return '🇹🇭';
  return '🏛️';
};

function UniversityMark({ university, size = 40 }: { university: DirectoryUniversity; size?: number }) {
  const [failed, setFailed] = useState(false);
  const initials =
    university.aliases.find((alias) => /^[A-Z]{2,7}$/.test(alias)) ||
    university.name
      .split(/\s+/)
      .filter((word) => !/^(of|and|the|in)$/i.test(word))
      .map((word) => word[0])
      .join('')
      .slice(0, 5);
  return (
    <span
      className="grid shrink-0 place-items-center overflow-hidden rounded-xl border border-rule bg-white p-1.5 shadow-xs"
      style={{ width: size, height: size }}
    >
      {university.logo && !failed ? (
        <Image
          src={university.logo}
          alt={`${university.name} official logo`}
          width={size - 8}
          height={size - 8}
          unoptimized
          onError={() => setFailed(true)}
          className="h-full w-full object-contain"
        />
      ) : (
        <span className="text-center text-[12px] font-black leading-tight text-petrol-800">{initials}</span>
      )}
    </span>
  );
}

function legacyScholarshipValue(award: DirectoryUniversity['scholarships'][number]) {
  const coverage = evergreenText(award.coverage || '');
  if (/tuition(?: fee)?\s*:\s*100%\s*(?:free|waived)/i.test(award.details.join('; '))) return '100% tuition waiver';
  const percent = coverage.match(/\b(?:100|[1-9]?\d)%\s*(?:tuition(?: fee)?(?: waiver| reduction)?)/i);
  if (percent) return percent[0];
  if (/full(?:y)?[ -]?(?:funded|tuition)|tuition[^.;]*accommodation/i.test(coverage))
    return /accommodation/i.test(coverage) ? 'Tuition & accommodation' : 'Full tuition coverage';
  const amount = evergreenText(award.amount || '').trim();
  if (amount && amount.length < 75 && !/^100%\s*free$/i.test(amount)) return amount;
  return coverage.match(/(?:CNY|RMB|MYR|RM|BDT|USD|EUR|GBP)\s*[\d,]+(?:\s*[–-]\s*[\d,]+)?(?:\s*\/\s*(?:year|month|semester))?/i)?.[0] || '';
}

function buildRow(university: DirectoryUniversity, filters: DirectoryFilters): UniversityCardRow {
  const matching = matchingPrograms(university, filters);
  const all = availablePrograms(university);
  const narrowed = Boolean(filters.level || filters.subject || filters.language || filters.intake || filters.cscaFree);
  const preferred = narrowed ? matching : matching.filter((program) => /bachelor|undergraduate/i.test(program.level));
  const programs = preferred.length ? preferred : matching;
  const levels = unique((all.length ? all.map((program) => program.level) : university.degree).map(levelLabel)).sort(
    (a, b) => (levelOrder.indexOf(a) < 0 ? 99 : levelOrder.indexOf(a)) - (levelOrder.indexOf(b) < 0 ? 99 : levelOrder.indexOf(b)),
  );
  const teaching = unique(programs.length ? programs.flatMap((program) => program.languages) : university.taught);
  const ranks = university.publishedRankings || [];
  const ranking = ranks.find((rank) => rank.scope === 'world') || ranks.find((rank) => rank.scope === 'national') || ranks[0];
  const routes = university.fundingRoutes?.filter((route) => programs.some((program) => fundingMatchesProgram(route, program))) || [];
  const route =
    routes.find((item) => /100%|full tuition|tuition & accommodation/i.test(item.value)) ||
    routes.find((item) => item.value) ||
    routes[0];
  const legacyAwards = university.scholarships.filter((award) => award.status !== 'closed');
  const legacyAward = !university.fundingRoutes?.length
    ? legacyAwards.find((award) => /100%|full tuition|fully funded/i.test(award.coverage || '')) ||
      legacyAwards.find((award) => legacyScholarshipValue(award))
    : undefined;
  const programIntakeValues = programs.flatMap((program) => program.intakes || []).filter(Boolean);
  const rawTuition =
    directoryTuitionSummary(programs.map((program) => evergreenText(program.tuition || ''))) ||
    evergreenText(university.details.tuition || '');
  const isAwkwardTuition =
    /dated official fee|next-cycle|require confirmation|research below|not recorded|contact|request|not specified|not confirmed|unknown/i.test(
      rawTuition,
    );
  const tuition = isAwkwardTuition ? 'View program fees' : rawTuition;
  const showTuition = Boolean(tuition) && !isAwkwardTuition;
  const parsedTuition = extractUniversityAnnualTuition(university, programs);
  const cscaFree = university.country.toLowerCase() === 'china' && programs.some((program) => programIsCscaFree(program));

  return {
    university,
    tuition,
    showTuition,
    parsedTuition,
    intake: evergreenIntakes(programIntakeValues.length ? programIntakeValues : university.intake),
    ranking,
    awardValue: route?.value || (legacyAward ? legacyScholarshipValue(legacyAward) : ''),
    levels,
    englishTaught: teaching.some((language) => /english/i.test(language)),
    cscaFree,
    relationship: university.relationship,
  };
}

function CompareDialog({
  rows,
  onClose,
  onRemove,
}: {
  rows: UniversityCardRow[];
  onClose: () => void;
  onRemove: (slug: string) => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const fields: { label: string; render: (row: UniversityCardRow) => React.ReactNode }[] = [
    { label: 'Destination', render: (row) => [row.university.city, row.university.country].filter(Boolean).join(', ') },
    {
      label: 'Tuition (published)',
      render: (row) =>
        row.parsedTuition
          ? `${row.parsedTuition.fromLabel} (${row.parsedTuition.bdtApproxLabel})`
          : row.showTuition
            ? row.tuition
            : 'See profile',
    },
    { label: 'Intakes', render: (row) => (row.intake.length ? row.intake.join(', ') : 'Not listed') },
    { label: 'Study levels', render: (row) => row.levels.join(', ') || '—' },
    { label: 'Languages', render: (row) => (row.englishTaught ? 'English-taught route' : 'Check programme record') },
    { label: 'Ranking', render: (row) => (row.ranking ? `#${row.ranking.rank} · ${row.ranking.publisher}` : 'Not recorded') },
    { label: 'Scholarship on file', render: (row) => row.awardValue || 'None published' },
    { label: 'EduExpress fee', render: (row) => (row.university.country.toLowerCase() === 'malaysia' ? 'BDT 0 (Free)' : 'BDT 0 pre-visa') },
    {
      label: 'Fee breakdown',
      render: (row) => (
        <Link href={`/universities/${row.university.slug}#fees`} className="font-semibold text-petrol-600 underline underline-offset-4">
          View Fees
        </Link>
      ),
    },
  ];

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center p-0 sm:items-center sm:p-6">
      <button type="button" aria-label="Close comparison" onClick={onClose} className="absolute inset-0 cursor-default bg-petrol-900/60" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Compare universities"
        className="relative max-h-[92dvh] w-full max-w-[1100px] overflow-y-auto rounded-t-3xl bg-white shadow-deep sm:rounded-3xl"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-canvas-soft bg-white px-5 py-4 sm:px-6">
          <div>
            <p className="text-[14px] font-semibold text-ink-soft">Side by side</p>
            <h2 className="mt-1 font-display text-[24px] font-black leading-tight text-petrol-800">{rows.length} universities compared</h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="grid size-11 place-items-center rounded-full bg-canvas-soft text-petrol-800 hover:bg-lime-pale"
            aria-label="Close comparison"
          >
            <X size={17} />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left text-[15px]">
            <caption className="sr-only">Comparison of selected universities by record fields</caption>
            <thead>
              <tr>
                <th scope="col" className="sticky left-0 w-[150px] border-b border-rule bg-canvas-soft px-4 py-3 text-[14px] font-semibold text-ink-soft">
                  Field
                </th>
                {rows.map((row) => (
                  <th key={row.university.id} scope="col" className="border-b border-l border-rule px-4 py-3 align-top">
                    <span className="flex items-start gap-2">
                      <UniversityMark university={row.university} size={34} />
                      <span className="min-w-0">
                        <Link href={`/universities/${row.university.slug}`} className="block text-[16px] font-semibold leading-tight text-petrol-800 hover:underline">
                          {row.university.name}
                        </Link>
                        <button type="button" onClick={() => onRemove(row.university.slug)} className="mt-1 text-[14px] text-ink-soft underline underline-offset-2 hover:text-clay">
                          Remove
                        </button>
                      </span>
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {fields.map((field) => (
                <tr key={field.label} className="border-b border-rule">
                  <th scope="row" className="sticky left-0 bg-white px-4 py-3 align-top text-[14px] font-semibold text-ink-soft">
                    {field.label}
                  </th>
                  {rows.map((row) => (
                    <td key={row.university.id} className="border-l border-rule px-4 py-3 align-top text-petrol-800">
                      {field.render(row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-canvas-soft bg-canvas-soft px-5 py-4 sm:px-6">
          <p className="text-[14px] leading-5 text-ink-soft">Figures come from each university record and its official sources.</p>
          <Link href="/education-fit-assessment" className="ed-btn ed-btn-signal min-h-11 text-[15px]">
            Ask a counsellor to review these <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}

type CardGroup = {
  id: string;
  title: string;
  subtitle?: string;
  rows: UniversityCardRow[];
};

const PAGE_STEP = 24;

export default function UniversitiesClient({ directory, showHero = false }: Props) {
  const initialUniversities = useMemo(() => expandDirectory(directory), [directory]);
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const [moreFiltersOpen, setMoreFiltersOpen] = useState(false);
  const [maxBracketIndex, setMaxBracketIndex] = useState<number | null>(null);
  const [compare, setCompare] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  const urlQuery = searchParams.toString();
  const params = useMemo(() => new URLSearchParams(urlQuery), [urlQuery]);
  const filters = useMemo(() => readDirectoryFilters(params), [params]);
  const hasExplicitSort = Boolean(params.get('sort'));
  const effectiveSort: DirectoryFilters['sort'] = showHero && !hasExplicitSort ? 'fee' : filters.sort;

  const options = useMemo(() => directoryOptions(initialUniversities, filters.country), [initialUniversities, filters.country]);
  const brackets = useMemo(() => getBudgetBrackets(filters.country), [filters.country]);
  const destination = activeCountries.find((country) => country.name.toLowerCase() === filters.country.toLowerCase());
  const destinationNotListed = Boolean(destination && !options.countries.some((country) => country.toLowerCase() === filters.country.toLowerCase()));

  const destinationTabs = useMemo(() => {
    const counts = new Map<string, number>();
    for (const u of initialUniversities) {
      if (!u.isActive) continue;
      counts.set(u.country, (counts.get(u.country) || 0) + 1);
    }
    return activeCountries
      .map((c) => ({ name: c.name, flag: c.flag, count: counts.get(c.name) || 0 }))
      .filter((c) => c.count > 0)
      .sort((a, b) => b.count - a.count);
  }, [initialUniversities]);

  // Scope for the hero histogram: matches destination + study level + subject
  // (other filters like search/scholarship/english/csca/budget dim non-matching tiles live).
  const scopeFilters: DirectoryFilters = useMemo(
    () => ({
      ...emptyDirectoryFilters,
      country: filters.country,
      level: filters.level,
      subject: filters.subject,
    }),
    [filters.country, filters.level, filters.subject],
  );

  const scopedUniversities = useMemo(
    () => initialUniversities.filter((u) => universityMatchesFilters(u, scopeFilters)),
    [initialUniversities, scopeFilters],
  );

  const baseFiltered = useMemo(
    () => filterUniversities(initialUniversities, { ...filters, sort: effectiveSort }),
    [initialUniversities, filters, effectiveSort],
  );

  // Build card rows with normalized annual tuition
  const baseRows = useMemo(
    () => baseFiltered.map((university) => buildRow(university, filters)),
    [baseFiltered, filters],
  );

  // Apply budget ceiling (if set) and multi-currency BDT sorting when sort === 'fee'
  const sortedRows = useMemo(() => {
    const rows =
      maxBracketIndex === null
        ? [...baseRows]
        : baseRows.filter((row) => {
            if (!row.parsedTuition) return false;
            const idx = findBracketIndex(row.parsedTuition, brackets);
            return idx >= 0 && idx <= maxBracketIndex;
          });

    if (effectiveSort === 'fee') {
      rows.sort((a, b) => {
        if (a.parsedTuition && !b.parsedTuition) return -1;
        if (!a.parsedTuition && b.parsedTuition) return 1;
        if (a.parsedTuition && b.parsedTuition) {
          const diff = a.parsedTuition.bdtAnnual - b.parsedTuition.bdtAnnual;
          if (Math.abs(diff) > 100) return diff;
        }
        return directoryRankingSortKey(a.university) - directoryRankingSortKey(b.university) || a.university.name.localeCompare(b.university.name);
      });
    }
    return rows;
  }, [baseRows, maxBracketIndex, brackets, effectiveSort]);

  // Histogram entries for cross-filtering visual feedback
  const matchingIdSet = useMemo(() => new Set(baseFiltered.map((u) => u.id)), [baseFiltered]);
  const histogramEntries: HistogramEntry[] = useMemo(() => {
    return scopedUniversities.map((university) => {
      const matching = matchingPrograms(university, scopeFilters);
      const preferred = filters.level || filters.subject ? matching : matching.filter((p) => /bachelor|undergraduate/i.test(p.level));
      const parsedTuition = extractUniversityAnnualTuition(university, preferred.length ? preferred : matching);
      const ranks = university.publishedRankings || [];
      const ranking = ranks.find((r) => r.scope === 'world') || ranks.find((r) => r.scope === 'national') || ranks[0];
      const idx = findBracketIndex(parsedTuition, brackets);
      const matchesBudget = maxBracketIndex === null || (idx >= 0 && idx <= maxBracketIndex);
      return {
        university,
        parsedTuition,
        ranking,
        matchesCurrentFilters: matchingIdSet.has(university.id),
        matchesBudget,
      };
    });
  }, [scopedUniversities, scopeFilters, filters.level, filters.subject, brackets, maxBracketIndex, matchingIdSet]);

  // Live pill counts computed in the current scope + search + budget
  const quickCounts = useMemo(() => {
    const withoutQuickToggles = initialUniversities.filter((u) =>
      universityMatchesFilters(u, { ...filters, scholarship: false, language: '', cscaFree: false }),
    );
    const inBudget =
      maxBracketIndex === null
        ? withoutQuickToggles
        : withoutQuickToggles.filter((u) => {
            const parsed = extractUniversityAnnualTuition(u, matchingPrograms(u, filters));
            const idx = findBracketIndex(parsed, brackets);
            return idx >= 0 && idx <= maxBracketIndex;
          });

    return {
      all: inBudget.length,
      scholarship: inBudget.filter((u) => universityMatchesFilters(u, { ...filters, scholarship: true, language: '', cscaFree: false })).length,
      english: inBudget.filter((u) => universityMatchesFilters(u, { ...filters, scholarship: false, language: 'English', cscaFree: false })).length,
      cscaFree: inBudget.filter((u) => universityMatchesFilters(u, { ...filters, scholarship: false, language: '', cscaFree: true })).length,
    };
  }, [initialUniversities, filters, maxBracketIndex, brackets]);

  const limitValue = params.get('limit') || String(PAGE_STEP);
  const visibleCount = /^\d+$/.test(limitValue) ? Math.max(PAGE_STEP, Math.min(Number(limitValue), initialUniversities.length || PAGE_STEP)) : PAGE_STEP;
  const visibleRows = useMemo(() => sortedRows.slice(0, visibleCount), [sortedRows, visibleCount]);

  // Group visible rows into sticky sections based on active sort
  const groups: CardGroup[] = useMemo(() => {
    if (effectiveSort === 'fee') {
      const byBucket = new Map<number, UniversityCardRow[]>();
      const unpriced: UniversityCardRow[] = [];
      for (const row of visibleRows) {
        const idx = findBracketIndex(row.parsedTuition, brackets);
        if (idx >= 0) {
          const list = byBucket.get(idx) || [];
          list.push(row);
          byBucket.set(idx, list);
        } else {
          unpriced.push(row);
        }
      }
      const result: CardGroup[] = [];
      brackets.forEach((bracket, idx) => {
        const rows = byBucket.get(idx);
        if (rows?.length) {
          result.push({
            id: bracket.id,
            title: bracket.label,
            subtitle: bracket.subLabel,
            rows,
          });
        }
      });
      if (unpriced.length) {
        result.push({
          id: 'fee-on-profile',
          title: 'Program-specific tuition on profile',
          subtitle: 'Check individual majors & scholarship schedules inside each profile',
          rows: unpriced,
        });
      }
      return result;
    }

    if (effectiveSort === 'ranking') {
      const byTier = new Map<string, UniversityCardRow[]>();
      for (const row of visibleRows) {
        const tierId = getRankTierId(row.ranking);
        const list = byTier.get(tierId) || [];
        list.push(row);
        byTier.set(tierId, list);
      }
      return RANK_TIERS.flatMap((tier) => {
        const rows = byTier.get(tier.id);
        return rows?.length ? [{ id: tier.id, title: tier.title, subtitle: tier.subtitle, rows }] : [];
      });
    }

    if (effectiveSort === 'city') {
      const byCity = new Map<string, UniversityCardRow[]>();
      for (const row of visibleRows) {
        const city = row.university.city || row.university.country || 'Other';
        const list = byCity.get(city) || [];
        list.push(row);
        byCity.set(city, list);
      }
      return Array.from(byCity.entries()).map(([city, rows]) => ({
        id: `city-${city}`,
        title: city,
        subtitle: rows[0]?.university.country,
        rows,
      }));
    }

    return [
      {
        id: 'all-matching',
        title:
          effectiveSort === 'scholarship'
            ? 'Active scholarship pathways first'
            : effectiveSort === 'name'
              ? 'All matching universities (A – Z)'
              : 'Recommended & top-ranked universities',
        subtitle: filters.country ? `Verified directory · ${filters.country}` : 'Verified global university directory',
        rows: visibleRows,
      },
    ];
  }, [visibleRows, effectiveSort, brackets, filters.country]);

  const moreParams = new URLSearchParams(urlQuery);
  moreParams.set('limit', String(visibleCount + PAGE_STEP));
  const moreHref = `${pathname}${moreParams.toString() ? `?${moreParams.toString()}` : ''}`;

  const updateUrl = (next: URLSearchParams, replace = false) => {
    const query = next.toString();
    const url = pathname + (query ? `?${query}` : '') + window.location.hash;
    if (replace) window.history.replaceState(null, '', url);
    else window.history.pushState(null, '', url);
  };

  const setFilters = (patch: Partial<DirectoryFilters>, replace = false) => {
    const nextFilters = { ...readDirectoryFilters(new URLSearchParams(window.location.search)), ...patch };
    updateUrl(writeDirectoryFilters(new URLSearchParams(window.location.search), nextFilters), replace);
  };

  const clearFilters = () => {
    setMaxBracketIndex(null);
    setCompare([]);
    setFilters(emptyDirectoryFilters);
  };

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    document.getElementById('university-results')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName);
      if (event.key === '/' && !typing) {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const activeFilterCount =
    [
      filters.search,
      filters.country,
      filters.city,
      filters.level,
      filters.language,
      filters.subject,
      filters.intake,
      filters.scholarship,
      filters.cscaFree,
      maxBracketIndex !== null,
    ].filter(Boolean).length;

  const extraCriteriaCount = [filters.city, filters.intake, !showHero && filters.subject, !showHero && filters.level, !showHero && filters.country].filter(Boolean).length;

  const compareRows = useMemo(
    () =>
      compare
        .map((slug) => initialUniversities.find((university) => university.slug === slug))
        .filter((university): university is DirectoryUniversity => Boolean(university))
        .map((university) => buildRow(university, filters)),
    [compare, initialUniversities, filters],
  );

  const toggleCompare = (slug: string) =>
    setCompare((current) =>
      current.includes(slug) ? current.filter((item) => item !== slug) : current.length >= 4 ? current : [...current, slug],
    );

  const recordClick = (action: 'university_programs_click' | 'university_apply_click', university: DirectoryUniversity) =>
    trackConversion(action, {
      university_slug: university.slug,
      destination: university.country,
      label: 'university_directory',
      page_location: window.location.origin + window.location.pathname,
    });

  const showCscaPill = !filters.country || filters.country.toLowerCase() === 'china';
  const bannerGroupIndex = useMemo(() => {
    let seen = 0;
    for (let i = 0; i < groups.length; i += 1) {
      seen += groups[i].rows.length;
      if (seen >= 8) return i;
    }
    return groups.length > 0 ? 0 : -1;
  }, [groups]);

  return (
    <>
      {showHero && (
        <UniversityBudgetHero
          entries={histogramEntries}
          activeTotalCount={scopedUniversities.length}
          matchingCount={sortedRows.length}
          destinations={destinationTabs}
          subjects={options.subjects}
          filters={filters}
          maxBracketIndex={maxBracketIndex}
          onSelectCountry={(country) => {
            setMaxBracketIndex(null);
            setFilters({ country, city: '', subject: '', cscaFree: false });
          }}
          onSelectLevel={(level) => setFilters({ level })}
          onSelectSubject={(subject) => setFilters({ subject })}
          onSelectMaxBracket={(idx) => {
            setMaxBracketIndex(idx);
            if (idx !== null && effectiveSort !== 'fee') {
              setFilters({ sort: 'fee' });
            }
          }}
        />
      )}

      <section aria-label="University directory" className="bg-[#f8fafc] pb-20 pt-6">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
          {/* Full-Width Clean Pill Toolbar (gaconnt-inspired, zero cramped left sidebar) */}
          <form
            role="search"
            aria-label="Filter universities"
            action={pathname}
            method="get"
            onSubmit={submitSearch}
            id="university-results"
            className="scroll-mt-[84px] lg:scroll-mt-[120px]"
          >
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              {/* Search Pill */}
              <div className="relative w-full lg:w-[290px] lg:shrink-0">
                <Search size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                <input
                  ref={searchRef}
                  id="university-search"
                  name="search"
                  type="search"
                  value={filters.search}
                  onChange={(event) => setFilters({ search: event.target.value }, true)}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape' && filters.search) setFilters({ search: '' }, true);
                  }}
                  placeholder="University, city, or major…"
                  autoComplete="off"
                  className="h-11 w-full rounded-full border border-slate-300/90 bg-white pl-10 pr-4 text-sm font-medium text-petrol-900 shadow-2xs outline-none transition placeholder:text-slate-400 focus:border-petrol-800 focus:ring-2 focus:ring-petrol-800/15"
                />
              </div>

              {/* Quick Toggle Pills with Live Counts */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setFilters({ scholarship: false, language: '', cscaFree: false })}
                  className={`inline-flex min-h-10 items-center gap-1.5 rounded-full border px-4 text-xs font-bold transition-all ${
                    !filters.scholarship && !filters.language && !filters.cscaFree
                      ? 'border-petrol-800 bg-petrol-800 text-white shadow-xs'
                      : 'border-slate-300/90 bg-white text-slate-700 hover:border-petrol-600 hover:text-petrol-900'
                  }`}
                >
                  <span>All</span>
                  <span className={`tabular-nums ${!filters.scholarship && !filters.language && !filters.cscaFree ? 'text-lime' : 'text-slate-400'}`}>
                    {quickCounts.all}
                  </span>
                </button>

                <button
                  type="button"
                  aria-pressed={filters.scholarship}
                  onClick={() => setFilters({ scholarship: !filters.scholarship })}
                  className={`inline-flex min-h-10 items-center gap-1.5 rounded-full border px-4 text-xs font-bold transition-all ${
                    filters.scholarship
                      ? 'border-petrol-800 bg-petrol-800 text-white shadow-xs'
                      : 'border-slate-300/90 bg-white text-slate-700 hover:border-petrol-600 hover:text-petrol-900'
                  }`}
                >
                  <Gift size={13} className={filters.scholarship ? 'text-lime' : 'text-emerald-700'} aria-hidden="true" />
                  <span>Scholarship</span>
                  <span className={`tabular-nums ${filters.scholarship ? 'text-lime' : 'text-slate-400'}`}>
                    {quickCounts.scholarship}
                  </span>
                </button>

                <button
                  type="button"
                  aria-pressed={filters.language.toLowerCase() === 'english'}
                  onClick={() => setFilters({ language: filters.language.toLowerCase() === 'english' ? '' : 'English' })}
                  className={`inline-flex min-h-10 items-center gap-1.5 rounded-full border px-4 text-xs font-bold transition-all ${
                    filters.language.toLowerCase() === 'english'
                      ? 'border-petrol-800 bg-petrol-800 text-white shadow-xs'
                      : 'border-slate-300/90 bg-white text-slate-700 hover:border-petrol-600 hover:text-petrol-900'
                  }`}
                >
                  <Globe2 size={13} className={filters.language.toLowerCase() === 'english' ? 'text-lime' : 'text-petrol-600'} aria-hidden="true" />
                  <span>English-taught</span>
                  <span className={`tabular-nums ${filters.language.toLowerCase() === 'english' ? 'text-lime' : 'text-slate-400'}`}>
                    {quickCounts.english}
                  </span>
                </button>

                {showCscaPill && quickCounts.cscaFree > 0 && (
                  <button
                    type="button"
                    aria-pressed={filters.cscaFree}
                    onClick={() => setFilters({ cscaFree: !filters.cscaFree })}
                    className={`inline-flex min-h-10 items-center gap-1.5 rounded-full border px-4 text-xs font-bold transition-all ${
                      filters.cscaFree
                        ? 'border-petrol-800 bg-petrol-800 text-white shadow-xs'
                        : 'border-slate-300/90 bg-white text-slate-700 hover:border-petrol-600 hover:text-petrol-900'
                    }`}
                  >
                    <ShieldCheck size={13} className={filters.cscaFree ? 'text-lime' : 'text-sky-700'} aria-hidden="true" />
                    <span>No CSCA</span>
                    <span className={`tabular-nums ${filters.cscaFree ? 'text-lime' : 'text-slate-400'}`}>
                      {quickCounts.cscaFree}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  aria-expanded={moreFiltersOpen}
                  aria-controls="more-directory-filters"
                  onClick={() => setMoreFiltersOpen((v) => !v)}
                  className={`inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition-all ${
                    moreFiltersOpen || extraCriteriaCount > 0
                      ? 'border-petrol-700 bg-petrol-800/5 text-petrol-900'
                      : 'border-slate-300/90 bg-white text-slate-700 hover:border-petrol-600'
                  }`}
                >
                  <SlidersHorizontal size={13} aria-hidden="true" />
                  <span>City &amp; Intake</span>
                  {extraCriteriaCount > 0 && (
                    <span className="grid size-4 place-items-center rounded-full bg-petrol-800 text-[10px] text-white">
                      {extraCriteriaCount}
                    </span>
                  )}
                  <ChevronDown size={13} className={`transition-transform ${moreFiltersOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
                </button>
              </div>

              {/* Sort Pill Dropdown */}
              <div className="flex items-center gap-2 lg:shrink-0">
                <label htmlFor="university-sort" className="sr-only">
                  Sort universities
                </label>
                <select
                  id="university-sort"
                  value={effectiveSort}
                  onChange={(event) =>
                    setFilters({
                      sort: ['name', 'city', 'fee', 'ranking', 'scholarship', 'recommended'].includes(event.target.value)
                        ? (event.target.value as DirectoryFilters['sort'])
                        : 'recommended',
                    })
                  }
                  className="ed-select h-11 w-full rounded-full border border-slate-300/90 bg-white px-4 py-0 pr-9 text-xs font-bold leading-[42px] text-petrol-900 shadow-2xs outline-none focus:border-petrol-800 sm:w-auto"
                >
                  <option value="fee">Lowest annual tuition</option>
                  <option value="ranking">QS / World ranking</option>
                  <option value="recommended">Recommended (Top &amp; Funded)</option>
                  <option value="scholarship">Scholarships first</option>
                  <option value="city">By city</option>
                  <option value="name">Name (A – Z)</option>
                </select>
              </div>
            </div>

            {/* Expandable City / Intake / Extra Criteria Strip */}
            {moreFiltersOpen && (
              <div
                id="more-directory-filters"
                className="mt-3 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4"
              >
                {!showHero && (
                  <>
                    <div>
                      <label htmlFor="filter-country" className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        Destination
                      </label>
                      <select
                        id="filter-country"
                        className="ed-select mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800"
                        value={filters.country}
                        onChange={(e) => setFilters({ country: e.target.value, city: '', subject: '', cscaFree: false })}
                      >
                        <option value="">All Destinations</option>
                        {unique([...options.countries, ...activeCountries.map((c) => c.name)]).map((item) => (
                          <option key={item} value={item}>
                            {flagFor(item)} {item}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="filter-level" className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        Study Level
                      </label>
                      <select
                        id="filter-level"
                        className="ed-select mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800"
                        value={filters.level}
                        onChange={(e) => setFilters({ level: e.target.value })}
                      >
                        <option value="">All Levels</option>
                        {unique(options.levels.map(levelLabel))
                          .sort((a, b) => levelOrder.indexOf(a) - levelOrder.indexOf(b))
                          .map((item) => (
                            <option key={item} value={item}>
                              {item}
                            </option>
                          ))}
                      </select>
                    </div>
                  </>
                )}

                <div>
                  <label htmlFor="filter-city" className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    City
                  </label>
                  <select
                    id="filter-city"
                    className="ed-select mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800"
                    value={filters.city}
                    onChange={(e) => setFilters({ city: e.target.value })}
                  >
                    <option value="">All Cities ({options.cities.length})</option>
                    {options.cities.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="filter-intake" className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Intake Month
                  </label>
                  <select
                    id="filter-intake"
                    className="ed-select mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800"
                    value={filters.intake}
                    onChange={(e) => setFilters({ intake: e.target.value })}
                  >
                    <option value="">Any Intake</option>
                    {options.intakes.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </div>

                {!showHero && (
                  <div>
                    <label htmlFor="filter-subject" className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Subject Area
                    </label>
                    <select
                      id="filter-subject"
                      className="ed-select mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800"
                      value={filters.subject}
                      onChange={(e) => setFilters({ subject: e.target.value })}
                    >
                      <option value="">All Subjects</option>
                      {options.subjects.map((item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            )}

            {/* Concise Result Count + Active Reset Row */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-500">
              <p>
                Showing <strong className="font-extrabold text-petrol-900 tabular-nums">{sortedRows.length}</strong>{' '}
                {sortedRows.length === 1 ? 'university' : 'universities'}
                {filters.country ? (
                  <>
                    {' '}
                    in <strong className="text-petrol-800">{filters.country}</strong>
                  </>
                ) : null}
                {filters.level ? ` · ${filters.level}` : ''}
                {filters.subject ? ` · ${filters.subject}` : ''}
                {filters.city ? ` · ${filters.city}` : ''}
                {filters.intake ? ` · ${filters.intake} intake` : ''}
              </p>

              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-bold text-petrol-800 ring-1 ring-slate-200 hover:bg-slate-50"
                >
                  <RotateCcw size={12} aria-hidden="true" /> Show all universities
                </button>
              )}
            </div>
          </form>

          {/* Results Area */}
          {sortedRows.length === 0 ? (
            <div className="mt-8 rounded-3xl border border-slate-200 bg-white px-6 py-14 text-center shadow-2xs">
              <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-slate-100 text-petrol-800">
                <Search size={22} aria-hidden="true" />
              </span>
              <h2 className="mt-4 font-display text-[24px] font-black leading-tight text-petrol-900">
                {destinationNotListed ? `Find your university in ${filters.country}` : 'No matching universities found'}
              </h2>
              <p className="mx-auto mt-2 max-w-lg text-[14px] leading-relaxed text-slate-500">
                {destinationNotListed
                  ? 'That destination is served by our personalized counselling team. Ask a counselor to check available partner universities for you.'
                  : 'Try loosening your budget slider or clearing filters to explore more institutions, or request a free shortlist.'}
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <button type="button" onClick={clearFilters} className="ed-btn ed-btn-outline min-h-[44px] text-xs font-bold">
                  Reset all filters
                </button>
                <Link href="/education-fit-assessment" className="ed-btn ed-btn-signal min-h-[44px] text-xs font-bold">
                  Ask for a free shortlist
                </Link>
              </div>
            </div>
          ) : (
            <div className="mt-6 space-y-10">
              {groups.map((group, groupIndex) => {
                const insertBannerAfterGroup = groupIndex === bannerGroupIndex;

                return (
                  <Fragment key={group.id}>
                    <div className="space-y-4">
                      {/* Sticky Price Bracket / QS Tier Section Header */}
                      <div className="sticky top-[66px] z-10 -mx-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-slate-200/80 bg-[#f8fafc]/95 px-4 py-2.5 backdrop-blur-sm sm:top-[74px] sm:-mx-6 sm:px-6 lg:top-[108px] lg:-mx-8 lg:px-8">
                        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                          <h2 className="font-display text-[19px] font-black tracking-[-0.015em] text-petrol-900 sm:text-[21px]">
                            {group.title}
                          </h2>
                          {group.subtitle && (
                            <span className="text-xs font-semibold text-slate-500 sm:text-[13px]">{group.subtitle}</span>
                          )}
                        </div>
                        <span className="text-xs font-bold tabular-nums text-slate-500">
                          {group.rows.length} {group.rows.length === 1 ? 'university' : 'universities'}
                        </span>
                      </div>

                      {/* 4-Column Portrait Card Grid */}
                      <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                        {group.rows.map((row) => (
                          <li key={row.university.id} className="min-w-0">
                            <UniversityPortraitCard
                              row={row}
                              flag={flagFor(row.university.country)}
                              selectedForCompare={compare.includes(row.university.slug)}
                              onToggleCompare={toggleCompare}
                              onProfileClick={(u) => recordClick('university_programs_click', u)}
                            />
                          </li>
                        ))}
                      </ul>
                    </div>

                    {insertBannerAfterGroup && (
                      <aside className="flex flex-col gap-5 rounded-[24px] bg-gradient-to-r from-[#071c2e] via-[#0b2b45] to-[#12436b] p-6 text-white shadow-md sm:p-7 md:flex-row md:items-center md:justify-between">
                        <div>
                          <p className="font-display text-[22px] font-black leading-tight text-lime sm:text-[26px]">
                            Not sure which university fits your budget &amp; CGPA?
                          </p>
                          <p className="mt-1.5 max-w-xl text-[14px] leading-relaxed text-sky-100/85">
                            Share your transcripts and target intake. An EduExpress counselor prepares a written ClearCost shortlist with matching scholarships — completely free.
                          </p>
                        </div>
                        <a href="#shortlist" className="ed-btn ed-btn-signal min-h-[46px] shrink-0 px-6 text-xs font-bold">
                          Get my free shortlist <ArrowRight size={16} aria-hidden="true" />
                        </a>
                      </aside>
                    )}
                  </Fragment>
                );
              })}

              {visibleCount < sortedRows.length && (
                <div className="flex flex-col items-center gap-2 pt-2">
                  <p className="text-xs font-medium text-slate-500">
                    Showing {Math.min(visibleCount, sortedRows.length)} of {sortedRows.length} universities
                  </p>
                  <Link
                    href={moreHref}
                    rel="nofollow"
                    scroll={false}
                    prefetch={false}
                    className="ed-btn ed-btn-outline min-h-[46px] rounded-full px-7 text-xs font-bold"
                  >
                    Show {Math.min(PAGE_STEP, sortedRows.length - visibleCount)} more universities
                  </Link>
                </div>
              )}

              <p className="border-t border-slate-200 pt-4 text-xs leading-5 text-slate-500">
                Official tuition is shown in each university’s published currency; ৳ lakh figures are indicative estimates for family planning. Verify exact intake fees and scholarship rules with an EduExpress counselor before paying any deposit.
              </p>
            </div>
          )}
        </div>

        {/* Sticky 4-Way Compare Tray */}
        {compare.length > 0 && (
          <div
            data-compare-tray="open"
            className="fixed inset-x-0 bottom-0 z-[55] bg-petrol-900 px-3.5 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] text-white shadow-deep sm:px-4 sm:py-3"
          >
            <div className="mx-auto flex max-w-[1280px] flex-nowrap items-center justify-between gap-2.5 sm:gap-3">
              <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
                <span className="shrink-0 font-display text-[17px] font-black text-lime sm:text-[18px]">{compare.length}/4</span>
                <p className="truncate text-[13px] text-white/85 sm:text-[14px]">
                  {compareRows.map((row) => row.university.name).join(' · ')}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={() => setCompare([])}
                  className="min-h-10 px-2.5 text-[13px] font-semibold text-white/75 hover:text-white sm:min-h-11 sm:px-3 sm:text-[14px]"
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={() => setCompareOpen(true)}
                  className="ed-btn ed-btn-signal min-h-10 whitespace-nowrap px-3.5 text-[13.5px] sm:min-h-11 sm:px-5 sm:text-[15px]"
                >
                  Compare {compare.length}
                </button>
              </div>
            </div>
          </div>
        )}

        {compareOpen && compareRows.length > 0 && (
          <CompareDialog
            rows={compareRows}
            onClose={() => setCompareOpen(false)}
            onRemove={(slug) => setCompare((current) => current.filter((item) => item !== slug))}
          />
        )}
      </section>
    </>
  );
}
