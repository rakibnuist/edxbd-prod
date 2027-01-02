'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  CheckCircle2,
  FileCheck,
  GraduationCap,
  HelpCircle,
  Lock,
  MessageCircle,
  Plane,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

export default function TrackLandingPage() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [verify, setVerify] = useState('');
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const looksLikeDirectToken =
    query.trim().length >= 16 && /^[a-zA-Z0-9_-]{16,80}$/.test(query.trim()) && !/^lead[-_]/i.test(query.trim());

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = query.trim();
    const cleanVerify = verify.trim();
    if (!clean) return;

    setError(null);
    setSearching(true);

    try {
      // If user pasted a 24-character hex token directly
      if (clean.length === 24 && /^[a-f0-9]+$/i.test(clean)) {
        router.push(`/track/${clean}`);
        return;
      }

      const params = new URLSearchParams({ q: clean });
      if (cleanVerify) params.set('verify', cleanVerify);

      // Check lookup API for token, lead reference, or passport (+ phone/email verification)
      const res = await fetch(`/api/public/track/lookup?${params.toString()}`);
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Tracking portal not found.');
      }

      if (data.token) {
        router.push(`/track/${data.token}`);
      } else {
        throw new Error('No tracking link associated with this reference.');
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not find your tracking portal. Please check your reference or contact admissions support.',
      );
      setSearching(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 text-white flex flex-col justify-between">
      {/* Top Header - White-Label */}
      <header className="border-b border-white/10 bg-slate-950/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="grid size-9 place-items-center rounded-xl bg-slate-800 text-cyan-400 border border-white/10 shadow-xs">
              <ShieldCheck size={20} />
            </div>
            <div>
              <p className="text-sm font-bold tracking-tight text-white">Application Tracking Portal</p>
              <p className="text-[11px] font-medium text-slate-400">Student Admissions & Visa Status</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <a
              href="https://wa.me/8801983333566"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3.5 py-1.5 text-xs font-semibold text-slate-300 hover:bg-white/10 transition"
            >
              <MessageCircle size={14} className="text-emerald-400" />
              <span>Admissions Desk</span>
            </a>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="mx-auto max-w-4xl px-4 py-12 sm:py-16 w-full flex-1">
        <div className="text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-4 py-1.5 text-xs font-bold text-cyan-300">
            <ShieldCheck size={14} />
            Official Application Tracking
          </div>

          <h1 className="mt-5 text-3xl font-extrabold tracking-tight sm:text-5xl text-white">
            Track Your Application Status <br className="hidden sm:inline" />
            <span className="bg-gradient-to-r from-cyan-400 via-sky-300 to-amber-300 bg-clip-text text-transparent">
              in Real-Time
            </span>
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">
            Check the live progress of your university admission, visa clearance, medical review, and departure schedule with full transparency.
          </p>
        </div>

        {/* Lookup Card */}
        <div className="mt-10 rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur-xl shadow-2xl sm:p-8">
          <form onSubmit={handleSearch} className="space-y-4">
            <label htmlFor="track-input" className="block text-xs font-bold uppercase tracking-wider text-cyan-300">
              Enter Tracking Token, Reference ID, or Passport Number
            </label>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="track-input"
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="e.g. Tracking Token, LEAD-0448, or Passport No."
                  className="w-full rounded-2xl border border-white/15 bg-slate-900/90 pl-10 pr-4 py-3.5 text-sm font-medium text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
                  required
                />
              </div>

              {!looksLikeDirectToken && (
                <div className="sm:w-56">
                  <input
                    id="track-verify"
                    type="text"
                    value={verify}
                    onChange={(e) => setVerify(e.target.value)}
                    placeholder="Last 4 phone digits"
                    aria-label="Last 4 digits of registered phone number or email"
                    className="w-full rounded-2xl border border-white/15 bg-slate-900/90 px-4 py-3.5 text-sm font-medium text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={searching || !query.trim()}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-blue-600 to-cyan-600 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-cyan-600/20 hover:from-blue-500 hover:to-cyan-500 disabled:opacity-50 transition"
              >
                {searching ? 'Locating Record…' : 'Track Status'}
                <ArrowRight size={16} />
              </button>
            </div>

            {error && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-300">
                {error}
              </div>
            )}
          </form>

          {/* Quick Guidance Box */}
          <div className="mt-6 border-t border-white/10 pt-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-slate-400">
            <div className="flex items-start gap-2.5">
              <HelpCircle size={16} className="shrink-0 text-cyan-400 mt-0.5" />
              <div>
                <p className="font-semibold text-slate-200">Where do I find my Tracking ID?</p>
                <p className="mt-0.5 leading-relaxed">
                  Your reference ID (e.g. LEAD-0448) or 24-character token was provided upon file registration via WhatsApp or email.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Lock size={16} className="shrink-0 text-emerald-400 mt-0.5" />
              <div>
                <p className="font-semibold text-slate-200">Need immediate counselor help?</p>
                <p className="mt-0.5 leading-relaxed">
                  WhatsApp the admissions desk at{' '}
                  <a
                    href="https://wa.me/8801983333566"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-bold text-cyan-300 hover:underline"
                  >
                    +880 1983-333566
                  </a>{' '}
                  to retrieve your direct tracking link.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* 6 Milestones Institutional Overview */}
        <div className="mt-14">
          <p className="text-center text-xs font-bold uppercase tracking-wider text-slate-400">
            Admission & Visa Milestone Stages
          </p>

          <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 gap-3.5">
            {[
              { title: '1. File Preparation', desc: 'Document verification & checklist sync', icon: FileCheck },
              { title: '2. Faculty Review', desc: 'University assessment & interview pass', icon: GraduationCap },
              { title: '3. Official Offer', desc: 'Admission notice & scholarship letter', icon: Sparkles },
              { title: '4. Visa Clearance', desc: 'Official government JW202/DQ/eVAL clearance', icon: ShieldCheck },
              { title: '5. Embassy Stamping', desc: 'Student visa stamped by the embassy', icon: CheckCircle2 },
              { title: '6. Campus Arrival', desc: 'Flight departure, pickup & enrollment', icon: Plane },
            ].map((f, i) => {
              const Icon = f.icon;
              return (
                <div key={i} className="rounded-2xl border border-white/5 bg-white/5 p-4 backdrop-blur-xs">
                  <Icon size={18} className="text-cyan-400" />
                  <p className="mt-2 text-xs font-bold text-white">{f.title}</p>
                  <p className="mt-0.5 text-[11px] text-slate-400 leading-tight">{f.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </main>

      {/* Institutional White-Label Footer */}
      <footer className="border-t border-white/10 bg-slate-950/80 py-4 text-center text-xs text-slate-500">
        <p>Application Tracking System · Admissions & Visa Services · Confidential Record</p>
      </footer>
    </div>
  );
}
