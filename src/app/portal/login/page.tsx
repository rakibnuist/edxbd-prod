'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { SITE_CONFIG } from '@/lib/b2b-portal/constants';

export default function PortalLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/portal/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Invalid email or password.');
        return;
      }
      router.push('/portal');
      router.refresh();
    } catch {
      setError('Unable to reach authentication service.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-12">
      {/* Left Branded Petrol Panel */}
      <div className="flex flex-col justify-between bg-brand-900 p-8 text-white lg:col-span-5 lg:p-12">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs font-medium text-brand-200 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to eduexpressint.com
          </Link>

          <div className="mt-8 flex items-center gap-3">
            <img src="/white-logo.png" alt="EduExpress Global" className="h-9 w-auto" />
          </div>

          <div className="mt-8 inline-flex items-center gap-1.5 rounded-full border border-brand-700 bg-brand-800/80 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-marigold-200">
            <Lock className="h-3 w-3 text-marigold-500" />
            China · Cyprus (EU) · North Cyprus B2B Portal
          </div>

          <h1 className="mt-4 font-display text-3xl font-extrabold leading-tight text-white">
            Global admissions built on written costs, not guesswork.
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-brand-100/90">
            Submit students across China (official CNY + USD service charges), Republic of Cyprus
            (EU / CYQAA · commissionable EUR), and North Cyprus (YÖDAK · commissionable EUR) from
            one calm workspace.
          </p>

          <ul className="mt-8 space-y-3 text-xs text-brand-100">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-marigold-500" />
              367+ verified universities across China (354), Republic of Cyprus (7), &amp; North
              Cyprus (6)
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-marigold-500" />
              China wholesale USD B2B Service Charges with written triggers + direct USD commissions
              across Cyprus &amp; North Cyprus
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-marigold-500" />
              2-bucket ClearCost bills, Prepaid USD Wallet for instant CNY app fees, and full
              double-entry ledger
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-marigold-500" />
              Live stage movement feed from file submission to JW201/202 &amp; X1 visa approval
            </li>
          </ul>
        </div>

        <div className="mt-10 border-t border-brand-800 pt-5 text-[11px] text-brand-300">
          eduexpressint.com/portal · Approved International Recruitment Partners Only
        </div>
      </div>

      {/* Right Sign-In Surface */}
      <div className="flex items-center justify-center bg-surface-subtle p-6 lg:col-span-7 lg:p-12">
        <div className="ap-card w-full max-w-md p-8">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-brand-700">
            <ShieldCheck className="h-4 w-4 text-jade-600" /> Partner Sign In
          </div>
          <h2 className="mt-2 font-display text-2xl font-extrabold text-ink">Welcome back</h2>
          <p className="mt-1 text-sm text-ink-soft">
            Sign in with your approved partner agency email and password.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="label-text" htmlFor="login-email">
                Email address
              </label>
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="partner@youragency.com"
                className="input-field"
              />
            </div>

            <div>
              <label className="label-text" htmlFor="login-password">
                Password
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="input-field pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-2.5 text-ink-mute hover:text-ink"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="rounded-lg border border-clay-600/30 bg-clay-50 px-3.5 py-2.5 text-xs font-medium text-clay-700">
                {error}
              </div>
            )}

            <button type="submit" disabled={loading} className="btn-primary w-full py-2.5">
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Signing in...
                </>
              ) : (
                'Sign in to Partner Portal'
              )}
            </button>
          </form>

          <div className="mt-6 border-t border-rule pt-5 text-center text-xs text-ink-soft">
            Not yet an approved partner agency?{' '}
            <Link href="/b2b/agreement" className="font-semibold text-brand-700 hover:underline">
              Sign Online B2B Agreement (MOU)
            </Link>{' '}
            or{' '}
            <Link href="/b2b" className="font-semibold text-brand-700 hover:underline">
              explore B2B Partner Desk
            </Link>
          </div>

          <div className="mt-4 rounded-lg bg-surface-subtle p-3.5 text-[11.5px] leading-relaxed text-ink-mute">
            Need a password reset or onboarding help? Email{' '}
            <a
              href={`mailto:${SITE_CONFIG.email}`}
              className="font-semibold text-brand-700 hover:underline"
            >
              {SITE_CONFIG.email}
            </a>{' '}
            or WhatsApp{' '}
            <a
              href={`https://wa.me/${SITE_CONFIG.whatsappDigits}`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#0f7a3f] hover:underline"
            >
              {SITE_CONFIG.whatsappDisplay}
            </a>
            .
          </div>
        </div>
      </div>
    </div>
  );
}
