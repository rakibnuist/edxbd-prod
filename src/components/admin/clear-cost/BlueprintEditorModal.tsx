'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  BedDouble,
  CheckCircle2,
  ClipboardList,
  Loader2,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import {
  CANONICAL_DEGREE_LEVELS,
  DEFAULT_CHINA_CSCA_REQUIREMENT,
  DOCUMENT_CHECKLIST_PRESETS,
  compileBlueprintToClearCost,
  createEmptyBlueprintDraft,
  normalizeClearCostDegreeLevel,
  type ClearCostBlueprintData,
  type ClearCostBlueprintScholarshipRule,
} from '@/lib/clear-cost-blueprint-shared';
import {
  defaultCurrencyForCountry,
  formatMoney,
  type ClearCostCurrency,
  type ClearCostDormitoryOption,
} from '@/lib/clear-cost-policy';
import { validateClearCostBlueprint } from '@/lib/clear-cost-validator';
import { buildAlignedProgramClearCostData } from '@/lib/clear-cost-program-builder';
import type { UniversityProgramDetail } from '@/types/university-profile';
import type { UniversityScholarshipOption } from '@/types/university-scholarship';

const CURRENCIES: ClearCostCurrency[] = ['CNY', 'MYR', 'GBP', 'EUR', 'USD', 'BDT', 'KRW', 'THB'];

interface LoadedUniversityDetail {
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

interface Props {
  universitySlug: string;
  initialDegreeLevel?: string;
  isAdmin: boolean;
  onClose: () => void;
  onSaved: (saved: ClearCostBlueprintData) => void;
}

function parseNullableNumber(raw: string): number | null {
  const clean = raw.trim();
  if (!clean) return null;
  const n = Number(clean);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export default function BlueprintEditorModal({
  universitySlug,
  initialDegreeLevel,
  isAdmin,
  onClose,
  onSaved,
}: Props) {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [detail, setDetail] = useState<LoadedUniversityDetail | null>(null);
  const [selectedDegree, setSelectedDegree] = useState<string>(
    initialDegreeLevel ? normalizeClearCostDegreeLevel(initialDegreeLevel) : 'Bachelor',
  );
  const [draft, setDraft] = useState<ClearCostBlueprintData | null>(null);
  const [docsText, setDocsText] = useState('');
  const [reqsText, setReqsText] = useState('');
  const [notesText, setNotesText] = useState('');

  // Brochure paste parser state
  const [showBrochureBox, setShowBrochureBox] = useState(false);
  const [brochureText, setBrochureText] = useState('');
  const [parsingBrochure, setParsingBrochure] = useState(false);
  const [parseFeedback, setParseFeedback] = useState<string | null>(null);

  // Save state
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  const hydrateDraftForDegree = (
    loaded: LoadedUniversityDetail,
    degree: string,
    preferCatalogSeed = false,
  ) => {
    const normalized = normalizeClearCostDegreeLevel(degree);
    const existing = loaded.blueprints.find(
      (b) => normalizeClearCostDegreeLevel(b.degreeLevel).toLowerCase() === normalized.toLowerCase(),
    );
    if (existing && !preferCatalogSeed) {
      setDraft({ ...existing });
      setDocsText((existing.requiredDocuments || []).join('\n'));
      setReqsText((existing.programRequirements || []).join('\n'));
      setNotesText((existing.counselorNotes || []).join('\n'));
      return;
    }

    // Seed from existing catalog programs of this degree level if available
    const base = createEmptyBlueprintDraft({
      universityId: loaded.university.id,
      universitySlug: loaded.university.slug,
      universityName: loaded.university.name,
      city: loaded.university.city,
      country: loaded.university.country,
      degreeLevel: normalized,
    });

    const sampleProg = loaded.programs.find(
      (p) => normalizeClearCostDegreeLevel(p.level).toLowerCase() === normalized.toLowerCase(),
    );

    if (sampleProg) {
      const aligned = buildAlignedProgramClearCostData({
        universityName: loaded.university.name,
        country: loaded.university.country,
        program: sampleProg,
        scholarshipOptions: loaded.scholarshipOptions,
        fallbackDocuments: loaded.university.documents,
      });

      const findAmount = (re: RegExp) =>
        aligned.lineItems.find((it) => !it.isDeduction && re.test(it.item) && it.amount !== null)?.amount ?? null;

      base.studyCurrency = aligned.studyCurrency;
      base.tuitionPerYear = findAmount(/tuition/i);
      const depLine = aligned.lineItems.find(
        (it) => !it.isDeduction && it.bucket === 'pre_departure_third_party' && /deposit/i.test(it.item),
      );
      if (depLine?.amount) {
        base.enrollmentDepositAmount = depLine.amount;
        base.enrollmentDepositCreditedToTuition = /credit|tuition/i.test(`${depLine.item} ${depLine.notes || ''}`);
      }
      const dormDep = aligned.lineItems.find(
        (it) => it.bucket === 'host_country_university' && /dorm.*deposit|room.*deposit|hostel.*deposit/i.test(it.item),
      );
      if (dormDep?.amount) base.dormitoryDepositAmount = dormDep.amount;

      const ins = findAmount(/insurance/i);
      if (ins) base.insurancePerYear = ins;
      const med = findAmount(/physical|medical/i);
      if (med) base.inChinaMedicalOnce = med;
      const res = findAmount(/residence\s+permit/i);
      if (res) base.residencePermitPerYear = res;

      if (aligned.dormitoryOptions.length > 0) {
        base.dormitoryOptions = aligned.dormitoryOptions.map((d) => ({
          ...d,
          label: d.label.replace(/\s*\(lowest\)\s*/i, '').trim(),
        }));
      }

      if (aligned.scholarshipTiers.length > 0) {
        base.scholarshipRules = aligned.scholarshipTiers.map((t, idx) => {
          const pct = t.tuitionCoverage.match(/(\d{1,3})%/);
          const fix = t.tuitionCoverage.match(/[\d,]{3,7}/);
          const isPercent = Boolean(pct);
          const isFixed = !isPercent && Boolean(fix) && !/self-paid|confirm/i.test(t.tuitionCoverage);
          return {
            id: `seed-rule-${idx + 1}`,
            category: t.category,
            title: t.title,
            tuitionWaiverType: isPercent ? 'percent' : isFixed ? 'fixed' : 'none',
            tuitionWaiverValue: isPercent
              ? Number(pct![1])
              : isFixed
              ? Number(fix![0].replaceAll(',', ''))
              : 0,
            waivesDorm: /free/i.test(t.dormCoverage || ''),
            waivesInsurance: /covered/i.test(t.insuranceCoverage || ''),
            stipend: t.stipend || null,
            renewalCondition: t.renewalCondition || undefined,
            autoApplyFirstYear: Boolean(t.defaultApplied),
          };
        });
      }

      if (aligned.requiredDocuments.length >= 4) {
        base.requiredDocuments = aligned.requiredDocuments;
      }
      if (aligned.programRequirements.length > 0) {
        base.programRequirements = aligned.programRequirements;
      }
      if (aligned.cscaRequirement) {
        base.cscaRequirement = aligned.cscaRequirement;
      }
    }

    setDraft(base);
    setDocsText((base.requiredDocuments || []).join('\n'));
    setReqsText((base.programRequirements || []).join('\n'));
    setNotesText((base.counselorNotes || []).join('\n'));
  };

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setLoadError(null);
      try {
        const res = await fetch(`/api/admin/clear-cost/catalog?slug=${encodeURIComponent(universitySlug)}`, {
          cache: 'no-store',
        });
        if (!res.ok) throw new Error('Could not load university details.');
        const json = (await res.json()) as LoadedUniversityDetail;
        if (!active) return;
        setDetail(json);
        const startDegree = initialDegreeLevel
          ? normalizeClearCostDegreeLevel(initialDegreeLevel)
          : json.degreeLevels[0] || 'Bachelor';
        setSelectedDegree(startDegree);
        hydrateDraftForDegree(json, startDegree, false);
      } catch (err) {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : 'Failed to load university.');
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [universitySlug, initialDegreeLevel]);

  const degreeChoices = useMemo(() => {
    const set = new Set<string>([...(detail?.degreeLevels || []), ...CANONICAL_DEGREE_LEVELS]);
    return Array.from(set);
  }, [detail]);

  const liveDraft = useMemo<ClearCostBlueprintData | null>(() => {
    if (!draft) return null;
    return {
      ...draft,
      requiredDocuments: docsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      programRequirements: reqsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      counselorNotes: notesText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
    };
  }, [draft, docsText, reqsText, notesText]);

  const compiled = useMemo(
    () => (liveDraft ? compileBlueprintToClearCost(liveDraft) : null),
    [liveDraft],
  );

  const validation = useMemo(
    () => (liveDraft && compiled ? validateClearCostBlueprint(liveDraft, compiled) : null),
    [liveDraft, compiled],
  );

  const handleSelectDegree = (deg: string) => {
    setSelectedDegree(deg);
    setSaveError(null);
    setSaveSuccess(null);
    setParseFeedback(null);
    if (detail) hydrateDraftForDegree(detail, deg, false);
  };

  const handleParseBrochure = async () => {
    if (!liveDraft || brochureText.trim().length < 20) {
      setParseFeedback('Paste at least 20 characters of official brochure / fee notice text first.');
      return;
    }
    setParsingBrochure(true);
    setParseFeedback(null);
    try {
      const res = await fetch('/api/admin/clear-cost/parse-brochure', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brochureText,
          universityName: liveDraft.universityName,
          country: liveDraft.country,
          degreeLevel: liveDraft.degreeLevel,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Brochure extraction failed.');
      const ex = json.extracted;

      setDraft((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          studyCurrency: ex.studyCurrency || prev.studyCurrency,
          tuitionPerYear: ex.tuitionPerYear ?? prev.tuitionPerYear,
          tuitionNotes: ex.tuitionNotes ?? prev.tuitionNotes,
          applicationFeeAmount: ex.applicationFeeAmount ?? prev.applicationFeeAmount,
          enrollmentDepositAmount: ex.enrollmentDepositAmount ?? prev.enrollmentDepositAmount,
          enrollmentDepositCreditedToTuition:
            ex.enrollmentDepositAmount !== null
              ? Boolean(ex.enrollmentDepositCreditedToTuition)
              : prev.enrollmentDepositCreditedToTuition,
          dormitoryDepositAmount: ex.dormitoryDepositAmount ?? prev.dormitoryDepositAmount,
          insurancePerYear: ex.insurancePerYear ?? prev.insurancePerYear,
          inChinaMedicalOnce: ex.inChinaMedicalOnce ?? prev.inChinaMedicalOnce,
          residencePermitPerYear: ex.residencePermitPerYear ?? prev.residencePermitPerYear,
          requiresGuangdongNotarization: Boolean(ex.requiresGuangdongNotarization),
          dormitoryOptions: ex.dormitoryOptions?.length ? ex.dormitoryOptions : prev.dormitoryOptions,
          scholarshipRules: ex.scholarshipRules?.length ? ex.scholarshipRules : prev.scholarshipRules,
          noScholarshipConfirmed: ex.scholarshipRules?.length ? false : prev.noScholarshipConfirmed,
        };
      });
      if (ex.requiredDocuments?.length) {
        setDocsText(ex.requiredDocuments.join('\n'));
      }
      if (ex.counselorNotes?.length) {
        setNotesText(ex.counselorNotes.join('\n'));
      }
      setParseFeedback(
        `Extracted via ${ex.mode === 'gemini' ? 'Gemini AI' : 'Pattern Engine'} (${
          ex.scholarshipRules?.length || 0
        } scholarship tier(s), ${ex.dormitoryOptions?.length || 0} room tier(s), ${
          ex.requiredDocuments?.length || 0
        } document(s)). Review every number below before saving!`,
      );
    } catch (err) {
      setParseFeedback(err instanceof Error ? err.message : 'Failed to extract brochure.');
    } finally {
      setParsingBrochure(false);
    }
  };

  const handleSave = async (verificationStatus: 'VERIFIED' | 'NEEDS_REVIEW') => {
    if (!liveDraft || !isAdmin) return;
    setSaving(true);
    setSaveError(null);
    setSaveSuccess(null);
    try {
      const res = await fetch('/api/admin/clear-cost/blueprints', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...liveDraft,
          verificationStatus,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not save Blueprint.');
      const saved = json.blueprint as ClearCostBlueprintData;
      setDraft(saved);
      setDetail((prev) => {
        if (!prev) return prev;
        const others = prev.blueprints.filter(
          (b) => normalizeClearCostDegreeLevel(b.degreeLevel).toLowerCase() !== saved.degreeLevel.toLowerCase(),
        );
        return { ...prev, blueprints: [...others, saved] };
      });
      setSaveSuccess(
        verificationStatus === 'VERIFIED'
          ? `Saved & MARKED VERIFIED! ${saved.universityName} (${saved.degreeLevel}) is now live across ClearCost Studio, CRM drawers, and the public website.`
          : `Saved as Draft (${saved.degreeLevel}).`,
      );
      onSaved(saved);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to save Blueprint.');
    } finally {
      setSaving(false);
    }
  };

  const updateDorm = (idx: number, patch: Partial<ClearCostDormitoryOption>) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const next = prev.dormitoryOptions.map((d, i) => (i === idx ? { ...d, ...patch } : d));
      return { ...prev, dormitoryOptions: next };
    });
  };

  const addDorm = () => {
    setDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        dormitoryOptions: [
          ...prev.dormitoryOptions,
          {
            label: '2-Bed Twin Room',
            amount: null,
            currency: prev.studyCurrency || defaultCurrencyForCountry(prev.country),
            periodLabel: '/ Year',
            isCalculatedLowest: false,
          },
        ],
      };
    });
  };

  const removeDorm = (idx: number) => {
    setDraft((prev) =>
      prev ? { ...prev, dormitoryOptions: prev.dormitoryOptions.filter((_, i) => i !== idx) } : prev,
    );
  };

  const updateRule = (idx: number, patch: Partial<ClearCostBlueprintScholarshipRule>) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const next = prev.scholarshipRules.map((r, i) => (i === idx ? { ...r, ...patch } : r));
      return { ...prev, scholarshipRules: next, noScholarshipConfirmed: false };
    });
  };

  const addRule = (preset?: Partial<ClearCostBlueprintScholarshipRule>) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const nextLetter = ['Type A', 'Type B', 'Type C', 'Type D'][prev.scholarshipRules.length] || `Tier ${prev.scholarshipRules.length + 1}`;
      return {
        ...prev,
        noScholarshipConfirmed: false,
        scholarshipRules: [
          ...prev.scholarshipRules,
          {
            id: `rule-${Date.now()}-${prev.scholarshipRules.length}`,
            category: preset?.category || nextLetter,
            title: preset?.title || 'University Scholarship',
            tuitionWaiverType: preset?.tuitionWaiverType || 'percent',
            tuitionWaiverValue: preset?.tuitionWaiverValue ?? 100,
            waivesDorm: preset?.waivesDorm ?? false,
            waivesInsurance: preset?.waivesInsurance ?? false,
            stipend: preset?.stipend ?? null,
          },
        ],
      };
    });
  };

  const removeRule = (idx: number) => {
    setDraft((prev) =>
      prev ? { ...prev, scholarshipRules: prev.scholarshipRules.filter((_, i) => i !== idx) } : prev,
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-3 backdrop-blur-xs sm:p-5">
      <div className="flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Top Modal Bar */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-[#0c3733] px-5 py-4 text-white">
          <div className="min-w-0">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#e9a21b]">
              Single-Source ClearCost™ Blueprint Editor
            </p>
            <h2 className="truncate text-lg font-black">
              {detail?.university.name || universitySlug}{' '}
              {detail?.university.city ? `· ${detail.university.city}, ${detail.university.country}` : ''}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Blueprint editor"
            className="inline-flex size-9 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {loading ? (
            <div className="flex items-center justify-center py-20 text-sm text-slate-500 gap-2">
              <Loader2 size={18} className="animate-spin text-[#0c3733]" /> Loading university catalog &amp; blueprints…
            </div>
          ) : loadError || !detail || !liveDraft || !compiled || !validation ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
              {loadError || 'Unable to initialize Blueprint editor.'}
            </div>
          ) : (
            <>
              {/* Degree Level Switcher */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <div>
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                    Select Degree Level Blueprint
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {degreeChoices.map((deg) => {
                      const savedBp = detail.blueprints.find(
                        (b) => normalizeClearCostDegreeLevel(b.degreeLevel).toLowerCase() === deg.toLowerCase(),
                      );
                      const active = selectedDegree.toLowerCase() === deg.toLowerCase();
                      return (
                        <button
                          key={deg}
                          type="button"
                          onClick={() => handleSelectDegree(deg)}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                            active
                              ? 'border-[#0c3733] bg-[#0c3733] text-white'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <span>{deg}</span>
                          {savedBp && (
                            <span
                              className={`size-2 rounded-full ${
                                savedBp.verificationStatus === 'VERIFIED' ? 'bg-emerald-400' : 'bg-amber-400'
                              }`}
                              title={savedBp.verificationStatus}
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {isAdmin && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setShowBrochureBox((v) => !v)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-amber-100 px-3.5 py-2 text-xs font-extrabold text-amber-950 hover:bg-amber-200"
                    >
                      <Wand2 size={14} />
                      {showBrochureBox ? 'Hide Brochure Extractor' : 'Paste Brochure → Auto-Fill'}
                    </button>
                    <button
                      type="button"
                      onClick={() => hydrateDraftForDegree(detail, selectedDegree, true)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
                    >
                      Reset from Catalog
                    </button>
                  </div>
                )}
              </div>

              {/* Paste Official Brochure AI Extractor */}
              {showBrochureBox && isAdmin && (
                <div className="rounded-xl border border-amber-300 bg-amber-50/70 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-950">
                      <Wand2 size={14} /> 10-Second Brochure / Notice Extractor (AI + Rule Parser)
                    </p>
                    <span className="text-[11px] font-semibold text-amber-800">
                      Paste WeChat notice, university fee table, or scholarship PDF text
                    </span>
                  </div>
                  <textarea
                    rows={5}
                    value={brochureText}
                    onChange={(e) => setBrochureText(e.target.value)}
                    placeholder={`Paste official ${liveDraft.universityName} ${liveDraft.degreeLevel} admission & scholarship notice here (tuition, 4-bed/2-bed/1-bed dorms, deposits, Type A/B/C scholarships, monthly stipend, required documents)...`}
                    className="w-full rounded-xl border border-amber-200 bg-white p-3 text-xs text-slate-800 outline-none focus:border-[#0c3733]"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={handleParseBrochure}
                      disabled={parsingBrochure}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#0c3733] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#0f4a42] disabled:opacity-60"
                    >
                      {parsingBrochure ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                      {parsingBrochure ? 'Extracting structured fees & scholarships…' : 'Auto-Extract into Blueprint'}
                    </button>
                    {parseFeedback && (
                      <span className="text-xs font-semibold text-amber-950">{parseFeedback}</span>
                    )}
                  </div>
                </div>
              )}

              {/* Live Mistake-Prevention Guardrail Box */}
              <div
                className={`rounded-xl border p-4 ${
                  validation.status === 'READY'
                    ? 'border-emerald-200 bg-emerald-50/70'
                    : validation.status === 'BLOCKED'
                    ? 'border-rose-200 bg-rose-50/80'
                    : 'border-amber-200 bg-amber-50/70'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {validation.status === 'READY' ? (
                      <ShieldCheck size={18} className="text-emerald-700" />
                    ) : validation.status === 'BLOCKED' ? (
                      <AlertCircle size={18} className="text-rose-700" />
                    ) : (
                      <AlertTriangle size={18} className="text-amber-700" />
                    )}
                    <span className="text-xs font-extrabold uppercase tracking-wider text-slate-900">
                      Mistake Guardrail Check · Readiness {validation.readinessScore}%
                    </span>
                  </div>
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-extrabold text-slate-800 border border-slate-200">
                    {validation.blockers.length} Blocker(s) · {validation.warnings.length} Warning(s) · {validation.passedChecks.length} Passed
                  </span>
                </div>

                {(validation.blockers.length > 0 || validation.warnings.length > 0) && (
                  <ul className="mt-2.5 space-y-1.5 text-xs">
                    {validation.blockers.map((b) => (
                      <li key={b.code} className="flex items-start gap-1.5 font-semibold text-rose-800">
                        <AlertCircle size={14} className="mt-0.5 shrink-0" />
                        <span>
                          <strong>BLOCKER:</strong> {b.title} — {b.detail}
                        </span>
                      </li>
                    ))}
                    {validation.warnings.map((w) => (
                      <li key={w.code} className="flex items-start gap-1.5 text-amber-900">
                        <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                        <span>
                          <strong>{w.title}:</strong> {w.detail}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Section 1: Base Fees & Deposits */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#0c3733]">
                    1. Official Base Fees &amp; Deposits ({liveDraft.degreeLevel})
                  </h3>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold text-slate-500">Currency</span>
                    <select
                      value={liveDraft.studyCurrency}
                      disabled={!isAdmin}
                      onChange={(e) =>
                        setDraft((p) => (p ? { ...p, studyCurrency: e.target.value as ClearCostCurrency } : p))
                      }
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-bold text-slate-800"
                    >
                      {CURRENCIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <label className="block text-xs font-bold text-slate-700">
                    Annual Tuition / Year *
                    <input
                      type="number"
                      disabled={!isAdmin}
                      value={liveDraft.tuitionPerYear ?? ''}
                      onChange={(e) =>
                        setDraft((p) => (p ? { ...p, tuitionPerYear: parseNullableNumber(e.target.value) } : p))
                      }
                      placeholder="e.g. 20000"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold tabular-nums"
                    />
                  </label>

                  <label className="block text-xs font-bold text-slate-700">
                    Extra Univ. App Fee (Note)
                    <input
                      type="number"
                      disabled={!isAdmin}
                      value={liveDraft.applicationFeeAmount ?? ''}
                      onChange={(e) =>
                        setDraft((p) => (p ? { ...p, applicationFeeAmount: parseNullableNumber(e.target.value) } : p))
                      }
                      placeholder="e.g. 400"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold tabular-nums"
                    />
                  </label>

                  <label className="block text-xs font-bold text-slate-700">
                    Medical Insurance / Year
                    <input
                      type="number"
                      disabled={!isAdmin}
                      value={liveDraft.insurancePerYear ?? ''}
                      onChange={(e) =>
                        setDraft((p) => (p ? { ...p, insurancePerYear: parseNullableNumber(e.target.value) } : p))
                      }
                      placeholder="e.g. 800"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold tabular-nums"
                    />
                  </label>

                  <label className="block text-xs font-bold text-slate-700">
                    Dormitory Deposit (One-Time)
                    <input
                      type="number"
                      disabled={!isAdmin}
                      value={liveDraft.dormitoryDepositAmount ?? ''}
                      onChange={(e) =>
                        setDraft((p) => (p ? { ...p, dormitoryDepositAmount: parseNullableNumber(e.target.value) } : p))
                      }
                      placeholder="e.g. 800"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold tabular-nums"
                    />
                  </label>

                  <label className="block text-xs font-bold text-slate-700">
                    In-China Physical Check (Once Only)
                    <input
                      type="number"
                      disabled={!isAdmin}
                      value={liveDraft.inChinaMedicalOnce ?? ''}
                      onChange={(e) =>
                        setDraft((p) => (p ? { ...p, inChinaMedicalOnce: parseNullableNumber(e.target.value) } : p))
                      }
                      placeholder="e.g. 400"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold tabular-nums"
                    />
                  </label>

                  <label className="block text-xs font-bold text-slate-700">
                    Residence Permit / Year (Separate!)
                    <input
                      type="number"
                      disabled={!isAdmin}
                      value={liveDraft.residencePermitPerYear ?? ''}
                      onChange={(e) =>
                        setDraft((p) => (p ? { ...p, residencePermitPerYear: parseNullableNumber(e.target.value) } : p))
                      }
                      placeholder="e.g. 400"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold tabular-nums"
                    />
                  </label>

                  <label className="block text-xs font-bold text-slate-700 sm:col-span-2">
                    Enrollment / Seat Deposit (After Offer)
                    <div className="mt-1 flex items-center gap-3">
                      <input
                        type="number"
                        disabled={!isAdmin}
                        value={liveDraft.enrollmentDepositAmount ?? ''}
                        onChange={(e) =>
                          setDraft((p) =>
                            p ? { ...p, enrollmentDepositAmount: parseNullableNumber(e.target.value) } : p,
                          )
                        }
                        placeholder="e.g. 5000 (leave blank if none)"
                        className="w-40 rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold tabular-nums"
                      />
                      <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-800">
                        <input
                          type="checkbox"
                          disabled={!isAdmin}
                          checked={liveDraft.enrollmentDepositCreditedToTuition}
                          onChange={(e) =>
                            setDraft((p) =>
                              p ? { ...p, enrollmentDepositCreditedToTuition: e.target.checked } : p,
                            )
                          }
                          className="rounded border-slate-300"
                        />
                        Credited to 1st-Year Tuition (Auto-deduct on Arrival)
                      </label>
                    </div>
                  </label>
                </div>

                {/* Guangdong Notarization Opt-In */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      disabled={!isAdmin}
                      checked={liveDraft.requiresGuangdongNotarization}
                      onChange={(e) =>
                        setDraft((p) => (p ? { ...p, requiresGuangdongNotarization: e.target.checked } : p))
                      }
                      className="rounded border-slate-300"
                    />
                    University specifically requires Document Notarization, Attestation &amp; Courier (e.g., Guangdong Province — OFF by default)
                  </label>
                  {liveDraft.requiresGuangdongNotarization && (
                    <input
                      type="number"
                      disabled={!isAdmin}
                      value={liveDraft.notarizationEstimateAmount ?? ''}
                      onChange={(e) =>
                        setDraft((p) =>
                          p ? { ...p, notarizationEstimateAmount: parseNullableNumber(e.target.value) } : p,
                        )
                      }
                      placeholder="Est. BDT amount"
                      className="w-36 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold"
                    />
                  )}
                </div>
              </div>

              {/* Section 2: Dormitory Room Tiers */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#0c3733]">
                    <BedDouble size={14} /> 2. Campus Dormitory Room Options (Auto-Calculates on Lowest Tier)
                  </h3>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={addDorm}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-800 hover:bg-slate-200"
                    >
                      <Plus size={13} /> Add Room Tier
                    </button>
                  )}
                </div>
                <div className="space-y-2">
                  {liveDraft.dormitoryOptions.map((opt, idx) => {
                    const isLowest =
                      compiled.lowestDormAmount !== null &&
                      opt.amount === compiled.lowestDormAmount;
                    return (
                      <div key={idx} className="grid gap-2 sm:grid-cols-[1fr_140px_110px_auto] items-center">
                        <input
                          type="text"
                          disabled={!isAdmin}
                          value={opt.label}
                          onChange={(e) => updateDorm(idx, { label: e.target.value })}
                          placeholder="e.g. 4-Bed Shared Room / 2-Bed Twin / 1-Bed Single"
                          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold"
                        />
                        <input
                          type="number"
                          disabled={!isAdmin}
                          value={opt.amount ?? ''}
                          onChange={(e) => updateDorm(idx, { amount: parseNullableNumber(e.target.value) })}
                          placeholder={`Amount (${liveDraft.studyCurrency})`}
                          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-bold tabular-nums"
                        />
                        <select
                          disabled={!isAdmin}
                          value={opt.periodLabel || '/ Year'}
                          onChange={(e) => updateDorm(idx, { periodLabel: e.target.value })}
                          className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs font-semibold"
                        >
                          <option value="/ Year">/ Year</option>
                          <option value="/ Semester">/ Semester</option>
                          <option value="/ Month">/ Month</option>
                        </select>
                        <div className="flex items-center gap-1.5">
                          {isLowest && (
                            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800">
                              Calculated Lowest
                            </span>
                          )}
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => removeDorm(idx)}
                              aria-label="Remove room tier"
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Section 3: Formula-Calculated Scholarship Categories */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#0c3733]">
                      <Sparkles size={14} className="text-[#e9a21b]" /> 3. Scholarship Categories (Auto-Calculated Net Year-1 Cost — Zero Manual Math)
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Gross Annual University Base: <strong>{formatMoney(compiled.grossAnnualUniversityTotal, liveDraft.studyCurrency)}</strong> (Tuition + Lowest Dorm + Insurance + Physical Check + Residence Permit)
                    </p>
                  </div>
                  {isAdmin && (
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          addRule({
                            category: 'Type A',
                            title: 'Full Scholarship',
                            tuitionWaiverType: 'percent',
                            tuitionWaiverValue: 100,
                            waivesDorm: true,
                            waivesInsurance: false,
                            stipend: `${liveDraft.studyCurrency} 1,500 / Month`,
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-[#0c3733] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#0f4a42]"
                      >
                        <Plus size={12} /> + Type A / Full
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          addRule({
                            category: 'Type B',
                            title: 'Tuition Waiver',
                            tuitionWaiverType: 'percent',
                            tuitionWaiverValue: 100,
                            waivesDorm: false,
                            waivesInsurance: false,
                            stipend: null,
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-[11px] font-bold text-slate-800 hover:bg-slate-200"
                      >
                        <Plus size={12} /> + Type B / Partial
                      </button>
                    </div>
                  )}
                </div>

                {liveDraft.scholarshipRules.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-xs text-slate-600 space-y-2">
                    <p>No scholarship tiers added yet for {liveDraft.universityName} ({liveDraft.degreeLevel}).</p>
                    <label className="inline-flex items-center gap-2 font-semibold text-slate-800">
                      <input
                        type="checkbox"
                        disabled={!isAdmin}
                        checked={liveDraft.noScholarshipConfirmed}
                        onChange={(e) =>
                          setDraft((p) => (p ? { ...p, noScholarshipConfirmed: e.target.checked } : p))
                        }
                        className="rounded border-slate-300"
                      />
                      Confirmed Self-Funded Only (This university genuinely offers no admission scholarship for {liveDraft.degreeLevel})
                    </label>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {liveDraft.scholarshipRules.map((rule, idx) => {
                      const previewTier = compiled.scholarshipTiers.find(
                        (t) => t.category === rule.category.trim() && (t.title || '') === (rule.title?.trim() || ''),
                      );
                      return (
                        <div
                          key={rule.id}
                          className={`rounded-xl border p-3 space-y-2.5 ${
                            rule.stipend ? 'border-amber-300 bg-amber-50/50' : 'border-slate-200 bg-slate-50/60'
                          }`}
                        >
                          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
                            <input
                              type="text"
                              disabled={!isAdmin}
                              value={rule.category}
                              onChange={(e) => updateRule(idx, { category: e.target.value })}
                              placeholder="Category (e.g. Type A)"
                              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-extrabold text-[#0c3733]"
                            />
                            <input
                              type="text"
                              disabled={!isAdmin}
                              value={rule.title || ''}
                              onChange={(e) => updateRule(idx, { title: e.target.value })}
                              placeholder="Subtitle (e.g. NJIT Presidential)"
                              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                            />
                            <div className="flex gap-1">
                              <select
                                disabled={!isAdmin}
                                value={rule.tuitionWaiverType}
                                onChange={(e) =>
                                  updateRule(idx, {
                                    tuitionWaiverType: e.target.value as 'percent' | 'fixed' | 'none',
                                  })
                                }
                                className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-bold"
                              >
                                <option value="percent">% Off</option>
                                <option value="fixed">Fixed</option>
                                <option value="none">None</option>
                              </select>
                              <input
                                type="number"
                                disabled={!isAdmin || rule.tuitionWaiverType === 'none'}
                                value={rule.tuitionWaiverValue}
                                onChange={(e) =>
                                  updateRule(idx, {
                                    tuitionWaiverValue: Math.max(0, Number(e.target.value) || 0),
                                  })
                                }
                                placeholder="100"
                                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold tabular-nums"
                              />
                            </div>
                            <input
                              type="text"
                              disabled={!isAdmin}
                              value={rule.stipend || ''}
                              onChange={(e) => updateRule(idx, { stipend: e.target.value || null })}
                              placeholder="Stipend (e.g. CNY 1,500 / Month)"
                              className="rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs font-bold text-amber-950"
                            />
                            <div className="flex items-center justify-between gap-2 rounded-lg bg-white border border-emerald-200 px-2.5 py-1.5">
                              <div>
                                <span className="block text-[9px] font-bold uppercase text-slate-400">Auto Net / Yr</span>
                                <span className="text-xs font-black text-emerald-700 tabular-nums">
                                  {previewTier?.netFirstYearUniversityCost !== null &&
                                  previewTier?.netFirstYearUniversityCost !== undefined
                                    ? formatMoney(previewTier.netFirstYearUniversityCost, liveDraft.studyCurrency)
                                    : 'Set Tuition'}
                                </span>
                              </div>
                              {isAdmin && (
                                <button
                                  type="button"
                                  onClick={() => removeRule(idx)}
                                  className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                >
                                  <Trash2 size={14} />
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-4 text-xs">
                            <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                              <input
                                type="checkbox"
                                disabled={!isAdmin}
                                checked={rule.waivesDorm}
                                onChange={(e) => updateRule(idx, { waivesDorm: e.target.checked })}
                              />
                              Free Campus Dormitory
                            </label>
                            <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                              <input
                                type="checkbox"
                                disabled={!isAdmin}
                                checked={rule.waivesInsurance}
                                onChange={(e) => updateRule(idx, { waivesInsurance: e.target.checked })}
                              />
                              Medical Insurance Covered
                            </label>
                            <label className="inline-flex items-center gap-1.5 font-bold text-emerald-800">
                              <input
                                type="checkbox"
                                disabled={!isAdmin}
                                checked={Boolean(rule.autoApplyFirstYear)}
                                onChange={(e) => updateRule(idx, { autoApplyFirstYear: e.target.checked })}
                              />
                              Auto-Apply to 1st-Year Payable (e.g. 1st-Year Tuition Free)
                            </label>
                            {rule.stipend && (
                              <span className="rounded-full bg-[#e9a21b] px-2.5 py-0.5 text-[10px] font-extrabold text-[#101f1b]">
                                ★ STIPEND HIGHLIGHTED ON PDF
                              </span>
                            )}
                          </div>

                          <label className="block text-[11px] font-bold text-slate-700">
                            Condition to Continue Scholarship (Year 2+ Renewal Rule — printed on PDF &amp; University Page)
                            <input
                              type="text"
                              disabled={!isAdmin}
                              value={rule.renewalCondition || ''}
                              onChange={(e) => updateRule(idx, { renewalCondition: e.target.value })}
                              placeholder="e.g. From Year 2: Top 50% stay 100% free; Next 30% pay CNY 6,000/yr; pass all courses & >=85% attendance."
                              className="mt-1 w-full rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                            />
                          </label>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Section 4: Required Documents Checklist (Page 2) */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#0c3733]">
                    <ClipboardList size={14} /> 4. Required Documents Checklist (Printed on PDF Page 2 · {liveDraft.requiredDocuments.length} items)
                  </h3>
                  {isAdmin && (
                    <div className="flex flex-wrap gap-1">
                      {Object.keys(DOCUMENT_CHECKLIST_PRESETS).map((presetName) => (
                        <button
                          key={presetName}
                          type="button"
                          onClick={() => setDocsText(DOCUMENT_CHECKLIST_PRESETS[presetName].join('\n'))}
                          className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] font-bold text-slate-700 hover:bg-slate-100"
                        >
                          {presetName}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <textarea
                  rows={5}
                  disabled={!isAdmin}
                  value={docsText}
                  onChange={(e) => setDocsText(e.target.value)}
                  placeholder="One required document per line..."
                  className="w-full rounded-xl border border-slate-300 p-3 text-xs leading-5"
                />

                {/* Program Entry Requirements + Highlighted CSCA Exam Requirement */}
                <div className="grid gap-3 pt-2 border-t border-slate-100 sm:grid-cols-2">
                  <label className="block text-xs font-bold text-slate-700">
                    Program Entry Requirements (1 per line — printed on PDF Page 2)
                    <textarea
                      rows={4}
                      disabled={!isAdmin}
                      value={reqsText}
                      onChange={(e) => setReqsText(e.target.value)}
                      placeholder={'Age Limit: 18-25 years\nAcademic Minimum: HSC 4.50+ / 75%+\nLanguage: IELTS 5.5 / DET 95 / MOI'}
                      className="mt-1 w-full rounded-xl border border-slate-300 p-2.5 text-xs leading-5"
                    />
                  </label>
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-amber-950">
                        Highlighted CSCA Exam Requirement (China Undergraduate)
                      </span>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((p) =>
                              p
                                ? {
                                    ...p,
                                    cscaRequirement: p.cscaRequirement
                                      ? null
                                      : DEFAULT_CHINA_CSCA_REQUIREMENT,
                                  }
                                : p,
                            )
                          }
                          className="rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-950 hover:bg-amber-200"
                        >
                          {liveDraft.cscaRequirement ? 'Clear CSCA' : '+ Insert CSCA Standard'}
                        </button>
                      )}
                    </div>
                    <textarea
                      rows={4}
                      disabled={!isAdmin}
                      value={liveDraft.cscaRequirement || ''}
                      onChange={(e) =>
                        setDraft((p) => (p ? { ...p, cscaRequirement: e.target.value.trim() ? e.target.value : null } : p))
                      }
                      placeholder="Leave empty for Master/PhD/UK/Malaysia/Europe. For China Bachelor/MBBS, highlight mandatory CSCA exam requirement..."
                      className="w-full rounded-xl border border-amber-300 bg-amber-50/40 p-2.5 text-xs leading-5 text-slate-900"
                    />
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-xs font-bold text-slate-700">
                    Internal Source Reference (Official Notice / Brochure / WeChat Date)
                    <input
                      type="text"
                      disabled={!isAdmin}
                      value={liveDraft.sourceSummary || ''}
                      onChange={(e) => setDraft((p) => (p ? { ...p, sourceSummary: e.target.value } : p))}
                      placeholder="e.g. Official NJIT 2026-27 Master Admission Guide verified by Maruf"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                    />
                  </label>
                  <label className="block text-xs font-bold text-slate-700">
                    Extra Printed Notes (1 per line, optional)
                    <textarea
                      rows={2}
                      disabled={!isAdmin}
                      value={notesText}
                      onChange={(e) => setNotesText(e.target.value)}
                      placeholder="Optional note printed on ClearCost Sheet..."
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                    />
                  </label>
                </div>
              </div>

              {saveError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
                  {saveError}
                </div>
              )}
              {saveSuccess && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900">
                  <CheckCircle2 size={15} className="shrink-0 text-emerald-700" />
                  <span>{saveSuccess}</span>
                </div>
              )}
            </>
          )}
        </div>

        {/* Sticky Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-5 py-3.5">
          <p className="text-[11px] text-slate-500">
            {liveDraft?.verifiedBy
              ? `Last verified by ${liveDraft.verifiedBy}${liveDraft.verifiedAt ? ` on ${liveDraft.verifiedAt.slice(0, 10)}` : ''}`
              : 'Saving as Verified makes this Blueprint the single source of truth across Studio, CRM & Website.'}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
            >
              Close
            </button>
            {isAdmin && (
              <>
                <button
                  type="button"
                  disabled={saving || !liveDraft}
                  onClick={() => handleSave('NEEDS_REVIEW')}
                  className="rounded-xl border border-[#0c3733]/30 bg-white px-4 py-2 text-xs font-bold text-[#0c3733] hover:bg-slate-100 disabled:opacity-50"
                >
                  Save Draft
                </button>
                <button
                  type="button"
                  disabled={saving || !liveDraft || (validation?.blockers.length ?? 0) > 0}
                  onClick={() => handleSave('VERIFIED')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0c3733] px-4 py-2 text-xs font-extrabold text-white shadow-xs hover:bg-[#0f4a42] disabled:opacity-50"
                >
                  {saving ? <Loader2 size={14} className="animate-spin" /> : <ShieldCheck size={14} />}
                  Save &amp; Mark Verified
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
