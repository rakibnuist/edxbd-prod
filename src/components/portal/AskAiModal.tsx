'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Sparkles, X, Loader2, ArrowRight, MessageSquareText } from 'lucide-react';
import { formatUsd } from '@/lib/b2b-portal/currency';

interface MatchResult {
  id: string;
  name: string;
  level: string;
  universityId: string;
  universityName: string;
  city: string;
  tuitionLocal: string;
  tuitionUsd: string;
  commercialModel: string;
  b2bServiceFeeUsd: number | null;
  b2bCommissionValue: number | null;
}

interface InterviewQuestion {
  stage: string;
  question: string;
  tip: string;
}

export function AskAiModal({ onClose }: { onClose: () => void }) {
  const [mode, setMode] = useState<'search' | 'interview'>('search');
  const [prompt, setPrompt] = useState(
    'English Computer Science Bachelor under $3000 with MOI'
  );
  const [major, setMajor] = useState('Computer Science & Technology');
  const [level, setLevel] = useState('Bachelor');
  const [university, setUniversity] = useState('Sichuan University');
  const [funding, setFunding] = useState('University Merit Scholarship');

  const [loading, setLoading] = useState(false);
  const [summary, setSummary] = useState('');
  const [matches, setMatches] = useState<MatchResult[]>([]);
  const [questions, setQuestions] = useState<InterviewQuestion[]>([]);

  const runCopilot = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setSummary('');
    try {
      const res = await fetch('/api/portal/ai/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          mode === 'search'
            ? { mode: 'search', prompt }
            : { mode: 'interview', major, level, university, funding }
        ),
      });
      const data = await res.json();
      if (mode === 'search') {
        setSummary(data.summary || '');
        setMatches(data.matches || []);
      } else {
        setQuestions(data.questions || []);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-brand-950/60 p-4">
      <div className="card max-h-[88vh] w-full max-w-2xl overflow-y-auto p-6">
        <div className="flex items-center justify-between border-b border-rule pb-3">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-700 text-white">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-brand-950">
                EduExpress Portal Copilot
              </h2>
              <p className="text-[11px] text-ink-mute">
                Verified China catalog matcher &amp; student interview preparation
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-ink-mute hover:bg-surface-subtle hover:text-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 inline-flex rounded-lg border border-rule bg-surface-subtle p-1 text-xs">
          <button
            type="button"
            onClick={() => setMode('search')}
            className={`rounded-md px-3 py-1.5 font-bold ${
              mode === 'search' ? 'bg-brand-700 text-white' : 'text-ink-soft'
            }`}
          >
            <Sparkles className="mr-1 inline h-3.5 w-3.5" /> Natural-Language Program Finder
          </button>
          <button
            type="button"
            onClick={() => setMode('interview')}
            className={`rounded-md px-3 py-1.5 font-bold ${
              mode === 'interview' ? 'bg-brand-700 text-white' : 'text-ink-soft'
            }`}
          >
            <MessageSquareText className="mr-1 inline h-3.5 w-3.5" /> Mock Interview Prep
          </button>
        </div>

        <form onSubmit={runCopilot} className="mt-4 space-y-3">
          {mode === 'search' ? (
            <>
              <div>
                <label className="label-text">Describe your student’s target program</label>
                <textarea
                  rows={2}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="e.g. English Master Engineering CSC under $3500, or Commission-eligible Bachelor Business"
                  className="input-field"
                />
              </div>
              <div className="flex flex-wrap gap-1.5 text-[11px]">
                {[
                  'English Computer Science Bachelor under $3000 with MOI',
                  'Commission-eligible self-funded English Bachelor',
                  'CSC Master Engineering English',
                  'March intake Language course',
                ].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => setPrompt(sample)}
                    className="rounded-full border border-rule bg-surface-subtle px-2.5 py-1 text-ink-soft hover:border-brand-300 hover:text-brand-800"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label-text">Degree Level</label>
                <select
                  value={level}
                  onChange={(e) => setLevel(e.target.value)}
                  className="input-field"
                >
                  <option value="Bachelor">Bachelor</option>
                  <option value="MBBS">MBBS</option>
                  <option value="Master">Master</option>
                  <option value="PhD">PhD</option>
                </select>
              </div>
              <div>
                <label className="label-text">Major</label>
                <input
                  value={major}
                  onChange={(e) => setMajor(e.target.value)}
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Target University</label>
                <input
                  value={university}
                  onChange={(e) => setUniversity(e.target.value)}
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Funding Track</label>
                <input
                  value={funding}
                  onChange={(e) => setFunding(e.target.value)}
                  className="input-field"
                />
              </div>
            </div>
          )}

          <button type="submit" disabled={loading} className="btn-navy py-2 text-xs">
            {loading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Running Copilot...
              </>
            ) : mode === 'search' ? (
              'Search Verified Catalog'
            ) : (
              'Generate Mock Interview Pack'
            )}
          </button>
        </form>

        {/* Results */}
        {mode === 'search' && summary && (
          <div className="mt-5 space-y-3 border-t border-rule pt-4">
            <p className="text-xs font-medium text-brand-900">{summary}</p>
            <div className="space-y-2">
              {matches.map((m) => (
                <div
                  key={m.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rule bg-surface-subtle p-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-ink">
                      [{m.level}] {m.name}
                    </div>
                    <div className="text-[11px] text-ink-soft">
                      {m.universityName} ({m.city}) · {m.tuitionLocal} ({m.tuitionUsd})
                    </div>
                    <div className="mt-0.5 text-[10px] font-semibold text-brand-700">
                      {m.commercialModel === 'COMMISSIONABLE'
                        ? `Commission Eligible: ${formatUsd(m.b2bCommissionValue || 300)}`
                        : `Net Service Fee: ${formatUsd(m.b2bServiceFeeUsd || 350)}`}
                    </div>
                  </div>
                  <Link
                    href={`/portal/applications?new=1&universityId=${encodeURIComponent(
                      m.universityId
                    )}&programId=${encodeURIComponent(m.id)}`}
                    onClick={onClose}
                    className="inline-flex items-center gap-1 rounded-md bg-brand-700 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-brand-800"
                  >
                    Apply <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
              ))}
            </div>
          </div>
        )}

        {mode === 'interview' && questions.length > 0 && (
          <div className="mt-5 space-y-2.5 border-t border-rule pt-4">
            {questions.map((q, idx) => (
              <div key={idx} className="rounded-lg border border-rule bg-surface-subtle p-3 text-xs">
                <span className="rounded bg-brand-50 px-2 py-0.5 text-[10px] font-bold uppercase text-brand-800">
                  {q.stage}
                </span>
                <p className="mt-1.5 font-semibold text-ink">{q.question}</p>
                <p className="mt-1 text-[11px] text-jade-700">Counselor Tip: {q.tip}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
