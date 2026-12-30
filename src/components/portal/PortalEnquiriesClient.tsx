'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  CheckCircle2,
  Loader2,
  Plus,
  Send,
  X,
} from 'lucide-react';
import type { SessionUser } from '@/lib/b2b-portal/auth';
import { PortalShell } from '@/components/portal/PortalShell';

interface EnquiryRecord {
  id: string;
  enquiryNo: string;
  studentName: string;
  nationality: string;
  highestQualification: string;
  academicPercent: number | null;
  englishScore: string | null;
  studyGapYears: number | null;
  preferredDestination: string;
  preferredLevel: string;
  preferredStudyArea: string;
  preferredIntake: string;
  budgetMaxUsd: number | null;
  fundingPreference: string;
  notes: string | null;
  assignedOpsName: string | null;
  status: string;
  createdAt: string;
  agency: { name: string; code: string };
  options: Array<{
    id: string;
    programTitle: string;
    level: string;
    tuitionNote: string;
    scholarshipNote: string | null;
    commercialNote: string | null;
    opsRecommendation: string | null;
    convertedAppId: string | null;
    university: { id: string; name: string; city: string };
  }>;
  messages: Array<{
    id: string;
    authorName: string;
    authorRole: string;
    message: string;
    createdAt: string;
  }>;
}

export function PortalEnquiriesClient({
  user,
  universities,
  initialNew,
}: {
  user: SessionUser;
  universities: Array<{ id: string; name: string; city: string }>;
  initialNew: boolean;
}) {
  const router = useRouter();
  const isAdmin = user.role === 'SUPER_ADMIN' || user.role === 'OPS_ADMIN';
  const [enquiries, setEnquiries] = useState<EnquiryRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [showNew, setShowNew] = useState(initialNew);

  // Create enquiry state
  const [studentName, setStudentName] = useState('');
  const [nationality, setNationality] = useState('');
  const [highestQualification, setHighestQualification] = useState('High School Diploma');
  const [academicPercent, setAcademicPercent] = useState('');
  const [englishScore, setEnglishScore] = useState('IELTS 6.0');
  const [studyGapYears, setStudyGapYears] = useState('0');
  const [preferredLevel, setPreferredLevel] = useState('Bachelor');
  const [preferredStudyArea, setPreferredStudyArea] = useState('');
  const [preferredIntake, setPreferredIntake] = useState('September 2027');
  const [budgetMaxUsd, setBudgetMaxUsd] = useState('3500');
  const [fundingPreference, setFundingPreference] = useState('Self-Funded / Open to Scholarship');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  // Thread & Admin Add-Option state
  const [replyText, setReplyText] = useState('');
  const [optUniId, setOptUniId] = useState(universities[0]?.id || '');
  const [optProgram, setOptProgram] = useState('');
  const [optLevel, setOptLevel] = useState('Bachelor');
  const [optTuition, setOptTuition] = useState('CNY 18,000/yr (~$2,480 USD/yr)');
  const [optCommercial, setOptCommercial] = useState('Net Service Fee ($350 USD) + Univ App Fee');
  const [optRec, setOptRec] = useState('');
  const [convertingId, setConvertingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/portal/enquiries');
      if (!res.ok) return;
      const data = await res.json();
      const list: EnquiryRecord[] = data.enquiries || [];
      setEnquiries(list);
      setSelectedId((prev) => prev || list[0]?.id || null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const selected = enquiries.find((e) => e.id === selectedId) || null;

  const createEnquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/portal/enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentName,
          nationality,
          highestQualification,
          academicPercent: academicPercent === '' ? null : Number(academicPercent),
          englishScore,
          studyGapYears: studyGapYears === '' ? null : Number(studyGapYears),
          preferredLevel,
          preferredStudyArea,
          preferredIntake,
          budgetMaxUsd: budgetMaxUsd === '' ? null : Number(budgetMaxUsd),
          fundingPreference,
          notes,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setShowNew(false);
        setStudentName('');
        setPreferredStudyArea('');
        setNotes('');
        await load();
        setSelectedId(data.enquiry.id);
      }
    } finally {
      setSaving(false);
    }
  };

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !replyText.trim()) return;
    await fetch(`/api/portal/enquiries/${selected.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: replyText }),
    });
    setReplyText('');
    await load();
  };

  const addOpsOption = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !optProgram.trim()) return;
    await fetch(`/api/portal/enquiries/${selected.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        addOption: {
          universityId: optUniId,
          programTitle: optProgram,
          level: optLevel,
          tuitionNote: optTuition,
          commercialNote: optCommercial,
          opsRecommendation: optRec,
        },
      }),
    });
    setOptProgram('');
    setOptRec('');
    await load();
  };

  const convertOption = async (optionId: string) => {
    if (!selected) return;
    setConvertingId(optionId);
    try {
      const res = await fetch(`/api/portal/enquiries/${selected.id}/convert`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ optionId }),
      });
      const data = await res.json();
      if (res.ok && data.applicationId) {
        router.push(`/portal/applications/${data.applicationId}`);
      }
    } finally {
      setConvertingId(null);
    }
  };

  return (
    <PortalShell user={user}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-extrabold text-brand-950">
              Enquiries — Request Program Options
            </h1>
            <p className="mt-0.5 text-xs text-ink-soft">
              Have a complex student profile or scholarship target? Request curated university
              options from our China Admissions Specialists and convert approved picks directly into
              applications.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowNew(true)}
            className="btn-primary py-2 text-xs"
          >
            <Plus className="h-4 w-4" /> Request Program Options
          </button>
        </div>

        <div className="grid gap-5 lg:grid-cols-12">
          {/* Left Inbox List */}
          <div className="card divide-y divide-rule overflow-hidden lg:col-span-4">
            {loading ? (
              <div className="p-8 text-center text-xs text-ink-mute">Loading enquiries...</div>
            ) : enquiries.length === 0 ? (
              <div className="p-8 text-center text-xs text-ink-soft">
                No enquiries yet. Click <strong>Request Program Options</strong> to ask our team for
                a tailored shortlist.
              </div>
            ) : (
              enquiries.map((eq) => (
                <button
                  key={eq.id}
                  type="button"
                  onClick={() => setSelectedId(eq.id)}
                  className={`block w-full p-4 text-left transition ${
                    selectedId === eq.id ? 'bg-brand-50/70' : 'hover:bg-surface-subtle'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    <span className="font-mono font-bold text-brand-700">{eq.enquiryNo}</span>
                    <span className="rounded-full bg-white px-2 py-0.5 font-bold uppercase text-ink">
                      {eq.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <div className="mt-1 font-display text-sm font-bold text-ink">
                    {eq.studentName}
                  </div>
                  <div className="text-[11px] text-ink-soft">
                    {eq.preferredLevel} · {eq.preferredStudyArea} ({eq.preferredIntake})
                  </div>
                  <div className="mt-1 text-[10px] text-ink-mute">
                    {eq.nationality} · {eq.options.length} curated options
                  </div>
                </button>
              ))
            )}
          </div>

          {/* Right Detail Pane */}
          <div className="space-y-5 lg:col-span-8">
            {!selected ? (
              <div className="card p-10 text-center text-sm text-ink-mute">
                Select an enquiry on the left to inspect recommended options.
              </div>
            ) : (
              <>
                <div className="card p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <span className="font-mono text-xs font-bold text-brand-700">
                        {selected.enquiryNo}
                      </span>
                      <h2 className="font-display text-lg font-bold text-ink">
                        {selected.studentName} ({selected.nationality})
                      </h2>
                      <p className="text-xs text-ink-soft">
                        {selected.highestQualification}
                        {selected.academicPercent != null ? ` (${selected.academicPercent}%)` : ''}{' '}
                        · {selected.englishScore || 'English TBD'} · Budget:{' '}
                        {selected.budgetMaxUsd ? `$${selected.budgetMaxUsd} USD/yr` : 'Flexible'}
                      </p>
                    </div>
                    <span className="rounded-full bg-brand-700 px-3 py-1 text-[10px] font-bold uppercase text-white">
                      {selected.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                  {selected.notes && (
                    <p className="mt-3 rounded-lg bg-surface-subtle p-3 text-xs text-ink-soft">
                      {selected.notes}
                    </p>
                  )}
                </div>

                {/* Curated Program Options */}
                <div className="card p-5">
                  <h3 className="font-display text-base font-bold text-ink">
                    Curated Program Options ({selected.options.length})
                  </h3>
                  {selected.options.length === 0 ? (
                    <p className="mt-2 text-xs text-ink-mute">
                      Our China admissions specialist is reviewing this profile and will post
                      verified options here shortly.
                    </p>
                  ) : (
                    <div className="mt-3 space-y-3">
                      {selected.options.map((opt) => (
                        <div
                          key={opt.id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rule bg-surface-subtle p-4 text-xs"
                        >
                          <div className="space-y-1">
                            <div className="font-display text-sm font-bold text-ink">
                              [{opt.level}] {opt.programTitle}
                            </div>
                            <div className="font-semibold text-brand-700">
                              {opt.university.name} ({opt.university.city})
                            </div>
                            <div className="text-ink-soft">Tuition: {opt.tuitionNote}</div>
                            {opt.commercialNote && (
                              <div className="font-semibold text-jade-700">{opt.commercialNote}</div>
                            )}
                            {opt.opsRecommendation && (
                              <div className="text-[11px] text-ink-mute">
                                Specialist Note: {opt.opsRecommendation}
                              </div>
                            )}
                          </div>
                          <div>
                            {opt.convertedAppId ? (
                              <span className="inline-flex items-center gap-1 rounded-md bg-jade-50 px-3 py-1.5 font-bold text-jade-700">
                                <CheckCircle2 className="h-3.5 w-3.5" /> Converted
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={convertingId === opt.id}
                                onClick={() => void convertOption(opt.id)}
                                className="btn-primary py-2 text-xs"
                              >
                                {convertingId === opt.id ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <>
                                    Convert to Application <ArrowRight className="h-3.5 w-3.5" />
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Admin Option Builder */}
                  {isAdmin && (
                    <form
                      onSubmit={addOpsOption}
                      className="mt-4 space-y-3 rounded-xl border border-brand-200 bg-brand-50/40 p-4 text-xs"
                    >
                      <div className="font-bold text-brand-900">
                        Ops Specialist: Recommend a Verified Program Option
                      </div>
                      <div className="grid gap-2 sm:grid-cols-2">
                        <select
                          value={optUniId}
                          onChange={(e) => setOptUniId(e.target.value)}
                          className="input-field"
                        >
                          {universities.slice(0, 120).map((u) => (
                            <option key={u.id} value={u.id}>
                              {u.name} ({u.city})
                            </option>
                          ))}
                        </select>
                        <input
                          required
                          value={optProgram}
                          onChange={(e) => setOptProgram(e.target.value)}
                          placeholder="Program title (e.g. Software Engineering)"
                          className="input-field"
                        />
                        <input
                          value={optTuition}
                          onChange={(e) => setOptTuition(e.target.value)}
                          placeholder="Tuition in CNY + USD"
                          className="input-field"
                        />
                        <input
                          value={optCommercial}
                          onChange={(e) => setOptCommercial(e.target.value)}
                          placeholder="B2B Net Fee / Commission note"
                          className="input-field"
                        />
                      </div>
                      <div className="flex gap-2">
                        <input
                          value={optRec}
                          onChange={(e) => setOptRec(e.target.value)}
                          placeholder="Specialist recommendation note..."
                          className="input-field"
                        />
                        <button type="submit" className="btn-navy shrink-0 py-2 text-xs">
                          + Add Option
                        </button>
                      </div>
                    </form>
                  )}
                </div>

                {/* Enquiry Thread */}
                <div className="card p-5">
                  <h3 className="font-display text-sm font-bold text-ink">Discussion Thread</h3>
                  <div className="mt-3 space-y-2">
                    {selected.messages.map((m) => (
                      <div
                        key={m.id}
                        className="rounded-lg border border-rule bg-surface-subtle p-3 text-xs"
                      >
                        <div className="flex justify-between text-[10px] font-bold text-ink-mute">
                          <span className="text-ink">{m.authorName}</span>
                          <span>{new Date(m.createdAt).toLocaleDateString()}</span>
                        </div>
                        <p className="mt-1 text-ink-soft">{m.message}</p>
                      </div>
                    ))}
                  </div>
                  <form onSubmit={sendMessage} className="mt-3 flex gap-2">
                    <input
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Reply to admissions specialist..."
                      className="input-field"
                    />
                    <button type="submit" className="btn-navy px-3.5 py-2 text-xs">
                      <Send className="h-3.5 w-3.5" />
                    </button>
                  </form>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Create Enquiry Modal */}
      {showNew && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-brand-950/60 p-4">
          <div className="card max-h-[90vh] w-full max-w-xl overflow-y-auto p-6">
            <div className="flex items-center justify-between border-b border-rule pb-3">
              <h2 className="font-display text-lg font-bold text-brand-950">
                Request Tailored Program Options
              </h2>
              <button type="button" onClick={() => setShowNew(false)}>
                <X className="h-5 w-5 text-ink-mute" />
              </button>
            </div>
            <form onSubmit={createEnquiry} className="mt-4 space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label-text">Student Full Name *</label>
                  <input
                    required
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-text">Nationality *</label>
                  <input
                    required
                    value={nationality}
                    onChange={(e) => setNationality(e.target.value)}
                    placeholder="e.g. Spain, Morocco, Kenya"
                    className="input-field"
                  />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="label-text">Highest Qualification *</label>
                  <input
                    required
                    value={highestQualification}
                    onChange={(e) => setHighestQualification(e.target.value)}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-text">Score (%)</label>
                  <input
                    type="number"
                    value={academicPercent}
                    onChange={(e) => setAcademicPercent(e.target.value)}
                    placeholder="e.g. 74"
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-text">Study Gap (Yrs)</label>
                  <input
                    type="number"
                    value={studyGapYears}
                    onChange={(e) => setStudyGapYears(e.target.value)}
                    className="input-field"
                  />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="label-text">Target Level *</label>
                  <select
                    value={preferredLevel}
                    onChange={(e) => setPreferredLevel(e.target.value)}
                    className="input-field"
                  >
                    <option value="Bachelor">Bachelor</option>
                    <option value="MBBS">MBBS</option>
                    <option value="Master">Master</option>
                    <option value="PhD">PhD</option>
                    <option value="Language">Language</option>
                  </select>
                </div>
                <div>
                  <label className="label-text">Preferred Field *</label>
                  <input
                    required
                    value={preferredStudyArea}
                    onChange={(e) => setPreferredStudyArea(e.target.value)}
                    placeholder="e.g. AI / Mechanical Eng"
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-text">Max Tuition (USD/yr)</label>
                  <input
                    type="number"
                    value={budgetMaxUsd}
                    onChange={(e) => setBudgetMaxUsd(e.target.value)}
                    className="input-field"
                  />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label-text">Intake *</label>
                  <select
                    value={preferredIntake}
                    onChange={(e) => setPreferredIntake(e.target.value)}
                    className="input-field"
                  >
                    <option value="March 2027">March 2027</option>
                    <option value="September 2027">September 2027</option>
                  </select>
                </div>
                <div>
                  <label className="label-text">English / HSK Score</label>
                  <input
                    value={englishScore}
                    onChange={(e) => setEnglishScore(e.target.value)}
                    className="input-field"
                  />
                </div>
              </div>
              <div>
                <label className="label-text">Funding Preference</label>
                <select
                  value={fundingPreference}
                  onChange={(e) => setFundingPreference(e.target.value)}
                  className="input-field"
                >
                  <option value="Self-Funded / Open to Scholarship">Self-Funded / Partial Scholarship</option>
                  <option value="University Merit Scholarship">University Merit Scholarship</option>
                  <option value="CSC / Government Scholarship">CSC / Provincial Scholarship</option>
                  <option value="Fully Self-Funded">Fully Self-Funded</option>
                </select>
              </div>
              <div>
                <label className="label-text">Additional Case Details</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="input-field"
                />
              </div>
              <div className="flex justify-end gap-2 border-t border-rule pt-3">
                <button
                  type="button"
                  onClick={() => setShowNew(false)}
                  className="btn-outline py-2 text-xs"
                >
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="btn-primary py-2 text-xs">
                  {saving ? 'Submitting...' : 'Submit Enquiry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </PortalShell>
  );
}
