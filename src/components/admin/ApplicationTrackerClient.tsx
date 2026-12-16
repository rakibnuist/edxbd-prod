'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  BarChart3,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Copy,
  Download,
  ExternalLink,
  EyeOff,
  FileSpreadsheet,
  FilterX,
  FolderKanban,
  FolderOpen,
  Globe2,
  Handshake,
  Landmark,
  Loader2,
  MoreHorizontal,
  Plane,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  UserCheck,
  Users2,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { formatBdt } from '@/lib/finance-logic';
import { canAccessFinanceRole, isAdminRole } from '@/lib/roles';
import { toSafeExternalUrl } from '@/lib/safe-url';
import { categorizeLeadSource, getSourceCategoryDef } from '@/lib/lead-sources';
import {
  APPLICATION_SORT_OPTIONS,
  APPLICATION_TRACKER_STAGES,
  EMBASSY_STATUSES,
  INTAKE_SESSION_OPTIONS,
  extractIntakeSession,
  extractIntakeYear,
  formatTrackerDate,
  getIntakeSortValue,
  getStageBucket,
  getStageDef,
  sortApplicationRows,
  type ApplicationRowDto,
  type ApplicationSortOption,
  type ApplicationStageDef,
  type IntakeSessionKey,
} from '@/lib/application-tracker';
import NewApplicationModal, {
  type PromotableLeadOption,
  type TrackerEmployeeOption,
} from '@/components/admin/NewApplicationModal';
import ApplicationDetailDrawer, { type DrawerTab } from '@/components/admin/ApplicationDetailDrawer';

interface ApplicationsApiResponse {
  isAdmin: boolean;
  canAccessFinance?: boolean;
  stages: ApplicationStageDef[];
  rows: ApplicationRowDto[];
  meta: {
    employees: TrackerEmployeeOption[];
    destinations: string[];
    intakes: string[];
    universities: string[];
    programs?: string[];
    catalogUniversities?: Array<{ name: string; country: string; majors: string[] }>;
    referrers: string[];
    degrees: string[];
    promotableLeads: PromotableLeadOption[];
  };
}

type BucketFilter = 'all' | 'docs' | 'submitted' | 'admitted' | 'visa' | 'flight' | 'withdrawn';
type ChannelFilter = 'all' | 'b2c' | 'b2b' | 'paid' | 'organic' | 'whatsapp' | 'in_house';

const STAGE_BADGE_CLASSES: Record<ApplicationStageDef['tone'], string> = {
  slate: 'border-slate-200 bg-slate-50 text-slate-700',
  blue: 'border-blue-200 bg-blue-50 text-blue-800',
  violet: 'border-violet-200 bg-violet-50 text-violet-800',
  indigo: 'border-indigo-200 bg-indigo-50 text-indigo-800',
  cyan: 'border-cyan-200 bg-cyan-50 text-cyan-800',
  amber: 'border-amber-200 bg-amber-50 text-amber-800',
  emerald: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  teal: 'border-teal-200 bg-teal-50 text-teal-800',
  orange: 'border-orange-200 bg-orange-50 text-orange-800',
  green: 'border-green-200 bg-green-50 text-green-800',
  rose: 'border-rose-200 bg-rose-50 text-rose-800',
};

function csvEscapeCell(val: unknown): string {
  const s = val === null || val === undefined ? '' : String(val);
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  if (/[",\n\r]/.test(safe)) return `"${safe.replace(/"/g, '""')}"`;
  return safe;
}

function isB2BRow(row: ApplicationRowDto): boolean {
  return row.channelType === 'B2B' || row.source === 'B2B' || row.source === 'Agent';
}

export default function ApplicationTrackerClient() {
  const { user, isAuthenticated, loading: authLoading, authenticatedFetch } = useAuth();
  const searchParams = useSearchParams();
  const urlSearch = searchParams.get('search') || '';
  const urlStage = searchParams.get('stage') || '';
  const urlKey = `${urlSearch}|${urlStage}`;

  const [data, setData] = useState<ApplicationsApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  // View controls
  const [showAnalytics, setShowAnalytics] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [advancedFiltersOpen, setAdvancedFiltersOpen] = useState(Boolean(urlStage));

  // Primary Multi-Dimensional Filters: Year, Intake Session, Channel (B2C/B2B), Counselor, Destination
  const [yearFilter, setYearFilter] = useState<string>(() => (urlSearch || urlStage ? 'all' : '2027'));
  const [sessionFilter, setSessionFilter] = useState<'all' | IntakeSessionKey>('all');
  const [exactIntakeFilter, setExactIntakeFilter] = useState<string>('all');
  const [channelFilter, setChannelFilter] = useState<ChannelFilter>('all');
  const [counselorFilter, setCounselorFilter] = useState<string>('all');
  const [referrerFilter, setReferrerFilter] = useState<string>('all');
  const [destinationFilter, setDestinationFilter] = useState<string>('all');

  // Stage & Secondary Filters
  const [bucketFilter, setBucketFilter] = useState<BucketFilter>('all');
  const [stageFilter, setStageFilter] = useState<string>(() => urlStage || 'all');
  const [embassyFilter, setEmbassyFilter] = useState<string>('all');
  const [degreeFilter, setDegreeFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState(() => urlSearch);
  const [hideWithdrawn, setHideWithdrawn] = useState(false);
  const [sortBy, setSortBy] = useState<ApplicationSortOption>('default');

  // Pagination
  const [pageSize, setPageSize] = useState<number>(25);
  const [page, setPage] = useState<number>(1);

  const [prevUrlKey, setPrevUrlKey] = useState(urlKey);
  if (prevUrlKey !== urlKey) {
    setPrevUrlKey(urlKey);
    if (urlSearch) {
      setSearchQuery(urlSearch);
      setYearFilter('all');
      setPage(1);
    }
    if (urlStage) {
      setStageFilter(urlStage);
      setYearFilter('all');
      setAdvancedFiltersOpen(true);
      setPage(1);
    }
  }

  // Selection & bulk actions (admin)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkStage, setBulkStage] = useState('submitted');
  const [bulkBusy, setBulkBusy] = useState(false);

  // Modals & Drawers
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [activeDrawerId, setActiveDrawerId] = useState<string | null>(null);
  const [activeDrawerTab, setActiveDrawerTab] = useState<DrawerTab>('overview');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [inlineBusyId, setInlineBusyId] = useState<string | null>(null);

  // Missing Documents Table controls
  const [missingDocTypeFilter, setMissingDocTypeFilter] = useState<string>('all');
  const [missingIncludeWithdrawn, setMissingIncludeWithdrawn] = useState<boolean>(false);

  const openDossier = useCallback((id: string, tab: DrawerTab = 'overview') => {
    setActiveDrawerTab(tab);
    setActiveDrawerId(id);
  }, []);

  const isAdmin = data ? data.isAdmin : isAdminRole(user?.role);
  const canAccessFinance = data ? Boolean(data.canAccessFinance) : canAccessFinanceRole(user?.role);

  const flashNotice = useCallback((tone: 'ok' | 'err', text: string) => {
    setNotice({ tone, text });
    window.setTimeout(() => {
      setNotice((cur) => (cur?.text === text ? null : cur));
    }, 3600);
  }, []);

  const loadApplications = useCallback(
    async (background = false) => {
      if (background) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const res = await authenticatedFetch('/api/admin/applications');
        const json = await res.json();
        if (!res.ok) {
          throw new Error(json.error || json.message || `Request failed (${res.status})`);
        }
        setData(json as ApplicationsApiResponse);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load Application Tracker.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [authenticatedFetch],
  );

  useEffect(() => {
    if (!isAuthenticated || authLoading) return;
    let cancelled = false;
    authenticatedFetch('/api/admin/applications')
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || json.message || `Request failed (${res.status})`);
        return json as ApplicationsApiResponse;
      })
      .then((json) => {
        if (!cancelled) {
          setData(json);
          setError(null);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load Application Tracker.');
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, authLoading, authenticatedFetch]);

  const allRows = useMemo(() => (Array.isArray(data?.rows) ? data.rows : []), [data]);
  const employees = useMemo(
    () => (Array.isArray(data?.meta?.employees) ? data.meta.employees : []),
    [data],
  );

  // 1. Academic Year counts across all records
  const yearBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of allRows) {
      const yr = extractIntakeYear(r.assessIntake);
      map.set(yr, (map.get(yr) || 0) + 1);
    }
    const order = ['2027', '2026', '2028', 'Unscheduled'];
    return Array.from(map.entries()).sort((a, b) => {
      const ia = order.indexOf(a[0]);
      const ib = order.indexOf(b[0]);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
  }, [allRows]);

  // 2. Intake Session counts (within active Year filter)
  const sessionCounts = useMemo(() => {
    const counts: Record<IntakeSessionKey, number> = {
      March: 0,
      September: 0,
      January: 0,
      Other: 0,
    };
    for (const r of allRows) {
      if (yearFilter !== 'all' && extractIntakeYear(r.assessIntake) !== yearFilter) continue;
      const sess = extractIntakeSession(r.assessIntake);
      counts[sess] = (counts[sess] || 0) + 1;
    }
    return counts;
  }, [allRows, yearFilter]);

  // 3. Exact Year+Session Cohort pills (sorted chronologically descending)
  const cohortBreakdown = useMemo(() => {
    const map = new Map<
      string,
      { term: string; year: string; session: IntakeSessionKey; total: number; active: number; withdrawn: number }
    >();
    for (const r of allRows) {
      const term = r.assessIntake || 'Unscheduled';
      const cur = map.get(term) || {
        term,
        year: extractIntakeYear(r.assessIntake),
        session: extractIntakeSession(r.assessIntake),
        total: 0,
        active: 0,
        withdrawn: 0,
      };
      cur.total += 1;
      if (getStageBucket(r.applicationStage) === 'withdrawn') cur.withdrawn += 1;
      else cur.active += 1;
      map.set(term, cur);
    }
    return Array.from(map.values()).sort((a, b) => getIntakeSortValue(b.term) - getIntakeSortValue(a.term));
  }, [allRows]);

  // 4. Rows scoped by Year + Session + Exact Intake (used to compute Channel & Counselor counts)
  const timeScopedRows = useMemo(() => {
    return allRows.filter((r) => {
      if (yearFilter !== 'all' && extractIntakeYear(r.assessIntake) !== yearFilter) return false;
      if (sessionFilter !== 'all' && extractIntakeSession(r.assessIntake) !== sessionFilter) return false;
      if (exactIntakeFilter !== 'all' && (r.assessIntake || 'Unscheduled') !== exactIntakeFilter) return false;
      return true;
    });
  }, [allRows, yearFilter, sessionFilter, exactIntakeFilter]);

  // 5. Channel (B2C Direct vs B2B Partner) breakdown within active time scope
  const channelCounts = useMemo(() => {
    let b2c = 0;
    let b2b = 0;
    const partnerMap = new Map<string, number>();
    for (const r of timeScopedRows) {
      if (isB2BRow(r)) {
        b2b += 1;
        const pName = (r.referrer || 'Partner Agent').trim();
        partnerMap.set(pName, (partnerMap.get(pName) || 0) + 1);
      } else {
        b2c += 1;
      }
    }
    const topPartners = Array.from(partnerMap.entries()).sort((a, b) => b[1] - a[1]);
    return { total: timeScopedRows.length, b2c, b2b, topPartners };
  }, [timeScopedRows]);

  // 6. Counselor Desk breakdown within active Year/Intake + Channel scope
  const counselorBreakdown = useMemo(() => {
    const byId = new Map<
      string,
      {
        id: string;
        name: string;
        total: number;
        active: number;
        submittedOrAdmitted: number;
        flown: number;
      }
    >();

    for (const emp of employees) {
      byId.set(emp.id, {
        id: emp.id,
        name: emp.name,
        total: 0,
        active: 0,
        submittedOrAdmitted: 0,
        flown: 0,
      });
    }

    let unassignedTotal = 0;
    let unassignedActive = 0;

    for (const r of timeScopedRows) {
      if (channelFilter === 'b2c' && isB2BRow(r)) continue;
      if (channelFilter === 'b2b' && !isB2BRow(r)) continue;
      if (['paid', 'organic', 'whatsapp', 'in_house'].includes(channelFilter)) {
        const cat = categorizeLeadSource(r.source, null, r.channelType);
        if (cat !== channelFilter) continue;
      }

      const bucket = getStageBucket(r.applicationStage);
      const isWithdrawn = bucket === 'withdrawn';
      const isOfferOrSub = bucket === 'submitted' || bucket === 'admitted' || bucket === 'visa';
      const isFlown = bucket === 'flight';

      let entry = r.assignedEmployeeId ? byId.get(r.assignedEmployeeId) : null;
      if (!entry && (r.assignedEmployeeId || r.employeeName)) {
        const fallbackKey = r.assignedEmployeeId || r.employeeName!;
        entry = byId.get(fallbackKey);
        if (!entry) {
          entry = {
            id: fallbackKey,
            name: r.employeeName || fallbackKey,
            total: 0,
            active: 0,
            submittedOrAdmitted: 0,
            flown: 0,
          };
          byId.set(fallbackKey, entry);
        }
      }
      if (entry) {
        entry.total += 1;
        if (!isWithdrawn) entry.active += 1;
        if (isOfferOrSub) entry.submittedOrAdmitted += 1;
        if (isFlown) entry.flown += 1;
      } else {
        unassignedTotal += 1;
        if (!isWithdrawn) unassignedActive += 1;
      }
    }

    const list = Array.from(byId.values())
      .filter((c) => c.total > 0)
      .sort((a, b) => b.total - a.total);

    return { list, unassignedTotal, unassignedActive };
  }, [timeScopedRows, employees, channelFilter]);

  // 7. Scoped rows (Year + Session + Exact Intake + Channel + Counselor + Referrer + Destination) -> drives 6 Stage KPI buckets
  const scopedRows = useMemo(() => {
    return timeScopedRows.filter((row) => {
      if (channelFilter === 'b2c' && isB2BRow(row)) return false;
      if (channelFilter === 'b2b' && !isB2BRow(row)) return false;
      if (['paid', 'organic', 'whatsapp', 'in_house'].includes(channelFilter)) {
        const cat = categorizeLeadSource(row.source, null, row.channelType);
        if (cat !== channelFilter) return false;
      }
      if (counselorFilter !== 'all') {
        if (counselorFilter === '__unassigned__') {
          if (row.assignedEmployeeId || row.employeeName) return false;
        } else if (row.assignedEmployeeId !== counselorFilter && row.employeeName !== counselorFilter) {
          return false;
        }
      }
      if (referrerFilter !== 'all') {
        const effectiveReferrer = (isB2BRow(row) ? row.referrer || 'Partner Agent' : row.referrer || '').trim();
        if (effectiveReferrer !== referrerFilter) return false;
      }
      if (destinationFilter !== 'all' && row.country !== destinationFilter) return false;
      return true;
    });
  }, [timeScopedRows, channelFilter, counselorFilter, referrerFilter, destinationFilter]);

  // Destination chip counts (within active Year/Intake + Channel + Counselor)
  const destinationCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const row of timeScopedRows) {
      if (channelFilter === 'b2c' && isB2BRow(row)) continue;
      if (channelFilter === 'b2b' && !isB2BRow(row)) continue;
      if (['paid', 'organic', 'whatsapp', 'in_house'].includes(channelFilter)) {
        const cat = categorizeLeadSource(row.source, null, row.channelType);
        if (cat !== channelFilter) continue;
      }
      if (counselorFilter !== 'all') {
        if (counselorFilter === '__unassigned__') {
          if (row.assignedEmployeeId || row.employeeName) continue;
        } else if (row.assignedEmployeeId !== counselorFilter && row.employeeName !== counselorFilter) {
          continue;
        }
      }
      const key = row.country || 'Unknown';
      map.set(key, (map.get(key) || 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [timeScopedRows, channelFilter, counselorFilter]);

  // Stage bucket KPI counts
  const bucketCounts = useMemo(() => {
    const counts = {
      total: scopedRows.length,
      active: 0,
      docs: 0,
      submitted: 0,
      admitted: 0,
      visa: 0,
      flight: 0,
      withdrawn: 0,
      financeReceived: 0,
    };
    for (const r of scopedRows) {
      const b = getStageBucket(r.applicationStage);
      counts[b] += 1;
      if (b !== 'withdrawn') counts.active += 1;
      if (r.financeReceivedTotal) counts.financeReceived += r.financeReceivedTotal;
    }
    return counts;
  }, [scopedRows]);

  // Full filtered & sorted rows for Register Table
  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matched = scopedRows.filter((row) => {
      const bucket = getStageBucket(row.applicationStage);
      if (hideWithdrawn && bucket === 'withdrawn' && bucketFilter !== 'withdrawn') return false;
      if (bucketFilter !== 'all' && bucket !== bucketFilter) return false;
      if (stageFilter !== 'all' && row.applicationStage !== stageFilter) return false;
      if (embassyFilter !== 'all' && (row.embassyStatus || 'Pending') !== embassyFilter) return false;
      if (degreeFilter !== 'all' && (row.degree || '') !== degreeFilter) return false;
      if (q) {
        const hit = [
          row.name,
          row.leadRef,
          row.phone,
          row.email,
          row.passport,
          row.university,
          row.uniList,
          row.program,
          row.country,
          row.assessIntake,
          row.referrer,
          row.employeeName,
          row.nationality,
          ...(Array.isArray(row.missingDocs) ? row.missingDocs : []),
        ].some((val) => val && val.toLowerCase().includes(q));
        if (!hit) return false;
      }
      return true;
    });
    return sortApplicationRows(matched, sortBy);
  }, [
    scopedRows,
    hideWithdrawn,
    bucketFilter,
    stageFilter,
    embassyFilter,
    degreeFilter,
    searchQuery,
    sortBy,
  ]);

  const totalPages = pageSize >= 9999 ? 1 : Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageStartIndex = pageSize >= 9999 ? 0 : (safePage - 1) * pageSize;
  const paginatedRows = useMemo(() => {
    if (pageSize >= 9999) return filteredRows;
    return filteredRows.slice(pageStartIndex, pageStartIndex + pageSize);
  }, [filteredRows, pageSize, pageStartIndex]);

  // Missing Documents Table dataset (derived from current filtered scope)
  const missingDocsSummary = useMemo(() => {
    const base = filteredRows.filter((row) => {
      if ((row.docsMissingCount || 0) <= 0) return false;
      if (!missingIncludeWithdrawn && getStageBucket(row.applicationStage) === 'withdrawn') return false;
      return true;
    });

    const docTypeCounts = new Map<string, number>();
    let totalMissingItems = 0;
    for (const row of base) {
      const list = Array.isArray(row.missingDocs) ? row.missingDocs : [];
      totalMissingItems += list.length;
      for (const docName of list) {
        docTypeCounts.set(docName, (docTypeCounts.get(docName) || 0) + 1);
      }
    }

    const filtered =
      missingDocTypeFilter === 'all'
        ? base
        : base.filter((row) => Array.isArray(row.missingDocs) && row.missingDocs.includes(missingDocTypeFilter));

    const sorted = [...filtered].sort(
      (a, b) =>
        (b.docsMissingCount || 0) - (a.docsMissingCount || 0) ||
        getIntakeSortValue(b.assessIntake) - getIntakeSortValue(a.assessIntake) ||
        Date.parse(b.updatedAt) - Date.parse(a.updatedAt),
    );

    const docTypes = Array.from(docTypeCounts.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

    return {
      rows: sorted,
      totalStudents: base.length,
      totalMissingItems,
      docTypes,
    };
  }, [filteredRows, missingDocTypeFilter, missingIncludeWithdrawn]);

  // Separate Ready to Apply rows (derived from current filtered scope)
  const readyToApplyRows = useMemo(() => {
    return filteredRows
      .filter((row) => row.applicationStage === 'ready')
      .sort(
        (a, b) =>
          getIntakeSortValue(b.assessIntake) - getIntakeSortValue(a.assessIntake) ||
          Date.parse(b.updatedAt) - Date.parse(a.updatedAt),
      );
  }, [filteredRows]);

  // Separate Document Collection Stage rows (ordered by highest completion % first)
  const docStageRows = useMemo(() => {
    return filteredRows
      .filter((row) => row.applicationStage === 'documents')
      .sort((a, b) => {
        const pctA = a.docsTotal > 0 ? a.docsReceived / a.docsTotal : 0;
        const pctB = b.docsTotal > 0 ? b.docsReceived / b.docsTotal : 0;
        return (
          pctB - pctA ||
          (a.docsMissingCount || 0) - (b.docsMissingCount || 0) ||
          getIntakeSortValue(b.assessIntake) - getIntakeSortValue(a.assessIntake) ||
          Date.parse(b.updatedAt) - Date.parse(a.updatedAt)
        );
      });
  }, [filteredRows]);

  const hasActiveFilters =
    yearFilter !== '2027' ||
    sessionFilter !== 'all' ||
    exactIntakeFilter !== 'all' ||
    channelFilter !== 'all' ||
    counselorFilter !== 'all' ||
    referrerFilter !== 'all' ||
    destinationFilter !== 'all' ||
    bucketFilter !== 'all' ||
    stageFilter !== 'all' ||
    embassyFilter !== 'all' ||
    degreeFilter !== 'all' ||
    searchQuery.trim().length > 0 ||
    hideWithdrawn ||
    sortBy !== 'default';

  const resetFilters = () => {
    setYearFilter('2027');
    setSessionFilter('all');
    setExactIntakeFilter('all');
    setChannelFilter('all');
    setCounselorFilter('all');
    setReferrerFilter('all');
    setDestinationFilter('all');
    setBucketFilter('all');
    setStageFilter('all');
    setEmbassyFilter('all');
    setDegreeFilter('all');
    setSearchQuery('');
    setHideWithdrawn(false);
    setSortBy('default');
    setPage(1);
  };

  const toggleColumnSort = (asc: ApplicationSortOption, desc: ApplicationSortOption, defaultToDesc = false) => {
    setSortBy((prev) => {
      if (prev === desc) return asc;
      if (prev === asc) return desc;
      return defaultToDesc ? desc : asc;
    });
    setPage(1);
  };

  const renderSortIcon = (asc: ApplicationSortOption, desc?: ApplicationSortOption) => {
    if (sortBy === asc) return <ArrowUp size={11} className="inline-block text-[#0f3a5c]" />;
    if (desc && sortBy === desc) return <ArrowDown size={11} className="inline-block text-[#0f3a5c]" />;
    return <ArrowUpDown size={11} className="inline-block text-slate-400 opacity-70" />;
  };

  const handleInlinePatch = async (
    rowId: string,
    patch: { applicationStage?: string; embassyStatus?: string; assignedEmployeeId?: string | null; channelType?: string },
    label: string,
  ) => {
    setInlineBusyId(rowId);
    const matchedEmp =
      patch.assignedEmployeeId !== undefined
        ? employees.find((e) => e.id === patch.assignedEmployeeId) || null
        : undefined;

    setData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        rows: prev.rows.map((r) =>
          r.id === rowId
            ? {
                ...r,
                ...patch,
                ...(matchedEmp !== undefined
                  ? {
                      assignedEmployeeId: matchedEmp?.id || null,
                      assignedTo: matchedEmp?.name || null,
                      employeeName: matchedEmp?.name || null,
                    }
                  : {}),
              }
            : r,
        ),
      };
    });

    try {
      const res = await authenticatedFetch(`/api/admin/applications/${rowId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.error || 'Update failed');
      }
      flashNotice('ok', label);
    } catch (err) {
      flashNotice('err', err instanceof Error ? err.message : 'Inline update failed.');
      void loadApplications(true);
    } finally {
      setInlineBusyId(null);
    }
  };

  const handleBulkAction = async (action: 'set_stage' | 'delete') => {
    if (!isAdmin || selectedIds.size === 0) return;
    if (action === 'delete') {
      const ok = window.confirm(
        `Delete ${selectedIds.size} selected application file(s) permanently? Finance ledger entries will remain preserved.`,
      );
      if (!ok) return;
    }
    setBulkBusy(true);
    try {
      const res = await authenticatedFetch('/api/admin/applications/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          ids: Array.from(selectedIds),
          ...(action === 'set_stage' ? { stage: bulkStage } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Bulk operation failed.');
      setSelectedIds(new Set());
      flashNotice(
        'ok',
        action === 'delete'
          ? `Deleted ${json.deleted} application file(s).`
          : `Updated ${json.updated} file(s) to ${getStageDef(bulkStage).label}.`,
      );
      await loadApplications(true);
    } catch (err) {
      flashNotice('err', err instanceof Error ? err.message : 'Bulk action failed.');
    } finally {
      setBulkBusy(false);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'SL',
      'Ref ID',
      'Student Name',
      'File Date',
      'Last Updated',
      'Intended Intake Year',
      'Intended Intake Session',
      'Intended Intake',
      ...(isAdmin ? ['Channel (B2C/B2B)'] : []),
      'Source Channel',
      'Acquisition Source',
      'Counselor',
      ...(isAdmin ? ['Partner / Reference'] : []),
      'Destination',
      'Degree',
      'Major / Program',
      'Primary University',
      'All Universities',
      'Stage',
      'Embassy Status',
      'Hardcopy Status',
      'Passport',
      'Phone',
      'Email',
      'Nationality',
      'Docs Received',
      'Docs Total',
      'Missing Docs Count',
      'Missing Documents',
      'Visa Deadline',
      'Departure Date',
      ...(canAccessFinance ? ['Deposit (BDT)', 'Finance Paid (BDT)'] : []),
      'Drive Link',
      'Notes',
    ];

    const lines = [headers.map(csvEscapeCell).join(',')];
    filteredRows.forEach((r, idx) => {
      const cols = [
        idx + 1,
        r.leadRef || '',
        r.name,
        formatTrackerDate(r.createdAt),
        formatTrackerDate(r.updatedAt),
        extractIntakeYear(r.assessIntake),
        extractIntakeSession(r.assessIntake),
        r.assessIntake || '',
        ...(isAdmin ? [isB2BRow(r) ? 'B2B Partner' : 'B2C Direct'] : []),
        getSourceCategoryDef(categorizeLeadSource(r.source, null, r.channelType)).label,
        r.source || 'In-House',
        r.employeeName || 'Unassigned',
        ...(isAdmin ? [r.referrer || ''] : []),
        r.country,
        r.degree || '',
        r.program || '',
        r.university || '',
        r.uniList || '',
        getStageDef(r.applicationStage).label,
        r.embassyStatus || 'Pending',
        r.hardcopyStatus || 'Pending',
        r.passport || '',
        r.phone,
        r.email,
        r.nationality || '',
        r.docsReceived,
        r.docsTotal,
        r.docsMissingCount || 0,
        (r.missingDocs || []).join('; '),
        r.visaDeadline || '',
        r.departureDate || '',
        ...(canAccessFinance ? [r.deposit || 0, r.financeReceivedTotal || 0] : []),
        r.driveLink || '',
        r.applicationNotes || '',
      ];
      lines.push(cols.map(csvEscapeCell).join(','));
    });

    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `eduexpress-applications-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportMissingDocsCsv = () => {
    const headers = [
      'SL',
      'Ref ID',
      'Student Name',
      'Passport',
      'Phone',
      'File Date',
      'Intended Intake',
      'Destination',
      'Degree',
      'University',
      'Counselor',
      'Stage',
      'Docs Received',
      'Docs Total',
      'Missing Count',
      'Missing Documents',
      'Notes',
      'Drive Link',
    ];

    const lines = [headers.map(csvEscapeCell).join(',')];
    missingDocsSummary.rows.forEach((r, idx) => {
      const cols = [
        idx + 1,
        r.leadRef || '',
        r.name,
        r.passport || '',
        r.phone || '',
        formatTrackerDate(r.createdAt),
        r.assessIntake || '',
        r.country,
        r.degree || '',
        r.university || r.uniList || '',
        r.employeeName || 'Unassigned',
        getStageDef(r.applicationStage).label,
        r.docsReceived,
        r.docsTotal,
        r.docsMissingCount || 0,
        (r.missingDocs || []).join('; '),
        r.applicationNotes || '',
        r.driveLink || '',
      ];
      lines.push(cols.map(csvEscapeCell).join(','));
    });

    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `eduexpress-missing-documents-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportQueueCsv = (queueRows: ApplicationRowDto[], label: string, filenamePrefix: string) => {
    const headers = [
      'SL',
      'Stage',
      'Ref ID',
      'Student Name',
      'Passport',
      'Phone',
      'File Date',
      'Intended Intake',
      'Destination',
      'Degree',
      'University',
      'Program',
      'Counselor',
      'Docs Received',
      'Docs Total',
      'Missing Count',
      'Missing Documents',
      'Notes',
      'Drive Link',
    ];

    const lines = [headers.map(csvEscapeCell).join(',')];
    queueRows.forEach((r, idx) => {
      const cols = [
        idx + 1,
        label,
        r.leadRef || '',
        r.name,
        r.passport || '',
        r.phone || '',
        formatTrackerDate(r.createdAt),
        r.assessIntake || '',
        r.country,
        r.degree || '',
        r.university || r.uniList || '',
        r.program || '',
        r.employeeName || 'Unassigned',
        r.docsReceived,
        r.docsTotal,
        r.docsMissingCount || 0,
        (r.missingDocs || []).join('; '),
        r.applicationNotes || '',
        r.driveLink || '',
      ];
      lines.push(cols.map(csvEscapeCell).join(','));
    });

    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${filenamePrefix}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyPortal = (row: ApplicationRowDto) => {
    if (!row.publicToken) return;
    const url = `${window.location.origin}/track/${row.publicToken}`;
    void navigator.clipboard.writeText(url);
    setCopiedId(row.id);
    setTimeout(() => setCopiedId((cur) => (cur === row.id ? null : cur)), 2000);
  };

  const toggleSelectAllPage = () => {
    const pageIds = paginatedRows.map((r) => r.id);
    const allSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.has(id));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        for (const id of pageIds) next.delete(id);
      } else {
        for (const id of pageIds) next.add(id);
      }
      return next;
    });
  };

  const toggleRowSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  if (authLoading || loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-center">
          <Loader2 className="size-8 animate-spin text-[#0f3a5c]" />
          <p className="text-sm font-semibold text-slate-600">Loading EduExpress Application Tracker...</p>
        </div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center text-rose-900">
        <h2 className="text-lg font-bold">Application Tracker unavailable</h2>
        <p className="mt-2 text-sm">{error}</p>
        <button
          type="button"
          onClick={() => loadApplications()}
          className="mt-4 rounded-xl bg-rose-700 px-4 py-2 text-xs font-bold text-white hover:bg-rose-800"
        >
          Retry
        </button>
      </div>
    );
  }

  const advancedFilterCount = [
    isAdmin ? counselorFilter : 'all',
    isAdmin ? referrerFilter : 'all',
    stageFilter,
    embassyFilter,
    degreeFilter,
  ].filter((v) => v !== 'all').length;

  const b2cPct = channelCounts.total > 0 ? Math.round((channelCounts.b2c / channelCounts.total) * 100) : 0;
  const b2bPct = channelCounts.total > 0 ? 100 - b2cPct : 0;

  return (
    <div className="mx-auto max-w-[1440px] space-y-5 pb-16">
      {/* Print-Only Institutional Header */}
      <div className="hidden border-b border-slate-300 pb-3 print:block">
        <div className="flex items-baseline justify-between">
          <div>
            <h1 className="text-lg font-bold text-slate-900">EduExpress International — Admissions &amp; Visa Register</h1>
            <p className="text-xs text-slate-600">
              Printed {new Date().toISOString().slice(0, 10)} · {filteredRows.length} student file(s)
              {yearFilter !== 'all' ? ` · Year: ${yearFilter}` : ''}
              {sessionFilter !== 'all' ? ` · Intake: ${sessionFilter}` : ''}
              {channelFilter !== 'all' ? ` · Channel: ${channelFilter.toUpperCase()}` : ''}
            </p>
          </div>
          <span className="text-xs font-semibold text-slate-500">eduexpressint.com/admin/applications</span>
        </div>
      </div>

      {/* Executive Institutional Command Bar */}
      <section className="rounded-2xl border border-slate-200/90 bg-white px-5 py-5 shadow-xs print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#0f3a5c]">
              <FolderKanban size={13} className="text-[#0b7a53]" />
              <span>EduExpress International · Dhaka HQ Operations</span>
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold tracking-normal text-emerald-800">
                {isAdmin
                  ? `${allRows.length} Active Files · 2026–2027 Cohorts`
                  : `${allRows.length} My Assigned Files`}
              </span>
            </div>
            <h1 className="font-heading text-2xl font-bold tracking-tight text-[#071c2e] sm:text-[26px]">
              Application &amp; Visa Tracker
            </h1>
            <p className="text-xs text-slate-500">
              {isAdmin ? (
                <>
                  Segmented by <strong>Academic Year</strong>, <strong>Intake Session</strong>,{' '}
                  <strong>Channel (B2C Direct vs B2B Partner)</strong> &amp; <strong>Counselor Desk</strong> — synced with live{' '}
                  <span className="font-mono text-slate-700">/track</span> student portals.
                </>
              ) : (
                <>
                  Your assigned student application files — segmented by <strong>Academic Year</strong>,{' '}
                  <strong>Intake Session</strong> &amp; <strong>Destination</strong>, synced with live{' '}
                  <span className="font-mono text-slate-700">/track</span> student portals.
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setNewModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f3a5c] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#071c2e]"
            >
              <Plus size={15} />
              New Application
            </button>

            <button
              type="button"
              onClick={() => setShowAnalytics((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                showAnalytics
                  ? 'border-[#0f3a5c]/30 bg-[#0f3a5c]/8 text-[#071c2e]'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <BarChart3 size={14} className="text-[#0f3a5c]" />
              {showAnalytics ? 'Hide Insights' : 'Cohort Insights'}
            </button>

            <button
              type="button"
              onClick={() => loadApplications(true)}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
            >
              <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            {/* Clean Export & Print Tools Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setToolsOpen((v) => !v)}
                aria-expanded={toolsOpen}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
              >
                <MoreHorizontal size={14} />
                <span className="hidden sm:inline">Tools</span>
                <ChevronDown size={12} className="text-slate-400" />
              </button>

              {toolsOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setToolsOpen(false)} />
                  <div className="absolute right-0 z-40 mt-1.5 w-48 rounded-xl border border-slate-200 bg-white p-1.5 text-xs shadow-xl">
                    <button
                      type="button"
                      onClick={() => {
                        setToolsOpen(false);
                        handleExportCsv();
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Download size={14} className="text-slate-500" />
                      Export CSV ({filteredRows.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setToolsOpen(false);
                        window.print();
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Printer size={14} className="text-slate-500" />
                      Print Register
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* EXECUTIVE COHORT, CHANNEL & COUNSELOR INTELLIGENCE BOARD */}
      {showAnalytics && (
        <section className={`grid grid-cols-1 gap-4 ${isAdmin ? 'lg:grid-cols-3' : 'lg:grid-cols-2'} print:hidden`}>
          {/* Card 1: Intake & Year Cohort Matrix */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div>
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#071c2e]">
                  Intake &amp; Year Cohorts
                </h2>
                <p className="text-[11px] text-slate-500">Click any semester cohort to isolate roster</p>
              </div>
              <Calendar size={15} className="text-[#0f3a5c]" />
            </div>
            <div className="mt-3 space-y-2">
              {cohortBreakdown.map((c) => {
                if (c.total <= 0) return null;
                const isSelected =
                  exactIntakeFilter === c.term ||
                  (yearFilter === c.year && sessionFilter === c.session && c.session !== 'Other');
                const pct = allRows.length > 0 ? Math.round((c.total / allRows.length) * 100) : 0;
                return (
                  <button
                    key={c.term}
                    type="button"
                    onClick={() => {
                      if (isSelected) {
                        setExactIntakeFilter('all');
                        setYearFilter('all');
                        setSessionFilter('all');
                      } else {
                        setExactIntakeFilter(c.term);
                        setYearFilter(c.year);
                        setSessionFilter(c.session !== 'Other' ? c.session : 'all');
                      }
                      setPage(1);
                    }}
                    className={`w-full rounded-xl border p-2.5 text-left transition ${
                      isSelected
                        ? 'border-[#0f3a5c] bg-[#0f3a5c]/5 ring-1 ring-[#0f3a5c]'
                        : 'border-slate-100 bg-slate-50/70 hover:border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-extrabold ${
                            c.year === '2027'
                              ? 'bg-emerald-100 text-emerald-900'
                              : c.year === '2026'
                                ? 'bg-sky-100 text-[#0f3a5c]'
                                : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {c.year}
                        </span>
                        <span className="font-bold text-slate-900">{c.term}</span>
                      </div>
                      <span className="font-bold tabular-nums text-slate-800">
                        {c.total} <span className="text-[10px] font-normal text-slate-500">({c.active} active)</span>
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className={`h-full rounded-full ${c.year === '2027' ? 'bg-[#0b7a53]' : 'bg-[#0f3a5c]'}`}
                        style={{ width: `${Math.max(6, pct)}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Card 2 & 3 (Admin-only): B2C vs B2B Partner Split + Counselor Desk Caseload */}
          {isAdmin ? (
            <>
          {/* Card 2: B2C Direct vs B2B Partner Network */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div>
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#071c2e]">
                  B2C Direct vs B2B Partner Split
                </h2>
                <p className="text-[11px] text-slate-500">
                  In-house Dhaka desk vs external sub-agent network
                </p>
              </div>
              <Handshake size={15} className="text-[#0b7a53]" />
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setChannelFilter(channelFilter === 'b2c' ? 'all' : 'b2c');
                  setPage(1);
                }}
                className={`rounded-xl border p-3 text-left transition ${
                  channelFilter === 'b2c'
                    ? 'border-[#0b7a53] bg-emerald-50/80 ring-1 ring-[#0b7a53]'
                    : 'border-slate-200 bg-slate-50/60 hover:border-emerald-300'
                }`}
              >
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#0b7a53]">
                  EduExpress Direct (B2C)
                </span>
                <div className="mt-1 flex items-baseline justify-between">
                  <span className="font-heading text-xl font-bold tabular-nums text-slate-900">
                    {channelCounts.b2c}
                  </span>
                  <span className="text-xs font-bold tabular-nums text-[#0b7a53]">{b2cPct}%</span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setChannelFilter(channelFilter === 'b2b' ? 'all' : 'b2b');
                  setPage(1);
                }}
                className={`rounded-xl border p-3 text-left transition ${
                  channelFilter === 'b2b'
                    ? 'border-indigo-600 bg-indigo-50/80 ring-1 ring-indigo-600'
                    : 'border-slate-200 bg-slate-50/60 hover:border-indigo-300'
                }`}
              >
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-700">
                  Partner Agents (B2B)
                </span>
                <div className="mt-1 flex items-baseline justify-between">
                  <span className="font-heading text-xl font-bold tabular-nums text-slate-900">
                    {channelCounts.b2b}
                  </span>
                  <span className="text-xs font-bold tabular-nums text-indigo-700">{b2bPct}%</span>
                </div>
              </button>
            </div>

            {/* Split Bar */}
            <div className="mt-3 flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div className="bg-[#0b7a53] transition-all" style={{ width: `${b2cPct}%` }} />
              <div className="bg-indigo-600 transition-all" style={{ width: `${b2bPct}%` }} />
            </div>

            {/* Top B2B Partners */}
            <div className="mt-3.5">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                Active B2B Partners &amp; Referrers (Click to Filter)
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {channelCounts.topPartners.length === 0 ? (
                  <span className="text-[11px] text-slate-400">No B2B partners in current scope</span>
                ) : (
                  channelCounts.topPartners.map(([partner, count]) => {
                    const active = referrerFilter === partner;
                    return (
                      <button
                        key={partner}
                        type="button"
                        onClick={() => {
                          setReferrerFilter(active ? 'all' : partner);
                          setChannelFilter(active ? 'all' : 'b2b');
                          setPage(1);
                        }}
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                          active
                            ? 'border-indigo-600 bg-indigo-600 text-white'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-300 hover:bg-indigo-50'
                        }`}
                      >
                        {partner} <span className="tabular-nums opacity-75">({count})</span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Card 3: Counselor Desk Workload & Conversion */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div>
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#071c2e]">
                  Counselor Desk Caseload
                </h2>
                <p className="text-[11px] text-slate-500">
                  Click any counselor to inspect their assigned student files
                </p>
              </div>
              <UserCheck size={15} className="text-[#0f3a5c]" />
            </div>

            <div className="mt-3 space-y-2">
              {counselorBreakdown.list.map((c) => {
                const active = counselorFilter === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setCounselorFilter(active ? 'all' : c.id);
                      setPage(1);
                    }}
                    className={`w-full rounded-xl border px-3 py-2 text-left transition ${
                      active
                        ? 'border-[#0f3a5c] bg-[#0f3a5c]/5 ring-1 ring-[#0f3a5c]'
                        : 'border-slate-100 bg-slate-50/70 hover:border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-900">{c.name}</span>
                      <span className="font-bold tabular-nums text-[#0f3a5c]">{c.total} files</span>
                    </div>
                    <div className="mt-1 flex items-center gap-3 text-[10px] font-semibold text-slate-500">
                      <span className="text-emerald-700">{c.active} active</span>
                      <span>·</span>
                      <span className="text-violet-700">{c.submittedOrAdmitted} applied/offer</span>
                      {c.flown > 0 && (
                        <>
                          <span>·</span>
                          <span className="text-[#0b7a53]">{c.flown} flown/ticket</span>
                        </>
                      )}
                    </div>
                  </button>
                );
              })}

              {counselorBreakdown.unassignedTotal > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setCounselorFilter(counselorFilter === '__unassigned__' ? 'all' : '__unassigned__');
                    setPage(1);
                  }}
                  className={`w-full rounded-xl border px-3 py-2 text-left transition ${
                    counselorFilter === '__unassigned__'
                      ? 'border-amber-600 bg-amber-50/80 ring-1 ring-amber-600'
                      : 'border-dashed border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-700">B2B Partner / Unassigned Desk</span>
                    <span className="font-bold tabular-nums text-amber-800">
                      {counselorBreakdown.unassignedTotal} files
                    </span>
                  </div>
                  <p className="mt-0.5 text-[10px] text-slate-500">
                    {counselorBreakdown.unassignedActive} active files — assign a counselor inline in the table below
                  </p>
                </button>
              )}
            </div>
          </div>
            </>
          ) : (
            /* Counselor-only Card 2: Own Destinations Summary */
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <div>
                  <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#071c2e]">
                    My Destination Breakdown
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Click any destination to isolate your assigned students
                  </p>
                </div>
                <Globe2 size={15} className="text-[#0b7a53]" />
              </div>
              <div className="mt-3 space-y-2">
                {destinationCounts.length === 0 ? (
                  <p className="py-4 text-center text-xs text-slate-400">No assigned student files in current cohort</p>
                ) : (
                  destinationCounts.map(([dest, count]) => {
                    const active = destinationFilter === dest;
                    const pct = timeScopedRows.length > 0 ? Math.round((count / timeScopedRows.length) * 100) : 0;
                    return (
                      <button
                        key={dest}
                        type="button"
                        onClick={() => {
                          setDestinationFilter(active ? 'all' : dest);
                          setPage(1);
                        }}
                        className={`w-full rounded-xl border p-2.5 text-left transition ${
                          active
                            ? 'border-[#0b7a53] bg-emerald-50/70 ring-1 ring-[#0b7a53]'
                            : 'border-slate-100 bg-slate-50/70 hover:border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-slate-900">{dest}</span>
                          <span className="font-bold tabular-nums text-[#0b7a53]">
                            {count} files ({pct}%)
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                          <div className="h-full rounded-full bg-[#0b7a53]" style={{ width: `${Math.max(6, pct)}%` }} />
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Toast Notification */}
      {notice && (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-xs font-bold shadow-xs print:hidden ${
            notice.tone === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-rose-200 bg-rose-50 text-rose-900'
          }`}
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 size={14} />
            {notice.text}
          </span>
          <button type="button" onClick={() => setNotice(null)} className="text-[11px] underline">
            Dismiss
          </button>
        </div>
      )}

      {/* 6 Clickable Stage KPI Buckets */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6 print:hidden">
        {[
          {
            key: 'all' as const,
            label: 'Total in Scope',
            value: bucketCounts.total,
            sub: `${bucketCounts.active} active · ${bucketCounts.withdrawn} withdrawn`,
            icon: FileSpreadsheet,
            accent: 'text-[#071c2e]',
            ring: 'border-[#0f3a5c] bg-[#0f3a5c]/5',
          },
          {
            key: 'docs' as const,
            label: 'Docs & Ready',
            value: bucketCounts.docs,
            sub: 'Collection & file prep',
            icon: FolderOpen,
            accent: 'text-blue-700',
            ring: 'border-blue-400 bg-blue-50/70',
          },
          {
            key: 'submitted' as const,
            label: 'Submitted / Review',
            value: bucketCounts.submitted,
            sub: 'Applied, interview, deposit',
            icon: Building2,
            accent: 'text-violet-700',
            ring: 'border-violet-400 bg-violet-50/70',
          },
          {
            key: 'admitted' as const,
            label: 'Admitted & JW202',
            value: bucketCounts.admitted,
            sub: 'Offers & DQ received',
            icon: ShieldCheck,
            accent: 'text-[#0b7a53]',
            ring: 'border-emerald-400 bg-emerald-50/70',
          },
          {
            key: 'visa' as const,
            label: 'Visa Stage',
            value: bucketCounts.visa,
            sub: 'Embassy & stamped',
            icon: Landmark,
            accent: 'text-orange-700',
            ring: 'border-orange-400 bg-orange-50/70',
          },
          {
            key: 'flight' as const,
            label: 'Ticket / Flown',
            value: bucketCounts.flight,
            sub: 'Air ticket & arrived',
            icon: Plane,
            accent: 'text-emerald-800',
            ring: 'border-emerald-500 bg-emerald-50',
          },
        ].map((card) => {
          const Icon = card.icon;
          const active = bucketFilter === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => {
                setBucketFilter(active && card.key !== 'all' ? 'all' : card.key);
                setStageFilter('all');
                setPage(1);
              }}
              className={`rounded-2xl border p-4 text-left transition ${
                active
                  ? `${card.ring} shadow-xs`
                  : 'border-slate-200 bg-white hover:border-slate-300 hover:shadow-xs'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                  {card.label}
                </span>
                <Icon size={15} className={card.accent} />
              </div>
              <div className={`mt-2 font-heading text-2xl font-bold tabular-nums ${card.accent}`}>
                {card.value}
              </div>
              <p className="mt-0.5 truncate text-[11px] text-slate-500">{card.sub}</p>
            </button>
          );
        })}
      </section>

      {/* Unified Search & Filter Toolbar */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs print:hidden">
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-12">
          {/* Search */}
          <div className="relative md:col-span-4">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              aria-label="Search applications"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder={
                isAdmin
                  ? 'Search student, Ref ID, passport, university, partner...'
                  : 'Search student, Ref ID, passport, university...'
              }
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-3 text-xs font-medium text-slate-900 focus:border-[#0f3a5c] focus:bg-white focus:outline-none"
            />
          </div>

          {/* Cohort / Year */}
          <div className="md:col-span-2">
            <select
              aria-label="Filter by cohort year"
              value={yearFilter}
              onChange={(e) => {
                setYearFilter(e.target.value);
                setExactIntakeFilter('all');
                setPage(1);
              }}
              className={`w-full rounded-xl border px-3 py-2 text-xs font-semibold transition focus:border-[#0f3a5c] focus:outline-none ${
                yearFilter === '2027'
                  ? 'border-emerald-300 bg-emerald-50/70 text-emerald-950 font-bold'
                  : yearFilter === '2026'
                    ? 'border-sky-300 bg-sky-50/70 text-[#0f3a5c] font-bold'
                    : 'border-slate-200 bg-white text-slate-700'
              }`}
            >
              <option value="2027">2027 Cohort ({yearBreakdown.find(([y]) => y === '2027')?.[1] || 0})</option>
              <option value="2026">2026 Archive ({yearBreakdown.find(([y]) => y === '2026')?.[1] || 0})</option>
              <option value="all">All Years ({allRows.length})</option>
              {yearBreakdown
                .filter(([y]) => y !== '2027' && y !== '2026' && y !== 'Unscheduled')
                .map(([yr, count]) => (
                  <option key={yr} value={yr}>
                    {yr} ({count})
                  </option>
                ))}
              {yearBreakdown.some(([y]) => y === 'Unscheduled') && (
                <option value="Unscheduled">
                  Unscheduled ({yearBreakdown.find(([y]) => y === 'Unscheduled')?.[1] || 0})
                </option>
              )}
            </select>
          </div>

          {/* Intake Session */}
          <div className="md:col-span-2">
            <select
              aria-label="Filter by intake session"
              value={sessionFilter}
              onChange={(e) => {
                setSessionFilter(e.target.value as 'all' | IntakeSessionKey);
                setExactIntakeFilter('all');
                setPage(1);
              }}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-[#0f3a5c] focus:outline-none"
            >
              <option value="all">All Intakes</option>
              {INTAKE_SESSION_OPTIONS.map((opt) => (
                <option key={opt.key} value={opt.key}>
                  {opt.label} ({sessionCounts[opt.key] || 0})
                </option>
              ))}
            </select>
          </div>

          {/* Destination */}
          <div className="md:col-span-2">
            <select
              aria-label="Filter by destination"
              value={destinationFilter}
              onChange={(e) => {
                setDestinationFilter(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-[#0f3a5c] focus:outline-none"
            >
              <option value="all">All Destinations ({destinationCounts.length})</option>
              {destinationCounts.map(([dest, count]) => (
                <option key={dest} value={dest}>
                  {dest} ({count})
                </option>
              ))}
            </select>
          </div>

          {/* Channel + More Filters Toggle */}
          <div className="flex items-center gap-2 md:col-span-2">
            <select
              aria-label="Filter by channel"
              value={channelFilter}
              onChange={(e) => {
                const nextChannel = e.target.value as ChannelFilter;
                setChannelFilter(nextChannel);
                if (nextChannel !== 'b2b') setReferrerFilter('all');
                setPage(1);
              }}
              className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 focus:border-[#0f3a5c] focus:outline-none"
            >
              {isAdmin ? (
                <>
                  <option value="all">All Channels</option>
                  <optgroup label="Main Channels">
                    <option value="b2c">B2C Direct ({channelCounts.b2c})</option>
                    <option value="b2b">B2B Partner ({channelCounts.b2b})</option>
                  </optgroup>
                  <optgroup label="Acquisition Source">
                    <option value="paid">Paid Ads (Meta / PPC)</option>
                    <option value="organic">Organic Website</option>
                    <option value="whatsapp">WhatsApp Inbound</option>
                    <option value="in_house">Office Walk-in / In-House</option>
                  </optgroup>
                </>
              ) : (
                <>
                  <option value="all">All Sources</option>
                  <option value="paid">Paid Ads (Meta / PPC)</option>
                  <option value="organic">Organic Website</option>
                  <option value="whatsapp">WhatsApp Inbound</option>
                  <option value="in_house">Office Walk-in / In-House</option>
                </>
              )}
            </select>

            <button
              type="button"
              aria-expanded={advancedFiltersOpen}
              onClick={() => setAdvancedFiltersOpen((v) => !v)}
              title="More filters (Stage, Embassy, Degree, Counselor)"
              className={`inline-flex shrink-0 items-center gap-1 rounded-xl border px-2.5 py-2 text-xs font-bold transition ${
                advancedFiltersOpen || advancedFilterCount > 0
                  ? 'border-[#0f3a5c] bg-[#0f3a5c]/8 text-[#071c2e]'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <SlidersHorizontal size={13} />
              {advancedFilterCount > 0 && <span className="tabular-nums">{advancedFilterCount}</span>}
            </button>
          </div>
        </div>

        {/* Collapsible Secondary Filters */}
        {advancedFiltersOpen && (
          <div className="mt-3 grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label className="mb-1 block text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                Exact Stage
              </label>
              <select
                value={stageFilter}
                onChange={(e) => {
                  setStageFilter(e.target.value);
                  setBucketFilter('all');
                  setPage(1);
                }}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 focus:border-[#0f3a5c] focus:outline-none"
              >
                <option value="all">All 17 Milestones</option>
                {APPLICATION_TRACKER_STAGES.map((st) => (
                  <option key={st.key} value={st.key}>{st.label}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                Embassy Status
              </label>
              <select
                value={embassyFilter}
                onChange={(e) => {
                  setEmbassyFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 focus:border-[#0f3a5c] focus:outline-none"
              >
                <option value="all">All Embassy Statuses</option>
                {EMBASSY_STATUSES.map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                Degree Level
              </label>
              <select
                value={degreeFilter}
                onChange={(e) => {
                  setDegreeFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 focus:border-[#0f3a5c] focus:outline-none"
              >
                <option value="all">All Degrees</option>
                {(data?.meta.degrees ?? []).map((deg) => (
                  <option key={deg} value={deg}>{deg}</option>
                ))}
              </select>
            </div>

            {isAdmin && (
              <div>
                <label className="mb-1 block text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                  Counselor Desk
                </label>
                <select
                  value={counselorFilter}
                  onChange={(e) => {
                    setCounselorFilter(e.target.value);
                    setPage(1);
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 focus:border-[#0f3a5c] focus:outline-none"
                >
                  <option value="all">All Counselors ({counselorBreakdown.list.length})</option>
                  {counselorBreakdown.list.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.total})
                    </option>
                  ))}
                  {counselorBreakdown.unassignedTotal > 0 && (
                    <option value="__unassigned__">
                      Unassigned ({counselorBreakdown.unassignedTotal})
                    </option>
                  )}
                </select>
              </div>
            )}

            {isAdmin && (
              <div>
                <label className="mb-1 block text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                  B2B Partner Agent
                </label>
                <select
                  value={referrerFilter}
                  onChange={(e) => {
                    setReferrerFilter(e.target.value);
                    if (e.target.value !== 'all') setChannelFilter('b2b');
                    setPage(1);
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 focus:border-[#0f3a5c] focus:outline-none"
                >
                  <option value="all">All Partners ({channelCounts.topPartners.length})</option>
                  {channelCounts.topPartners.map(([partner, count]) => (
                    <option key={partner} value={partner}>
                      {partner} ({count})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        )}

        {/* Secondary Filter Strip */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-1.5 font-semibold text-slate-600">
              <input
                type="checkbox"
                checked={hideWithdrawn}
                onChange={(e) => {
                  setHideWithdrawn(e.target.checked);
                  setPage(1);
                }}
                className="rounded border-slate-300 text-[#0f3a5c] focus:ring-[#0f3a5c]"
              />
              <EyeOff size={13} className="text-slate-400" />
              Hide Withdrawn ({bucketCounts.withdrawn})
            </label>

            <button
              type="button"
              onClick={() => {
                setBucketFilter(bucketFilter === 'withdrawn' ? 'all' : 'withdrawn');
                setHideWithdrawn(false);
                setPage(1);
              }}
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition ${
                bucketFilter === 'withdrawn'
                  ? 'border-rose-400 bg-rose-50 text-rose-800'
                  : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-rose-50 hover:text-rose-700'
              }`}
            >
              Withdrawn Only ({bucketCounts.withdrawn})
            </button>

            <a
              href="#ready-to-apply-table"
              className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-blue-900 transition hover:bg-blue-100"
            >
              <Send size={11} />
              Ready to Apply ({readyToApplyRows.length})
            </a>

            <a
              href="#doc-stage-table"
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-slate-50 px-2.5 py-0.5 text-[11px] font-bold text-slate-800 transition hover:bg-slate-100"
            >
              <FolderOpen size={12} />
              Doc Stage ({docStageRows.length})
            </a>

            <a
              href="#missing-docs-table"
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition ${
                missingDocsSummary.totalStudents > 0
                  ? 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-800'
              }`}
            >
              <AlertTriangle size={12} />
              Missing Docs Table ({missingDocsSummary.totalStudents})
            </a>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Sort By Control */}
            <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50/70 px-2.5 py-1 text-xs font-semibold text-slate-600">
              <ArrowUpDown size={12} className="shrink-0 text-[#0f3a5c]" />
              <span className="text-[11px] font-bold text-slate-500">Sort by:</span>
              <select
                aria-label="Sort applications by"
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value as ApplicationSortOption);
                  setPage(1);
                }}
                className="bg-transparent pr-1 text-xs font-bold text-slate-900 focus:outline-none"
              >
                {APPLICATION_SORT_OPTIONS.filter((opt) => !opt.financeOnly || canAccessFinance).map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            {canAccessFinance && bucketCounts.financeReceived > 0 && (
              <span className="hidden sm:inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-emerald-900">
                Linked Cash In: {formatBdt(bucketCounts.financeReceived)}
              </span>
            )}
            <span className="font-semibold text-slate-500">
              Showing <strong className="text-slate-900 tabular-nums">{filteredRows.length}</strong> of{' '}
              <span className="tabular-nums">{allRows.length}</span> files
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 font-bold text-rose-700 hover:underline"
              >
                <FilterX size={13} /> Reset All Filters
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Admin Bulk Actions Bar */}
      {isAdmin && selectedIds.size > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#0f3a5c]/30 bg-[#071c2e] px-4 py-3 text-xs text-white shadow-sm print:hidden">
          <div className="flex items-center gap-2 font-bold">
            <Users2 size={15} className="text-emerald-300" />
            <span>{selectedIds.size} application file(s) selected</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={bulkStage}
              onChange={(e) => setBulkStage(e.target.value)}
              className="rounded-lg border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-white focus:outline-none"
            >
              {APPLICATION_TRACKER_STAGES.map((st) => (
                <option key={st.key} value={st.key} className="text-slate-900">
                  {st.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => handleBulkAction('set_stage')}
              className="rounded-lg bg-emerald-600 px-3 py-1.5 font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              Apply Stage
            </button>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => handleBulkAction('delete')}
              className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 font-bold text-white hover:bg-rose-500 disabled:opacity-50"
            >
              <Trash2 size={13} /> Delete
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="rounded-lg px-2 py-1 text-slate-300 hover:text-white"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* APPLICATION REGISTER TABLE & MOBILE ADAPTIVE CARDS */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          {/* Mobile Adaptive Cards (Screens < 768px) */}
          <div className="divide-y divide-slate-100 md:hidden print:hidden">
            {paginatedRows.length === 0 ? (
              <div className="px-4 py-12 text-center text-slate-500">
                <p className="font-bold text-slate-700">No application files match the current filters.</p>
                <p className="mt-1 text-xs">Reset filters or tap + New Application.</p>
              </div>
            ) : (
              paginatedRows.map((row, rowIdx) => {
                const serialNo = pageStartIndex + rowIdx + 1;
                const stageDef = getStageDef(row.applicationStage);
                const badgeCls = STAGE_BADGE_CLASSES[stageDef.tone];
                const docsPct = row.docsTotal > 0 ? Math.round((row.docsReceived / row.docsTotal) * 100) : 0;
                const safeDrive = toSafeExternalUrl(row.driveLink);
                const isBusy = inlineBusyId === row.id;
                const b2b = isB2BRow(row);
                const createdLabel = formatTrackerDate(row.createdAt);
                const missingList = Array.isArray(row.missingDocs) ? row.missingDocs : [];

                return (
                  <div key={`m-${row.id}`} className="space-y-2.5 p-3.5 transition hover:bg-slate-50/60">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded bg-[#0f3a5c] px-1.5 py-0.5 font-mono text-[10px] font-extrabold tabular-nums text-white">
                            #{serialNo}
                          </span>
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-500">
                            {row.leadRef || 'FILE'}
                          </span>
                          <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[11px] font-bold text-emerald-800">
                            {row.country || 'Target'}
                          </span>
                          {b2b && (
                            <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-800">
                              B2B
                            </span>
                          )}
                          {row.source && (() => {
                            const cat = categorizeLeadSource(row.source, null, row.channelType);
                            const def = getSourceCategoryDef(cat);
                            return (
                              <span className={`rounded border px-1.5 py-0.5 text-[9px] font-bold uppercase ${def.badgeClass}`}>
                                {def.shortLabel}
                              </span>
                            );
                          })()}
                        </div>
                        <h4 className="mt-1 text-sm font-bold text-slate-900">{row.name}</h4>
                        {row.phone && row.phone !== '—' && (
                          <a href={`tel:${row.phone}`} className="text-xs text-slate-600 hover:text-[#0f3a5c]">
                            {row.phone}
                          </a>
                        )}
                      </div>
                      <span className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold ${badgeCls}`}>
                        {stageDef.label}
                      </span>
                    </div>

                    <div className="space-y-1 rounded-xl border border-slate-100 bg-slate-50/70 p-2 text-xs">
                      <p className="truncate font-semibold text-slate-800">
                        {row.university || row.uniList || 'University to confirm'}
                      </p>
                      <p className="truncate text-[11px] text-slate-600">
                        {row.program || 'Degree track'} · Intended: <strong>{row.assessIntake || 'TBD'}</strong>
                      </p>
                      <p className="border-l-2 border-slate-300 pl-2 font-mono text-[10px] text-slate-500">
                        File Date: {createdLabel}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-3 text-xs">
                      <div className="flex-1">
                        <div className="mb-0.5 flex items-center justify-between text-[10px] text-slate-500">
                          <span>Docs: {row.docsReceived}/{row.docsTotal}</span>
                          <span>{docsPct}%</span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                          <div
                            className={`h-full rounded-full ${docsPct >= 100 ? 'bg-[#0b7a53]' : docsPct >= 50 ? 'bg-blue-600' : 'bg-amber-500'}`}
                            style={{ width: `${docsPct}%` }}
                          />
                        </div>
                        {missingList.length > 0 && (
                          <button
                            type="button"
                            onClick={() => openDossier(row.id, 'documents')}
                            className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-amber-800 hover:underline"
                          >
                            <AlertTriangle size={10} />
                            {missingList.length} missing: {missingList.slice(0, 2).join(', ')}
                            {missingList.length > 2 ? ` +${missingList.length - 2}` : ''}
                          </button>
                        )}
                      </div>

                      <div className="shrink-0">
                        <select
                          value={row.embassyStatus || 'Pending'}
                          disabled={isBusy}
                          onChange={(e) =>
                            handleInlinePatch(
                              row.id,
                              { embassyStatus: e.target.value },
                              `${row.name} embassy status: ${e.target.value}`,
                            )
                          }
                          className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700"
                        >
                          {EMBASSY_STATUSES.map((st) => (
                            <option key={st} value={st}>{st}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-1">
                      <div className="flex items-center gap-1.5">
                        {safeDrive && (
                          <a
                            href={safeDrive}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-bold text-emerald-700"
                          >
                            Drive ↗
                          </a>
                        )}
                        {row.publicToken && (
                          <button
                            type="button"
                            onClick={() => handleCopyPortal(row)}
                            className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
                          >
                            {copiedId === row.id ? 'Copied!' : 'Portal ↗'}
                          </button>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => openDossier(row.id, 'overview')}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#0f3a5c] px-3 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-[#12436b]"
                      >
                        Open Dossier <ArrowRight size={11} />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Desktop & Tablet Table (Screens >= 768px) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full min-w-[1220px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/90 text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                  {isAdmin && (
                    <th className="w-9 px-3 py-3 print:hidden">
                      <input
                        type="checkbox"
                        checked={
                          paginatedRows.length > 0 &&
                          paginatedRows.every((r) => selectedIds.has(r.id))
                        }
                        onChange={toggleSelectAllPage}
                        aria-label="Select all on page"
                        className="rounded border-slate-300 text-[#0f3a5c]"
                      />
                    </th>
                  )}
                  <th className="w-12 px-2.5 py-3 text-center">SL</th>
                  <th className="px-3 py-3">
                    <button
                      type="button"
                      onClick={() => toggleColumnSort('name_asc', 'name_desc')}
                      className="inline-flex items-center gap-1 uppercase tracking-wider hover:text-slate-900"
                    >
                      Ref / Student &amp; Passport {renderSortIcon('name_asc', 'name_desc')}
                    </button>
                  </th>
                  <th className="px-3 py-3">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleColumnSort('created_asc', 'created_desc', true)}
                        className="inline-flex items-center gap-1 uppercase tracking-wider hover:text-slate-900"
                        title="Sort by File Date"
                      >
                        Date {renderSortIcon('created_asc', 'created_desc')}
                      </button>
                      <span className="text-slate-300">/</span>
                      <button
                        type="button"
                        onClick={() => toggleColumnSort('intake_asc', 'intake_desc', true)}
                        className="inline-flex items-center gap-1 uppercase tracking-wider hover:text-slate-900"
                        title="Sort by Intended Intake"
                      >
                        Intended {renderSortIcon('intake_asc', 'intake_desc')}
                      </button>
                    </div>
                  </th>
                  <th className="px-3 py-3">
                    <button
                      type="button"
                      onClick={() => {
                        setSortBy((prev) => (prev === 'university_asc' ? 'default' : 'university_asc'));
                        setPage(1);
                      }}
                      className="inline-flex items-center gap-1 uppercase tracking-wider hover:text-slate-900"
                    >
                      University &amp; Program {renderSortIcon('university_asc')}
                    </button>
                  </th>
                  <th className="px-3 py-3">
                    <button
                      type="button"
                      onClick={() => {
                        setSortBy((prev) => (prev === 'counselor_asc' ? 'default' : 'counselor_asc'));
                        setPage(1);
                      }}
                      className="inline-flex items-center gap-1 uppercase tracking-wider hover:text-slate-900"
                    >
                      {isAdmin ? 'Channel & Counselor' : 'Source & Desk'} {renderSortIcon('counselor_asc')}
                    </button>
                  </th>
                  <th className="px-3 py-3">
                    <button
                      type="button"
                      onClick={() => toggleColumnSort('stage_asc', 'stage_desc', true)}
                      className="inline-flex items-center gap-1 uppercase tracking-wider hover:text-slate-900"
                    >
                      Stage {renderSortIcon('stage_asc', 'stage_desc')}
                    </button>
                  </th>
                  <th className="px-3 py-3">Embassy / Visa</th>
                  <th className="px-3 py-3">
                    <button
                      type="button"
                      onClick={() => toggleColumnSort('docs_asc', 'docs_desc', true)}
                      className="inline-flex items-center gap-1 uppercase tracking-wider hover:text-slate-900"
                    >
                      Docs {renderSortIcon('docs_asc', 'docs_desc')}
                    </button>
                  </th>
                  {canAccessFinance && (
                    <th className="px-3 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => toggleColumnSort('paid_asc', 'paid_desc', true)}
                        className="inline-flex items-center justify-end gap-1 uppercase tracking-wider hover:text-slate-900"
                      >
                        Paid (৳) {renderSortIcon('paid_asc', 'paid_desc')}
                      </button>
                    </th>
                  )}
                  <th className="px-3 py-3 text-right print:hidden">Dossier</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedRows.length === 0 ? (
                  <tr>
                    <td colSpan={9 + (isAdmin ? 1 : 0) + (canAccessFinance ? 1 : 0)} className="px-6 py-14 text-center text-slate-500">
                      <p className="font-bold text-slate-700">No application files match the current filters.</p>
                      <p className="mt-1 text-xs">
                        Reset filters or click <strong>+ New Application</strong> to open a student file.
                      </p>
                    </td>
                  </tr>
                ) : (
                  paginatedRows.map((row, rowIdx) => {
                    const serialNo = pageStartIndex + rowIdx + 1;
                    const stageDef = getStageDef(row.applicationStage);
                    const badgeCls = STAGE_BADGE_CLASSES[stageDef.tone];
                    const docsPct = row.docsTotal > 0 ? Math.round((row.docsReceived / row.docsTotal) * 100) : 0;
                    const safeDrive = toSafeExternalUrl(row.driveLink);
                    const isBusy = inlineBusyId === row.id;
                    const rowYear = extractIntakeYear(row.assessIntake);
                    const rowSession = extractIntakeSession(row.assessIntake);
                    const b2b = isB2BRow(row);
                    const createdLabel = formatTrackerDate(row.createdAt);
                    const updatedLabel = formatTrackerDate(row.updatedAt);
                    const missingList = Array.isArray(row.missingDocs) ? row.missingDocs : [];

                    return (
                      <tr
                        key={row.id}
                        className="group transition hover:bg-slate-50/80"
                      >
                        {isAdmin && (
                          <td className="px-3 py-3 align-top print:hidden">
                            <input
                              type="checkbox"
                              checked={selectedIds.has(row.id)}
                              onChange={() => toggleRowSelect(row.id)}
                              aria-label={`Select ${row.name}`}
                              className="mt-0.5 rounded border-slate-300 text-[#0f3a5c]"
                            />
                          </td>
                        )}

                        {/* Separate Serial Number */}
                        <td className="w-12 px-2.5 py-3 text-center align-top">
                          <span className="inline-flex min-w-[26px] items-center justify-center rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-extrabold tabular-nums text-slate-700">
                            {serialNo}
                          </span>
                        </td>

                        {/* Ref / Student & Passport */}
                        <td className="px-3 py-3 align-top">
                          <button
                            type="button"
                            onClick={() => openDossier(row.id, 'overview')}
                            className="text-left"
                          >
                            <div className="flex flex-wrap items-center gap-1.5">
                              {row.leadRef && (
                                <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#0f3a5c]">
                                  {row.leadRef}
                                </span>
                              )}
                              {row.passport && (
                                <span className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700">
                                  PP: {row.passport}
                                </span>
                              )}
                            </div>
                            <div className="mt-1 font-bold text-slate-900 group-hover:text-[#0f3a5c] group-hover:underline">
                              {row.name}
                            </div>
                            {row.phone && row.phone !== '—' && (
                              <div className="mt-0.5 text-[11px] text-slate-500">{row.phone}</div>
                            )}
                          </button>
                        </td>

                        {/* Date & Intended Intake + Corridor */}
                        <td className="px-3 py-3 align-top">
                          <div className="flex flex-wrap items-center gap-1">
                            <span
                              className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-extrabold ${
                                rowYear === '2027'
                                  ? 'bg-emerald-100 text-emerald-900'
                                  : rowYear === '2026'
                                    ? 'bg-sky-100 text-[#0f3a5c]'
                                    : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {rowYear}
                            </span>
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-800">
                              {rowSession !== 'Other' ? rowSession : row.assessIntake || 'TBD'}
                            </span>
                          </div>
                          <div className="mt-1.5 space-y-0.5 border-l-2 border-slate-200 pl-2 font-mono text-[10px] text-slate-500">
                            <div className="whitespace-nowrap">
                              <span className="font-sans font-semibold text-slate-400">File:</span>{' '}
                              <span className="font-semibold text-slate-700">{createdLabel}</span>
                            </div>
                            {updatedLabel !== createdLabel && (
                              <div className="whitespace-nowrap">
                                <span className="font-sans font-semibold text-slate-400">Upd:</span>{' '}
                                <span>{updatedLabel}</span>
                              </div>
                            )}
                            {row.departureDate && (
                              <div className="whitespace-nowrap text-emerald-700">
                                <span className="font-sans font-semibold">Fly:</span> {formatTrackerDate(row.departureDate)}
                              </div>
                            )}
                          </div>
                          <div className="mt-1.5 flex items-center gap-1.5">
                            <span className="font-bold text-slate-900">{row.country}</span>
                            {row.degree && (
                              <span className="text-[11px] font-medium text-slate-500">· {row.degree}</span>
                            )}
                          </div>
                        </td>

                        {/* University & Program */}
                        <td className="max-w-[230px] px-3 py-3 align-top">
                          <div className="truncate font-semibold text-slate-800" title={row.university || row.uniList || ''}>
                            {row.university || row.uniList || <span className="text-slate-400">University TBD</span>}
                          </div>
                          {row.program && (
                            <div className="mt-0.5 truncate text-[11px] text-slate-500" title={row.program}>
                              {row.program}
                            </div>
                          )}
                          {row.applicationNotes && (
                            <div
                              className="mt-0.5 truncate text-[10px] text-slate-400"
                              title={row.applicationNotes}
                            >
                              {row.applicationNotes}
                            </div>
                          )}
                        </td>

                        {/* Channel (B2C / B2B) & Inline Counselor Assignment */}
                        <td className="px-3 py-3 align-top">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-extrabold uppercase ${
                                b2b
                                  ? 'border border-indigo-200 bg-indigo-50 text-indigo-800'
                                  : 'border border-emerald-200 bg-emerald-50 text-[#0b7a53]'
                              }`}
                            >
                              {b2b ? (
                                <>
                                  <Handshake size={10} />
                                  <span>{row.referrer ? `B2B · ${row.referrer}` : 'B2B Partner'}</span>
                                </>
                              ) : (
                                <>
                                  <UserCheck size={10} />
                                  <span>EduExpress Direct</span>
                                </>
                              )}
                            </span>
                            {row.source && (() => {
                              const cat = categorizeLeadSource(row.source, null, row.channelType);
                              const def = getSourceCategoryDef(cat);
                              return (
                                <span
                                  className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${def.badgeClass}`}
                                  title={`Acquisition: ${row.source}`}
                                >
                                  <span className="size-1.5 rounded-full" style={{ backgroundColor: def.dotColor }} />
                                  {def.shortLabel}
                                </span>
                              );
                            })()}
                          </div>
                          <div className="mt-1.5">
                            {isAdmin ? (
                              <select
                                disabled={isBusy}
                                value={row.assignedEmployeeId || ''}
                                onChange={(e) =>
                                  handleInlinePatch(
                                    row.id,
                                    { assignedEmployeeId: e.target.value || null },
                                    `${row.name} counselor updated`,
                                  )
                                }
                                className="w-full max-w-[155px] rounded-lg border border-slate-200 bg-slate-50/80 px-2 py-1 text-[11px] font-semibold text-slate-800 focus:border-[#0f3a5c] focus:bg-white focus:outline-none"
                              >
                                <option value="">Unassigned Desk</option>
                                {employees.map((emp) => (
                                  <option key={emp.id} value={emp.id}>
                                    {emp.name}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <span className="text-[11px] font-semibold text-slate-800">
                                {row.employeeName || 'Unassigned'}
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Inline Stage Dropdown */}
                        <td className="px-3 py-3 align-top">
                          <select
                            disabled={isBusy}
                            value={stageDef.key}
                            onChange={(e) =>
                              handleInlinePatch(
                                row.id,
                                { applicationStage: e.target.value },
                                `${row.name} moved to ${getStageDef(e.target.value).label}`,
                              )
                            }
                            className={`w-full max-w-[165px] rounded-lg border px-2 py-1 text-[11px] font-bold focus:outline-none print:border-0 print:bg-transparent ${badgeCls}`}
                          >
                            {APPLICATION_TRACKER_STAGES.map((st) => (
                              <option key={st.key} value={st.key} className="bg-white text-slate-900">
                                {st.shortLabel}
                              </option>
                            ))}
                          </select>
                        </td>

                        {/* Inline Embassy Dropdown */}
                        <td className="px-3 py-3 align-top">
                          <select
                            disabled={isBusy}
                            value={row.embassyStatus || 'Pending'}
                            onChange={(e) =>
                              handleInlinePatch(
                                row.id,
                                { embassyStatus: e.target.value },
                                `${row.name} embassy status: ${e.target.value}`,
                              )
                            }
                            className={`rounded-lg border px-2 py-1 text-[11px] font-bold focus:outline-none ${
                              row.embassyStatus === 'Done'
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                : row.embassyStatus === 'Submitted' || row.embassyStatus === 'Processing'
                                  ? 'border-blue-200 bg-blue-50 text-blue-800'
                                  : row.embassyStatus === 'Rejected'
                                    ? 'border-rose-200 bg-rose-50 text-rose-800'
                                    : 'border-slate-200 bg-white text-slate-600'
                            }`}
                          >
                            {EMBASSY_STATUSES.map((st) => (
                              <option key={st} value={st}>{st}</option>
                            ))}
                          </select>
                          {row.visaDeadline && (
                            <div className="mt-1 font-mono text-[10px] text-slate-500">
                              Visa: {row.visaDeadline}
                            </div>
                          )}
                        </td>

                        {/* Docs Ratio & Missing Count */}
                        <td className="px-3 py-3 align-top">
                          <div className="w-24">
                            <div className="flex items-center justify-between text-[11px] font-bold tabular-nums text-slate-700">
                              <span>
                                {row.docsReceived}/{row.docsTotal}
                              </span>
                              <span className="text-[10px] text-slate-400">{docsPct}%</span>
                            </div>
                            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                              <div
                                className={`h-full rounded-full ${
                                  docsPct >= 100 ? 'bg-[#0b7a53]' : docsPct >= 50 ? 'bg-blue-600' : 'bg-amber-500'
                                }`}
                                style={{ width: `${docsPct}%` }}
                              />
                            </div>
                            {missingList.length > 0 ? (
                              <button
                                type="button"
                                onClick={() => openDossier(row.id, 'documents')}
                                title={`Missing: ${missingList.join(', ')}`}
                                className="mt-1 inline-flex items-center gap-1 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 hover:bg-amber-100"
                              >
                                <AlertTriangle size={9} />
                                {missingList.length} missing
                              </button>
                            ) : row.docsTotal > 0 ? (
                              <span className="mt-1 inline-flex items-center gap-0.5 text-[10px] font-bold text-emerald-700">
                                <Check size={10} /> Complete
                              </span>
                            ) : null}
                          </div>
                        </td>

                        {/* Finance-Admin-Only Column */}
                        {canAccessFinance && (
                          <td className="px-3 py-3 text-right align-top tabular-nums">
                            {row.financeReceivedTotal && row.financeReceivedTotal > 0 ? (
                              <div className="font-bold text-[#0b7a53]">
                                {formatBdt(row.financeReceivedTotal)}
                              </div>
                            ) : Number(row.paidAmount || 0) > 0 ? (
                              <div className="font-bold text-[#0b7a53]">
                                {formatBdt(Number(row.paidAmount))}
                              </div>
                            ) : Number(row.deposit || 0) > 0 ? (
                              <div className="font-semibold text-slate-700">
                                {formatBdt(Number(row.deposit))}
                                <span className="block text-[10px] font-normal text-slate-400">Deposit</span>
                              </div>
                            ) : (
                              <span className="text-slate-300">—</span>
                            )}
                            {Number(row.serviceFee || 0) > 0 && (
                              <div className="mt-0.5 text-[10px] text-slate-500">
                                Fee: {formatBdt(Number(row.serviceFee))}
                              </div>
                            )}
                          </td>
                        )}

                        {/* Row Quick Actions */}
                        <td className="px-3 py-3 text-right align-top print:hidden">
                          <div className="inline-flex items-center justify-end gap-1">
                            {safeDrive && (
                              <a
                                href={safeDrive}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-1.5 text-emerald-700 hover:bg-emerald-100"
                                title="Open Google Drive Student Folder"
                              >
                                <ExternalLink size={13} />
                              </a>
                            )}
                            {row.publicToken && (
                              <button
                                type="button"
                                onClick={() => handleCopyPortal(row)}
                                className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100"
                                title="Copy student live /track/ portal link"
                              >
                                {copiedId === row.id ? (
                                  <Check size={13} className="text-emerald-600" />
                                ) : (
                                  <Copy size={13} />
                                )}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openDossier(row.id, 'overview')}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#0f3a5c]/10 px-2.5 py-1.5 text-[11px] font-bold text-[#071c2e] transition hover:bg-[#0f3a5c] hover:text-white"
                            >
                              Open <ArrowRight size={11} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/70 px-4 py-3 text-xs print:hidden">
            <div className="flex items-center gap-2 text-slate-600">
              <span>Rows per page:</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                className="rounded-lg border border-slate-200 bg-white px-2 py-1 font-bold text-slate-800 focus:outline-none"
              >
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
                <option value={9999}>All</option>
              </select>
            </div>
            <div className="flex items-center gap-2">
              <span className="tabular-nums text-slate-600">
                Page <strong>{safePage}</strong> of <strong>{totalPages}</strong>
              </span>
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
              >
                <ChevronLeft size={14} />
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
      </section>

      {/* SUBSECTION 1: READY TO APPLY */}
      <section
        id="ready-to-apply-table"
        className="overflow-hidden rounded-2xl border border-blue-200/90 bg-white shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-blue-100 bg-blue-50/50 px-5 py-4">
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <Send size={15} className="text-blue-700" />
              <h2 className="font-heading text-base font-bold text-[#071c2e]">
                Ready to Apply
              </h2>
              <span className="rounded-full border border-blue-300 bg-blue-100/80 px-2 py-0.5 text-[11px] font-extrabold tabular-nums text-blue-900">
                {readyToApplyRows.length} Student{readyToApplyRows.length === 1 ? '' : 's'}
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Complete student files cleared for university portal submission — click <strong>Mark Submitted</strong> once lodged.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={() => handleExportQueueCsv(readyToApplyRows, 'Ready to Apply', 'eduexpress-ready-to-apply')}
              disabled={readyToApplyRows.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-white px-3 py-1.5 text-xs font-bold text-blue-900 transition hover:bg-blue-50 disabled:opacity-50"
            >
              <Download size={13} />
              Export Ready CSV
            </button>
          </div>
        </div>

        {readyToApplyRows.length === 0 ? (
          <div className="px-6 py-8 text-center">
            <CheckCircle2 size={22} className="mx-auto text-emerald-600" />
            <p className="mt-2 text-sm font-bold text-slate-800">No files currently waiting in Ready to Apply.</p>
            <p className="mt-0.5 text-xs text-slate-500">
              Promote completed files from the Document Collection Stage below when ready for portal submission.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Ready to Apply Cards */}
            <div className="divide-y divide-slate-100 md:hidden print:hidden">
              {readyToApplyRows.map((row, idx) => {
                const isBusy = inlineBusyId === row.id;
                const docsPct = row.docsTotal > 0 ? Math.round((row.docsReceived / row.docsTotal) * 100) : 0;
                const safeDrive = toSafeExternalUrl(row.driveLink);

                return (
                  <div key={`rta-m-${row.id}`} className="space-y-2 border-l-4 border-l-blue-600 bg-blue-50/15 p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded bg-blue-700 px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-white">
                            #{idx + 1}
                          </span>
                          {row.leadRef && (
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#0f3a5c]">
                              {row.leadRef}
                            </span>
                          )}
                        </div>
                        <h4 className="mt-1 text-sm font-bold text-slate-900">{row.name}</h4>
                        <p className="text-[11px] text-slate-500">
                          {row.country} · {row.assessIntake || 'TBD'} · File: {formatTrackerDate(row.createdAt)}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-800">
                        {row.docsReceived}/{row.docsTotal} ({docsPct}%)
                      </span>
                    </div>

                    <div className="text-xs text-slate-700">
                      <span className="font-semibold">{row.university || row.uniList || 'University TBD'}</span>
                      {row.program ? <span className="text-slate-500"> · {row.program}</span> : null}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex items-center gap-1.5">
                        {safeDrive && (
                          <a
                            href={safeDrive}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-bold text-emerald-700"
                          >
                            Drive ↗
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => openDossier(row.id, 'overview')}
                          className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-bold text-slate-700"
                        >
                          Dossier
                        </button>
                      </div>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          handleInlinePatch(
                            row.id,
                            { applicationStage: 'submitted' },
                            `${row.name} marked as Application Submitted`,
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-blue-700 px-2.5 py-1 text-[11px] font-bold text-white disabled:opacity-50"
                      >
                        Mark Submitted <ArrowRight size={11} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Ready to Apply Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full min-w-[1020px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-blue-100 bg-slate-50/90 text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                    <th className="w-12 px-2.5 py-3 text-center">SL</th>
                    <th className="px-3 py-3">Ref / Student &amp; Passport</th>
                    <th className="px-3 py-3">Date &amp; Intended</th>
                    <th className="px-3 py-3">Target University &amp; Program</th>
                    <th className="px-3 py-3">Counselor</th>
                    <th className="px-3 py-3">Docs Status</th>
                    <th className="px-3 py-3 text-right print:hidden">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {readyToApplyRows.map((row, idx) => {
                    const isBusy = inlineBusyId === row.id;
                    const docsPct = row.docsTotal > 0 ? Math.round((row.docsReceived / row.docsTotal) * 100) : 0;
                    const safeDrive = toSafeExternalUrl(row.driveLink);
                    const b2b = isB2BRow(row);

                    return (
                      <tr key={`rta-${row.id}`} className="bg-blue-50/15 transition hover:bg-blue-50/45">
                        <td className="w-12 px-2.5 py-3 text-center align-top">
                          <span className="inline-flex min-w-[26px] items-center justify-center rounded-md bg-blue-100 px-1.5 py-0.5 font-mono text-[11px] font-extrabold tabular-nums text-blue-900">
                            {idx + 1}
                          </span>
                        </td>

                        <td className="px-3 py-3 align-top">
                          <button
                            type="button"
                            onClick={() => openDossier(row.id, 'overview')}
                            className="text-left"
                          >
                            <div className="flex flex-wrap items-center gap-1.5">
                              {row.leadRef && (
                                <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#0f3a5c]">
                                  {row.leadRef}
                                </span>
                              )}
                              {row.passport && (
                                <span className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                                  PP: {row.passport}
                                </span>
                              )}
                            </div>
                            <div className="mt-1 font-bold text-slate-900 hover:text-[#0f3a5c] hover:underline">
                              {row.name}
                            </div>
                            {row.phone && row.phone !== '—' && (
                              <div className="mt-0.5 text-[11px] text-slate-500">{row.phone}</div>
                            )}
                          </button>
                        </td>

                        <td className="px-3 py-3 align-top">
                          <div className="font-bold text-slate-900">{row.assessIntake || 'TBD'}</div>
                          <div className="mt-1 border-l-2 border-slate-200 pl-2 font-mono text-[10px] text-slate-500">
                            File: <span className="font-semibold text-slate-700">{formatTrackerDate(row.createdAt)}</span>
                          </div>
                          <div className="mt-1 text-[11px] font-semibold text-slate-600">
                            {row.country}
                            {row.degree ? ` · ${row.degree}` : ''}
                          </div>
                        </td>

                        <td className="max-w-[260px] px-3 py-3 align-top">
                          <div className="truncate font-semibold text-slate-800" title={row.university || row.uniList || ''}>
                            {row.university || row.uniList || <span className="text-slate-400">University TBD</span>}
                          </div>
                          {row.program && (
                            <div className="mt-0.5 truncate text-[11px] text-slate-500" title={row.program}>
                              {row.program}
                            </div>
                          )}
                          {row.applicationNotes && (
                            <div className="mt-0.5 truncate text-[10px] text-slate-400" title={row.applicationNotes}>
                              {row.applicationNotes}
                            </div>
                          )}
                        </td>

                        <td className="px-3 py-3 align-top">
                          <div className="font-semibold text-slate-800">{row.employeeName || 'Unassigned'}</div>
                          {b2b && (
                            <span className="mt-1 inline-flex items-center gap-1 rounded border border-indigo-200 bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-800">
                              <Handshake size={9} /> {row.referrer || 'B2B Partner'}
                            </span>
                          )}
                        </td>

                        <td className="px-3 py-3 align-top">
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800">
                            <Check size={10} /> All Docs Ready
                          </span>
                          <div className="mt-1 font-mono text-[10px] font-semibold tabular-nums text-slate-500">
                            {row.docsReceived}/{row.docsTotal} ({docsPct}%)
                          </div>
                        </td>

                        <td className="px-3 py-3 text-right align-top print:hidden">
                          <div className="inline-flex items-center justify-end gap-1">
                            {safeDrive && (
                              <a
                                href={safeDrive}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-1.5 text-emerald-700 hover:bg-emerald-100"
                                title="Open Google Drive Student Folder"
                              >
                                <ExternalLink size={13} />
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => openDossier(row.id, 'overview')}
                              className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
                            >
                              Open
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                handleInlinePatch(
                                  row.id,
                                  { applicationStage: 'submitted' },
                                  `${row.name} marked as Application Submitted`,
                                )
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-blue-700 px-2.5 py-1.5 text-[11px] font-bold text-white transition hover:bg-blue-800 disabled:opacity-50"
                              title="Advance student to Application Submitted"
                            >
                              Mark Submitted <ArrowRight size={11} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* SUBSECTION 2: DOCUMENT COLLECTION STAGE */}
      <section
        id="doc-stage-table"
        className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/80 px-5 py-4">
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <FolderOpen size={15} className="text-[#0f3a5c]" />
              <h2 className="font-heading text-base font-bold text-[#071c2e]">
                Document Collection Stage
              </h2>
              <span className="rounded-full border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-extrabold tabular-nums text-slate-800">
                {docStageRows.length} Student{docStageRows.length === 1 ? '' : 's'}
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Active files currently collecting documents — ordered by highest completion % so files closest to Ready to Apply sit at the top.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={() => handleExportQueueCsv(docStageRows, 'Document Collection', 'eduexpress-doc-stage')}
              disabled={docStageRows.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
            >
              <Download size={13} />
              Export Doc Stage CSV
            </button>
          </div>
        </div>

        {docStageRows.length === 0 ? (
          <div className="px-6 py-8 text-center">
            <CheckCircle2 size={22} className="mx-auto text-emerald-600" />
            <p className="mt-2 text-sm font-bold text-slate-800">No files currently in Document Collection.</p>
            <p className="mt-0.5 text-xs text-slate-500">
              All matching student files have completed document collection.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Doc Stage Cards */}
            <div className="divide-y divide-slate-100 md:hidden print:hidden">
              {docStageRows.map((row, idx) => {
                const isBusy = inlineBusyId === row.id;
                const docsPct = row.docsTotal > 0 ? Math.round((row.docsReceived / row.docsTotal) * 100) : 0;
                const missingCount = row.docsMissingCount || 0;
                const safeDrive = toSafeExternalUrl(row.driveLink);

                return (
                  <div key={`doc-m-${row.id}`} className="space-y-2 p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded bg-slate-700 px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-white">
                            #{idx + 1}
                          </span>
                          {row.leadRef && (
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#0f3a5c]">
                              {row.leadRef}
                            </span>
                          )}
                        </div>
                        <h4 className="mt-1 text-sm font-bold text-slate-900">{row.name}</h4>
                        <p className="text-[11px] text-slate-500">
                          {row.country} · {row.assessIntake || 'TBD'} · File: {formatTrackerDate(row.createdAt)}
                        </p>
                      </div>
                      <span className="shrink-0 font-mono text-[11px] font-bold tabular-nums text-slate-700">
                        {row.docsReceived}/{row.docsTotal} ({docsPct}%)
                      </span>
                    </div>

                    <div className="text-xs text-slate-700">
                      <span className="font-semibold">{row.university || row.uniList || 'University TBD'}</span>
                      {row.program ? <span className="text-slate-500"> · {row.program}</span> : null}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex items-center gap-1.5">
                        {safeDrive && (
                          <a
                            href={safeDrive}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-bold text-emerald-700"
                          >
                            Drive ↗
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => openDossier(row.id, 'documents')}
                          className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-bold text-slate-700"
                        >
                          {missingCount > 0 ? `Docs (${missingCount} left)` : 'Docs'}
                        </button>
                      </div>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          handleInlinePatch(
                            row.id,
                            { applicationStage: 'ready' },
                            `${row.name} moved to Ready to Apply`,
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-bold text-white disabled:opacity-50"
                      >
                        <Check size={11} /> Mark Ready
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Doc Stage Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full min-w-[1020px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/90 text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                    <th className="w-12 px-2.5 py-3 text-center">SL</th>
                    <th className="px-3 py-3">Ref / Student &amp; Passport</th>
                    <th className="px-3 py-3">Date &amp; Intended</th>
                    <th className="px-3 py-3">Target University &amp; Program</th>
                    <th className="px-3 py-3">Counselor</th>
                    <th className="px-3 py-3">Document Progress</th>
                    <th className="px-3 py-3 text-right print:hidden">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {docStageRows.map((row, idx) => {
                    const isBusy = inlineBusyId === row.id;
                    const docsPct = row.docsTotal > 0 ? Math.round((row.docsReceived / row.docsTotal) * 100) : 0;
                    const missingCount = row.docsMissingCount || 0;
                    const missingList = Array.isArray(row.missingDocs) ? row.missingDocs : [];
                    const safeDrive = toSafeExternalUrl(row.driveLink);
                    const b2b = isB2BRow(row);

                    return (
                      <tr key={`doc-${row.id}`} className="transition hover:bg-slate-50/80">
                        <td className="w-12 px-2.5 py-3 text-center align-top">
                          <span className="inline-flex min-w-[26px] items-center justify-center rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-extrabold tabular-nums text-slate-700">
                            {idx + 1}
                          </span>
                        </td>

                        <td className="px-3 py-3 align-top">
                          <button
                            type="button"
                            onClick={() => openDossier(row.id, 'documents')}
                            className="text-left"
                          >
                            <div className="flex flex-wrap items-center gap-1.5">
                              {row.leadRef && (
                                <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#0f3a5c]">
                                  {row.leadRef}
                                </span>
                              )}
                              {row.passport && (
                                <span className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                                  PP: {row.passport}
                                </span>
                              )}
                            </div>
                            <div className="mt-1 font-bold text-slate-900 hover:text-[#0f3a5c] hover:underline">
                              {row.name}
                            </div>
                            {row.phone && row.phone !== '—' && (
                              <div className="mt-0.5 text-[11px] text-slate-500">{row.phone}</div>
                            )}
                          </button>
                        </td>

                        <td className="px-3 py-3 align-top">
                          <div className="font-bold text-slate-900">{row.assessIntake || 'TBD'}</div>
                          <div className="mt-1 border-l-2 border-slate-200 pl-2 font-mono text-[10px] text-slate-500">
                            File: <span className="font-semibold text-slate-700">{formatTrackerDate(row.createdAt)}</span>
                          </div>
                          <div className="mt-1 text-[11px] font-semibold text-slate-600">
                            {row.country}
                            {row.degree ? ` · ${row.degree}` : ''}
                          </div>
                        </td>

                        <td className="max-w-[260px] px-3 py-3 align-top">
                          <div className="truncate font-semibold text-slate-800" title={row.university || row.uniList || ''}>
                            {row.university || row.uniList || <span className="text-slate-400">University TBD</span>}
                          </div>
                          {row.program && (
                            <div className="mt-0.5 truncate text-[11px] text-slate-500" title={row.program}>
                              {row.program}
                            </div>
                          )}
                          {row.applicationNotes && (
                            <div className="mt-0.5 truncate text-[10px] text-slate-400" title={row.applicationNotes}>
                              {row.applicationNotes}
                            </div>
                          )}
                        </td>

                        <td className="px-3 py-3 align-top">
                          <div className="font-semibold text-slate-800">{row.employeeName || 'Unassigned'}</div>
                          {b2b && (
                            <span className="mt-1 inline-flex items-center gap-1 rounded border border-indigo-200 bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-800">
                              <Handshake size={9} /> {row.referrer || 'B2B Partner'}
                            </span>
                          )}
                        </td>

                        <td className="px-3 py-3 align-top">
                          <div className="w-32">
                            <div className="flex items-center justify-between text-[10px] font-bold tabular-nums text-slate-700">
                              <span>
                                {row.docsReceived}/{row.docsTotal} docs
                              </span>
                              <span>{docsPct}%</span>
                            </div>
                            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                              <div
                                className={`h-full rounded-full ${
                                  docsPct >= 100 ? 'bg-[#0b7a53]' : docsPct >= 50 ? 'bg-blue-600' : 'bg-amber-500'
                                }`}
                                style={{ width: `${docsPct}%` }}
                              />
                            </div>
                            {missingCount > 0 ? (
                              <button
                                type="button"
                                onClick={() => openDossier(row.id, 'documents')}
                                title={`Missing: ${missingList.join(', ')}`}
                                className="mt-1 text-[10px] font-bold text-amber-800 hover:underline"
                              >
                                {missingCount} doc{missingCount === 1 ? '' : 's'} left
                              </button>
                            ) : (
                              <span className="mt-1 inline-flex items-center gap-0.5 text-[10px] font-bold text-emerald-700">
                                <Check size={10} /> Complete
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="px-3 py-3 text-right align-top print:hidden">
                          <div className="inline-flex items-center justify-end gap-1">
                            {safeDrive && (
                              <a
                                href={safeDrive}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-1.5 text-emerald-700 hover:bg-emerald-100"
                                title="Open Google Drive Student Folder"
                              >
                                <ExternalLink size={13} />
                              </a>
                            )}
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                handleInlinePatch(
                                  row.id,
                                  { applicationStage: 'ready' },
                                  `${row.name} moved to Ready to Apply`,
                                )
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2 py-1.5 text-[11px] font-bold text-blue-900 transition hover:bg-blue-700 hover:text-white disabled:opacity-50"
                              title="Promote student to Ready to Apply"
                            >
                              <Check size={11} /> Ready
                            </button>
                            <button
                              type="button"
                              onClick={() => openDossier(row.id, 'documents')}
                              className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-[11px] font-bold text-slate-800 transition hover:bg-[#0f3a5c] hover:text-white"
                            >
                              Docs <ArrowRight size={11} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* MISSING DOCUMENTS FOLLOW-UP TABLE */}
      <section
        id="missing-docs-table"
        className="overflow-hidden rounded-2xl border border-amber-200/90 bg-white shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-100 bg-amber-50/50 px-5 py-4">
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <ClipboardList size={15} className="text-amber-700" />
              <h2 className="font-heading text-base font-bold text-[#071c2e]">
                Missing Documents Table
              </h2>
              <span className="rounded-full border border-amber-300 bg-amber-100/80 px-2 py-0.5 text-[11px] font-extrabold tabular-nums text-amber-900">
                {missingDocsSummary.rows.length} Student{missingDocsSummary.rows.length === 1 ? '' : 's'}
              </span>
              <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-bold tabular-nums text-slate-600">
                {missingDocsSummary.totalMissingItems} Pending Doc Item{missingDocsSummary.totalMissingItems === 1 ? '' : 's'}
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Live pending &amp; rejected checklist items across the current filtered cohort — click{' '}
              <strong>Manage Docs</strong> on any row to mark documents received or verified.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <select
              aria-label="Filter missing documents by type"
              value={missingDocTypeFilter}
              onChange={(e) => setMissingDocTypeFilter(e.target.value)}
              className="rounded-xl border border-amber-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 focus:border-[#0f3a5c] focus:outline-none"
            >
              <option value="all">All Missing Doc Types ({missingDocsSummary.docTypes.length})</option>
              {missingDocsSummary.docTypes.map(([docName, count]) => (
                <option key={docName} value={docName}>
                  {docName} ({count})
                </option>
              ))}
            </select>

            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600">
              <input
                type="checkbox"
                checked={missingIncludeWithdrawn}
                onChange={(e) => setMissingIncludeWithdrawn(e.target.checked)}
                className="rounded border-slate-300 text-[#0f3a5c] focus:ring-[#0f3a5c]"
              />
              Include Withdrawn
            </label>

            <button
              type="button"
              onClick={handleExportMissingDocsCsv}
              disabled={missingDocsSummary.rows.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold text-amber-900 transition hover:bg-amber-50 disabled:opacity-50"
            >
              <Download size={13} />
              Export Missing CSV
            </button>
          </div>
        </div>

        {missingDocsSummary.rows.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <CheckCircle2 size={24} className="mx-auto text-emerald-600" />
            <p className="mt-2 text-sm font-bold text-slate-800">
              No missing documents in the current filter scope.
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              Every active student file shown above has a complete document checklist.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Missing Docs Cards */}
            <div className="divide-y divide-slate-100 md:hidden print:hidden">
              {missingDocsSummary.rows.map((row, idx) => {
                const missingList = Array.isArray(row.missingDocs) ? row.missingDocs : [];
                const stageDef = getStageDef(row.applicationStage);
                const badgeCls = STAGE_BADGE_CLASSES[stageDef.tone];
                return (
                  <div key={`md-m-${row.id}`} className="space-y-2 p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded bg-amber-700 px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-white">
                            #{idx + 1}
                          </span>
                          {row.leadRef && (
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#0f3a5c]">
                              {row.leadRef}
                            </span>
                          )}
                          <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${badgeCls}`}>
                            {stageDef.shortLabel}
                          </span>
                        </div>
                        <h4 className="mt-1 text-sm font-bold text-slate-900">{row.name}</h4>
                        <p className="text-[11px] text-slate-500">
                          {row.country} · {row.assessIntake || 'TBD'} · File: {formatTrackerDate(row.createdAt)}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-extrabold text-rose-800">
                        {missingList.length} missing
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1">
                      {missingList.map((docName) => (
                        <span
                          key={docName}
                          className="rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-900"
                        >
                          {docName}
                        </span>
                      ))}
                    </div>

                    {row.applicationNotes && (
                      <p className="text-[11px] text-slate-500">{row.applicationNotes}</p>
                    )}

                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[11px] font-semibold text-slate-500">
                        {row.employeeName || 'Unassigned'}
                      </span>
                      <button
                        type="button"
                        onClick={() => openDossier(row.id, 'documents')}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#0f3a5c] px-2.5 py-1 text-[11px] font-bold text-white"
                      >
                        Manage Docs <ArrowRight size={11} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Missing Docs Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full min-w-[1060px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-amber-100 bg-slate-50/90 text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                    <th className="w-12 px-2.5 py-3 text-center">SL</th>
                    <th className="px-3 py-3">Ref / Student</th>
                    <th className="px-3 py-3">Date &amp; Intended</th>
                    <th className="px-3 py-3">Counselor &amp; Stage</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-3 py-3">Missing Documents</th>
                    <th className="px-3 py-3 text-right print:hidden">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {missingDocsSummary.rows.map((row, idx) => {
                    const missingList = Array.isArray(row.missingDocs) ? row.missingDocs : [];
                    const stageDef = getStageDef(row.applicationStage);
                    const badgeCls = STAGE_BADGE_CLASSES[stageDef.tone];
                    const safeDrive = toSafeExternalUrl(row.driveLink);
                    const docsPct = row.docsTotal > 0 ? Math.round((row.docsReceived / row.docsTotal) * 100) : 0;

                    return (
                      <tr key={`md-${row.id}`} className="transition hover:bg-amber-50/30">
                        {/* Separate SL */}
                        <td className="w-12 px-2.5 py-3 text-center align-top">
                          <span className="inline-flex min-w-[26px] items-center justify-center rounded-md bg-amber-100/80 px-1.5 py-0.5 font-mono text-[11px] font-extrabold tabular-nums text-amber-900">
                            {idx + 1}
                          </span>
                        </td>

                        {/* Ref & Student */}
                        <td className="px-3 py-3 align-top">
                          <button
                            type="button"
                            onClick={() => openDossier(row.id, 'documents')}
                            className="text-left"
                          >
                            <div className="flex flex-wrap items-center gap-1.5">
                              {row.leadRef && (
                                <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#0f3a5c]">
                                  {row.leadRef}
                                </span>
                              )}
                              {row.passport && (
                                <span className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                                  PP: {row.passport}
                                </span>
                              )}
                            </div>
                            <div className="mt-1 font-bold text-slate-900 hover:text-[#0f3a5c] hover:underline">
                              {row.name}
                            </div>
                            {row.phone && row.phone !== '—' && (
                              <div className="mt-0.5 text-[11px] text-slate-500">{row.phone}</div>
                            )}
                          </button>
                        </td>

                        {/* Date & Intended */}
                        <td className="px-3 py-3 align-top">
                          <div className="font-bold text-slate-900">{row.assessIntake || 'TBD'}</div>
                          <div className="mt-1 border-l-2 border-slate-200 pl-2 font-mono text-[10px] text-slate-500">
                            File: <span className="font-semibold text-slate-700">{formatTrackerDate(row.createdAt)}</span>
                          </div>
                          <div className="mt-1 text-[11px] font-semibold text-slate-600">
                            {row.country}
                            {row.degree ? ` · ${row.degree}` : ''}
                          </div>
                        </td>

                        {/* Counselor & Stage */}
                        <td className="px-3 py-3 align-top">
                          <div className="font-semibold text-slate-800">{row.employeeName || 'Unassigned'}</div>
                          <span
                            className={`mt-1 inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${badgeCls}`}
                          >
                            {stageDef.shortLabel}
                          </span>
                        </td>

                        {/* Docs Completion */}
                        <td className="px-3 py-3 align-top">
                          <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-extrabold tabular-nums text-rose-800">
                            <AlertTriangle size={10} />
                            {missingList.length} missing
                          </span>
                          <div className="mt-1.5 font-mono text-[10px] font-semibold tabular-nums text-slate-500">
                            {row.docsReceived}/{row.docsTotal} received ({docsPct}%)
                          </div>
                        </td>

                        {/* Missing Document Chips */}
                        <td className="max-w-[400px] px-3 py-3 align-top">
                          <div className="flex flex-wrap gap-1">
                            {missingList.map((docName) => {
                              const isHighlighted = missingDocTypeFilter === docName;
                              return (
                                <button
                                  key={docName}
                                  type="button"
                                  onClick={() =>
                                    setMissingDocTypeFilter(isHighlighted ? 'all' : docName)
                                  }
                                  title="Click to filter table by this document"
                                  className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold transition ${
                                    isHighlighted
                                      ? 'border-[#0f3a5c] bg-[#0f3a5c] text-white'
                                      : 'border-amber-200 bg-amber-50/90 text-amber-950 hover:border-amber-400'
                                  }`}
                                >
                                  {docName}
                                </button>
                              );
                            })}
                          </div>
                          {row.applicationNotes && (
                            <p className="mt-1.5 text-[11px] text-slate-500">
                              <span className="font-semibold text-slate-600">Note:</span> {row.applicationNotes}
                            </p>
                          )}
                        </td>

                        {/* Quick Actions */}
                        <td className="px-3 py-3 text-right align-top print:hidden">
                          <div className="inline-flex items-center justify-end gap-1">
                            {safeDrive && (
                              <a
                                href={safeDrive}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-1.5 text-emerald-700 hover:bg-emerald-100"
                                title="Open Google Drive Student Folder"
                              >
                                <ExternalLink size={13} />
                              </a>
                            )}
                            {row.publicToken && (
                              <button
                                type="button"
                                onClick={() => handleCopyPortal(row)}
                                className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100"
                                title="Copy student live /track/ portal link"
                              >
                                {copiedId === row.id ? (
                                  <Check size={13} className="text-emerald-600" />
                                ) : (
                                  <Copy size={13} />
                                )}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openDossier(row.id, 'documents')}
                              className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-2.5 py-1.5 text-[11px] font-bold text-amber-950 transition hover:bg-[#0f3a5c] hover:text-white"
                            >
                              Manage Docs <ArrowRight size={11} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* New / Promote Application Modal */}
      <NewApplicationModal
        key={newModalOpen ? 'new-app-open' : 'new-app-closed'}
        open={newModalOpen}
        isAdmin={isAdmin}
        canAccessFinance={canAccessFinance}
        employees={employees}
        intakes={data?.meta.intakes ?? []}
        destinations={data?.meta.destinations ?? []}
        universities={data?.meta.universities ?? []}
        programs={data?.meta.programs ?? []}
        catalogUniversities={data?.meta.catalogUniversities ?? []}
        referrers={data?.meta.referrers ?? []}
        promotableLeads={data?.meta.promotableLeads ?? []}
        onClose={() => setNewModalOpen(false)}
        onCreated={(createdId) => {
          flashNotice('ok', 'Application file opened and synced with document checklist.');
          void loadApplications(true);
          openDossier(createdId, 'overview');
        }}
      />

      {/* Slide-Over Student Dossier Drawer */}
      <ApplicationDetailDrawer
        key={`${activeDrawerId || 'drawer-closed'}:${activeDrawerTab}`}
        applicationId={activeDrawerId}
        initialTab={activeDrawerTab}
        isAdmin={isAdmin}
        canAccessFinance={canAccessFinance}
        employees={employees}
        universities={data?.meta.universities ?? []}
        programs={data?.meta.programs ?? []}
        catalogUniversities={data?.meta.catalogUniversities ?? []}
        onClose={() => setActiveDrawerId(null)}
        onMutated={() => void loadApplications(true)}
      />
    </div>
  );
}
