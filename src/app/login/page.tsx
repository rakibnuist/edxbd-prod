'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';
import { useAuth, AuthProvider } from '@/contexts/AuthContext';

function LoginForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const { login, user, isAuthenticated, loading: authLoading } = useAuth();

  useEffect(() => {
    if (!authLoading && isAuthenticated && user) {
      const target = user.role === 'counselor' ? '/admin/leads' : '/admin';
      window.location.replace(target);
    }
  }, [authLoading, isAuthenticated, user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');

    const result = await login(email, password);

    if (result.success && result.user) {
      const target = result.user.role === 'counselor' ? '/admin/leads' : '/admin';
      // Hard navigation ensures the newly issued HttpOnly session cookie and fresh assets
      // are used without hitting any cached client-side router state from an unauthenticated redirect.
      window.location.assign(target);
      return;
    }

    setError(result.error || 'Invalid credentials. Please try again.');
    setSubmitting(false);
  };

  if (authLoading || isAuthenticated) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-[#081c2e] px-4 text-white">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="size-8 animate-spin rounded-full border-4 border-sky-400 border-t-transparent" />
          <p className="text-sm font-medium text-slate-300">
            {isAuthenticated ? 'Opening Operations Console...' : 'Checking active session...'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex min-h-[100dvh] flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#071c2e] via-[#0b2b45] to-[#12436b] px-4 py-10 sm:px-6 lg:px-8">
      <div className="pointer-events-none absolute -top-24 right-0 h-80 w-80 rounded-full bg-sky-400/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 left-0 h-80 w-80 rounded-full bg-cyan-500/10 blur-3xl" />

      <div className="relative z-10 w-full max-w-md animate-fade-in space-y-6">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-white/10 hover:text-white"
          >
            <ArrowLeft size={14} />
            Back to website
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-bold text-emerald-200">
            <ShieldCheck size={13} />
            Staff Portal
          </span>
        </div>

        <div className="rounded-3xl border border-white/15 bg-white p-7 shadow-2xl sm:p-8">
          <div className="text-center">
            <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-[#0f3a5c] text-white shadow-sm">
              <Lock size={20} />
            </div>
            <h1 className="mt-4 font-heading text-2xl font-bold tracking-tight text-slate-900">
              Staff Login
            </h1>
            <p className="mt-1 text-xs font-medium text-slate-500">
              EduExpress International · Operations Console &amp; Counselor Desk
            </p>
          </div>

          <form className="mt-7 space-y-4" onSubmit={handleSubmit}>
            <div>
              <label htmlFor="email" className="mb-1.5 block text-xs font-bold text-slate-700">
                Email Address
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 transition focus:border-[#0f3a5c] focus:outline-none focus:ring-2 focus:ring-[#0f3a5c]/20"
                placeholder="name@eduexpressint.com"
              />
            </div>

            <div>
              <label htmlFor="password" className="mb-1.5 block text-xs font-bold text-slate-700">
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="block w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-3.5 pr-10 text-sm text-slate-900 placeholder-slate-400 transition focus:border-[#0f3a5c] focus:outline-none focus:ring-2 focus:ring-[#0f3a5c]/20"
                  placeholder="Enter your password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 transition hover:text-slate-700"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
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
              disabled={submitting}
              className="mt-2 flex w-full items-center justify-center rounded-xl bg-[#0f3a5c] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#124b7a] focus:outline-none focus:ring-2 focus:ring-[#0f3a5c] focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? (
                <span className="inline-flex items-center gap-2">
                  <span className="size-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  Signing in...
                </span>
              ) : (
                'Sign in to Console'
              )}
            </button>
          </form>

          <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-center text-[11.5px] leading-relaxed text-slate-600">
            B2B Partner Agency or Sub-Agent?{' '}
            <a href="https://portal.eduexpressint.com/login" className="font-bold text-[#0f3a5c] hover:underline">
              Sign in at portal.eduexpressint.com →
            </a>
          </div>
        </div>

        <p className="text-center text-[11px] text-slate-300/80">
          Authorized EduExpress International staff only · Dhaka Office GMT+6
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <AuthProvider>
      <LoginForm />
    </AuthProvider>
  );
}
