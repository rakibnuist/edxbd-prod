'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BedDouble,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  Download,
  ExternalLink,
  FileCheck2,
  Loader2,
  MessageCircle,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import {
  CLEARCOST_PACKAGES,
  DEFAULT_REFERENCE_FX_BDT,
  DUE_STAGE_LABELS,
  REFUND_STATUS_LABELS,
  applyScholarshipTierToLineItems,
  buildEduExpressServiceLineItems,
  calculateSheetTotals,
  defaultCurrencyForCountry,
  formatCurrencyMap,
  resolveDestinationPackage,
  type ClearCostBucket,
  type ClearCostCurrency,
  type ClearCostDormitoryOption,
  type ClearCostDueStage,
  type ClearCostLineItem,
  type ClearCostPackageTier,
  type ClearCostProtectionOption,
  type ClearCostRefundStatus,
  type ClearCostScholarshipTier,
  type SerializedIssuedClearCost,
} from '@/lib/clear-cost-policy';
import { buildAlignedProgramClearCostData } from '@/lib/clear-cost-program-builder';
import type { ClearCostBlueprintData } from '@/lib/clear-cost-blueprint-shared';
import { validateClearCostSheet } from '@/lib/clear-cost-validator';
import { buildWhatsAppUrl } from '@/lib/wa-templates';
import type { UniversityProgramDetail } from '@/types/university-profile';
import type { UniversityScholarshipOption } from '@/types/university-scholarship';

interface Props {
  leadId: string;
  isAdmin: boolean;
  onIssued?: () => void;
}

interface LoadResponse {
  sheets: SerializedIssuedClearCost[];
  student: {
    id: string;
    name: string;
    phone: string;
    country: string;
    university: string | null;
    program: string | null;
    degree: string | null;
    intake: string;
    leadRef: string;
    publicToken: string | null;
    portalUrl: string | null;
  };
  matchedUniversity: {
    id: string;
    name: string;
    slug: string;
    city: string;
    country: string;
    tuition: string;
  } | null;
}

interface CatalogSearchHit {
  slug: string;
  name: string;
  city: string;
  country: string;
  programCount: number;
  scholarshipCount: number;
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
  blueprints?: ClearCostBlueprintData[];
}

const CURRENCIES: ClearCostCurrency[] = ['CNY', 'MYR', 'GBP', 'EUR', 'USD', 'BDT', 'KRW', 'THB'];

function defaultDormitoryOptions(country: string, currency: ClearCostCurrency): ClearCostDormitoryOption[] {
  if (country.toLowerCase().includes('china')) {
    return [
      { label: '4-Bed Shared (Lowest)', amount: 3000, currency, periodLabel: '/ Year', isCalculatedLowest: true },
      { label: '2-Bed Twin Room', amount: 4500, currency, periodLabel: '/ Year', isCalculatedLowest: false },
      { label: '1-Bed Single Room', amount: 8000, currency, periodLabel: '/ Year', isCalculatedLowest: false },
    ];
  }
  return [];
}

function defaultStarterItems(
  country: string,
  universityName: string,
  currency: ClearCostCurrency,
): ClearCostLineItem[] {
  const lower = country.toLowerCase();
  const uni = universityName || 'Target University';

  if (lower.includes('china')) {
    return [
      {
        id: 'app-fee-included',
        bucket: 'pre_departure_third_party',
        item: 'University Application Fee (1st Safe Option)',
        amount: 0,
        currency: 'BDT',
        displayAmount: 'Included (BDT 0)',
        recipient: 'Included in China Package',
        dueStage: 'at_application',
        refundStatus: 'bdt_zero_pre_visa',
        notes: '1 safe university application is included. Extra universities selected by student paid separately.',
      },
      {
        id: 'tuition',
        bucket: 'host_country_university',
        item: 'First-Year Gross Tuition Fee / Year',
        amount: 20000,
        currency,
        recipient: uni,
        dueStage: 'on_arrival',
        refundStatus: 'conditional_university',
        notes: 'Official gross annual tuition prior to any scholarship category.',
      },
      {
        id: 'dorm',
        bucket: 'host_country_university',
        item: 'Campus Dormitory - Lowest Option (4-Bed Shared) / Year',
        amount: 3000,
        currency,
        recipient: uni,
        dueStage: 'on_arrival',
        refundStatus: 'conditional_university',
        notes: 'Calculated on lowest room option; 2-Bed and 1-Bed options shown below.',
      },
      {
        id: 'insurance',
        bucket: 'host_country_university',
        item: 'Comprehensive Medical Insurance / Year',
        amount: 800,
        currency,
        recipient: 'Approved China Insurance Provider',
        dueStage: 'on_arrival',
        refundStatus: 'non_refundable',
      },
      {
        id: 'in-china-medical',
        bucket: 'host_country_university',
        item: 'In-China Physical Check (Once Only - 1st Year)',
        amount: 500,
        currency,
        recipient: 'Designated China Medical Center',
        dueStage: 'on_arrival',
        refundStatus: 'non_refundable',
        notes: 'Paid once only upon first arrival in China (not yearly).',
      },
      {
        id: 'residence-permit',
        bucket: 'host_country_university',
        item: 'Residence Permit / Year',
        amount: 400,
        currency,
        recipient: 'PSB / Entry-Exit Administration',
        dueStage: 'on_arrival',
        refundStatus: 'non_refundable',
        notes: 'Annual student residence permit renewal in China.',
      },
    ];
  }

  if (lower.includes('malaysia')) {
    return [
      {
        id: 'emgs',
        bucket: 'pre_departure_third_party',
        item: 'EMGS Student Pass, eVAL & Medical Screening (One-Time)',
        amount: 3000,
        currency: 'MYR',
        recipient: 'EMGS / Malaysia Immigration',
        dueStage: 'after_offer',
        refundStatus: 'non_refundable',
      },
      {
        id: 'tuition',
        bucket: 'host_country_university',
        item: 'First-Year University Tuition Fee / Year',
        amount: 24000,
        currency: 'MYR',
        recipient: uni,
        dueStage: 'after_offer',
        refundStatus: 'conditional_university',
      },
      {
        id: 'housing',
        bucket: 'host_country_university',
        item: 'Student Accommodation - Lowest Shared Option / Year',
        amount: 7200,
        currency: 'MYR',
        recipient: 'University / Residence Provider',
        dueStage: 'on_arrival',
        refundStatus: 'conditional_university',
      },
    ];
  }

  if (lower === 'uk' || lower.includes('united kingdom')) {
    return [
      {
        id: 'cas-deposit',
        bucket: 'pre_departure_third_party',
        item: 'University CAS Tuition Deposit',
        amount: 4000,
        currency: 'GBP',
        recipient: uni,
        dueStage: 'after_offer',
        refundStatus: 'conditional_university',
        notes: 'Deducted directly from Year-1 tuition fee.',
      },
      {
        id: 'ukvi-ihs',
        bucket: 'pre_departure_third_party',
        item: 'UKVI Student Visa Fee & IHS Health Surcharge / Year',
        amount: 1266,
        currency: 'GBP',
        recipient: 'UKVI / UK Home Office',
        dueStage: 'after_offer',
        refundStatus: 'conditional_university',
        notes: 'GBP 490 visa fee (non-refundable) + GBP 776/year IHS (refunded on refusal).',
      },
      {
        id: 'iom-tb',
        bucket: 'pre_departure_third_party',
        item: 'IOM Dhaka TB Screening Test (Once Only)',
        amount: 12500,
        currency: 'BDT',
        recipient: 'IOM Migration Health Center, Dhaka',
        dueStage: 'after_offer',
        refundStatus: 'non_refundable',
      },
      {
        id: 'tuition-bal',
        bucket: 'host_country_university',
        item: 'Remaining First-Year Tuition Balance / Year',
        amount: 11000,
        currency: 'GBP',
        recipient: uni,
        dueStage: 'on_arrival',
        refundStatus: 'conditional_university',
      },
    ];
  }

  return [
    {
      id: 'app-fee',
      bucket: 'pre_departure_third_party',
      item: 'University Application / Admission Processing Fee',
      amount: 150,
      currency,
      recipient: uni,
      dueStage: 'at_application',
      refundStatus: 'non_refundable',
    },
    {
      id: 'visa-embassy',
      bucket: 'pre_departure_third_party',
      item: 'Embassy / VFS / Consular Visa & Attestation Fees',
      amount: 200,
      currency,
      recipient: 'Embassy / VFS / MoFA',
      dueStage: 'after_offer',
      refundStatus: 'non_refundable',
    },
    {
      id: 'tuition',
      bucket: 'host_country_university',
      item: 'First-Year Tuition Fee / Year (via Bank Student File)',
      amount: 4500,
      currency,
      recipient: uni,
      dueStage: 'after_offer',
      refundStatus: 'conditional_university',
    },
    {
      id: 'insurance-housing',
      bucket: 'host_country_university',
      item: 'Health Insurance & Initial Accommodation / Year',
      amount: 1800,
      currency,
      recipient: 'University / Licensed Provider',
      dueStage: 'on_arrival',
      refundStatus: 'conditional_university',
    },
  ];
}

function defaultRequiredDocumentsForDegree(country: string, degreeLevel: string): string[] {
  const isChina = country.toLowerCase().includes('china');
  const isGrad = /master|phd|doctor/i.test(degreeLevel);
  if (isChina) {
    return [
      'Valid passport photo-page scan (18+ months validity)',
      'Recent passport-sized digital photograph (white background)',
      isGrad
        ? 'Bachelor / Master degree certificate and complete official transcripts'
        : 'HSC & SSC (or O/A-Level) certificates and official mark sheets',
      'English proficiency certificate (MOI / IELTS / TOEFL) or HSK certificate',
      ...(isGrad
        ? ['Two academic recommendation letters from Professors / Associate Professors', 'Study plan / Research proposal (800+ words) & CV']
        : ['Valid CSCA score report (for China undergraduate degree admission)', 'Study plan / Personal statement']),
      'Foreigner Physical Examination Form (completed at approved clinic)',
      'Police Clearance / Non-Criminal Record Certificate',
      'Sponsor bank statement / financial support proof',
    ];
  }
  return [
    'Valid passport copy & passport-sized photographs',
    'Complete academic certificates and official transcripts',
    'English language proficiency proof (IELTS / MOI / approved test)',
    'Statement of Purpose (SOP) & updated CV',
    'Sponsor bank statement & financial solvency documentation',
  ];
}

function statusPillClasses(status: string): string {
  switch (status) {
    case 'ISSUED':
    case 'ACKNOWLEDGED':
      return 'bg-emerald-100 text-emerald-800 border-emerald-200';
    case 'SUPERSEDED':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    default:
      return 'bg-rose-50 text-rose-800 border-rose-200';
  }
}

export default function ClearCostIssuerPanel({ leadId, isAdmin, onIssued }: Props) {
  const { authenticatedFetch } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [data, setData] = useState<LoadResponse | null>(null);
  const [showBuilder, setShowBuilder] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  // Catalog picker state (aligns directly with real University Program + Scholarships + Documents)
  const [catalogQuery, setCatalogQuery] = useState('');
  const [catalogHits, setCatalogHits] = useState<CatalogSearchHit[]>([]);
  const [searchingCatalog, setSearchingCatalog] = useState(false);
  const [loadedCatalog, setLoadedCatalog] = useState<LoadedCatalogUniversity | null>(null);
  const [loadingCatalogSlug, setLoadingCatalogSlug] = useState(false);
  const [selectedCatalogProgramId, setSelectedCatalogProgramId] = useState('');
  const [blueprintMeta, setBlueprintMeta] = useState<{
    hasBlueprint: boolean;
    verified: boolean;
    noScholarshipConfirmed: boolean;
  }>({ hasBlueprint: false, verified: false, noScholarshipConfirmed: false });
  const [appliedTierIdx, setAppliedTierIdx] = useState<string>('none');
  const [scholarshipConfirmed, setScholarshipConfirmed] = useState(false);
  const [programRequirements, setProgramRequirements] = useState<string[]>([]);
  const [cscaRequirement, setCscaRequirement] = useState<string | null>(null);

  // Builder form state
  const [country, setCountry] = useState('China');
  const [universityName, setUniversityName] = useState('');
  const [universitySlug, setUniversitySlug] = useState('');
  const [city, setCity] = useState('');
  const [programName, setProgramName] = useState('');
  const [degreeLevel, setDegreeLevel] = useState('Bachelor');
  const [intake, setIntake] = useState('September 2027');
  const [packageTier, setPackageTier] = useState<ClearCostPackageTier>('CHINA_2L');
  const [protectionOption, setProtectionOption] = useState<ClearCostProtectionOption>('OPTION_A_DOCS');
  const [studyCurrency, setStudyCurrency] = useState<ClearCostCurrency>('CNY');
  const [fxRateInput, setFxRateInput] = useState('17.5');
  const [validityDays, setValidityDays] = useState('21');
  const [extraNote, setExtraNote] = useState('');
  const [lineItems, setLineItems] = useState<ClearCostLineItem[]>([]);
  const [dormitoryOptions, setDormitoryOptions] = useState<ClearCostDormitoryOption[]>([]);
  const [scholarshipTiers, setScholarshipTiers] = useState<ClearCostScholarshipTier[]>([]);
  const [requiredDocuments, setRequiredDocuments] = useState<string[]>([]);
  const [newDocInput, setNewDocInput] = useState('');

  const flashToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 4000);
  }, []);

  const applyCatalogProgram = useCallback(
    (catalog: LoadedCatalogUniversity, program: UniversityProgramDetail) => {
      const uni = catalog.university;
      const pkg = resolveDestinationPackage(uni.country);
      const aligned = buildAlignedProgramClearCostData({
        universityName: uni.name,
        country: uni.country,
        program,
        scholarshipOptions: catalog.scholarshipOptions,
        fallbackDocuments: uni.documents,
        blueprints: catalog.blueprints || [],
      });
      setBlueprintMeta({
        hasBlueprint: Boolean(aligned.activeBlueprint),
        verified: aligned.sourceMode === 'verified_blueprint',
        noScholarshipConfirmed: aligned.noScholarshipConfirmed,
      });

      setCountry(uni.country);
      setUniversityName(uni.name);
      setUniversitySlug(uni.slug);
      setCity(uni.city);
      setProgramName(program.name);
      setDegreeLevel(program.level);
      setSelectedCatalogProgramId(program.id);
      setPackageTier(pkg.tier);
      setProtectionOption(pkg.defaultProtectionOption);
      setStudyCurrency(aligned.studyCurrency);
      setFxRateInput(String(DEFAULT_REFERENCE_FX_BDT[aligned.studyCurrency] || ''));
      setLineItems(
        aligned.lineItems.length > 0
          ? aligned.lineItems
          : defaultStarterItems(uni.country, uni.name, aligned.studyCurrency),
      );
      setDormitoryOptions(
        aligned.dormitoryOptions.length > 0
          ? aligned.dormitoryOptions
          : defaultDormitoryOptions(uni.country, aligned.studyCurrency),
      );
      setScholarshipTiers(aligned.scholarshipTiers);
      const autoScholIdx = aligned.scholarshipTiers.findIndex((t) => Boolean(t.defaultApplied));
      setAppliedTierIdx(autoScholIdx >= 0 ? String(autoScholIdx) : 'none');
      setScholarshipConfirmed(false);
      setRequiredDocuments(
        aligned.requiredDocuments.length > 0
          ? aligned.requiredDocuments
          : defaultRequiredDocumentsForDegree(uni.country, program.level),
      );
      setProgramRequirements(aligned.programRequirements || []);
      setCscaRequirement(aligned.cscaRequirement ?? null);
    },
    [],
  );

  const loadCatalogBySlug = useCallback(
    async (slug: string, preferredProgramText?: string | null) => {
      setLoadingCatalogSlug(true);
      try {
        const res = await authenticatedFetch(
          `/api/admin/clear-cost/catalog?slug=${encodeURIComponent(slug)}`,
          { cache: 'no-store' },
        );
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Could not load university catalog.');
        const catalog = json as LoadedCatalogUniversity;
        setLoadedCatalog(catalog);
        setCatalogHits([]);
        setCatalogQuery(catalog.university.name);

        if (catalog.programs.length > 0) {
          const needle = (preferredProgramText || '').trim().toLowerCase();
          const matchedProg =
            (needle &&
              catalog.programs.find(
                (p) =>
                  p.name.toLowerCase().includes(needle) || needle.includes(p.name.toLowerCase()),
              )) ||
            catalog.programs[0];
          applyCatalogProgram(catalog, matchedProg);
          flashToast(
            `Aligned with ${catalog.university.name} · ${matchedProg.level} ${matchedProg.name} (${catalog.scholarshipOptions.length} catalog scholarships checked).`,
          );
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load university catalog.');
      } finally {
        setLoadingCatalogSlug(false);
      }
    },
    [applyCatalogProgram, authenticatedFetch, flashToast],
  );

  const populateFromStudent = useCallback(
    (resp: LoadResponse) => {
      if (resp.matchedUniversity?.slug) {
        setIntake(resp.student.intake || 'September 2027');
        void loadCatalogBySlug(resp.matchedUniversity.slug, resp.student.program);
        return;
      }

      const c = resp.student.country || 'China';
      const pkg = resolveDestinationPackage(c);
      const cur = defaultCurrencyForCountry(c);
      const uniName = resp.student.university || '';
      const deg = resp.student.degree || 'Bachelor';

      setCountry(c);
      setUniversityName(uniName);
      setUniversitySlug('');
      setCity('');
      setProgramName(resp.student.program || 'Bachelor Degree Program');
      setDegreeLevel(deg);
      setIntake(resp.student.intake || 'September 2027');
      setPackageTier(pkg.tier);
      setProtectionOption(pkg.defaultProtectionOption);
      setStudyCurrency(cur);
      setFxRateInput(String(DEFAULT_REFERENCE_FX_BDT[cur] || ''));
      setLineItems(defaultStarterItems(c, uniName, cur));
      setDormitoryOptions(defaultDormitoryOptions(c, cur));
      setScholarshipTiers([]);
      setRequiredDocuments(defaultRequiredDocumentsForDegree(c, deg));
    },
    [loadCatalogBySlug],
  );

  const cloneFromSheet = (sheet: SerializedIssuedClearCost) => {
    setCountry(sheet.country);
    setUniversityName(sheet.universityName);
    setUniversitySlug(sheet.universitySlug || '');
    setCity(sheet.city || '');
    setProgramName(sheet.programName);
    setDegreeLevel(sheet.degreeLevel || 'Bachelor');
    setIntake(sheet.intake);
    setPackageTier(sheet.packageTier);
    setProtectionOption(sheet.paymentProtectionOption);
    setStudyCurrency(sheet.studyCurrency);
    setFxRateInput(sheet.fxRateToBdt ? String(sheet.fxRateToBdt) : '');
    setExtraNote(sheet.notes[0] || '');
    setLineItems(sheet.lineItems.filter((item) => item.bucket !== 'eduexpress_service'));
    setDormitoryOptions(sheet.dormitoryOptions || []);
    setScholarshipTiers(sheet.scholarshipTiers || []);
    setRequiredDocuments(
      sheet.requiredDocuments?.length
        ? sheet.requiredDocuments
        : defaultRequiredDocumentsForDegree(sheet.country, sheet.degreeLevel || 'Bachelor'),
    );
    setShowBuilder(true);
  };

  const loadSheets = useCallback(() => {
    setRefreshTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    authenticatedFetch(`/api/admin/leads/${leadId}/clear-cost`, {
      cache: 'no-store',
    })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || json.message || 'Could not load ClearCost Sheets.');
        return json as LoadResponse;
      })
      .then((json) => {
        if (cancelled) return;
        setData(json);
        setError(null);
        if (json.sheets.length === 0) {
          populateFromStudent(json);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Failed to load ClearCost Sheets.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [authenticatedFetch, leadId, populateFromStudent, refreshTick]);

  // Live catalog search when typing a university name
  const handleCatalogSearch = async (query: string) => {
    setCatalogQuery(query);
    if (query.trim().length < 2) {
      setCatalogHits([]);
      return;
    }
    setSearchingCatalog(true);
    try {
      const res = await authenticatedFetch(
        `/api/admin/clear-cost/catalog?q=${encodeURIComponent(query.trim())}`,
        { cache: 'no-store' },
      );
      const json = await res.json();
      if (res.ok && Array.isArray(json.universities)) {
        setCatalogHits(json.universities);
      }
    } catch {
      // ignore transient search error
    } finally {
      setSearchingCatalog(false);
    }
  };

  const handleCountryChange = (nextCountry: string) => {
    setCountry(nextCountry);
    const pkg = resolveDestinationPackage(nextCountry);
    const cur = defaultCurrencyForCountry(nextCountry);
    setPackageTier(pkg.tier);
    setProtectionOption(pkg.defaultProtectionOption);
    setStudyCurrency(cur);
    setFxRateInput(String(DEFAULT_REFERENCE_FX_BDT[cur] || ''));
    setLineItems(defaultStarterItems(nextCountry, universityName, cur));
    setDormitoryOptions(defaultDormitoryOptions(nextCountry, cur));
    setScholarshipTiers([]);
    setRequiredDocuments(defaultRequiredDocumentsForDegree(nextCountry, degreeLevel));
  };

  const appliedScholarship = useMemo(() => {
    const idx = appliedTierIdx === 'none' ? -1 : Number(appliedTierIdx);
    const tier = Number.isInteger(idx) && idx >= 0 ? scholarshipTiers[idx] || null : null;
    return applyScholarshipTierToLineItems({
      baseLineItems: lineItems,
      tier,
      confirmed: scholarshipConfirmed,
      studyCurrency,
    });
  }, [lineItems, scholarshipTiers, appliedTierIdx, scholarshipConfirmed, studyCurrency]);

  const effectiveNonServiceItems = appliedScholarship.lineItems;

  const activePkg = CLEARCOST_PACKAGES[packageTier];
  const draftValidation = useMemo(
    () =>
      validateClearCostSheet({
        universityName: universityName || 'Selected University',
        city,
        country,
        degreeLevel,
        programName,
        packageTier,
        lineItems,
        dormitoryOptions,
        scholarshipTiers,
        requiredDocuments,
        noScholarshipConfirmed: blueprintMeta.noScholarshipConfirmed,
        hasBlueprint: blueprintMeta.hasBlueprint,
        blueprintVerified: blueprintMeta.verified,
      }),
    [
      universityName,
      city,
      country,
      degreeLevel,
      programName,
      packageTier,
      lineItems,
      dormitoryOptions,
      scholarshipTiers,
      requiredDocuments,
      blueprintMeta,
    ],
  );
  const servicePreviewItems = useMemo(
    () =>
      buildEduExpressServiceLineItems(
        activePkg,
        activePkg.supportsProtectionOptions ? protectionOption : 'NONE',
      ),
    [activePkg, protectionOption],
  );

  const fxNum = useMemo(() => {
    const n = Number(fxRateInput.trim());
    return fxRateInput.trim() && Number.isFinite(n) && n > 0 ? n : null;
  }, [fxRateInput]);

  const previewTotals = useMemo(
    () => calculateSheetTotals([...effectiveNonServiceItems, ...servicePreviewItems], studyCurrency, fxNum),
    [effectiveNonServiceItems, servicePreviewItems, studyCurrency, fxNum],
  );

  const updateLineItem = (idx: number, patch: Partial<ClearCostLineItem>) => {
    setLineItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  };

  const addLineItem = (bucket: Exclude<ClearCostBucket, 'eduexpress_service'>) => {
    setLineItems((prev) => [
      ...prev,
      {
        id: `custom-${Date.now()}-${prev.length}`,
        bucket,
        item: '',
        amount: 0,
        currency: studyCurrency,
        recipient: bucket === 'pre_departure_third_party' ? 'Official Authority / Clinic' : universityName || 'University',
        dueStage: bucket === 'pre_departure_third_party' ? 'after_offer' : 'on_arrival',
        refundStatus: 'conditional_university',
      },
    ]);
  };

  const addGuangdongNotarization = () => {
    setLineItems((prev) => [
      ...prev,
      {
        id: `guangdong-notary-${Date.now()}`,
        bucket: 'pre_departure_third_party',
        item: 'Document Notarization, Attestation & Courier (Guangdong / Select Uni)',
        amount: 8000,
        currency: 'BDT',
        recipient: 'Notary / MoFA / Courier',
        dueStage: 'at_application',
        refundStatus: 'non_refundable',
        notes: 'Required only by select universities (mainly in Guangdong Province).',
      },
    ]);
  };

  const removeLineItem = (idx: number) => {
    setLineItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const updateDormOption = (idx: number, patch: Partial<ClearCostDormitoryOption>) => {
    setDormitoryOptions((prev) => {
      const next = prev.map((d, i) => (i === idx ? { ...d, ...patch } : d));
      const lowest = next.find((d) => d.isCalculatedLowest);
      if (lowest && lowest.amount !== null) {
        setLineItems((items) =>
          items.map((it) =>
            it.id === 'dorm' || /dormitory/i.test(it.item)
              ? { ...it, amount: lowest.amount, currency: lowest.currency }
              : it,
          ),
        );
      }
      return next;
    });
  };

  const addScholarshipTier = () => {
    const nextLetter = String.fromCharCode(65 + scholarshipTiers.length);
    setScholarshipTiers((prev) => [
      ...prev,
      {
        category: `Type ${nextLetter}`,
        title: '',
        tuitionCoverage: '100% Tuition Waiver',
        dormCoverage: 'Self-paid (lowest)',
        insuranceCoverage: 'Self-paid',
        stipend: null,
        netFirstYearUniversityCost: 0,
        currency: studyCurrency,
      },
    ]);
  };

  const updateScholarshipTier = (idx: number, patch: Partial<ClearCostScholarshipTier>) => {
    setScholarshipTiers((prev) => prev.map((t, i) => (i === idx ? { ...t, ...patch } : t)));
  };

  const removeScholarshipTier = (idx: number) => {
    setScholarshipTiers((prev) => prev.filter((_, i) => i !== idx));
  };

  const addRequiredDoc = () => {
    const clean = newDocInput.trim();
    if (!clean) return;
    setRequiredDocuments((prev) => [...prev, clean]);
    setNewDocInput('');
  };

  const removeRequiredDoc = (idx: number) => {
    setRequiredDocuments((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!universityName.trim() || !programName.trim()) {
      setError('University name and program name are required.');
      return;
    }
    const cleanItems = effectiveNonServiceItems.filter((it) => it.item.trim().length > 0);
    if (cleanItems.length === 0) {
      setError('Add at least one university or third-party cost line item.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await authenticatedFetch(`/api/admin/leads/${leadId}/clear-cost`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          universityName: universityName.trim(),
          universitySlug: universitySlug.trim() || null,
          city: city.trim() || null,
          country: country.trim(),
          programName: programName.trim(),
          degreeLevel: degreeLevel.trim() || null,
          intake: intake.trim(),
          packageTier,
          paymentProtectionOption: activePkg.supportsProtectionOptions ? protectionOption : 'NONE',
          studyCurrency,
          fxRateToBdt: fxNum,
          scholarshipTitle: appliedScholarship.scholarshipTitle,
          scholarshipConfirmed: Boolean(appliedScholarship.waiverAmount > 0 && scholarshipConfirmed),
          scholarshipNote: appliedScholarship.scholarshipNote,
          validityDays: Math.min(180, Math.max(3, Number(validityDays) || 21)),
          lineItems: cleanItems,
          dormitoryOptions: dormitoryOptions.filter((d) => d.label.trim().length > 0),
          scholarshipTiers: scholarshipTiers.filter((s) => s.category.trim().length > 0),
          requiredDocuments: requiredDocuments.filter((d) => d.trim().length > 0),
          programRequirements: programRequirements.filter((r) => r.trim().length > 0),
          cscaRequirement,
          notes: extraNote.trim() ? [extraNote.trim()] : [],
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not issue ClearCost Sheet.');
      flashToast(`Issued Official ClearCost Sheet ${json.sheet.sheetCode}!`);
      setShowBuilder(false);
      loadSheets();
      onIssued?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to issue ClearCost Sheet.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVoid = async (sheetCode: string) => {
    if (!window.confirm(`Mark ${sheetCode} as VOID? This cannot be undone.`)) return;
    setError(null);
    try {
      const res = await authenticatedFetch(`/api/admin/leads/${leadId}/clear-cost`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sheetCode, action: 'void' }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not void sheet.');
      flashToast(`Marked ${sheetCode} as VOID.`);
      loadSheets();
      onIssued?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to void sheet.');
    }
  };

  const copyText = (text: string, code: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12 text-xs font-semibold text-slate-500">
        <Loader2 size={16} className="mr-2 animate-spin" /> Loading ClearCost Sheets…
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
        <div>
          <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#0c3733]">
            <ShieldCheck size={15} className="text-emerald-700" />
            Official ClearCost™ Written Schedules (B2C)
          </p>
          <p className="mt-0.5 text-xs text-slate-600">
            Auto-aligns with university program fees, lowest dorm + 2/1-bed options, eligible scholarships (with stipends), and Page 2 Required Documents.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadSheets}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw size={13} /> Refresh
          </button>
          <button
            type="button"
            onClick={() => {
              if (!showBuilder && data) populateFromStudent(data);
              setShowBuilder((v) => !v);
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#0c3733] px-4 text-xs font-bold text-white hover:bg-[#0f4a42]"
          >
            <Plus size={14} /> {showBuilder ? 'Close Builder' : 'Issue New ClearCost Sheet'}
          </button>
        </div>
      </div>

      {toast && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-900">
          <CheckCircle2 size={15} /> {toast}
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-800">
          <AlertCircle size={15} className="mt-0.5 shrink-0" /> {error}
        </div>
      )}

      {/* Builder Form */}
      {showBuilder && (
        <form onSubmit={handleIssue} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
            <h3 className="text-sm font-extrabold text-[#0c3733]">New Official ClearCost™ Sheet Builder</h3>
            <span className="rounded-full bg-[#eef7f3] px-3 py-1 text-[11px] font-bold text-[#0c3733]">
              {activePkg.label} · {activePkg.priceLabel}
            </span>
          </div>

          {/* Live University & Program Catalog Alignment Picker */}
          <div className="rounded-xl border border-[#0c3733]/20 bg-[#eef7f3]/70 p-3.5 space-y-3">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#0c3733]">
              1. Sync from Verified University Catalog (Auto-fills Tuition, Dorm Options, Program Scholarships &amp; Documents)
            </p>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <div className="relative">
                <label className="text-[11px] font-bold text-slate-700">
                  Search University (468 records)
                  <span className="relative mt-1 block">
                    <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      value={catalogQuery}
                      onChange={(e) => void handleCatalogSearch(e.target.value)}
                      placeholder="Type e.g. NUIST, Sichuan, Jiangsu, Hertfordshire…"
                      className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-8 pr-8 text-xs font-semibold text-slate-900"
                    />
                    {(searchingCatalog || loadingCatalogSlug) && (
                      <Loader2 size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 animate-spin text-[#0c3733]" />
                    )}
                  </span>
                </label>
                {catalogHits.length > 0 && (
                  <ul className="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-xl border border-slate-200 bg-white shadow-lg">
                    {catalogHits.map((hit) => (
                      <li key={hit.slug}>
                        <button
                          type="button"
                          onClick={() => void loadCatalogBySlug(hit.slug)}
                          className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs hover:bg-emerald-50"
                        >
                          <span>
                            <strong className="block text-slate-900">{hit.name}</strong>
                            <span className="text-[11px] text-slate-500">
                              {hit.city}, {hit.country}
                            </span>
                          </span>
                          <span className="shrink-0 text-[10.5px] font-bold text-emerald-700">
                            {hit.programCount} progs · {hit.scholarshipCount} schols
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <label className="text-[11px] font-bold text-slate-700">
                Select Program (aligns scholarships &amp; document checklist)
                <select
                  value={selectedCatalogProgramId}
                  disabled={!loadedCatalog?.programs.length}
                  onChange={(e) => {
                    const prog = loadedCatalog?.programs.find((p) => p.id === e.target.value);
                    if (loadedCatalog && prog) applyCatalogProgram(loadedCatalog, prog);
                  }}
                  className="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-900 disabled:bg-slate-100"
                >
                  {!loadedCatalog?.programs.length ? (
                    <option value="">Search &amp; choose a university first…</option>
                  ) : (
                    loadedCatalog.programs.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.level} · {p.name} ({p.languages.join('/')})
                      </option>
                    ))
                  )}
                </select>
              </label>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="text-xs font-bold text-slate-600">
              Destination Country
              <select
                value={country}
                onChange={(e) => handleCountryChange(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-900"
              >
                {['China', 'Malaysia', 'United Kingdom', 'North Cyprus', 'Cyprus', 'Hungary', 'Finland', 'Malta', 'Georgia', 'Greece', 'Croatia', 'South Korea', 'Thailand'].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>

            <label className="text-xs font-bold text-slate-600">
              EduExpress Package Tier
              <select
                value={packageTier}
                onChange={(e) => {
                  const t = e.target.value as ClearCostPackageTier;
                  setPackageTier(t);
                  setProtectionOption(CLEARCOST_PACKAGES[t].defaultProtectionOption);
                }}
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-900"
              >
                <option value="CHINA_2L">2 Lakh — Payment After Visa (China)</option>
                <option value="EUROPE_1L">1 Lakh — Europe &amp; North Cyprus (After Visa)</option>
                <option value="FREE_UK_MY">Free (BDT 0) — UK &amp; Malaysia</option>
              </select>
            </label>

            {activePkg.supportsProtectionOptions ? (
              <label className="text-xs font-bold text-slate-600">
                China Payment Protection
                <select
                  value={protectionOption}
                  onChange={(e) => setProtectionOption(e.target.value as ClearCostProtectionOption)}
                  className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-900"
                >
                  <option value="OPTION_A_DOCS">Option A — BDT 0 deposit (Document Custody)</option>
                  <option value="OPTION_B_15K_DEPOSIT">Option B — BDT 15,000 Refundable Deposit</option>
                </select>
              </label>
            ) : (
              <label className="text-xs font-bold text-slate-600">
                Validity (Days)
                <input
                  type="number"
                  min={3}
                  max={180}
                  value={validityDays}
                  onChange={(e) => setValidityDays(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-2.5 text-xs font-semibold text-slate-900"
                />
              </label>
            )}

            <label className="text-xs font-bold text-slate-600">
              University Name *
              <input
                required
                value={universityName}
                onChange={(e) => setUniversityName(e.target.value)}
                placeholder="e.g. Nanjing University of Information Science & Technology"
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-2.5 text-xs font-semibold text-slate-900"
              />
            </label>

            <label className="text-xs font-bold text-slate-600">
              Program Name *
              <input
                required
                value={programName}
                onChange={(e) => setProgramName(e.target.value)}
                placeholder="e.g. Computer Science & Technology"
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-2.5 text-xs font-semibold text-slate-900"
              />
            </label>

            <label className="text-xs font-bold text-slate-600">
              Degree Level &amp; Intake
              <div className="mt-1 grid grid-cols-2 gap-1.5">
                <input
                  value={degreeLevel}
                  onChange={(e) => setDegreeLevel(e.target.value)}
                  placeholder="Bachelor"
                  className="h-10 rounded-lg border border-slate-300 px-2.5 text-xs font-semibold text-slate-900"
                />
                <input
                  required
                  value={intake}
                  onChange={(e) => setIntake(e.target.value)}
                  placeholder="September 2027"
                  className="h-10 rounded-lg border border-slate-300 px-2.5 text-xs font-semibold text-slate-900"
                />
              </div>
            </label>

            <label className="text-xs font-bold text-slate-600">
              City
              <input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="e.g. Nanjing"
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-2.5 text-xs font-semibold text-slate-900"
              />
            </label>

            <label className="text-xs font-bold text-slate-600">
              Study Currency &amp; Reference BDT Rate
              <div className="mt-1 grid grid-cols-[90px_1fr] gap-1.5">
                <select
                  value={studyCurrency}
                  onChange={(e) => {
                    const c = e.target.value as ClearCostCurrency;
                    setStudyCurrency(c);
                    setFxRateInput(String(DEFAULT_REFERENCE_FX_BDT[c] || ''));
                  }}
                  className="h-10 rounded-lg border border-slate-300 bg-white px-2 text-xs font-semibold text-slate-900"
                >
                  {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <input
                  type="number"
                  step="any"
                  value={fxRateInput}
                  onChange={(e) => setFxRateInput(e.target.value)}
                  placeholder="1 FX = ? BDT"
                  className="h-10 rounded-lg border border-slate-300 px-2.5 text-xs font-semibold text-slate-900"
                />
              </div>
            </label>

            {activePkg.supportsProtectionOptions && (
              <label className="text-xs font-bold text-slate-600">
                Sheet Validity (Days)
                <input
                  type="number"
                  min={3}
                  max={180}
                  value={validityDays}
                  onChange={(e) => setValidityDays(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-2.5 text-xs font-semibold text-slate-900"
                />
              </label>
            )}
          </div>

          {/* Bucket A & B Line Item Editor */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                University &amp; Third-Party Line Items (Buckets A &amp; B)
              </h4>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={addGuangdongNotarization}
                  className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-900 hover:bg-amber-100"
                >
                  <Plus size={12} /> Guangdong Notarization (If Required)
                </button>
                <button
                  type="button"
                  onClick={() => addLineItem('pre_departure_third_party')}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
                >
                  <Plus size={12} /> Pre-Departure Fee
                </button>
                <button
                  type="button"
                  onClick={() => addLineItem('host_country_university')}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
                >
                  <Plus size={12} /> Host-Country Fee
                </button>
              </div>
            </div>

            <div className="space-y-2">
              {lineItems.map((it, idx) => (
                <div
                  key={it.id}
                  className="grid gap-2 rounded-xl border border-slate-200 bg-slate-50/50 p-3 md:grid-cols-[1.4fr_0.9fr_1fr_0.9fr_0.9fr_auto]"
                >
                  <div>
                    <input
                      value={it.item}
                      onChange={(e) => updateLineItem(idx, { item: e.target.value })}
                      placeholder="Item name (include / Year or Once Only)"
                      className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2 text-xs font-semibold text-slate-900"
                    />
                    <div className="mt-1 flex items-center gap-2 text-[10.5px]">
                      <select
                        value={it.bucket}
                        onChange={(e) => updateLineItem(idx, { bucket: e.target.value as ClearCostBucket })}
                        className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10.5px] font-semibold text-slate-600"
                      >
                        <option value="pre_departure_third_party">Bucket A: Pre-Departure</option>
                        <option value="host_country_university">Bucket B: Host Country</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex gap-1">
                    <select
                      value={it.currency}
                      onChange={(e) => updateLineItem(idx, { currency: e.target.value as ClearCostCurrency })}
                      className="h-9 w-16 rounded-lg border border-slate-300 bg-white px-1 text-[11px] font-bold text-slate-700"
                    >
                      {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                    <input
                      type="number"
                      step="any"
                      min={0}
                      value={it.amount === null ? '' : String(it.amount)}
                      onChange={(e) =>
                        updateLineItem(idx, {
                          amount: e.target.value.trim() === '' ? null : Number(e.target.value),
                          displayAmount: undefined,
                        })
                      }
                      placeholder="Amount"
                      className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2 text-right text-xs font-bold tabular-nums text-slate-900"
                    />
                  </div>

                  <input
                    value={it.recipient}
                    onChange={(e) => updateLineItem(idx, { recipient: e.target.value })}
                    placeholder="Recipient"
                    className="h-9 rounded-lg border border-slate-300 bg-white px-2 text-xs text-slate-800"
                  />

                  <select
                    value={it.dueStage}
                    onChange={(e) => updateLineItem(idx, { dueStage: e.target.value as ClearCostDueStage })}
                    className="h-9 rounded-lg border border-slate-300 bg-white px-1.5 text-[11px] font-semibold text-slate-700"
                  >
                    {(Object.keys(DUE_STAGE_LABELS) as ClearCostDueStage[]).map((st) => (
                      <option key={st} value={st}>{DUE_STAGE_LABELS[st].label}</option>
                    ))}
                  </select>

                  <select
                    value={it.refundStatus}
                    onChange={(e) => updateLineItem(idx, { refundStatus: e.target.value as ClearCostRefundStatus })}
                    className="h-9 rounded-lg border border-slate-300 bg-white px-1.5 text-[11px] font-semibold text-slate-700"
                  >
                    {(Object.keys(REFUND_STATUS_LABELS) as ClearCostRefundStatus[]).map((rf) => (
                      <option key={rf} value={rf}>{REFUND_STATUS_LABELS[rf]}</option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => removeLineItem(idx)}
                    aria-label="Remove item"
                    className="grid size-9 place-items-center rounded-lg border border-rose-200 bg-white text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Dormitory Room Options */}
          <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#0c3733]">
                <BedDouble size={14} className="text-emerald-700" />
                Dormitory Room Options (/ Year — Lowest Calculated + 2-Bed / 1-Bed)
              </p>
              {dormitoryOptions.length === 0 && (
                <button
                  type="button"
                  onClick={() => setDormitoryOptions(defaultDormitoryOptions('China', studyCurrency))}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
                >
                  + Add 4-Bed / 2-Bed / 1-Bed Options
                </button>
              )}
            </div>
            {dormitoryOptions.length > 0 && (
              <div className="grid gap-2 sm:grid-cols-3">
                {dormitoryOptions.map((opt, idx) => (
                  <div key={idx} className={`rounded-lg border p-2.5 text-xs ${opt.isCalculatedLowest ? 'border-emerald-300 bg-emerald-50/70' : 'border-slate-200 bg-white'}`}>
                    <input
                      value={opt.label}
                      onChange={(e) => updateDormOption(idx, { label: e.target.value })}
                      className="h-8 w-full rounded border border-slate-300 bg-white px-2 text-xs font-bold text-slate-900"
                    />
                    <div className="mt-1.5 flex items-center gap-1.5">
                      <span className="text-[11px] font-bold text-slate-500">{opt.currency}</span>
                      <input
                        type="number"
                        value={opt.amount === null ? '' : String(opt.amount)}
                        onChange={(e) =>
                          updateDormOption(idx, {
                            amount: e.target.value.trim() === '' ? null : Number(e.target.value),
                            displayAmount: undefined,
                          })
                        }
                        placeholder="Amount / Year"
                        className="h-8 w-full rounded border border-slate-300 bg-white px-2 text-right text-xs font-bold tabular-nums text-slate-900"
                      />
                      <span className="text-[10.5px] text-slate-500">/Yr</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Program-Aligned Scholarship Categories */}
          <div className="space-y-2.5 rounded-xl border border-amber-200 bg-amber-50/40 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#0c3733]">
                <Sparkles size={14} className="text-[#e9a21b]" />
                Program-Aligned Scholarships ({scholarshipTiers.length}) — Calculated Separately + Stipend Highlight
              </p>
              <button
                type="button"
                onClick={addScholarshipTier}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
              >
                <Plus size={12} /> Add Category
              </button>
            </div>

            {scholarshipTiers.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs">
                <span className="font-extrabold text-[#0c3733]">Calculate Payable With:</span>
                <select
                  value={appliedTierIdx}
                  onChange={(e) => setAppliedTierIdx(e.target.value)}
                  className="h-8 rounded border border-slate-300 bg-white px-2 text-xs font-bold text-slate-900"
                >
                  <option value="none">Self-Funded (Full Tuition)</option>
                  {scholarshipTiers.map((t, idx) => (
                    <option key={idx} value={String(idx)}>
                      {t.category} ({t.tuitionCoverage})
                    </option>
                  ))}
                </select>
                {appliedTierIdx !== 'none' && (
                  <label className="inline-flex items-center gap-1.5 font-bold text-emerald-800">
                    <input
                      type="checkbox"
                      checked={scholarshipConfirmed}
                      onChange={(e) => setScholarshipConfirmed(e.target.checked)}
                    />
                    Confirmed Official Award (uncheck for Target/Marketing Estimate)
                  </label>
                )}
              </div>
            )}

            {scholarshipTiers.length === 0 ? (
              <p className="text-xs text-slate-500">
                Select a university &amp; program above to auto-load eligible scholarships, or click &ldquo;Add Category&rdquo; to enter specific Type A / B / C tracks.
              </p>
            ) : (
              <div className="space-y-2">
                {scholarshipTiers.map((tier, idx) => (
                  <div
                    key={idx}
                    className="grid gap-2 rounded-lg border border-amber-200 bg-white p-2.5 text-xs md:grid-cols-[0.8fr_1.1fr_1fr_1fr_0.9fr_auto]"
                  >
                    <input
                      value={tier.category}
                      onChange={(e) => updateScholarshipTier(idx, { category: e.target.value })}
                      placeholder="Class 1 / Type A"
                      className="h-8 rounded border border-slate-300 px-2 text-xs font-extrabold text-[#0c3733]"
                    />
                    <input
                      value={tier.tuitionCoverage}
                      onChange={(e) => updateScholarshipTier(idx, { tuitionCoverage: e.target.value })}
                      placeholder="100% Tuition Waiver"
                      className="h-8 rounded border border-slate-300 px-2 text-xs text-slate-900"
                    />
                    <input
                      value={tier.dormCoverage || ''}
                      onChange={(e) => updateScholarshipTier(idx, { dormCoverage: e.target.value })}
                      placeholder="Free Dorm / Self-paid"
                      className="h-8 rounded border border-slate-300 px-2 text-xs text-slate-800"
                    />
                    <input
                      value={tier.stipend || ''}
                      onChange={(e) => updateScholarshipTier(idx, { stipend: e.target.value || null })}
                      placeholder="Stipend (e.g. CNY 1,500/Mo)"
                      className="h-8 rounded border border-amber-300 bg-amber-50/70 px-2 text-xs font-bold text-[#101f1b]"
                    />
                    <input
                      type="number"
                      min={0}
                      value={tier.netFirstYearUniversityCost === null ? '' : String(tier.netFirstYearUniversityCost)}
                      onChange={(e) =>
                        updateScholarshipTier(idx, {
                          netFirstYearUniversityCost: e.target.value.trim() === '' ? null : Number(e.target.value),
                        })
                      }
                      placeholder={`Net ${tier.currency}/Yr`}
                      className="h-8 rounded border border-slate-300 px-2 text-right text-xs font-bold tabular-nums text-emerald-800"
                    />
                    <button
                      type="button"
                      onClick={() => removeScholarshipTier(idx)}
                      aria-label="Remove scholarship category"
                      className="grid size-8 place-items-center rounded border border-rose-200 text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 size={13} />
                    </button>
                    <input
                      value={tier.renewalCondition || ''}
                      onChange={(e) => updateScholarshipTier(idx, { renewalCondition: e.target.value })}
                      placeholder="Condition to continue scholarship (Year 2+ GPA / ranking / attendance rule)"
                      className="h-8 rounded border border-amber-300 bg-amber-50/40 px-2 text-xs text-slate-800 md:col-span-6"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Program-Specific Required Documents Editor (Printed on Page 2 of PDF) */}
          <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
            <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#0c3733]">
              <ClipboardList size={14} className="text-emerald-700" />
              Program Required Documents Checklist (Printed on Page 2 · {requiredDocuments.length} items)
            </p>
            <div className="grid gap-1.5 sm:grid-cols-2">
              {requiredDocuments.map((docItem, idx) => (
                <div key={idx} className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs">
                  <span className="text-slate-800">{docItem}</span>
                  <button
                    type="button"
                    onClick={() => removeRequiredDoc(idx)}
                    aria-label="Remove document"
                    className="shrink-0 text-rose-600 hover:text-rose-800"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                value={newDocInput}
                onChange={(e) => setNewDocInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addRequiredDoc();
                  }
                }}
                placeholder="Add program-specific document (e.g. Supervisor Acceptance Letter for PhD)…"
                className="h-9 flex-1 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900"
              />
              <button
                type="button"
                onClick={addRequiredDoc}
                className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 text-xs font-bold text-[#0c3733] hover:bg-slate-50"
              >
                <Plus size={13} /> Add
              </button>
            </div>
          </div>

          {/* Locked Bucket C Preview + Combined Cashflow Summary */}
          <div className="rounded-xl border border-emerald-200 bg-[#eef7f3] p-4">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#0c3733]">
              Bucket C (Auto-Locked by Company Policy): {activePkg.label}
            </p>
            <div className="mt-2 grid gap-2 sm:grid-cols-4">
              {previewTotals.byStage.map((s) => (
                <div key={s.stage} className="rounded-lg bg-white p-2.5 text-xs border border-emerald-200/70">
                  <p className="text-[10px] font-bold uppercase text-slate-500">{s.label}</p>
                  <p className="mt-0.5 font-extrabold tabular-nums text-[#0c3733]">
                    {formatCurrencyMap(s.totalsByCurrency)}
                  </p>
                </div>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-emerald-200 pt-2.5 text-xs">
              <span className="font-bold text-[#0c3733]">Combined Base Schedule Total (Lowest Dorm):</span>
              <span className="font-black tabular-nums text-[#0c3733]">
                {formatCurrencyMap(previewTotals.grandTotalsByCurrency)}
                {previewTotals.grandTotalBdtEquivalent !== null && studyCurrency !== 'BDT'
                  ? ` (≈ BDT ${previewTotals.grandTotalBdtEquivalent.toLocaleString('en-US')})`
                  : ''}
              </span>
            </div>
          </div>

          <label className="block text-xs font-bold text-slate-600">
            Counselor Remark / Special Condition (Optional)
            <input
              value={extraNote}
              onChange={(e) => setExtraNote(e.target.value)}
              placeholder="e.g. Document notarization is not required for this university."
              className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-xs text-slate-900"
            />
          </label>

          {/* Pre-Flight Mistake Guardrail Summary */}
          <div
            className={`rounded-xl border p-3 text-xs ${
              draftValidation.status === 'READY'
                ? 'border-emerald-200 bg-emerald-50/80 text-emerald-950'
                : draftValidation.status === 'BLOCKED'
                ? 'border-rose-200 bg-rose-50/80 text-rose-900'
                : 'border-amber-200 bg-amber-50/80 text-amber-950'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-extrabold">
                Mistake Guardrail Check: {draftValidation.readinessScore}% ·{' '}
                {blueprintMeta.verified ? 'Verified Blueprint' : 'Catalog / Manual Draft'}
              </span>
              <a
                href="/admin/clear-cost"
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-[#0c3733] underline"
              >
                Open ClearCost™ Studio →
              </a>
            </div>
            {(draftValidation.blockers.length > 0 || draftValidation.warnings.length > 0) && (
              <ul className="mt-1.5 space-y-1 text-[11px]">
                {draftValidation.blockers.map((b) => (
                  <li key={b.code} className="font-bold text-rose-800">
                    • BLOCKER: {b.title}
                  </li>
                ))}
                {draftValidation.warnings.slice(0, 3).map((w) => (
                  <li key={w.code}>• {w.title}</li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 pt-3">
            <button
              type="button"
              onClick={() => setShowBuilder(false)}
              className="h-10 rounded-xl border border-slate-300 px-4 text-xs font-bold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#e9a21b] px-5 text-xs font-extrabold text-[#101f1b] shadow-sm hover:bg-[#d89312] disabled:opacity-60"
            >
              {submitting ? <Loader2 size={14} className="animate-spin" /> : <FileCheck2 size={14} />}
              {submitting ? 'Issuing Official Sheet…' : 'Issue Official ClearCost Sheet'}
            </button>
          </div>
        </form>
      )}

      {/* Existing Issued Sheets List */}
      {!data?.sheets.length ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-8 text-center">
          <p className="text-sm font-bold text-slate-800">No Official ClearCost Sheet issued yet</p>
          <p className="mt-1 text-xs text-slate-500">
            Issue a written ClearCost Sheet aligned to the university program, scholarships, and required documents.
          </p>
          {!showBuilder && (
            <button
              type="button"
              onClick={() => {
                if (data) populateFromStudent(data);
                setShowBuilder(true);
              }}
              className="mt-4 inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#0c3733] px-5 text-xs font-bold text-white hover:bg-[#0f4a42]"
            >
              <Plus size={14} /> Create First ClearCost Sheet (V1)
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {data.sheets.map((sheet) => {
            const waMsg = [
              `Assalamu Alaikum ${sheet.studentName},`,
              `Your official EduExpress ClearCost™ Sheet (${sheet.sheetCode}) for ${sheet.universityName} (${sheet.programName}, ${sheet.intake}) is ready.`,
              ``,
              `• Package Policy: ${sheet.packageTitle} (BDT ${Math.round(sheet.serviceFeeBdt).toLocaleString('en-US')})`,
              `• Base Schedule (Lowest Dorm): ${formatCurrencyMap(sheet.totals.grandTotalsByCurrency)}`,
              data.student.portalUrl ? `• View & Download PDF (with Required Documents): ${data.student.portalUrl}` : null,
              `• Public QR Verification: ${sheet.verifyUrl}`,
            ]
              .filter((line) => line !== null)
              .join('\n');
            const waUrl = buildWhatsAppUrl(data.student.phone, waMsg);

            return (
              <div
                key={sheet.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-black text-[#0c3733]">{sheet.sheetCode}</span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[10.5px] font-extrabold uppercase tracking-wider ${statusPillClasses(sheet.status)}`}
                      >
                        {sheet.status === 'ACKNOWLEDGED' ? 'ISSUED' : sheet.status}
                      </span>
                      <span className="text-[11px] font-semibold text-slate-500">
                        V{sheet.version} · Issued {sheet.issuedAt.slice(0, 10)} · Valid until {sheet.validUntil.slice(0, 10)}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-bold text-slate-900">
                      {sheet.universityName} — {sheet.degreeLevel ? `${sheet.degreeLevel} · ` : ''}{sheet.programName}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600">
                      {sheet.country} · {sheet.intake} · <strong>{sheet.packageTitle}</strong> (BDT{' '}
                      {Math.round(sheet.serviceFeeBdt).toLocaleString('en-US')}) · Combined:{' '}
                      <strong className="text-[#0c3733]">
                        {formatCurrencyMap(sheet.totals.grandTotalsByCurrency)}
                      </strong>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <a
                      href={sheet.pdfUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#0c3733] px-3 text-[11px] font-bold text-white hover:bg-[#0f4a42]"
                    >
                      <Download size={13} /> Official PDF
                    </a>
                    {waUrl && (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#1b7a57] px-3 text-[11px] font-bold text-white hover:bg-emerald-700"
                      >
                        <MessageCircle size={13} /> WhatsApp
                      </a>
                    )}
                    <a
                      href={sheet.verifyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
                    >
                      <ExternalLink size={12} /> Verify QR
                    </a>
                    <button
                      type="button"
                      onClick={() => copyText(sheet.verifyUrl, sheet.sheetCode)}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
                    >
                      {copiedCode === sheet.sheetCode ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                      {copiedCode === sheet.sheetCode ? 'Copied' : 'Copy Link'}
                    </button>
                    <button
                      type="button"
                      onClick={() => cloneFromSheet(sheet)}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-[11px] font-bold text-[#0c3733] hover:bg-slate-50"
                    >
                      Revise (V{sheet.version + 1})
                    </button>
                    {(sheet.status === 'ISSUED' || (sheet.status === 'ACKNOWLEDGED' && isAdmin)) && (
                      <button
                        type="button"
                        onClick={() => handleVoid(sheet.sheetCode)}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 text-[11px] font-bold text-rose-700 hover:bg-rose-50"
                      >
                        Void
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
