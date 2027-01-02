'use client';

import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  MessageCircle,
  ShieldCheck,
} from 'lucide-react';
import { SITE_CONFIG } from '@/lib/b2b-portal/constants';
import { isBrowserPortalHost, portalPath } from '@/lib/b2b-portal/portal-host';

export default function PortalLoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetch('/api/portal/auth/me', { credentials: 'include', cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return;
        if (data?.authenticated && data?.user) {
          window.location.replace(portalPath('/', isBrowserPortalHost()));
          return;
        }
        setCheckingSession(false);
      })
      .catch(() => {
        if (active) setCheckingSession(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/portal/auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Invalid partner email or password.');
        setLoading(false);
        return;
      }
      window.location.assign(data.redirectTo || portalPath('/', isBrowserPortalHost()));
    } catch {
      setError('Unable to reach authentication service. Please retry.');
      setLoading(false);
    }
  };

  if (checkingSession) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-[#071c2e] px-4 text-white">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="size-8 animate-spin rounded-full border-4 border-sky-400 border-t-transparent" />
          <p className="text-sm font-medium text-slate-300">Opening B2B Partner Portal…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-12">
      {/* Left Branded Petrol Panel */}
      <div className="flex flex-col justify-between bg-[#071c2e] p-8 text-white lg:col-span-5 lg:p-12">
        <div>
          <a
            href="https://eduexpressint.com/b2b"
            className="inline-flex items-center gap-2 text-xs font-semibold text-sky-200 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to EduExpress B2B Desk
          </a>

          <div className="mt-8 flex items-center gap-3">
            <img src="/white-logo.png" alt="EduExpress International" className="h-9 w-auto" />
          </div>

          <div className="mt-8 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-300">
            <Lock className="h-3 w-3 text-amber-400" />
            Dedicated B2B Agent &amp; Partner Portal
          </div>

          <h1 className="mt-4 font-display text-3xl font-extrabold leading-tight text-white">
            Admissions &amp; partner settlements in writing.
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-sky-100/85">
            Sign in with your approved partner credentials to e-sign your official EduExpress MOU, view your live country-wise service charges &amp; commission schedule, submit student files, and track offers, JW202, and visas.
          </p>

          <ul className="mt-8 space-y-3 text-xs text-sky-100/90">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              Curated partner universities across China, Malaysia, Europe &amp; global tracks
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              Live Schedule A service charges &amp; partner commission rates inside your workspace
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              Online MOU e-signature, downloadable stamped PDF &amp; verifiable partner certificate
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              Strict written non-poaching protection — every student file stays 100% attributed to your agency
            </li>
          </ul>
        </div>

        <div className="mt-10 border-t border-white/10 pt-5 text-[11px] text-sky-200/70">
          portal.eduexpressint.com · Approved B2B Education Agencies &amp; Sub-Agents Only
        </div>
      </div>

      {/* Right Sign-In Surface */}
      <div className="flex items-center justify-center bg-[#f6f8fa] p-6 lg:col-span-7 lg:p-12">
        <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-xl shadow-slate-900/5">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0f3a5c]">
            <ShieldCheck className="h-4 w-4 text-emerald-600" /> B2B Partner Sign In
          </div>
          <h2 className="mt-2 font-display text-2xl font-extrabold text-slate-900">
            Agency Portal Login
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Enter your approved agency email and password issued by EduExpress HQ.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700" htmlFor="portal-email">
                Partner Email Address
              </label>
              <input
                id="portal-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="partner@youragency.com"
                className="block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-[#0f3a5c] focus:outline-none focus:ring-2 focus:ring-[#0f3a5c]/20"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700" htmlFor="portal-password">
                Password
              </label>
              <div className="relative">
                <input
                  id="portal-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your partner password"
                  className="block w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-3.5 pr-10 text-sm text-slate-900 placeholder-slate-400 focus:border-[#0f3a5c] focus:outline-none focus:ring-2 focus:ring-[#0f3a5c]/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-700"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0f3a5c] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#0b2b45] disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Signing in…
                </>
              ) : (
                'Sign in to Partner Portal'
              )}
            </button>
          </form>

          <div className="mt-6 space-y-3 border-t border-slate-100 pt-5 text-xs text-slate-600">
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-center leading-relaxed">
              New education agency or sub-agent?{' '}
              <a href="https://eduexpressint.com/b2b#b2b-inquiry" className="font-bold text-[#0f3a5c] hover:underline">
                Apply for B2B Partner Access
              </a>
              .
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
              <a
                href={`https://wa.me/${SITE_CONFIG.whatsappDigits}?text=${encodeURIComponent(
                  'Hello EduExpress B2B Desk, I need help with my Partner Portal login (portal.eduexpressint.com).',
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-bold text-emerald-700 hover:underline"
              >
                <MessageCircle className="h-3.5 w-3.5" /> Forgot password? WhatsApp B2B Desk
              </a>
              <a href="https://eduexpressint.com/login" className="font-semibold text-slate-400 hover:text-slate-700">
                Staff Console →
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
