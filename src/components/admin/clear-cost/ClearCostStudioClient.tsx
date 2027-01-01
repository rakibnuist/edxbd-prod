'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  AlertTriangle,
  BedDouble,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  Download,
  ExternalLink,
  FileCheck2,
  GraduationCap,
  History,
  Loader2,
  MessageCircle,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Users2,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { isAdminRole } from '@/lib/auth';
import {
  CLEARCOST_PACKAGES,
  DEFAULT_REFERENCE_FX_BDT,
  DUE_STAGE_LABELS,
  REFUND_STATUS_LABELS,
  applyScholarshipTierToLineItems,
  buildEduExpressServiceLineItems,
  calculateSheetTotals,
  formatCurrencyMap,
  formatMoney,
  resolveDestinationPackage,
  type ClearCostProtectionOption,
  type ClearCostScholarshipTier,
  type SerializedIssuedClearCost,
} from '@/lib/clear-cost-policy';
import { buildAlignedProgramClearCostData } from '@/lib/clear-cost-program-builder';
import {
  normalizeClearCostDegreeLevel,
  type ClearCostBlueprintData,
} from '@/lib/clear-cost-blueprint-shared';
import { validateClearCostSheet } from '@/lib/clear-cost-validator';
import { buildWhatsAppUrl } from '@/lib/wa-templates';
import type { UniversityProgramDetail } from '@/types/university-profile';
import type { UniversityScholarshipOption } from '@/types/university-scholarship';
import BlueprintEditorModal from './BlueprintEditorModal';

type TabKey = 'generator' | 'blueprints' | 'registry';

interface UniversityReadinessRow {
  id: string;
  slug: string;
  name: string;
  city: string;
  country: string;
  degree: string;
  tuition: string;
  programCount: number;
  scholarshipCount: number;
  verifiedBlueprintCount: number;
  draftBlueprintCount: number;
  blueprints: Array<{
    id: string;
    degreeLevel: string;
    verificationStatus: string;
    scholarshipCount: number;
    noScholarshipConfirmed: boolean;
    updatedAt: string;
  }>;
}

interface LoadedCatalogUniversity {
  university: {
    id: string;
    slug: string;
    name: string;
    city: string;
    country: string;
    documents: string[];
  };
  programs: UniversityProgramDetail[];
  scholarshipOptions: UniversityScholarshipOption[];
  blueprints: ClearCostBlueprintData[];
  degreeLevels: string[];
}

interface LeadPickOption {
  id: string;
  name: string;
  phone: string;
  email?: string;
  country: string;
  university: string | null;
  program: string | null;
  degree: string | null;
  status?: string;
  isApplication?: boolean;
  intake: string;
  leadRef: string;
  publicToken: string | null;
}

const INTAKE_OPTIONS = ['September 2027', 'March 2027', 'September 2026', 'January 2027', 'May 2027'];

export default function ClearCostStudioClient() {
  const { user } = useAuth();
  const isAdmin = isAdminRole(user?.role);

  const [activeTab, setActiveTab] = useState<TabKey>('generator');

  // KPI & Registry state
  const [registrySheets, setRegistrySheets] = useState<SerializedIssuedClearCost[]>([]);
  const [stats, setStats] = useState({
    totalSheets: 0,
    activeSheets: 0,
    verifiedBlueprints: 0,
    draftBlueprints: 0,
  });
  const [registrySearch, setRegistrySearch] = useState('');
  const [loadingRegistry, setLoadingRegistry] = useState(false);
  const [registryTick, setRegistryTick] = useState(0);

  // Full University Catalog (all active universities across all 12 destinations)
  const [allUniversities, setAllUniversities] = useState<UniversityReadinessRow[]>([]);
  const [availableCountries, setAvailableCountries] = useState<Array<{ country: string; count: number }>>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [catalogTick, setCatalogTick] = useState(0);

  // Blueprint Directory filters (Tab 2)
  const [bpSearch, setBpSearch] = useState('');
  const [bpCountry, setBpCountry] = useState('all');
  const [bpFilter, setBpFilter] = useState<'all' | 'verified' | 'needs_blueprint'>('all');

  // Blueprint Editor Modal state
  const [editingTarget, setEditingTarget] = useState<{ slug: string; degreeLevel?: string } | null>(null);

  // Generator Tab State (Step 1)
  const [uniQuery, setUniQuery] = useState('');
  const [uniCountry, setUniCountry] = useState('all');
  const [uniVerifiedOnly, setUniVerifiedOnly] = useState(false);
  const [loadedUni, setLoadedUni] = useState<LoadedCatalogUniversity | null>(null);
  const [loadingUni, setLoadingUni] = useState(false);
  const [selectedProgramId, setSelectedProgramId] = useState('');
  const [customProgramName, setCustomProgramName] = useState('');
  const [customDegreeLevel, setCustomDegreeLevel] = useState('Master');

  // Student target (existing lead OR walk-in)
  const [recipientMode, setRecipientMode] = useState<'walkin' | 'existing_lead'>('walkin');
  const [studentName, setStudentName] = useState('');
  const [studentPhone, setStudentPhone] = useState('');
  const [leadQuery, setLeadQuery] = useState('');
  const [leadTypeFilter, setLeadTypeFilter] = useState<'all' | 'leads' | 'applications'>('all');
  const [allLeads, setAllLeads] = useState<LeadPickOption[]>([]);
  const [loadingLeads, setLoadingLeads] = useState(false);
  const [leadsTick, setLeadsTick] = useState(0);
  const [selectedLead, setSelectedLead] = useState<LeadPickOption | null>(null);

  // Sheet options
  const [intake, setIntake] = useState('September 2027');
  const [protectionOption, setProtectionOption] = useState<ClearCostProtectionOption>('OPTION_A_DOCS');
  const [fxRateInput, setFxRateInput] = useState('17.5');

  // Active Scholarship Payable-Fee Calculator ('auto' picks any 1st-Year Free default tier automatically!)
  const [appliedScholarshipIdx, setAppliedScholarshipIdx] = useState<string>('auto'); // 'auto' | 'none' | '0' | '1' ... | 'custom'
  const [scholarshipConfirmed, setScholarshipConfirmed] = useState<boolean>(false);
  const [customScholName, setCustomScholName] = useState('University Scholarship');
  const [customTuitionPct, setCustomTuitionPct] = useState('100');
  const [customWaivesDorm, setCustomWaivesDorm] = useState(false);
  const [customWaivesIns, setCustomWaivesIns] = useState(false);
  const [customStipend, setCustomStipend] = useState('');

  // Generation actions
  const [busyAction, setBusyAction] = useState<'pdf' | 'issue' | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [issuedResult, setIssuedResult] = useState<{
    sheet: SerializedIssuedClearCost;
    portalUrl: string | null;
    phone?: string;
  } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const refreshRegistry = useCallback(() => setRegistryTick((t) => t + 1), []);
  const refreshCatalog = useCallback(() => setCatalogTick((t) => t + 1), []);

  useEffect(() => {
    let active = true;
    const t = setTimeout(async () => {
      setLoadingRegistry(true);
      try {
        const res = await fetch(`/api/admin/clear-cost/sheets?q=${encodeURIComponent(registrySearch)}`, {
          cache: 'no-store',
        });
        if (!res.ok || !active) return;
        const json = await res.json();
        if (!active) return;
        setRegistrySheets(json.sheets || []);
        if (json.stats) setStats(json.stats);
      } finally {
        if (active) setLoadingRegistry(false);
      }
    }, 100);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [registrySearch, registryTick]);

  // Load ALL active universities once (for instant zero-cap Step 1 picker & Tab 2 Blueprint directory)
  useEffect(() => {
    let active = true;
    const loadAll = async () => {
      setLoadingCatalog(true);
      try {
        const res = await fetch('/api/admin/clear-cost/catalog', { cache: 'no-store' });
        if (!res.ok || !active) return;
        const json = await res.json();
        if (!active) return;
        setAllUniversities(json.universities || []);
        setAvailableCountries(json.countries || []);
      } finally {
        if (active) setLoadingCatalog(false);
      }
    };
    loadAll();
    return () => {
      active = false;
    };
  }, [catalogTick]);

  const matchesUniversityQuery = useCallback((u: UniversityReadinessRow, rawQuery: string) => {
    const q = rawQuery.trim().toLowerCase();
    if (!q) return true;
    const aliases = [q];
    if (q === 'uk') aliases.push('united kingdom');
    if (q === 'korea') aliases.push('south korea');
    if (q.includes('north cyprus') || q === 'trnc') aliases.push('cyprus');
    const hay = `${u.name} ${u.slug} ${u.city} ${u.country}`.toLowerCase();
    if (aliases.some((a) => hay.includes(a))) return true;
    const initials = u.name
      .split(/[\s,\-()]+/)
      .filter((w) => w && !/^(of|and|the|in|for|at|to)$/i.test(w))
      .map((w) => w[0])
      .join('')
      .toLowerCase();
    return initials.includes(q);
  }, []);

  // Filtered list for Step 1 (ALL matching universities — zero artificial cap!)
  const uniHits = useMemo(() => {
    const q = uniQuery.trim().toLowerCase();
    const list = allUniversities.filter((u) => {
      if (uniCountry !== 'all' && u.country !== uniCountry) return false;
      if (uniVerifiedOnly && u.verifiedBlueprintCount === 0) return false;
      return matchesUniversityQuery(u, q);
    });
    if (!q) return list;
    return [...list].sort((a, b) => {
      const aExact = a.slug.toLowerCase() === q ? 1 : 0;
      const bExact = b.slug.toLowerCase() === q ? 1 : 0;
      if (bExact !== aExact) return bExact - aExact;
      if (b.verifiedBlueprintCount !== a.verifiedBlueprintCount) {
        return b.verifiedBlueprintCount - a.verifiedBlueprintCount;
      }
      return a.name.localeCompare(b.name);
    });
  }, [allUniversities, uniCountry, uniVerifiedOnly, uniQuery, matchesUniversityQuery]);

  // Filtered list for Tab 2 Blueprint Directory (ALL matching universities!)
  const readinessRows = useMemo(() => {
    return allUniversities.filter((u) => {
      if (bpCountry !== 'all' && u.country !== bpCountry) return false;
      if (bpFilter === 'verified' && u.verifiedBlueprintCount === 0) return false;
      if (bpFilter === 'needs_blueprint' && u.verifiedBlueprintCount > 0) return false;
      return matchesUniversityQuery(u, bpSearch);
    });
  }, [allUniversities, bpCountry, bpFilter, bpSearch, matchesUniversityQuery]);

  // Load ALL permitted B2C student leads & applications once (zero artificial 25-lead cap)
  useEffect(() => {
    let active = true;
    const loadLeads = async () => {
      setLoadingLeads(true);
      try {
        const res = await fetch('/api/admin/clear-cost/sheets?mode=leads', {
          cache: 'no-store',
        });
        if (!res.ok || !active) return;
        const json = await res.json();
        if (active) setAllLeads(json.leads || []);
      } finally {
        if (active) setLoadingLeads(false);
      }
    };
    loadLeads();
    return () => {
      active = false;
    };
  }, [leadsTick]);

  const leadOptions = useMemo(() => {
    const q = leadQuery.trim().toLowerCase();
    const digitsNeedle = leadQuery.replace(/\D/g, '');
    return allLeads.filter((l) => {
      if (leadTypeFilter === 'leads' && l.isApplication) return false;
      if (leadTypeFilter === 'applications' && !l.isApplication) return false;
      if (!q) return true;
      const hay = `${l.name} ${l.phone} ${l.email || ''} ${l.leadRef} ${l.university || ''} ${l.country} ${l.program || ''} ${l.status || ''}`.toLowerCase();
      if (hay.includes(q)) return true;
      if (digitsNeedle.length >= 4) {
        const phoneDigits = (l.phone || '').replace(/\D/g, '');
        if (phoneDigits.includes(digitsNeedle)) return true;
      }
      return false;
    });
  }, [allLeads, leadQuery, leadTypeFilter]);

  const loadUniversityForGenerator = useCallback(async (slug: string) => {
    setLoadingUni(true);
    setActionError(null);
    setIssuedResult(null);
    try {
      const res = await fetch(`/api/admin/clear-cost/catalog?slug=${encodeURIComponent(slug)}`, {
        cache: 'no-store',
      });
      if (!res.ok) throw new Error('Could not load university data.');
      const json = (await res.json()) as LoadedCatalogUniversity;
      setLoadedUni(json);
      const firstProg = json.programs[0];
      setSelectedProgramId(firstProg?.id || '__custom__');
      setCustomProgramName(firstProg?.name || '');
      setCustomDegreeLevel(normalizeClearCostDegreeLevel(firstProg?.level || json.degreeLevels[0] || 'Bachelor'));
      setAppliedScholarshipIdx('auto');
      setScholarshipConfirmed(false);

      const pkg = resolveDestinationPackage(json.university.country);
      setProtectionOption(pkg.defaultProtectionOption);
      const defaultFx =
        DEFAULT_REFERENCE_FX_BDT[
          json.blueprints[0]?.studyCurrency ||
            (json.university.country.toLowerCase().includes('china') ? 'CNY' : 'USD')
        ];
      setFxRateInput(defaultFx ? String(defaultFx) : '');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to load university.');
    } finally {
      setLoadingUni(false);
    }
  }, []);

  const selectedProgram = useMemo(() => {
    if (!loadedUni) return undefined;
    if (selectedProgramId === '__custom__') {
      return {
        id: '__custom__',
        name: customProgramName || 'Selected Program',
        level: customDegreeLevel,
        languages: ['English'],
        duration: '',
        qualifications: [],
        languageRequirements: [],
        documents: loadedUni.university.documents,
        notes: [],
        fees: [],
      } as UniversityProgramDetail;
    }
    return loadedUni.programs.find((p) => p.id === selectedProgramId) || loadedUni.programs[0];
  }, [loadedUni, selectedProgramId, customProgramName, customDegreeLevel]);

  const aligned = useMemo(() => {
    if (!loadedUni) return null;
    return buildAlignedProgramClearCostData({
      universityName: loadedUni.university.name,
      country: loadedUni.university.country,
      program: selectedProgram,
      scholarshipOptions: loadedUni.scholarshipOptions,
      fallbackDocuments: loadedUni.university.documents,
      blueprints: loadedUni.blueprints,
    });
  }, [loadedUni, selectedProgram]);

  const pkg = useMemo(
    () => resolveDestinationPackage(loadedUni?.university.country || 'China'),
    [loadedUni],
  );

  const fxRateToBdt = useMemo(() => {
    const n = Number(fxRateInput.trim());
    return fxRateInput.trim() && Number.isFinite(n) && n > 0 ? n : null;
  }, [fxRateInput]);

  const resolvedScholarshipIdx = useMemo<string>(() => {
    if (!aligned) return 'none';
    if (appliedScholarshipIdx === 'auto') {
      const autoIdx = aligned.scholarshipTiers.findIndex((t) => Boolean(t.defaultApplied));
      return autoIdx >= 0 ? String(autoIdx) : 'none';
    }
    return appliedScholarshipIdx;
  }, [aligned, appliedScholarshipIdx]);

  const activeScholarshipTier = useMemo<ClearCostScholarshipTier | null>(() => {
    if (!aligned || resolvedScholarshipIdx === 'none') return null;
    if (resolvedScholarshipIdx === 'custom') {
      const pct = Math.min(100, Math.max(0, Number(customTuitionPct) || 0));
      return {
        category: customScholName.trim() || 'University Scholarship',
        tuitionCoverage: pct > 0 ? `${pct}% Tuition Waiver` : 'Custom Award',
        dormCoverage: customWaivesDorm ? 'Free Dormitory' : 'Self-paid (lowest)',
        insuranceCoverage: customWaivesIns ? 'Covered' : 'Self-paid',
        stipend: customStipend.trim() || null,
        netFirstYearUniversityCost: null,
        currency: aligned.studyCurrency,
      };
    }
    const idx = Number(resolvedScholarshipIdx);
    return Number.isInteger(idx) && idx >= 0 ? aligned.scholarshipTiers[idx] || null : null;
  }, [
    aligned,
    resolvedScholarshipIdx,
    customScholName,
    customTuitionPct,
    customWaivesDorm,
    customWaivesIns,
    customStipend,
  ]);

  const appliedScholarship = useMemo(() => {
    if (!aligned) return null;
    return applyScholarshipTierToLineItems({
      baseLineItems: aligned.lineItems,
      tier: activeScholarshipTier,
      confirmed: scholarshipConfirmed,
      studyCurrency: aligned.studyCurrency,
    });
  }, [aligned, activeScholarshipTier, scholarshipConfirmed]);

  const serviceItems = useMemo(
    () =>
      buildEduExpressServiceLineItems(
        pkg,
        pkg.supportsProtectionOptions ? protectionOption : 'NONE',
        pkg.serviceFeeBdt,
      ),
    [pkg, protectionOption],
  );

  const allLineItems = useMemo(() => {
    if (!appliedScholarship) return [];
    return [...appliedScholarship.lineItems, ...serviceItems];
  }, [appliedScholarship, serviceItems]);

  const totals = useMemo(() => {
    if (!aligned) return null;
    return calculateSheetTotals(allLineItems, aligned.studyCurrency, fxRateToBdt);
  }, [allLineItems, aligned, fxRateToBdt]);

  const selfFundedTotals = useMemo(() => {
    if (!aligned) return null;
    return calculateSheetTotals([...aligned.lineItems, ...serviceItems], aligned.studyCurrency, fxRateToBdt);
  }, [aligned, serviceItems, fxRateToBdt]);

  const validation = useMemo(() => {
    if (!loadedUni || !aligned) return null;
    return validateClearCostSheet({
      universityName: loadedUni.university.name,
      city: loadedUni.university.city,
      country: loadedUni.university.country,
      degreeLevel: selectedProgram?.level || customDegreeLevel,
      programName: selectedProgram?.name || customProgramName,
      packageTier: pkg.tier,
      lineItems: aligned.lineItems,
      dormitoryOptions: aligned.dormitoryOptions,
      scholarshipTiers: aligned.scholarshipTiers,
      requiredDocuments: aligned.requiredDocuments,
      noScholarshipConfirmed: aligned.noScholarshipConfirmed,
      hasBlueprint: Boolean(aligned.activeBlueprint),
      blueprintVerified: aligned.sourceMode === 'verified_blueprint',
    });
  }, [loadedUni, aligned, selectedProgram, customDegreeLevel, customProgramName, pkg.tier]);

  const buildSheetPayload = () => {
    if (!loadedUni || !aligned || !selectedProgram || !appliedScholarship) return null;
    return {
      universityName: loadedUni.university.name,
      universitySlug: loadedUni.university.slug,
      city: loadedUni.university.city,
      country: loadedUni.university.country,
      programName: selectedProgram.name,
      degreeLevel: selectedProgram.level,
      intake,
      packageTier: pkg.tier,
      paymentProtectionOption: pkg.supportsProtectionOptions ? protectionOption : 'NONE',
      studyCurrency: aligned.studyCurrency,
      fxRateToBdt,
      scholarshipTitle: appliedScholarship.scholarshipTitle,
      scholarshipConfirmed: Boolean(activeScholarshipTier && scholarshipConfirmed),
      scholarshipNote: appliedScholarship.scholarshipNote,
      lineItems: appliedScholarship.lineItems,
      dormitoryOptions: aligned.dormitoryOptions,
      scholarshipTiers: aligned.scholarshipTiers,
      requiredDocuments: aligned.requiredDocuments,
      programRequirements: aligned.programRequirements,
      cscaRequirement: aligned.cscaRequirement,
      notes: aligned.counselorNotes,
    };
  };

  const handleInstantPdf = async () => {
    const base = buildSheetPayload();
    if (!base) return;
    setBusyAction('pdf');
    setActionError(null);
    try {
      const res = await fetch('/api/admin/clear-cost/sheets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'instant_pdf',
          studentName:
            recipientMode === 'existing_lead'
              ? selectedLead?.name || 'Prospective Student'
              : studentName.trim() || 'Prospective Student / Guardian',
          ...base,
        }),
      });
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || 'Could not generate ClearCost PDF.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `EduExpress-ClearCost-${base.universitySlug || 'sheet'}-${(base.degreeLevel || 'program')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'PDF download failed.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleIssueOfficial = async () => {
    const base = buildSheetPayload();
    if (!base) return;
    if (validation && validation.blockers.length > 0) {
      setActionError(`Fix blocker(s) first: ${validation.blockers.map((b) => b.title).join('; ')}`);
      return;
    }

    setBusyAction('issue');
    setActionError(null);
    setIssuedResult(null);
    try {
      if (recipientMode === 'existing_lead') {
        if (!selectedLead) {
          throw new Error('Select an existing B2C student lead first, or switch to Walk-In Student.');
        }
        const res = await fetch(`/api/admin/leads/${selectedLead.id}/clear-cost`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(base),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Failed to issue official ClearCost Sheet.');
        setIssuedResult({ sheet: json.sheet, portalUrl: json.portalUrl, phone: selectedLead.phone });
      } else {
        if (studentName.trim().length < 2 || studentPhone.trim().length < 6) {
          throw new Error('Enter Student Name and WhatsApp/Phone to register a walk-in lead and issue an official QR-verifiable sheet (or use Instant Desk PDF).');
        }
        const res = await fetch('/api/admin/clear-cost/sheets', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'create_lead_and_issue',
            studentName: studentName.trim(),
            studentPhone: studentPhone.trim(),
            ...base,
          }),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Failed to register lead and issue ClearCost Sheet.');
        setIssuedResult({ sheet: json.sheet, portalUrl: json.portalUrl, phone: studentPhone.trim() });
      }
      refreshRegistry();
      setLeadsTick((t) => t + 1);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to issue official ClearCost Sheet.');
    } finally {
      setBusyAction(null);
    }
  };

  const copyText = (key: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  return (
    <div className="space-y-6">
      {/* Executive Header Banner */}
      <div className="rounded-2xl border border-[#0c3733]/20 bg-gradient-to-r from-[#0c3733] via-[#0f4a42] to-[#0c3733] p-5 text-white shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e9a21b]/20 px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#e9a21b]">
              <ShieldCheck size={13} /> B2C Mistake-Proof ClearCost™ System
            </span>
            <h1 className="mt-2 text-xl font-black tracking-tight sm:text-2xl">
              EduExpress ClearCost™ Studio
            </h1>
            <p className="mt-1 max-w-2xl text-xs leading-5 text-white/80">
              Single source of truth for university fees, lowest + 2/1-bed dorms, formula-calculated Type A/B/C scholarships with stipends, and Page 2 Required Documents. Verify once in Blueprints — generate mistake-free B2C sheets in 30 seconds.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5 text-center">
            <div className="rounded-xl bg-white/10 px-3.5 py-2.5 backdrop-blur-xs">
              <p className="text-lg font-black text-[#e9a21b] tabular-nums">{stats.verifiedBlueprints}</p>
              <p className="text-[10px] font-bold uppercase tracking-wider text-white/75">Verified Blueprints</p>
            </div>
            <div className="rounded-xl bg-white/10 px-3.5 py-2.5 backdrop-blur-xs">
              <p className="text-lg font-black text-white tabular-nums">{stats.draftBlueprints}</p>
              <p className="text-[10px] font-bold uppercase tracking-wider text-white/75">Drafts</p>
            </div>
            <div className="rounded-xl bg-white/10 px-3.5 py-2.5 backdrop-blur-xs">
              <p className="text-lg font-black text-emerald-300 tabular-nums">{stats.activeSheets}</p>
              <p className="text-[10px] font-bold uppercase tracking-wider text-white/75">Active Sheets</p>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mt-5 flex flex-wrap gap-2 border-t border-white/15 pt-4">
          <button
            type="button"
            onClick={() => setActiveTab('generator')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition ${
              activeTab === 'generator'
                ? 'bg-[#e9a21b] text-[#101f1b] shadow-sm'
                : 'bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            <FileCheck2 size={15} /> 1. Quick B2C Sheet Generator
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('blueprints')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition ${
              activeTab === 'blueprints'
                ? 'bg-[#e9a21b] text-[#101f1b] shadow-sm'
                : 'bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            <Settings2 size={15} /> 2. University Blueprints &amp; Scholarships
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('registry')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition ${
              activeTab === 'registry'
                ? 'bg-[#e9a21b] text-[#101f1b] shadow-sm'
                : 'bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            <History size={15} /> 3. Issued B2C Registry ({stats.totalSheets})
          </button>
        </div>
      </div>

      {/* TAB 1: QUICK B2C SHEET GENERATOR */}
      {activeTab === 'generator' && (
        <div className="grid gap-6 xl:grid-cols-[380px_1fr]">
          {/* Left Column: 3-Step Selector */}
          <div className="space-y-4">
            {/* Step 1: Pick University */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#0c3733]">
                  Step 1 · Pick University &amp; Program
                </p>
                {loadedUni && isAdmin && (
                  <button
                    type="button"
                    onClick={() =>
                      setEditingTarget({
                        slug: loadedUni.university.slug,
                        degreeLevel: selectedProgram?.level || customDegreeLevel,
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-2.5 py-1 text-[11px] font-extrabold text-amber-950 hover:bg-amber-200"
                  >
                    <Settings2 size={12} /> Edit Blueprint
                  </button>
                )}
              </div>

              <div className="relative">
                <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  value={uniQuery}
                  onChange={(e) => setUniQuery(e.target.value)}
                  placeholder="Search all universities (HITSZ, NJUPT, NJIT, city, country)…"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-8 pr-3 text-xs font-semibold outline-none focus:border-[#0c3733] focus:bg-white"
                />
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={uniCountry}
                  onChange={(e) => setUniCountry(e.target.value)}
                  aria-label="Filter universities by destination country"
                  className="flex-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700"
                >
                  <option value="all">All Destinations ({allUniversities.length})</option>
                  {availableCountries.map((c) => (
                    <option key={c.country} value={c.country}>
                      {c.country} ({c.count})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setUniVerifiedOnly((v) => !v)}
                  className={`shrink-0 rounded-xl border px-2.5 py-1.5 text-[11px] font-extrabold transition ${
                    uniVerifiedOnly
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  ✓ Verified Only
                </button>
              </div>

              <div className="flex items-center justify-between text-[10.5px] font-semibold text-slate-500">
                <span>
                  Showing <strong className="text-slate-800">{uniHits.length}</strong> of{' '}
                  <strong className="text-slate-800">{allUniversities.length}</strong> universities
                </span>
                {(uniQuery || uniCountry !== 'all' || uniVerifiedOnly) && (
                  <button
                    type="button"
                    onClick={() => {
                      setUniQuery('');
                      setUniCountry('all');
                      setUniVerifiedOnly(false);
                    }}
                    className="font-bold text-[#0c3733] hover:underline"
                  >
                    Reset
                  </button>
                )}
              </div>

              <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 rounded-xl border border-slate-200">
                {loadingCatalog ? (
                  <div className="p-3 text-center text-xs text-slate-400">Loading all universities…</div>
                ) : uniHits.length === 0 ? (
                  <div className="p-3 text-center text-xs text-slate-400">No universities matched.</div>
                ) : (
                  uniHits.map((u) => {
                    const active = loadedUni?.university.slug === u.slug;
                    return (
                      <button
                        key={u.slug}
                        type="button"
                        onClick={() => loadUniversityForGenerator(u.slug)}
                        className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs transition ${
                          active ? 'bg-[#eef7f3] font-bold text-[#0c3733]' : 'hover:bg-slate-50 text-slate-800'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="truncate font-bold">{u.name}</p>
                          <p className="truncate text-[10px] text-slate-500">
                            {u.city}, {u.country} · {u.programCount} programs
                          </p>
                        </div>
                        {u.verifiedBlueprintCount > 0 ? (
                          <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800">
                            ✓ {u.verifiedBlueprintCount} Verified
                          </span>
                        ) : (
                          <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500">
                            Catalog
                          </span>
                        )}
                      </button>
                    );
                  })
                )}
              </div>

              {loadingUni && (
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <Loader2 size={14} className="animate-spin text-[#0c3733]" /> Loading programs &amp; Blueprint…
                </div>
              )}

              {loadedUni && (
                <div className="space-y-2.5 pt-1">
                  <label className="block text-[11px] font-bold text-slate-600">
                    Program ({loadedUni.programs.length} listed)
                    <select
                      value={selectedProgramId}
                      onChange={(e) => {
                        setSelectedProgramId(e.target.value);
                        setAppliedScholarshipIdx('auto');
                      }}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-900"
                    >
                      {loadedUni.programs.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.level} · {p.name}
                        </option>
                      ))}
                      <option value="__custom__">+ Custom Program Name</option>
                    </select>
                  </label>

                  {selectedProgramId === '__custom__' && (
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={customProgramName}
                        onChange={(e) => setCustomProgramName(e.target.value)}
                        placeholder="Program name"
                        className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs"
                      />
                      <select
                        value={customDegreeLevel}
                        onChange={(e) => setCustomDegreeLevel(e.target.value)}
                        className="rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-bold"
                      >
                        {['Bachelor', 'Master', 'PhD', 'MBBS', 'Diploma', 'Chinese Language'].map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Step 2: Student & Package Settings */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#0c3733]">
                Step 2 · B2C Student &amp; Package Options
              </p>

              <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setRecipientMode('walkin')}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-bold ${
                    recipientMode === 'walkin' ? 'bg-white text-[#0c3733] shadow-xs' : 'text-slate-600'
                  }`}
                >
                  <UserPlus size={13} /> Walk-In / Desk
                </button>
                  <button
                    type="button"
                    onClick={() => setRecipientMode('existing_lead')}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-bold ${
                      recipientMode === 'existing_lead' ? 'bg-white text-[#0c3733] shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    <Users2 size={13} /> Existing CRM ({allLeads.length})
                  </button>
              </div>

              {recipientMode === 'walkin' ? (
                <div className="grid gap-2.5">
                  <input
                    type="text"
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    placeholder="Student Full Name (optional for instant PDF)"
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold"
                  />
                  <input
                    type="text"
                    value={studentPhone}
                    onChange={(e) => setStudentPhone(e.target.value)}
                    placeholder="Phone / WhatsApp (required to save official QR sheet)"
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold"
                  />
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="relative">
                    <Search size={13} className="absolute left-3 top-2.5 text-slate-400" />
                    <input
                      type="text"
                      value={leadQuery}
                      onChange={(e) => setLeadQuery(e.target.value)}
                      placeholder="Search all students by name, phone, ref, university…"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-8 pr-3 text-xs font-semibold outline-none focus:border-[#0c3733] focus:bg-white"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex rounded-lg bg-slate-100 p-0.5 text-[10.5px] font-bold">
                      {(
                        [
                          ['all', `All (${allLeads.length})`],
                          ['leads', `Leads (${allLeads.filter((l) => !l.isApplication).length})`],
                          ['applications', `Apps (${allLeads.filter((l) => l.isApplication).length})`],
                        ] as const
                      ).map(([k, label]) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setLeadTypeFilter(k)}
                          className={`rounded-md px-2 py-1 transition ${
                            leadTypeFilter === k ? 'bg-white text-[#0c3733] shadow-xs' : 'text-slate-600'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <span className="text-[10px] font-semibold text-slate-500">
                      Showing <strong className="text-slate-800">{leadOptions.length}</strong>
                    </span>
                  </div>
                  <div className="max-h-56 overflow-y-auto divide-y divide-slate-100 rounded-xl border border-slate-200">
                    {loadingLeads ? (
                      <div className="p-3 text-center text-xs text-slate-400">Loading all CRM students…</div>
                    ) : leadOptions.length === 0 ? (
                      <div className="p-3 text-center text-xs text-slate-400">No students matched.</div>
                    ) : (
                      leadOptions.map((l) => (
                        <button
                          key={l.id}
                          type="button"
                          onClick={() => {
                            setSelectedLead(l);
                            if (l.intake) setIntake(l.intake);
                          }}
                          className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs transition ${
                            selectedLead?.id === l.id ? 'bg-[#eef7f3] font-bold text-[#0c3733]' : 'hover:bg-slate-50'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="truncate font-bold text-slate-900">
                              {l.name}{' '}
                              {l.isApplication && (
                                <span className="ml-1 rounded bg-emerald-100 px-1.5 py-0.5 text-[9px] font-extrabold text-emerald-800">
                                  APP
                                </span>
                              )}
                            </p>
                            <p className="truncate text-[10px] text-slate-500">
                              {l.phone}
                              {l.leadRef ? ` · ${l.leadRef}` : ''}
                              {l.university ? ` · ${l.university}` : ` · ${l.country}`}
                            </p>
                          </div>
                          {l.status && (
                            <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[9.5px] font-bold capitalize text-slate-600">
                              {l.status.replace(/_/g, ' ')}
                            </span>
                          )}
                        </button>
                      ))
                    )}
                  </div>
                  {selectedLead && (
                    <div className="flex items-center justify-between rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 text-[11px] font-bold text-emerald-900">
                      <span className="truncate">
                        Selected: {selectedLead.name} ({selectedLead.phone})
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelectedLead(null)}
                        className="ml-2 shrink-0 text-[10px] font-extrabold text-emerald-700 hover:underline"
                      >
                        Clear
                      </button>
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <label className="block text-[11px] font-bold text-slate-600">
                  Target Intake
                  <select
                    value={intake}
                    onChange={(e) => setIntake(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold"
                  >
                    {INTAKE_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-[11px] font-bold text-slate-600">
                  FX Rate ({aligned?.studyCurrency || 'CNY'} → BDT)
                  <input
                    type="number"
                    step="any"
                    value={fxRateInput}
                    onChange={(e) => setFxRateInput(e.target.value)}
                    placeholder="e.g. 17.5"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs font-bold tabular-nums"
                  />
                </label>
              </div>

              {pkg.supportsProtectionOptions ? (
                <label className="block text-[11px] font-bold text-slate-600">
                  China Payment Protection
                  <select
                    value={protectionOption}
                    onChange={(e) => setProtectionOption(e.target.value as ClearCostProtectionOption)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold"
                  >
                    <option value="OPTION_A_DOCS">Option A · BDT 0 deposit (Original custody)</option>
                    <option value="OPTION_B_15K_DEPOSIT">Option B · BDT 15,000 refundable deposit</option>
                  </select>
                </label>
              ) : (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs">
                  <p className="font-extrabold text-[#0c3733]">{pkg.label}</p>
                  <p className="text-[11px] text-slate-600">
                    {pkg.priceLabel} · {pkg.paymentTiming}
                  </p>
                </div>
              )}

              {/* Scholarship Payable-Fee Calculator (Marketing Target OR Confirmed Award) */}
              {aligned && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3 space-y-2.5">
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#0c3733]">
                    Apply Scholarship to Payable Fees
                    <select
                      value={resolvedScholarshipIdx}
                      onChange={(e) => setAppliedScholarshipIdx(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-amber-300 bg-white px-2.5 py-2 text-xs font-bold text-slate-900"
                    >
                      <option value="none">Self-Funded (Full Tuition — No Waiver Applied)</option>
                      {aligned.scholarshipTiers.map((tier, idx) => (
                        <option key={idx} value={String(idx)}>
                          {tier.category} · {tier.tuitionCoverage}
                          {tier.stipend ? ` + ${tier.stipend}` : ''}
                          {tier.netFirstYearUniversityCost !== null
                            ? ` (Net ${formatMoney(tier.netFirstYearUniversityCost, tier.currency)})`
                            : ''}
                        </option>
                      ))}
                      <option value="custom">+ Custom Award / Offer Letter Waiver</option>
                    </select>
                  </label>

                  {resolvedScholarshipIdx === 'custom' && (
                    <div className="grid gap-2 pt-1">
                      <div className="grid grid-cols-[1fr_80px] gap-1.5">
                        <input
                          type="text"
                          value={customScholName}
                          onChange={(e) => setCustomScholName(e.target.value)}
                          placeholder="Award name (e.g. Type A)"
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold"
                        />
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={customTuitionPct}
                          onChange={(e) => setCustomTuitionPct(e.target.value)}
                          placeholder="% Off"
                          className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-bold tabular-nums"
                        />
                      </div>
                      <input
                        type="text"
                        value={customStipend}
                        onChange={(e) => setCustomStipend(e.target.value)}
                        placeholder="Monthly Stipend (optional, e.g. CNY 1,500 / Month)"
                        className="rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
                      />
                      <div className="flex flex-wrap gap-3 text-[11px] font-semibold text-slate-700">
                        <label className="inline-flex items-center gap-1">
                          <input
                            type="checkbox"
                            checked={customWaivesDorm}
                            onChange={(e) => setCustomWaivesDorm(e.target.checked)}
                          />
                          Free Dormitory
                        </label>
                        <label className="inline-flex items-center gap-1">
                          <input
                            type="checkbox"
                            checked={customWaivesIns}
                            onChange={(e) => setCustomWaivesIns(e.target.checked)}
                          />
                          Insurance Covered
                        </label>
                      </div>
                    </div>
                  )}

                  {resolvedScholarshipIdx !== 'none' && (
                    <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-white p-1 border border-amber-200">
                      <button
                        type="button"
                        onClick={() => setScholarshipConfirmed(false)}
                        className={`rounded-md py-1.5 text-[10.5px] font-extrabold transition ${
                          !scholarshipConfirmed
                            ? 'bg-[#e9a21b] text-[#101f1b]'
                            : 'text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        Target / Marketing
                      </button>
                      <button
                        type="button"
                        onClick={() => setScholarshipConfirmed(true)}
                        className={`rounded-md py-1.5 text-[10.5px] font-extrabold transition ${
                          scholarshipConfirmed
                            ? 'bg-emerald-700 text-white'
                            : 'text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        Confirmed Award
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Live Mistake-Check Preview & 1-Click PDF / Issue */}
          <div className="space-y-4">
            {!loadedUni || !aligned || !totals || !validation ? (
              <div className="flex min-h-[420px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                <GraduationCap size={42} className="text-[#0c3733]/35" />
                <h2 className="mt-3 text-base font-extrabold text-slate-800">
                  Select a University on the Left to Build a Mistake-Free ClearCost Sheet
                </h2>
                <p className="mt-1.5 max-w-md text-xs leading-5 text-slate-500">
                  Search any university (like <strong>NJIT</strong> or <strong>NUIST</strong>). Verified Blueprints load automatically with exact lowest + 2/1-bed dorms, formula-calculated scholarship categories, and Page 2 Required Documents.
                </p>
              </div>
            ) : (
              <>
                {/* Source & Mistake Guardrail Status Bar */}
                <div
                  className={`rounded-2xl border p-4 ${
                    validation.status === 'READY'
                      ? 'border-emerald-200 bg-emerald-50/70'
                      : validation.status === 'BLOCKED'
                      ? 'border-rose-200 bg-rose-50/80'
                      : 'border-amber-200 bg-amber-50/70'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {aligned.sourceMode === 'verified_blueprint' ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-700 px-2.5 py-1 text-[10px] font-extrabold uppercase text-white">
                          <ShieldCheck size={12} /> Verified Blueprint
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-2.5 py-1 text-[10px] font-extrabold uppercase text-white">
                          <AlertTriangle size={12} /> Unverified Catalog Draft
                        </span>
                      )}
                      <span className="text-xs font-extrabold text-slate-900">
                        {loadedUni.university.name} · {selectedProgram?.level} · {selectedProgram?.name}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-white border border-slate-200 px-2.5 py-0.5 text-[11px] font-extrabold text-slate-800">
                        Guardrail Score: {validation.readinessScore}%
                      </span>
                      {isAdmin && aligned.sourceMode !== 'verified_blueprint' && (
                        <button
                          type="button"
                          onClick={() =>
                            setEditingTarget({
                              slug: loadedUni.university.slug,
                              degreeLevel: selectedProgram?.level || customDegreeLevel,
                            })
                          }
                          className="rounded-lg bg-[#0c3733] px-3 py-1 text-[11px] font-extrabold text-white hover:bg-[#0f4a42]"
                        >
                          Fix &amp; Verify Blueprint Now
                        </button>
                      )}
                    </div>
                  </div>

                  {(validation.blockers.length > 0 || validation.warnings.length > 0) && (
                    <ul className="mt-2.5 space-y-1 text-xs">
                      {validation.blockers.map((b) => (
                        <li key={b.code} className="flex items-start gap-1.5 font-semibold text-rose-800">
                          <AlertCircle size={14} className="mt-0.5 shrink-0" />
                          <span>
                            <strong>BLOCKER:</strong> {b.title} — {b.detail}
                          </span>
                        </li>
                      ))}
                      {validation.warnings.map((w) => (
                        <li key={w.code} className="flex items-start gap-1.5 text-amber-950">
                          <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                          <span>
                            <strong>{w.title}:</strong> {w.detail}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {validation.status === 'READY' && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {validation.passedChecks.slice(0, 5).map((chk, idx) => (
                        <span
                          key={idx}
                          className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold text-emerald-800 border border-emerald-200"
                        >
                          <CheckCircle2 size={11} /> {chk}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Action Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                  <div>
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                      {appliedScholarship && appliedScholarship.waiverAmount > 0
                        ? scholarshipConfirmed
                          ? `Net First-Year Payable (Confirmed: ${appliedScholarship.scholarshipTitle})`
                          : `Estimated First-Year Payable (Target: ${appliedScholarship.scholarshipTitle})`
                        : 'Combined Base First-Year Schedule (Self-Funded)'}
                    </p>
                    <p className="text-lg font-black text-[#0c3733] tabular-nums">
                      {formatCurrencyMap(totals.grandTotalsByCurrency)}
                      {totals.grandTotalBdtEquivalent !== null && aligned.studyCurrency !== 'BDT' && (
                        <span className="ml-2 text-xs font-bold text-amber-700">
                          (≈ BDT {totals.grandTotalBdtEquivalent.toLocaleString('en-US')})
                        </span>
                      )}
                    </p>
                    {appliedScholarship && appliedScholarship.waiverAmount > 0 && selfFundedTotals && (
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        Without scholarship (Self-Funded):{' '}
                        <strong>{formatCurrencyMap(selfFundedTotals.grandTotalsByCurrency)}</strong>
                        {selfFundedTotals.grandTotalBdtEquivalent !== null && aligned.studyCurrency !== 'BDT'
                          ? ` (≈ BDT ${selfFundedTotals.grandTotalBdtEquivalent.toLocaleString('en-US')})`
                          : ''}
                        {appliedScholarship.stipend && (
                          <span className="ml-2 inline-flex rounded-full bg-[#e9a21b] px-2 py-0.5 text-[10px] font-extrabold text-[#101f1b]">
                            ★ + {appliedScholarship.stipend} Stipend
                          </span>
                        )}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={handleInstantPdf}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#e9a21b] px-4 py-2.5 text-xs font-extrabold text-[#101f1b] shadow-xs hover:bg-[#d89312] disabled:opacity-50"
                    >
                      {busyAction === 'pdf' ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
                      Download 2-Page PDF
                    </button>

                    <button
                      type="button"
                      disabled={busyAction !== null || validation.blockers.length > 0}
                      onClick={handleIssueOfficial}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#0c3733] px-4 py-2.5 text-xs font-extrabold text-white shadow-xs hover:bg-[#0f4a42] disabled:opacity-50"
                    >
                      {busyAction === 'issue' ? <Loader2 size={14} className="animate-spin" /> : <ShieldCheck size={14} />}
                      {recipientMode === 'existing_lead'
                        ? 'Issue Official QR Sheet to CRM'
                        : 'Save Lead & Issue Official QR Sheet'}
                    </button>
                  </div>
                </div>

                {actionError && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
                    {actionError}
                  </div>
                )}

                {issuedResult && (
                  <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="flex items-center gap-2 text-xs font-extrabold text-emerald-950">
                        <CheckCircle2 size={16} className="text-emerald-700" />
                        Official Sheet Issued: <span className="font-mono">{issuedResult.sheet.sheetCode}</span>
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <a
                          href={issuedResult.sheet.pdfUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg bg-[#0c3733] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#0f4a42]"
                        >
                          <Download size={12} /> Official PDF
                        </a>
                        <a
                          href={issuedResult.sheet.verifyUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-[11px] font-bold text-emerald-900"
                        >
                          <ExternalLink size={12} /> QR Registry
                        </a>
                        <button
                          type="button"
                          onClick={() => copyText('verify', issuedResult.sheet.verifyUrl)}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-[11px] font-bold text-emerald-900"
                        >
                          {copiedKey === 'verify' ? <Check size={12} /> : <Copy size={12} />}
                          {copiedKey === 'verify' ? 'Copied' : 'Copy QR Link'}
                        </button>
                        {(() => {
                          const waHref = issuedResult.phone
                            ? buildWhatsAppUrl(
                                issuedResult.phone,
                                `Assalamu Alaikum ${issuedResult.sheet.studentName}, here is your official EduExpress ClearCost™ Sheet (${issuedResult.sheet.sheetCode}) for ${issuedResult.sheet.universityName} (${issuedResult.sheet.programName}). Verify authenticity online: ${issuedResult.sheet.verifyUrl}${issuedResult.portalUrl ? ` | View full PDF in your Student Portal: ${issuedResult.portalUrl}` : ''}`,
                              )
                            : null;
                          if (!waHref) return null;
                          return (
                            <a
                              href={waHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700"
                            >
                              <MessageCircle size={12} /> Send via WhatsApp
                            </a>
                          );
                        })()}
                      </div>
                    </div>
                  </div>
                )}

                {/* Live 3-Bucket Table Preview */}
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                      <thead>
                        <tr className="bg-[#0c3733] text-[10px] font-extrabold uppercase tracking-wider text-white">
                          <th className="px-3.5 py-2.5">Cost Item</th>
                          <th className="px-3.5 py-2.5 text-right">Amount</th>
                          <th className="px-3.5 py-2.5">Recipient</th>
                          <th className="px-3.5 py-2.5">Due Stage</th>
                          <th className="px-3.5 py-2.5">Refund Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {allLineItems.map((it) => (
                          <tr key={it.id} className={it.isDeduction ? 'bg-emerald-50/50' : ''}>
                            <td className="px-3.5 py-2.5">
                              <p className="font-bold text-slate-900">{it.item}</p>
                              {it.notes && <p className="text-[10px] text-slate-500">{it.notes}</p>}
                            </td>
                            <td className="px-3.5 py-2.5 text-right font-extrabold tabular-nums">
                              <span className={it.isDeduction || it.amount === 0 ? 'text-emerald-700' : 'text-slate-900'}>
                                {it.displayAmount
                                  ? it.displayAmount
                                  : it.amount === null
                                  ? 'Confirm'
                                  : `${it.isDeduction ? '-' : ''}${formatMoney(Math.abs(it.amount), it.currency)}`}
                              </span>
                            </td>
                            <td className="px-3.5 py-2.5 text-slate-600">{it.recipient}</td>
                            <td className="px-3.5 py-2.5 text-slate-600">
                              {it.dueLabel || DUE_STAGE_LABELS[it.dueStage].label}
                            </td>
                            <td className="px-3.5 py-2.5 text-[11px] font-semibold text-slate-700">
                              {REFUND_STATUS_LABELS[it.refundStatus]}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Dormitory + Scholarships + Docs Live Summary */}
                <div className="grid gap-4 lg:grid-cols-2">
                  {/* Dormitory Options */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-4">
                    <p className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#0c3733]">
                      <BedDouble size={14} /> Dormitory Options ({aligned.dormitoryOptions.length})
                    </p>
                    <div className="mt-2.5 space-y-1.5">
                      {aligned.dormitoryOptions.length === 0 ? (
                        <p className="text-xs text-slate-400">No dormitory tiers configured.</p>
                      ) : (
                        aligned.dormitoryOptions.map((d, i) => (
                          <div
                            key={i}
                            className={`flex items-center justify-between rounded-lg px-3 py-1.5 text-xs ${
                              d.isCalculatedLowest ? 'bg-emerald-50 font-bold text-emerald-950' : 'bg-slate-50 text-slate-700'
                            }`}
                          >
                            <span>{d.label}</span>
                            <span className="tabular-nums font-extrabold">
                              {d.displayAmount ||
                                (d.amount !== null ? `${formatMoney(d.amount, d.currency)} ${d.periodLabel || '/ Year'}` : 'Confirm')}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Page 2 Required Documents */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-4">
                    <p className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#0c3733]">
                      <ClipboardList size={14} /> Page 2 Required Documents ({aligned.requiredDocuments.length})
                    </p>
                    <ul className="mt-2.5 max-h-36 overflow-y-auto space-y-1 text-[11px] text-slate-600">
                      {aligned.requiredDocuments.map((doc, idx) => (
                        <li key={idx} className="flex items-start gap-1.5">
                          <CheckCircle2 size={12} className="mt-0.5 shrink-0 text-emerald-600" />
                          <span>{doc}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Scholarship Categories Table */}
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                  <div className="flex items-center justify-between bg-[#0f4a42] px-4 py-2.5 text-white">
                    <p className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider">
                      <Sparkles size={13} className="text-[#e9a21b]" /> Program Scholarship Categories ({aligned.scholarshipTiers.length})
                    </p>
                    {isAdmin && aligned.scholarshipTiers.length === 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setEditingTarget({
                            slug: loadedUni.university.slug,
                            degreeLevel: selectedProgram?.level || customDegreeLevel,
                          })
                        }
                        className="rounded-lg bg-[#e9a21b] px-2.5 py-1 text-[10px] font-extrabold text-[#101f1b]"
                      >
                        + Add Verified Scholarships
                      </button>
                    )}
                  </div>
                  {aligned.scholarshipTiers.length === 0 ? (
                    <div className="p-4 text-xs text-slate-500">
                      {aligned.noScholarshipConfirmed
                        ? 'Confirmed Self-Funded Only (no university scholarship for this degree).'
                        : 'No verified scholarship tiers recorded yet — add Type A / B / C in the Blueprint Editor so students get exact scholarship net costs.'}
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="bg-slate-50 text-[10px] font-extrabold uppercase text-slate-600">
                            <th className="px-3.5 py-2">Category</th>
                            <th className="px-3.5 py-2">Tuition</th>
                            <th className="px-3.5 py-2">Dorm &amp; Insurance</th>
                            <th className="px-3.5 py-2">Monthly Stipend</th>
                            <th className="px-3.5 py-2 text-right">Net Univ. / Yr</th>
                            <th className="px-3.5 py-2 text-right">Payable Calc</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {aligned.scholarshipTiers.map((t, i) => {
                            const isSelected = resolvedScholarshipIdx === String(i);
                            return (
                              <tr
                                key={i}
                                className={
                                  isSelected
                                    ? 'bg-emerald-50/90'
                                    : t.stipend
                                    ? 'bg-amber-50/70'
                                    : ''
                                }
                              >
                                <td className="px-3.5 py-2 font-extrabold text-[#0c3733]">
                                  {t.category}
                                  {t.title && <span className="block text-[10px] font-normal text-slate-500">{t.title}</span>}
                                </td>
                                <td className="px-3.5 py-2 font-semibold">
                                  {t.tuitionCoverage}
                                  {t.renewalCondition && (
                                    <span className="mt-0.5 block text-[10px] font-normal text-amber-900">
                                      Renewal: {t.renewalCondition}
                                    </span>
                                  )}
                                </td>
                                <td className="px-3.5 py-2 text-slate-600">
                                  {[t.dormCoverage, t.insuranceCoverage].filter(Boolean).join(' · ')}
                                </td>
                                <td className="px-3.5 py-2">
                                  {t.stipend ? (
                                    <span className="rounded-full bg-[#e9a21b] px-2.5 py-0.5 text-[10px] font-extrabold text-[#101f1b]">
                                      ★ {t.stipend}
                                    </span>
                                  ) : (
                                    <span className="text-slate-400">No stipend</span>
                                  )}
                                </td>
                                <td className="px-3.5 py-2 text-right font-black text-emerald-700 tabular-nums">
                                  {t.netFirstYearUniversityCost !== null
                                    ? formatMoney(t.netFirstYearUniversityCost, t.currency)
                                    : 'Confirm'}
                                </td>
                                <td className="px-3.5 py-2 text-right">
                                  <button
                                    type="button"
                                    onClick={() => setAppliedScholarshipIdx(isSelected ? 'none' : String(i))}
                                    className={`rounded-lg px-2.5 py-1 text-[10.5px] font-extrabold transition ${
                                      isSelected
                                        ? 'bg-emerald-700 text-white'
                                        : 'border border-[#0c3733]/30 bg-white text-[#0c3733] hover:bg-slate-50'
                                    }`}
                                  >
                                    {isSelected ? '✓ Applied' : 'Apply'}
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: UNIVERSITY BLUEPRINTS & READINESS MANAGER */}
      {activeTab === 'blueprints' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="relative flex-1 min-w-[220px]">
              <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                value={bpSearch}
                onChange={(e) => setBpSearch(e.target.value)}
                placeholder="Search university (e.g. NJIT, NUIST, Nanjing, Malaysia)…"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-8 pr-3 text-xs font-semibold outline-none focus:border-[#0c3733] focus:bg-white"
              />
            </div>

            <select
              value={bpCountry}
              onChange={(e) => setBpCountry(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold"
            >
              <option value="all">All Destinations ({allUniversities.length})</option>
              {availableCountries.map((c) => (
                <option key={c.country} value={c.country}>
                  {c.country} ({c.count})
                </option>
              ))}
            </select>

            <div className="flex rounded-xl bg-slate-100 p-1 text-xs font-bold">
              {(
                [
                  ['all', 'All'],
                  ['verified', 'Verified Ready'],
                  ['needs_blueprint', 'Needs Blueprint'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setBpFilter(key)}
                  className={`rounded-lg px-3 py-1.5 transition ${
                    bpFilter === key ? 'bg-white text-[#0c3733] shadow-xs' : 'text-slate-600'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/70 px-4 py-2 text-[11px] font-semibold text-slate-600">
              <span>
                Showing <strong className="text-slate-900">{readinessRows.length}</strong> of{' '}
                <strong className="text-slate-900">{allUniversities.length}</strong> active universities across{' '}
                {availableCountries.length} destinations
              </span>
              {(bpSearch || bpCountry !== 'all' || bpFilter !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setBpSearch('');
                    setBpCountry('all');
                    setBpFilter('all');
                  }}
                  className="font-bold text-[#0c3733] hover:underline"
                >
                  Reset filters
                </button>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-left text-xs">
                <thead>
                  <tr className="bg-slate-50 text-[10px] font-extrabold uppercase tracking-wider text-slate-600 border-b border-slate-200">
                    <th className="px-4 py-3">University</th>
                    <th className="px-4 py-3">Country / Package</th>
                    <th className="px-4 py-3">ClearCost Blueprints</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loadingCatalog ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-10 text-center text-slate-400">
                        <Loader2 size={16} className="inline animate-spin mr-2" /> Loading universities…
                      </td>
                    </tr>
                  ) : readinessRows.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-10 text-center text-slate-400">
                        No universities match this filter.
                      </td>
                    </tr>
                  ) : (
                    readinessRows.map((u) => {
                      const uniPkg = resolveDestinationPackage(u.country);
                      return (
                        <tr key={u.slug} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3">
                            <p className="font-bold text-slate-900">{u.name}</p>
                            <p className="text-[11px] text-slate-500">
                              {u.city} · /{u.slug} · {u.programCount} programs
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <span className="font-bold text-slate-800">{u.country}</span>
                            <span className="block text-[10px] text-slate-500">{uniPkg.priceLabel}</span>
                          </td>
                          <td className="px-4 py-3">
                            {u.blueprints.length === 0 ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
                                <AlertTriangle size={11} /> No Blueprint Yet (Catalog Fallback)
                              </span>
                            ) : (
                              <div className="flex flex-wrap gap-1.5">
                                {u.blueprints.map((b) => (
                                  <button
                                    key={b.id}
                                    type="button"
                                    onClick={() => setEditingTarget({ slug: u.slug, degreeLevel: b.degreeLevel })}
                                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                                      b.verificationStatus === 'VERIFIED'
                                        ? 'bg-emerald-100 text-emerald-900'
                                        : 'bg-amber-100 text-amber-900'
                                    }`}
                                  >
                                    {b.verificationStatus === 'VERIFIED' ? '✓' : '•'} {b.degreeLevel}
                                    {b.scholarshipCount > 0 ? ` (${b.scholarshipCount} schol.)` : b.noScholarshipConfirmed ? ' (Self-fund)' : ''}
                                  </button>
                                ))}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  loadUniversityForGenerator(u.slug);
                                  setActiveTab('generator');
                                }}
                                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                              >
                                Generate PDF
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingTarget({ slug: u.slug })}
                                className="rounded-lg bg-[#0c3733] px-3 py-1.5 text-[11px] font-extrabold text-white hover:bg-[#0f4a42]"
                              >
                                {isAdmin ? 'Verify / Edit Blueprint' : 'View Blueprint'}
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
          </div>
        </div>
      )}

      {/* TAB 3: ISSUED B2C CLEARCOST REGISTRY */}
      {activeTab === 'registry' && (
        <div className="space-y-4">
          <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="relative flex-1">
              <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                value={registrySearch}
                onChange={(e) => setRegistrySearch(e.target.value)}
                placeholder="Search by Sheet Code (CCS-...), Student Name, University, or Program…"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-8 pr-3 text-xs font-semibold outline-none focus:border-[#0c3733] focus:bg-white"
              />
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-xs">
                <thead>
                  <tr className="bg-slate-50 text-[10px] font-extrabold uppercase tracking-wider text-slate-600 border-b border-slate-200">
                    <th className="px-4 py-3">Sheet Code</th>
                    <th className="px-4 py-3">Student</th>
                    <th className="px-4 py-3">University &amp; Program</th>
                    <th className="px-4 py-3">Package</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loadingRegistry ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                        <Loader2 size={16} className="inline animate-spin mr-2" /> Loading issued sheets…
                      </td>
                    </tr>
                  ) : registrySheets.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                        No official B2C ClearCost Sheets issued yet. Use Tab 1 to issue your first verified sheet!
                      </td>
                    </tr>
                  ) : (
                    registrySheets.map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-mono font-extrabold text-[#0c3733]">
                          {s.sheetCode}
                          <span className="block font-sans text-[10px] font-normal text-slate-500">
                            {s.issuedAt.slice(0, 10)} · {s.counselorName}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-bold text-slate-900">
                          {s.studentName}
                          {s.leadRef && <span className="block text-[10px] text-slate-500">{s.leadRef}</span>}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-bold text-slate-800">{s.universityName}</p>
                          <p className="text-[11px] text-slate-500">
                            {s.degreeLevel ? `${s.degreeLevel} · ` : ''}
                            {s.programName} ({s.intake})
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-semibold text-slate-700">
                            {CLEARCOST_PACKAGES[s.packageTier]?.shortLabel || s.packageTitle}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                              s.status === 'ISSUED' || s.status === 'ACKNOWLEDGED'
                                ? 'bg-emerald-100 text-emerald-900'
                                : s.status === 'SUPERSEDED'
                                ? 'bg-amber-100 text-amber-900'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {s.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <a
                              href={s.pdfUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg bg-[#0c3733] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#0f4a42]"
                            >
                              <Download size={12} /> PDF
                            </a>
                            <a
                              href={s.verifyUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                            >
                              <ExternalLink size={12} /> QR
                            </a>
                            <Link
                              href="/admin/leads"
                              className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-bold text-slate-600 hover:bg-slate-100"
                            >
                              CRM
                            </Link>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Blueprint Editor Modal */}
      {editingTarget && (
        <BlueprintEditorModal
          universitySlug={editingTarget.slug}
          initialDegreeLevel={editingTarget.degreeLevel}
          isAdmin={isAdmin}
          onClose={() => setEditingTarget(null)}
          onSaved={() => {
            refreshRegistry();
            refreshCatalog();
            if (loadedUni?.university.slug === editingTarget.slug) {
              loadUniversityForGenerator(editingTarget.slug);
            }
          }}
        />
      )}
    </div>
  );
}
