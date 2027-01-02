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
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Copy,
  Download,
  ExternalLink,
  FolderOpen,
  Handshake,
  Loader2,
  MoreHorizontal,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Send,
  SlidersHorizontal,
  Trash2,
  Users2,
  X,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { formatBdt } from '@/lib/finance-logic';
import { canAccessFinanceRole, isAdminRole } from '@/lib/roles';
import { toSafeExternalUrl } from '@/lib/safe-url';
import { categorizeLeadSource, getSourceCategoryDef } from '@/lib/lead-sources';
import {
  APPLICATION_TRACKER_STAGES,
  EMBASSY_STATUSES,
  INTAKE_SESSION_OPTIONS,
  extractIntakeSession,
  extractIntakeYear,
  formatFileReference,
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
import {
  isB2BTrackerRow,
  matchesTrackerReferrerToPartner,
  type PartnerAgentOption,
} from '@/lib/b2b-alignment-shared';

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
    partnerAgents?: PartnerAgentOption[];
    degrees: string[];
    promotableLeads: PromotableLeadOption[];
  };
}

type ViewTab = 'all' | 'docs' | 'ready' | 'missing';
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

const COMPACT_SORT_OPTIONS: ReadonlyArray<{
  value: ApplicationSortOption;
  label: string;
  financeOnly?: boolean;
}> = [
  { value: 'default', label: 'Latest Intake & Updated' },
  { value: 'ref_asc', label: 'SL / Ref No. (Low → High)' },
  { value: 'ref_desc', label: 'SL / Ref No. (High → Low)' },
  { value: 'name_asc', label: 'Student Name (A → Z)' },
  { value: 'created_desc', label: 'Newest File First' },
  { value: 'stage_desc', label: 'Stage Progress' },
  { value: 'docs_desc', label: 'Docs Complete First' },
  { value: 'missing_desc', label: 'Most Missing Docs' },
  { value: 'paid_desc', label: 'Paid Amount (High → Low)', financeOnly: true },
];

function csvEscapeCell(val: unknown): string {
  const s = val === null || val === undefined ? '' : String(val);
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  if (/[",\n\r]/.test(safe)) return `"${safe.replace(/"/g, '""')}"`;
  return safe;
}

function isB2BRow(row: ApplicationRowDto): boolean {
  return isB2BTrackerRow(row);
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

  // Active workspace tab (replaces 4 stacked tables)
  const [activeTab, setActiveTab] = useState<ViewTab>('all');

  // Optional panels & menus
  const [showInsights, setShowInsights] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [moreFiltersOpen, setMoreFiltersOpen] = useState(Boolean(urlStage));

  // Primary Filters
  const [yearFilter, setYearFilter] = useState<string>(() => (urlSearch || urlStage ? 'all' : '2027'));
  const [sessionFilter, setSessionFilter] = useState<'all' | IntakeSessionKey>('all');
  const [destinationFilter, setDestinationFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState(() => urlSearch);
  const [sortBy, setSortBy] = useState<ApplicationSortOption>('default');

  // Secondary Filters (inside collapsible More Filters)
  const [bucketFilter, setBucketFilter] = useState<BucketFilter>('all');
  const [stageFilter, setStageFilter] = useState<string>(() => urlStage || 'all');
  const [channelFilter, setChannelFilter] = useState<ChannelFilter>('all');
  const [counselorFilter, setCounselorFilter] = useState<string>('all');
  const [referrerFilter, setReferrerFilter] = useState<string>('all');
  const [embassyFilter, setEmbassyFilter] = useState<string>('all');
  const [degreeFilter, setDegreeFilter] = useState<string>('all');
  const [hideWithdrawn, setHideWithdrawn] = useState(false);

  // Missing Docs Tab Filters
  const [missingDocTypeFilter, setMissingDocTypeFilter] = useState<string>('all');
  const [missingIncludeWithdrawn, setMissingIncludeWithdrawn] = useState<boolean>(false);

  // Pagination
  const [pageSize, setPageSize] = useState<number>(25);
  const [page, setPage] = useState<number>(1);

  // Sync URL query params
  const [prevUrlKey, setPrevUrlKey] = useState(urlKey);
  if (prevUrlKey !== urlKey) {
    setPrevUrlKey(urlKey);
    if (urlSearch) {
      setSearchQuery(urlSearch);
      setYearFilter('all');
      setActiveTab('all');
      setPage(1);
    }
    if (urlStage) {
      setStageFilter(urlStage);
      setYearFilter('all');
      setActiveTab('all');
      setMoreFiltersOpen(true);
      setPage(1);
    }
  }

  // Selection & bulk actions (admin)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkStage, setBulkStage] = useState('submitted');
  const [bulkBusy, setBulkBusy] = useState(false);

  // Modals, Drawer & Inline Feedback
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [activeDrawerId, setActiveDrawerId] = useState<string | null>(null);
  const [activeDrawerTab, setActiveDrawerTab] = useState<DrawerTab>('overview');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [inlineBusyId, setInlineBusyId] = useState<string | null>(null);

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
    }, 3400);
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

  // Academic Year counts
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

  // Session counts within active year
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

  // Time-scoped rows (Year + Session)
  const timeScopedRows = useMemo(() => {
    return allRows.filter((r) => {
      if (yearFilter !== 'all' && extractIntakeYear(r.assessIntake) !== yearFilter) return false;
      if (sessionFilter !== 'all' && extractIntakeSession(r.assessIntake) !== sessionFilter) return false;
      return true;
    });
  }, [allRows, yearFilter, sessionFilter]);

  // Channel & Partner breakdown (for insights + dropdowns)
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
    return {
      total: timeScopedRows.length,
      b2c,
      b2b,
      topPartners: Array.from(partnerMap.entries()).sort((a, b) => b[1] - a[1]),
    };
  }, [timeScopedRows]);

  // Counselor breakdown
  const counselorBreakdown = useMemo(() => {
    const byId = new Map<string, { id: string; name: string; total: number; active: number }>();
    for (const emp of employees) {
      byId.set(emp.id, { id: emp.id, name: emp.name, total: 0, active: 0 });
    }
    let unassignedTotal = 0;

    for (const r of timeScopedRows) {
      if (channelFilter === 'b2c' && isB2BRow(r)) continue;
      if (channelFilter === 'b2b' && !isB2BRow(r)) continue;
      const isWithdrawn = getStageBucket(r.applicationStage) === 'withdrawn';
      let entry = r.assignedEmployeeId ? byId.get(r.assignedEmployeeId) : null;
      if (!entry && (r.assignedEmployeeId || r.employeeName)) {
        const key = r.assignedEmployeeId || r.employeeName!;
        entry = byId.get(key) || { id: key, name: r.employeeName || key, total: 0, active: 0 };
        byId.set(key, entry);
      }
      if (entry) {
        entry.total += 1;
        if (!isWithdrawn) entry.active += 1;
      } else {
        unassignedTotal += 1;
      }
    }

    return {
      list: Array.from(byId.values())
        .filter((c) => c.total > 0)
        .sort((a, b) => b.total - a.total),
      unassignedTotal,
    };
  }, [timeScopedRows, employees, channelFilter]);

  // Destination options within time + channel + counselor scope
  const destinationCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const row of timeScopedRows) {
      if (channelFilter === 'b2c' && isB2BRow(row)) continue;
      if (channelFilter === 'b2b' && !isB2BRow(row)) continue;
      if (['paid', 'organic', 'whatsapp', 'in_house'].includes(channelFilter)) {
        if (categorizeLeadSource(row.source, null, row.channelType) !== channelFilter) continue;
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

  // Base scoped rows (Year, Session, Destination, Channel, Counselor, Referrer, Embassy, Degree, Search)
  // Drives tab counts & stage pill counts consistently
  const baseRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return timeScopedRows.filter((row) => {
      if (channelFilter === 'b2c' && isB2BRow(row)) return false;
      if (channelFilter === 'b2b' && !isB2BRow(row)) return false;
      if (['paid', 'organic', 'whatsapp', 'in_house'].includes(channelFilter)) {
        if (categorizeLeadSource(row.source, null, row.channelType) !== channelFilter) return false;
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
      if (embassyFilter !== 'all' && (row.embassyStatus || 'Pending') !== embassyFilter) return false;
      if (degreeFilter !== 'all' && (row.degree || '') !== degreeFilter) return false;
      if (q) {
        const hit = [
          row.name,
          formatFileReference(row),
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
  }, [
    timeScopedRows,
    channelFilter,
    counselorFilter,
    referrerFilter,
    destinationFilter,
    embassyFilter,
    degreeFilter,
    searchQuery,
  ]);

  // Stage bucket counts for the slim status pill bar
  const bucketCounts = useMemo(() => {
    const counts = {
      total: baseRows.length,
      active: 0,
      docs: 0,
      submitted: 0,
      admitted: 0,
      visa: 0,
      flight: 0,
      withdrawn: 0,
      financeReceived: 0,
    };
    for (const r of baseRows) {
      const b = getStageBucket(r.applicationStage);
      counts[b] += 1;
      if (b !== 'withdrawn') counts.active += 1;
      if (r.financeReceivedTotal) counts.financeReceived += r.financeReceivedTotal;
    }
    return counts;
  }, [baseRows]);

  // Tab datasets
  const allTabRows = useMemo(() => {
    const matched = baseRows.filter((row) => {
      const bucket = getStageBucket(row.applicationStage);
      if (hideWithdrawn && bucket === 'withdrawn' && bucketFilter !== 'withdrawn') return false;
      if (bucketFilter !== 'all' && bucket !== bucketFilter) return false;
      if (stageFilter !== 'all' && row.applicationStage !== stageFilter) return false;
      return true;
    });
    return sortApplicationRows(matched, sortBy);
  }, [baseRows, hideWithdrawn, bucketFilter, stageFilter, sortBy]);

  const docCollectionRows = useMemo(() => {
    const docsOnly = baseRows.filter((row) => row.applicationStage === 'documents');
    if (sortBy !== 'default') return sortApplicationRows(docsOnly, sortBy);
    return [...docsOnly].sort((a, b) => {
      const pctA = a.docsTotal > 0 ? a.docsReceived / a.docsTotal : 0;
      const pctB = b.docsTotal > 0 ? b.docsReceived / b.docsTotal : 0;
      return (
        pctB - pctA ||
        (a.docsMissingCount || 0) - (b.docsMissingCount || 0) ||
        getIntakeSortValue(b.assessIntake) - getIntakeSortValue(a.assessIntake) ||
        Date.parse(b.updatedAt) - Date.parse(a.updatedAt)
      );
    });
  }, [baseRows, sortBy]);

  const readyToApplyRows = useMemo(() => {
    const readyOnly = baseRows.filter((row) => row.applicationStage === 'ready');
    return sortApplicationRows(readyOnly, sortBy);
  }, [baseRows, sortBy]);

  const missingDocsSummary = useMemo(() => {
    const base = baseRows.filter((row) => {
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

    const sorted =
      sortBy !== 'default'
        ? sortApplicationRows(filtered, sortBy)
        : [...filtered].sort(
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
  }, [baseRows, missingDocTypeFilter, missingIncludeWithdrawn, sortBy]);

  // Active rows for the currently selected tab
  const visibleRows = useMemo(() => {
    if (activeTab === 'docs') return docCollectionRows;
    if (activeTab === 'ready') return readyToApplyRows;
    if (activeTab === 'missing') return missingDocsSummary.rows;
    return allTabRows;
  }, [activeTab, allTabRows, docCollectionRows, readyToApplyRows, missingDocsSummary.rows]);

  const totalPages = pageSize >= 9999 ? 1 : Math.max(1, Math.ceil(visibleRows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageStartIndex = pageSize >= 9999 ? 0 : (safePage - 1) * pageSize;
  const paginatedRows = useMemo(() => {
    if (pageSize >= 9999) return visibleRows;
    return visibleRows.slice(pageStartIndex, pageStartIndex + pageSize);
  }, [visibleRows, pageSize, pageStartIndex]);

  const moreFilterCount = [
    stageFilter,
    channelFilter,
    isAdmin ? counselorFilter : 'all',
    isAdmin ? referrerFilter : 'all',
    embassyFilter,
    degreeFilter,
    hideWithdrawn ? 'yes' : 'all',
  ].filter((v) => v !== 'all').length;

  const hasActiveFilters =
    yearFilter !== '2027' ||
    sessionFilter !== 'all' ||
    destinationFilter !== 'all' ||
    bucketFilter !== 'all' ||
    stageFilter !== 'all' ||
    channelFilter !== 'all' ||
    counselorFilter !== 'all' ||
    referrerFilter !== 'all' ||
    embassyFilter !== 'all' ||
    degreeFilter !== 'all' ||
    searchQuery.trim().length > 0 ||
    hideWithdrawn ||
    missingDocTypeFilter !== 'all' ||
    sortBy !== 'default';

  const resetFilters = () => {
    setYearFilter('2027');
    setSessionFilter('all');
    setDestinationFilter('all');
    setBucketFilter('all');
    setStageFilter('all');
    setChannelFilter('all');
    setCounselorFilter('all');
    setReferrerFilter('all');
    setEmbassyFilter('all');
    setDegreeFilter('all');
    setSearchQuery('');
    setHideWithdrawn(false);
    setMissingDocTypeFilter('all');
    setSortBy('default');
    setPage(1);
  };

  const switchTab = (tab: ViewTab) => {
    setActiveTab(tab);
    setPage(1);
    setSelectedIds(new Set());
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
    return <ArrowUpDown size={11} className="inline-block text-slate-400 opacity-60" />;
  };

  const handleInlinePatch = async (
    rowId: string,
    patch: { applicationStage?: string; embassyStatus?: string; assignedEmployeeId?: string | null },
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

  // CSV export uses the permanent File Reference Number as SL (never a shifting row counter)
  const handleExportCsv = () => {
    const tabFileSuffix =
      activeTab === 'docs'
        ? 'doc-collection'
        : activeTab === 'ready'
          ? 'ready-to-apply'
          : activeTab === 'missing'
            ? 'missing-docs'
            : 'applications';

    const headers = [
      'SL (Ref No.)',
      'Student Name',
      'Passport',
      'Phone',
      'Destination',
      'Intended Intake',
      'Degree',
      'University',
      'Major / Program',
      'Stage',
      'Embassy Status',
      'Counselor',
      ...(isAdmin ? ['Channel', 'Partner / Reference'] : []),
      'File Date',
      'Docs Received',
      'Docs Total',
      'Missing Docs Count',
      'Missing Documents',
      ...(canAccessFinance ? ['Deposit (BDT)', 'Paid (BDT)'] : []),
      'Drive Link',
      'Notes',
    ];

    const lines = [headers.map(csvEscapeCell).join(',')];
    for (const r of visibleRows) {
      const cols = [
        formatFileReference(r),
        r.name,
        r.passport || '',
        r.phone || '',
        r.country,
        r.assessIntake || '',
        r.degree || '',
        r.university || r.uniList || '',
        r.program || '',
        getStageDef(r.applicationStage).label,
        r.embassyStatus || 'Pending',
        r.employeeName || 'Unassigned',
        ...(isAdmin ? [isB2BRow(r) ? 'B2B' : 'B2C', r.referrer || ''] : []),
        formatTrackerDate(r.createdAt),
        r.docsReceived,
        r.docsTotal,
        r.docsMissingCount || 0,
        (r.missingDocs || []).join('; '),
        ...(canAccessFinance ? [r.deposit || 0, r.financeReceivedTotal || r.paidAmount || 0] : []),
        r.driveLink || '',
        r.applicationNotes || '',
      ];
      lines.push(cols.map(csvEscapeCell).join(','));
    }

    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `eduexpress-${tabFileSuffix}-${new Date().toISOString().slice(0, 10)}.csv`;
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
      <div className="flex min-h-[55vh] items-center justify-center">
        <div className="flex flex-col items-center gap-2.5 text-center">
          <Loader2 className="size-7 animate-spin text-[#0f3a5c]" />
          <p className="text-sm font-medium text-slate-500">Loading Application Tracker…</p>
        </div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center text-rose-900">
        <h2 className="text-base font-bold">Application Tracker unavailable</h2>
        <p className="mt-1.5 text-xs">{error}</p>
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

  const activeTabLabel =
    activeTab === 'docs'
      ? 'Doc Collection'
      : activeTab === 'ready'
        ? 'Ready to Apply'
        : activeTab === 'missing'
          ? 'Missing Docs'
          : 'All Files';

  const b2cPct = channelCounts.total > 0 ? Math.round((channelCounts.b2c / channelCounts.total) * 100) : 0;
  const b2bPct = channelCounts.total > 0 ? 100 - b2cPct : 0;

  return (
    <div className="mx-auto max-w-[1400px] space-y-4 pb-12">
      {/* Print-Only Header */}
      <div className="hidden border-b border-slate-300 pb-3 print:block">
        <div className="flex items-baseline justify-between">
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              EduExpress International — Application Tracker ({activeTabLabel})
            </h1>
            <p className="text-xs text-slate-600">
              Printed {new Date().toISOString().slice(0, 10)} · {visibleRows.length} file(s)
              {yearFilter !== 'all' ? ` · Year: ${yearFilter}` : ''}
              {sessionFilter !== 'all' ? ` · Intake: ${sessionFilter}` : ''}
              {destinationFilter !== 'all' ? ` · ${destinationFilter}` : ''}
            </p>
          </div>
          <span className="text-xs font-medium text-slate-500">eduexpressint.com/admin/applications</span>
        </div>
      </div>

      {/* Compact Top Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          <h1 className="font-heading text-xl font-bold tracking-tight text-[#071c2e] sm:text-2xl">
            Application Tracker
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            {yearFilter === 'all'
              ? `${allRows.length} total student files`
              : `${timeScopedRows.length} files in ${yearFilter}${sessionFilter !== 'all' ? ` · ${sessionFilter}` : ''} (${allRows.length} total)`}
            {canAccessFinance && bucketCounts.financeReceived > 0
              ? ` · Cash in: ${formatBdt(bucketCounts.financeReceived)}`
              : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setNewModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f3a5c] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#071c2e]"
          >
            <Plus size={15} />
            New File
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={visibleRows.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            <Download size={14} />
            <span className="hidden sm:inline">Export CSV</span>
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setMoreMenuOpen((v) => !v)}
              aria-expanded={moreMenuOpen}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <MoreHorizontal size={14} />
              <span className="hidden sm:inline">More</span>
              <ChevronDown size={12} className="text-slate-400" />
            </button>

            {moreMenuOpen && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setMoreMenuOpen(false)} />
                <div className="absolute right-0 z-40 mt-1.5 w-48 rounded-xl border border-slate-200 bg-white p-1.5 text-xs shadow-xl">
                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      setShowInsights((v) => !v);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <BarChart3 size={14} className="text-slate-500" />
                    {showInsights ? 'Hide Summary' : 'Show Summary'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      void loadApplications(true);
                    }}
                    disabled={refreshing}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    <RefreshCw size={14} className={`text-slate-500 ${refreshing ? 'animate-spin' : ''}`} />
                    Refresh Data
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      window.print();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Printer size={14} className="text-slate-500" />
                    Print Table
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Optional Summary Insights (Hidden by default to keep screen uncluttered) */}
      {showInsights && (
        <section className={`grid grid-cols-1 gap-3 ${isAdmin ? 'md:grid-cols-3' : 'md:grid-cols-2'} print:hidden`}>
          {/* Destinations */}
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">By Country</div>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {destinationCounts.map(([dest, count]) => {
                const active = destinationFilter === dest;
                return (
                  <button
                    key={dest}
                    type="button"
                    onClick={() => {
                      setDestinationFilter(active ? 'all' : dest);
                      setPage(1);
                    }}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                      active
                        ? 'border-[#0f3a5c] bg-[#0f3a5c] text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    {dest} <span className="tabular-nums opacity-75">({count})</span>
                  </button>
                );
              })}
            </div>
          </div>

          {isAdmin && (
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Direct vs Partner</div>
              <div className="mt-2.5 flex items-center gap-3 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setChannelFilter(channelFilter === 'b2c' ? 'all' : 'b2c');
                    setPage(1);
                  }}
                  className={`flex-1 rounded-lg border px-3 py-2 text-left transition ${
                    channelFilter === 'b2c'
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-950'
                      : 'border-slate-200 bg-slate-50/70 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-[10px] font-bold uppercase text-emerald-700">Direct (B2C)</div>
                  <div className="mt-0.5 text-base font-bold tabular-nums text-slate-900">
                    {channelCounts.b2c} <span className="text-xs font-normal text-slate-500">({b2cPct}%)</span>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setChannelFilter(channelFilter === 'b2b' ? 'all' : 'b2b');
                    setPage(1);
                  }}
                  className={`flex-1 rounded-lg border px-3 py-2 text-left transition ${
                    channelFilter === 'b2b'
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-950'
                      : 'border-slate-200 bg-slate-50/70 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-[10px] font-bold uppercase text-indigo-700">Partner (B2B)</div>
                  <div className="mt-0.5 text-base font-bold tabular-nums text-slate-900">
                    {channelCounts.b2b} <span className="text-xs font-normal text-slate-500">({b2bPct}%)</span>
                  </div>
                </button>
              </div>
            </div>
          )}

          {isAdmin && (
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">By Counselor</div>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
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
                      className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                        active
                          ? 'border-[#0f3a5c] bg-[#0f3a5c] text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      {c.name} <span className="tabular-nums opacity-75">({c.total})</span>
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
                    className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                      counselorFilter === '__unassigned__'
                        ? 'border-amber-600 bg-amber-600 text-white'
                        : 'border-dashed border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    Unassigned ({counselorBreakdown.unassignedTotal})
                  </button>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Toast Feedback */}
      {notice && (
        <div
          className={`flex items-center justify-between rounded-xl border px-3.5 py-2 text-xs font-semibold print:hidden ${
            notice.tone === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-rose-200 bg-rose-50 text-rose-900'
          }`}
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 size={14} />
            {notice.text}
          </span>
          <button type="button" onClick={() => setNotice(null)} className="text-xs opacity-70 hover:opacity-100">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Main Unified Workspace Card */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        {/* 1. Clean 4-Tab Switcher (One table at a time — no stacked clutter!) */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/70 px-4 pt-2.5 print:hidden">
          <div className="flex items-center gap-1 overflow-x-auto">
            {(
              [
                { id: 'all', label: 'All Files', count: allTabRows.length, icon: null },
                { id: 'docs', label: 'Doc Collection', count: docCollectionRows.length, icon: FolderOpen },
                { id: 'ready', label: 'Ready to Apply', count: readyToApplyRows.length, icon: Send },
                { id: 'missing', label: 'Missing Docs', count: missingDocsSummary.totalStudents, icon: ClipboardList },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => switchTab(tab.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3.5 pb-2.5 pt-1 text-xs font-bold transition ${
                    active
                      ? 'border-[#0f3a5c] text-[#071c2e]'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {Icon && <Icon size={13} />}
                  <span>{tab.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                      active
                        ? 'bg-[#0f3a5c] text-white'
                        : tab.id === 'missing' && tab.count > 0
                          ? 'bg-amber-100 text-amber-900'
                          : 'bg-slate-200/80 text-slate-600'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="hidden pb-2 text-[11px] font-medium text-slate-500 md:block">
            SL is permanently locked to each student&apos;s file Ref No.
          </div>
        </div>

        {/* 2. Simple Single-Row Search & Core Filter Bar */}
        <div className="space-y-2.5 border-b border-slate-100 px-4 py-3 print:hidden">
          <div className="flex flex-wrap items-center gap-2">
            {/* Search */}
            <div className="relative min-w-[220px] flex-1">
              <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                aria-label="Search applications"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Search student, Ref No. (SL), passport, university..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-8 text-xs font-medium text-slate-900 focus:border-[#0f3a5c] focus:bg-white focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setPage(1);
                  }}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  <X size={13} />
                </button>
              )}
            </div>

            {/* Year */}
            <select
              aria-label="Filter by year"
              value={yearFilter}
              onChange={(e) => {
                setYearFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-[#0f3a5c] focus:outline-none"
            >
              <option value="2027">2027 ({yearBreakdown.find(([y]) => y === '2027')?.[1] || 0})</option>
              <option value="2026">2026 ({yearBreakdown.find(([y]) => y === '2026')?.[1] || 0})</option>
              <option value="all">All Years ({allRows.length})</option>
              {yearBreakdown
                .filter(([y]) => y !== '2027' && y !== '2026')
                .map(([yr, count]) => (
                  <option key={yr} value={yr}>
                    {yr} ({count})
                  </option>
                ))}
            </select>

            {/* Intake Session */}
            <select
              aria-label="Filter by intake"
              value={sessionFilter}
              onChange={(e) => {
                setSessionFilter(e.target.value as 'all' | IntakeSessionKey);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-[#0f3a5c] focus:outline-none"
            >
              <option value="all">All Intakes</option>
              {INTAKE_SESSION_OPTIONS.map((opt) => (
                <option key={opt.key} value={opt.key}>
                  {opt.key} ({sessionCounts[opt.key] || 0})
                </option>
              ))}
            </select>

            {/* Country */}
            <select
              aria-label="Filter by country"
              value={destinationFilter}
              onChange={(e) => {
                setDestinationFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-[#0f3a5c] focus:outline-none"
            >
              <option value="all">All Countries</option>
              {destinationCounts.map(([dest, count]) => (
                <option key={dest} value={dest}>
                  {dest} ({count})
                </option>
              ))}
            </select>

            {/* Missing Doc Filter (when Missing Docs tab is active) */}
            {activeTab === 'missing' && (
              <select
                aria-label="Filter by missing document"
                value={missingDocTypeFilter}
                onChange={(e) => {
                  setMissingDocTypeFilter(e.target.value);
                  setPage(1);
                }}
                className="rounded-xl border border-amber-300 bg-amber-50/70 px-3 py-2 text-xs font-semibold text-amber-950 focus:border-[#0f3a5c] focus:outline-none"
              >
                <option value="all">All Missing Docs ({missingDocsSummary.docTypes.length})</option>
                {missingDocsSummary.docTypes.map(([docName, count]) => (
                  <option key={docName} value={docName}>
                    {docName} ({count})
                  </option>
                ))}
              </select>
            )}

            {/* Sort */}
            <select
              aria-label="Sort applications"
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as ApplicationSortOption);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-[#0f3a5c] focus:outline-none"
            >
              {COMPACT_SORT_OPTIONS.filter((opt) => !opt.financeOnly || canAccessFinance).map((opt) => (
                <option key={opt.value} value={opt.value}>
                  Sort: {opt.label}
                </option>
              ))}
            </select>

            {/* More Filters Toggle */}
            <button
              type="button"
              aria-expanded={moreFiltersOpen}
              onClick={() => setMoreFiltersOpen((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                moreFiltersOpen || moreFilterCount > 0
                  ? 'border-[#0f3a5c] bg-[#0f3a5c]/8 text-[#071c2e]'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <SlidersHorizontal size={13} />
              <span>Filters</span>
              {moreFilterCount > 0 && (
                <span className="rounded-full bg-[#0f3a5c] px-1.5 py-0.2 text-[10px] font-bold text-white tabular-nums">
                  {moreFilterCount}
                </span>
              )}
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 rounded-xl px-2.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50"
              >
                <X size={13} />
                Reset
              </button>
            )}
          </div>

          {/* Slim Stage Pill Bar (All Files tab only — replaces 6 bulky KPI cards) */}
          {activeTab === 'all' && (
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              {(
                [
                  { key: 'all', label: 'All', count: bucketCounts.total },
                  { key: 'docs', label: 'Docs & Ready', count: bucketCounts.docs },
                  { key: 'submitted', label: 'Submitted', count: bucketCounts.submitted },
                  { key: 'admitted', label: 'Admitted / JW202', count: bucketCounts.admitted },
                  { key: 'visa', label: 'Visa', count: bucketCounts.visa },
                  { key: 'flight', label: 'Ticket / Flown', count: bucketCounts.flight },
                  { key: 'withdrawn', label: 'Withdrawn', count: bucketCounts.withdrawn },
                ] as const
              ).map((pill) => {
                if (pill.key === 'withdrawn' && pill.count === 0 && bucketFilter !== 'withdrawn') return null;
                const active = bucketFilter === pill.key && stageFilter === 'all';
                return (
                  <button
                    key={pill.key}
                    type="button"
                    onClick={() => {
                      setBucketFilter(active && pill.key !== 'all' ? 'all' : pill.key);
                      setStageFilter('all');
                      if (pill.key === 'withdrawn') setHideWithdrawn(false);
                      setPage(1);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                      active
                        ? 'border-[#0f3a5c] bg-[#0f3a5c] text-white'
                        : 'border-slate-200 bg-slate-50/80 text-slate-600 hover:border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    <span>{pill.label}</span>
                    <span className={`tabular-nums ${active ? 'text-white/85' : 'text-slate-400'}`}>
                      {pill.count}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Collapsible Extra Filters Panel */}
          {moreFiltersOpen && (
            <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3 sm:grid-cols-2 lg:grid-cols-6">
              <div>
                <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Exact Stage
                </label>
                <select
                  value={stageFilter}
                  onChange={(e) => {
                    setStageFilter(e.target.value);
                    setBucketFilter('all');
                    setPage(1);
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-[#0f3a5c] focus:outline-none"
                >
                  <option value="all">All Stages</option>
                  {APPLICATION_TRACKER_STAGES.map((st) => (
                    <option key={st.key} value={st.key}>
                      {st.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Embassy
                </label>
                <select
                  value={embassyFilter}
                  onChange={(e) => {
                    setEmbassyFilter(e.target.value);
                    setPage(1);
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-[#0f3a5c] focus:outline-none"
                >
                  <option value="all">All Embassy</option>
                  {EMBASSY_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Degree
                </label>
                <select
                  value={degreeFilter}
                  onChange={(e) => {
                    setDegreeFilter(e.target.value);
                    setPage(1);
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-[#0f3a5c] focus:outline-none"
                >
                  <option value="all">All Degrees</option>
                  {(data?.meta.degrees ?? []).map((deg) => (
                    <option key={deg} value={deg}>
                      {deg}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  {isAdmin ? 'Channel' : 'Source'}
                </label>
                <select
                  value={channelFilter}
                  onChange={(e) => {
                    const next = e.target.value as ChannelFilter;
                    setChannelFilter(next);
                    if (next !== 'b2b') setReferrerFilter('all');
                    setPage(1);
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-[#0f3a5c] focus:outline-none"
                >
                  <option value="all">All</option>
                  {isAdmin && <option value="b2c">Direct (B2C)</option>}
                  {isAdmin && <option value="b2b">Partner (B2B)</option>}
                  <option value="paid">Paid Ads</option>
                  <option value="organic">Organic Web</option>
                  <option value="whatsapp">WhatsApp</option>
                  <option value="in_house">Office Walk-in</option>
                </select>
              </div>

              {isAdmin && (
                <div>
                  <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Counselor
                  </label>
                  <select
                    value={counselorFilter}
                    onChange={(e) => {
                      setCounselorFilter(e.target.value);
                      setPage(1);
                    }}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-[#0f3a5c] focus:outline-none"
                  >
                    <option value="all">All Counselors</option>
                    {counselorBreakdown.list.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.total})
                      </option>
                    ))}
                    {counselorBreakdown.unassignedTotal > 0 && (
                      <option value="__unassigned__">Unassigned ({counselorBreakdown.unassignedTotal})</option>
                    )}
                  </select>
                </div>
              )}

              {isAdmin && (
                <div>
                  <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Partner Agent
                  </label>
                  <select
                    value={referrerFilter}
                    onChange={(e) => {
                      setReferrerFilter(e.target.value);
                      if (e.target.value !== 'all') setChannelFilter('b2b');
                      setPage(1);
                    }}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-[#0f3a5c] focus:outline-none"
                  >
                    <option value="all">All Partners</option>
                    {channelCounts.topPartners.map(([partner, count]) => (
                      <option key={partner} value={partner}>
                        {partner} ({count})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-4 pt-1 sm:col-span-2 lg:col-span-6">
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-600">
                  <input
                    type="checkbox"
                    checked={hideWithdrawn}
                    onChange={(e) => {
                      setHideWithdrawn(e.target.checked);
                      setPage(1);
                    }}
                    className="rounded border-slate-300 text-[#0f3a5c]"
                  />
                  Hide withdrawn files
                </label>

                {activeTab === 'missing' && (
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-600">
                    <input
                      type="checkbox"
                      checked={missingIncludeWithdrawn}
                      onChange={(e) => {
                        setMissingIncludeWithdrawn(e.target.checked);
                        setPage(1);
                      }}
                      className="rounded border-slate-300 text-[#0f3a5c]"
                    />
                    Include withdrawn in Missing Docs
                  </label>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Admin Bulk Actions Bar (Only appears when rows are checked) */}
        {isAdmin && selectedIds.size > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-[#071c2e] px-4 py-2.5 text-xs text-white print:hidden">
            <div className="flex items-center gap-2 font-semibold">
              <Users2 size={14} className="text-emerald-300" />
              <span>{selectedIds.size} selected</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={bulkStage}
                onChange={(e) => setBulkStage(e.target.value)}
                className="rounded-lg border border-white/20 bg-white/10 px-2.5 py-1 text-xs font-medium text-white focus:outline-none"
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
                className="rounded-lg bg-emerald-600 px-3 py-1 font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                Move Stage
              </button>
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => handleBulkAction('delete')}
                className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1 font-bold text-white hover:bg-rose-500 disabled:opacity-50"
              >
                <Trash2 size={12} /> Delete
              </button>
              <button
                type="button"
                onClick={() => setSelectedIds(new Set())}
                className="rounded-lg px-2 py-1 text-slate-300 hover:text-white"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* 3. Mobile Cards (Screens < 768px) */}
        <div className="divide-y divide-slate-100 md:hidden print:hidden">
          {paginatedRows.length === 0 ? (
            <div className="px-4 py-12 text-center text-slate-500">
              <p className="text-sm font-semibold text-slate-700">No files in {activeTabLabel}.</p>
              <p className="mt-1 text-xs">Adjust filters or open a new application file.</p>
            </div>
          ) : (
            paginatedRows.map((row) => {
              const fileRef = formatFileReference(row);
              const stageDef = getStageDef(row.applicationStage);
              const badgeCls = STAGE_BADGE_CLASSES[stageDef.tone];
              const docsPct = row.docsTotal > 0 ? Math.round((row.docsReceived / row.docsTotal) * 100) : 0;
              const safeDrive = toSafeExternalUrl(row.driveLink);
              const isBusy = inlineBusyId === row.id;
              const missingList = Array.isArray(row.missingDocs) ? row.missingDocs : [];

              return (
                <div key={`m-${row.id}`} className="space-y-2.5 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className="rounded-md bg-[#0f3a5c]/10 px-2 py-0.5 font-mono text-[11px] font-bold text-[#0f3a5c]"
                          title="Permanent File Reference Number (SL)"
                        >
                          {fileRef}
                        </span>
                        <span className="text-[11px] font-semibold text-slate-600">
                          {row.country} · {row.assessIntake || 'TBD'}
                        </span>
                        {isB2BRow(row) && (
                          <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700">
                            B2B
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => openDossier(row.id, activeTab === 'missing' ? 'documents' : 'overview')}
                        className="mt-1 block truncate text-left text-sm font-bold text-slate-900 hover:text-[#0f3a5c]"
                      >
                        {row.name}
                      </button>
                      <p className="truncate text-xs text-slate-500">
                        {row.university || row.uniList || 'University TBD'}
                        {row.program ? ` · ${row.program}` : ''}
                      </p>
                    </div>
                    <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${badgeCls}`}>
                      {stageDef.shortLabel}
                    </span>
                  </div>

                  {activeTab === 'missing' && missingList.length > 0 ? (
                    <div className="flex flex-wrap gap-1">
                      {missingList.map((docName) => (
                        <span
                          key={docName}
                          className="rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-900"
                        >
                          {docName}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <div className="flex items-center gap-3 text-[11px] text-slate-500">
                      <span>
                        Docs: <strong className="text-slate-700">{row.docsReceived}/{row.docsTotal}</strong> ({docsPct}%)
                      </span>
                      {row.employeeName && <span>· {row.employeeName}</span>}
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <div className="flex items-center gap-1.5">
                      {safeDrive && (
                        <a
                          href={safeDrive}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Drive ↗
                        </a>
                      )}
                      {row.publicToken && (
                        <button
                          type="button"
                          onClick={() => handleCopyPortal(row)}
                          className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          {copiedId === row.id ? 'Copied' : 'Portal'}
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      {activeTab === 'docs' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            handleInlinePatch(row.id, { applicationStage: 'ready' }, `${row.name} marked Ready to Apply`)
                          }
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1.5 text-[11px] font-bold text-white disabled:opacity-50"
                        >
                          <Check size={11} /> Ready
                        </button>
                      )}
                      {activeTab === 'ready' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            handleInlinePatch(row.id, { applicationStage: 'submitted' }, `${row.name} marked Submitted`)
                          }
                          className="inline-flex items-center gap-1 rounded-lg bg-blue-700 px-2.5 py-1.5 text-[11px] font-bold text-white disabled:opacity-50"
                        >
                          Submitted <ArrowRight size={11} />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          openDossier(row.id, activeTab === 'missing' || activeTab === 'docs' ? 'documents' : 'overview')
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-[#0f3a5c] px-3 py-1.5 text-[11px] font-bold text-white"
                      >
                        {activeTab === 'missing' ? 'Docs' : 'Open'} <ArrowRight size={11} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* 4. Clean Unified Desktop Table (Screens >= 768px) */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[960px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                {isAdmin && activeTab === 'all' && (
                  <th className="w-10 px-3 py-3 print:hidden">
                    <input
                      type="checkbox"
                      checked={paginatedRows.length > 0 && paginatedRows.every((r) => selectedIds.has(r.id))}
                      onChange={toggleSelectAllPage}
                      aria-label="Select all on page"
                      className="rounded border-slate-300 text-[#0f3a5c]"
                    />
                  </th>
                )}
                <th className="w-28 whitespace-nowrap px-3 py-3">
                  <button
                    type="button"
                    onClick={() => toggleColumnSort('ref_asc', 'ref_desc')}
                    className="inline-flex items-center gap-1 uppercase tracking-wider hover:text-slate-900"
                    title="Permanent file reference number (SL) — never changes on filter or sort"
                  >
                    SL (Ref No.) {renderSortIcon('ref_asc', 'ref_desc')}
                  </button>
                </th>
                <th className="px-3 py-3">
                  <button
                    type="button"
                    onClick={() => toggleColumnSort('name_asc', 'name_desc')}
                    className="inline-flex items-center gap-1 uppercase tracking-wider hover:text-slate-900"
                  >
                    Student {renderSortIcon('name_asc', 'name_desc')}
                  </button>
                </th>
                <th className="px-3 py-3">
                  <button
                    type="button"
                    onClick={() => toggleColumnSort('intake_asc', 'intake_desc', true)}
                    className="inline-flex items-center gap-1 uppercase tracking-wider hover:text-slate-900"
                  >
                    Country &amp; Intake {renderSortIcon('intake_asc', 'intake_desc')}
                  </button>
                </th>
                {activeTab === 'missing' ? (
                  <th className="px-3 py-3">Missing Documents</th>
                ) : (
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
                )}
                {(activeTab === 'all' || activeTab === 'missing') && (
                  <th className="px-3 py-3">
                    <button
                      type="button"
                      onClick={() => toggleColumnSort('stage_asc', 'stage_desc', true)}
                      className="inline-flex items-center gap-1 uppercase tracking-wider hover:text-slate-900"
                    >
                      Stage {renderSortIcon('stage_asc', 'stage_desc')}
                    </button>
                  </th>
                )}
                {activeTab !== 'missing' && (
                  <th className="px-3 py-3">
                    <button
                      type="button"
                      onClick={() => toggleColumnSort('docs_asc', 'docs_desc', true)}
                      className="inline-flex items-center gap-1 uppercase tracking-wider hover:text-slate-900"
                    >
                      Docs {renderSortIcon('docs_asc', 'docs_desc')}
                    </button>
                  </th>
                )}
                <th className="px-3 py-3">
                  <button
                    type="button"
                    onClick={() => {
                      setSortBy((prev) => (prev === 'counselor_asc' ? 'default' : 'counselor_asc'));
                      setPage(1);
                    }}
                    className="inline-flex items-center gap-1 uppercase tracking-wider hover:text-slate-900"
                  >
                    Counselor {renderSortIcon('counselor_asc')}
                  </button>
                </th>
                {canAccessFinance && activeTab === 'all' && (
                  <th className="px-3 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => toggleColumnSort('paid_asc', 'paid_desc', true)}
                      className="inline-flex items-center justify-end gap-1 uppercase tracking-wider hover:text-slate-900"
                    >
                      Paid {renderSortIcon('paid_asc', 'paid_desc')}
                    </button>
                  </th>
                )}
                <th className="px-3 py-3 text-right print:hidden">Action</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {paginatedRows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-6 py-14 text-center text-slate-500">
                    <p className="text-sm font-semibold text-slate-700">
                      {activeTab === 'missing'
                        ? 'No missing documents in this filter scope.'
                        : activeTab === 'ready'
                          ? 'No student files currently waiting in Ready to Apply.'
                          : activeTab === 'docs'
                            ? 'No student files currently in Document Collection.'
                            : 'No application files match the current filters.'}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      {hasActiveFilters
                        ? 'Try clearing filters or switching to All Years.'
                        : 'Click + New File above to open a student application.'}
                    </p>
                  </td>
                </tr>
              ) : (
                paginatedRows.map((row) => {
                  const fileRef = formatFileReference(row);
                  const stageDef = getStageDef(row.applicationStage);
                  const badgeCls = STAGE_BADGE_CLASSES[stageDef.tone];
                  const docsPct = row.docsTotal > 0 ? Math.round((row.docsReceived / row.docsTotal) * 100) : 0;
                  const safeDrive = toSafeExternalUrl(row.driveLink);
                  const isBusy = inlineBusyId === row.id;
                  const b2b = isB2BRow(row);
                  const missingList = Array.isArray(row.missingDocs) ? row.missingDocs : [];
                  const showEmbassyPill =
                    row.embassyStatus && row.embassyStatus !== 'Pending' && row.embassyStatus !== 'N/A';

                  return (
                    <tr key={row.id} className="group transition hover:bg-slate-50/80">
                      {/* Bulk checkbox (Admin on All Files) */}
                      {isAdmin && activeTab === 'all' && (
                        <td className="px-3 py-3 align-middle print:hidden">
                          <input
                            type="checkbox"
                            checked={selectedIds.has(row.id)}
                            onChange={() => toggleRowSelect(row.id)}
                            aria-label={`Select ${row.name}`}
                            className="rounded border-slate-300 text-[#0f3a5c]"
                          />
                        </td>
                      )}

                      {/* Permanent SL = File Reference Number (Never changes) */}
                      <td className="whitespace-nowrap px-3 py-3 align-middle">
                        <span
                          className="inline-block rounded-md bg-slate-100 px-2 py-1 font-mono text-[11px] font-bold tabular-nums text-[#0f3a5c]"
                          title="Fixed file reference number (SL)"
                        >
                          {fileRef}
                        </span>
                      </td>

                      {/* Student Name + Clean Metadata */}
                      <td className="px-3 py-3 align-middle">
                        <button
                          type="button"
                          onClick={() =>
                            openDossier(row.id, activeTab === 'missing' ? 'documents' : 'overview')
                          }
                          className="text-left"
                        >
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-slate-900 group-hover:text-[#0f3a5c] group-hover:underline">
                              {row.name}
                            </span>
                            {b2b && (
                              <span
                                className="inline-flex items-center gap-0.5 rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700"
                                title={row.referrer ? `Partner: ${row.referrer}` : 'B2B Partner'}
                              >
                                <Handshake size={9} /> B2B
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                            {row.passport && <span className="font-mono">{row.passport}</span>}
                            {row.phone && row.phone !== '—' && <span>{row.phone}</span>}
                            {!row.passport && (!row.phone || row.phone === '—') && row.source && (
                              <span>{getSourceCategoryDef(categorizeLeadSource(row.source, null, row.channelType)).shortLabel}</span>
                            )}
                          </div>
                        </button>
                      </td>

                      {/* Country, Intake & File Date */}
                      <td className="whitespace-nowrap px-3 py-3 align-middle">
                        <div className="font-semibold text-slate-800">
                          {row.country}
                          <span className="font-normal text-slate-400"> · </span>
                          <span>{row.assessIntake || 'TBD'}</span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500">
                          {row.degree ? `${row.degree} · ` : ''}
                          {formatTrackerDate(row.createdAt)}
                        </div>
                      </td>

                      {/* University & Program OR Missing Document Chips */}
                      {activeTab === 'missing' ? (
                        <td className="max-w-[380px] px-3 py-3 align-middle">
                          <div className="flex flex-wrap gap-1">
                            {missingList.map((docName) => {
                              const activeDoc = missingDocTypeFilter === docName;
                              return (
                                <button
                                  key={docName}
                                  type="button"
                                  onClick={() => {
                                    setMissingDocTypeFilter(activeDoc ? 'all' : docName);
                                    setPage(1);
                                  }}
                                  className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold transition ${
                                    activeDoc
                                      ? 'border-[#0f3a5c] bg-[#0f3a5c] text-white'
                                      : 'border-amber-200 bg-amber-50 text-amber-950 hover:border-amber-400'
                                  }`}
                                >
                                  {docName}
                                </button>
                              );
                            })}
                          </div>
                        </td>
                      ) : (
                        <td className="max-w-[240px] px-3 py-3 align-middle">
                          <div
                            className="truncate font-medium text-slate-800"
                            title={row.university || row.uniList || ''}
                          >
                            {row.university || row.uniList || <span className="text-slate-400">University TBD</span>}
                          </div>
                          {row.program && (
                            <div className="mt-0.5 truncate text-[11px] text-slate-500" title={row.program}>
                              {row.program}
                            </div>
                          )}
                        </td>
                      )}

                      {/* Stage (Inline dropdown on All Files; clean pill on Missing Docs) */}
                      {(activeTab === 'all' || activeTab === 'missing') && (
                        <td className="px-3 py-3 align-middle">
                          {activeTab === 'all' ? (
                            <select
                              disabled={isBusy}
                              value={stageDef.key}
                              aria-label={`Stage for ${row.name}`}
                              onChange={(e) =>
                                handleInlinePatch(
                                  row.id,
                                  { applicationStage: e.target.value },
                                  `${row.name} → ${getStageDef(e.target.value).label}`,
                                )
                              }
                              className={`w-full max-w-[148px] cursor-pointer rounded-lg border px-2 py-1 text-[11px] font-bold focus:outline-none print:border-0 print:bg-transparent ${badgeCls}`}
                            >
                              {APPLICATION_TRACKER_STAGES.map((st) => (
                                <option key={st.key} value={st.key} className="bg-white text-slate-900">
                                  {st.shortLabel}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span
                              className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${badgeCls}`}
                            >
                              {stageDef.shortLabel}
                            </span>
                          )}
                          {showEmbassyPill && (
                            <div className="mt-1 text-[10px] font-semibold text-emerald-700">
                              Embassy: {row.embassyStatus}
                            </div>
                          )}
                        </td>
                      )}

                      {/* Docs Completion */}
                      {activeTab !== 'missing' && (
                        <td className="px-3 py-3 align-middle">
                          <button
                            type="button"
                            onClick={() => openDossier(row.id, 'documents')}
                            title={
                              missingList.length > 0
                                ? `Missing: ${missingList.join(', ')}`
                                : 'Open document checklist'
                            }
                            className="w-24 text-left"
                          >
                            <div className="flex items-center justify-between text-[11px] font-semibold tabular-nums">
                              <span className={missingList.length > 0 ? 'text-amber-800' : 'text-emerald-700'}>
                                {row.docsReceived}/{row.docsTotal}
                              </span>
                              <span className="text-[10px] text-slate-400">{docsPct}%</span>
                            </div>
                            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                              <div
                                className={`h-full rounded-full ${
                                  docsPct >= 100
                                    ? 'bg-[#0b7a53]'
                                    : docsPct >= 50
                                      ? 'bg-blue-600'
                                      : 'bg-amber-500'
                                }`}
                                style={{ width: `${docsPct}%` }}
                              />
                            </div>
                            {missingList.length > 0 ? (
                              <span className="mt-0.5 inline-flex items-center gap-0.5 text-[10px] font-semibold text-amber-700 hover:underline">
                                <AlertTriangle size={9} /> {missingList.length} left
                              </span>
                            ) : row.docsTotal > 0 ? (
                              <span className="mt-0.5 inline-flex items-center gap-0.5 text-[10px] font-semibold text-emerald-700">
                                <Check size={9} /> Ready
                              </span>
                            ) : null}
                          </button>
                        </td>
                      )}

                      {/* Counselor */}
                      <td className="px-3 py-3 align-middle">
                        {isAdmin && activeTab === 'all' ? (
                          <select
                            disabled={isBusy}
                            value={row.assignedEmployeeId || ''}
                            aria-label={`Counselor for ${row.name}`}
                            onChange={(e) =>
                              handleInlinePatch(
                                row.id,
                                { assignedEmployeeId: e.target.value || null },
                                `${row.name} counselor updated`,
                              )
                            }
                            className="max-w-[140px] cursor-pointer rounded-lg border border-transparent bg-transparent px-1.5 py-1 text-xs font-medium text-slate-700 transition hover:border-slate-200 hover:bg-white focus:border-[#0f3a5c] focus:bg-white focus:outline-none"
                          >
                            <option value="">Unassigned</option>
                            {employees.map((emp) => (
                              <option key={emp.id} value={emp.id}>
                                {emp.name}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-xs font-medium text-slate-700">
                            {row.employeeName || <span className="text-slate-400">Unassigned</span>}
                          </span>
                        )}
                        {b2b && row.referrer && (() => {
                          const matchedPortal = (data?.meta.partnerAgents ?? []).find(
                            (pa) =>
                              pa.agencyCode &&
                              matchesTrackerReferrerToPartner(row.referrer, {
                                code: pa.agencyCode,
                                name: pa.value,
                              }),
                          );
                          return (
                            <div className="mt-0.5 flex flex-wrap items-center gap-1 px-1.5 text-[10px] font-medium text-indigo-700">
                              <span>{row.referrer}</span>
                              {matchedPortal?.agencyCode && (
                                <span
                                  className="rounded bg-emerald-50 px-1 py-0.2 font-mono text-[9px] font-bold text-emerald-700 ring-1 ring-emerald-200"
                                  title={`Aligned with B2B Portal agency ${matchedPortal.value}`}
                                >
                                  {matchedPortal.agencyCode}
                                </span>
                              )}
                            </div>
                          );
                        })()}
                      </td>

                      {/* Paid (Finance-admin only, All Files tab) */}
                      {canAccessFinance && activeTab === 'all' && (
                        <td className="whitespace-nowrap px-3 py-3 text-right align-middle tabular-nums">
                          {row.financeReceivedTotal && row.financeReceivedTotal > 0 ? (
                            <span className="font-bold text-[#0b7a53]">{formatBdt(row.financeReceivedTotal)}</span>
                          ) : Number(row.paidAmount || 0) > 0 ? (
                            <span className="font-bold text-[#0b7a53]">{formatBdt(Number(row.paidAmount))}</span>
                          ) : Number(row.deposit || 0) > 0 ? (
                            <span className="font-medium text-slate-700">{formatBdt(Number(row.deposit))}</span>
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </td>
                      )}

                      {/* Context-Smart Quick Actions */}
                      <td className="whitespace-nowrap px-3 py-3 text-right align-middle print:hidden">
                        <div className="inline-flex items-center justify-end gap-1">
                          {safeDrive && (
                            <a
                              href={safeDrive}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="rounded-lg border border-slate-200 bg-white p-1.5 text-emerald-700 transition hover:border-emerald-300 hover:bg-emerald-50"
                              title="Open Google Drive Folder"
                            >
                              <ExternalLink size={13} />
                            </a>
                          )}

                          {activeTab === 'all' && row.publicToken && (
                            <button
                              type="button"
                              onClick={() => handleCopyPortal(row)}
                              className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
                              title="Copy student tracking link"
                            >
                              {copiedId === row.id ? (
                                <Check size={13} className="text-emerald-600" />
                              ) : (
                                <Copy size={13} />
                              )}
                            </button>
                          )}

                          {activeTab === 'docs' && (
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
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1.5 text-[11px] font-bold text-white transition hover:bg-emerald-800 disabled:opacity-50"
                            >
                              <Check size={11} /> Mark Ready
                            </button>
                          )}

                          {activeTab === 'ready' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                handleInlinePatch(
                                  row.id,
                                  { applicationStage: 'submitted' },
                                  `${row.name} marked Submitted`,
                                )
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-blue-700 px-2.5 py-1.5 text-[11px] font-bold text-white transition hover:bg-blue-800 disabled:opacity-50"
                            >
                              Submitted <ArrowRight size={11} />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() =>
                              openDossier(
                                row.id,
                                activeTab === 'missing' || activeTab === 'docs' ? 'documents' : 'overview',
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 transition hover:border-[#0f3a5c] hover:bg-[#0f3a5c] hover:text-white"
                          >
                            {activeTab === 'missing' ? 'Docs' : 'Open'}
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

        {/* 5. Clean Pagination Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/70 px-4 py-2.5 text-xs print:hidden">
          <div className="flex items-center gap-3 text-slate-500">
            <span className="tabular-nums">
              Showing{' '}
              <strong className="text-slate-800">
                {visibleRows.length === 0 ? 0 : pageStartIndex + 1}–
                {Math.min(pageStartIndex + paginatedRows.length, visibleRows.length)}
              </strong>{' '}
              of <strong className="text-slate-800">{visibleRows.length}</strong>
            </span>
            <select
              aria-label="Rows per page"
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700 focus:outline-none"
            >
              <option value={25}>25 / page</option>
              <option value={50}>50 / page</option>
              <option value={100}>100 / page</option>
              <option value={9999}>Show all</option>
            </select>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center gap-1.5">
              <span className="mr-1 tabular-nums text-slate-500">
                Page {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                aria-label="Previous page"
                className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
              >
                <ChevronLeft size={14} />
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                aria-label="Next page"
                className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          )}
        </div>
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
        partnerAgents={data?.meta.partnerAgents ?? []}
        promotableLeads={data?.meta.promotableLeads ?? []}
        onClose={() => setNewModalOpen(false)}
        onCreated={(createdId) => {
          flashNotice('ok', 'Application file opened with permanent Ref No. (SL).');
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
        referrers={data?.meta.referrers ?? []}
        partnerAgents={data?.meta.partnerAgents ?? []}
        onClose={() => setActiveDrawerId(null)}
        onMutated={() => void loadApplications(true)}
      />
    </div>
  );
}
