'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Award,
  Bell,
  CheckCircle2,
  ExternalLink,
  FileSignature,
  KeyRound,
  Loader2,
  Palette,
  Users,
  X,
} from 'lucide-react';
import type { SessionUser } from '@/lib/b2b-portal/auth';
import { isBrowserPortalHost, portalPath } from '@/lib/b2b-portal/portal-host';
import { PortalShell } from '@/components/portal/PortalShell';

export function PortalProfileClient({ user }: { user: SessionUser }) {
  const router = useRouter();
  const [isPortalHost] = useState<boolean>(() => isBrowserPortalHost());
  const toHref = (subpath: string) => portalPath(subpath, isPortalHost);
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingBank, setSavingBank] = useState(false);
  const [togglingEstimate, setTogglingEstimate] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  const [tier, setTier] = useState(user.agencyTier || 'STANDARD');
  const [agencyCode, setAgencyCode] = useState(user.agencyCode || 'EE-PARTNER');
  const [stats, setStats] = useState({ studentsCount: 0, visaApprovedCount: 0, enrolledCount: 0 });
  const [showUsdEstimate, setShowUsdEstimate] = useState(user.showUsdEstimate);

  // Notification preferences
  const [notifyEmailUpdates, setNotifyEmailUpdates] = useState(true);
  const [notifyDeadlineAlerts, setNotifyDeadlineAlerts] = useState(true);
  const [notifyCommissionAlerts, setNotifyCommissionAlerts] = useState(true);
  const [savingNotifs, setSavingNotifs] = useState(false);

  // Change password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  // Business details
  const [ownerName, setOwnerName] = useState(user.fullName);
  const [companyName, setCompanyName] = useState(user.agencyName || '');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [wechat, setWechat] = useState('');
  const [country, setCountry] = useState('');
  const [city, setCity] = useState('');
  const [tradeLicenseUrl, setTradeLicenseUrl] = useState('');

  // Payout / refund bank account
  const [payoutMethod, setPayoutMethod] = useState<'SEPA' | 'SWIFT' | 'WISE'>('SWIFT');
  const [bankAccountName, setBankAccountName] = useState('');
  const [bankAccountNumber, setBankAccountNumber] = useState('');
  const [bankName, setBankName] = useState('');
  const [bankBranch, setBankBranch] = useState('');
  const [swiftCode, setSwiftCode] = useState('');
  const [ibanOrIfsc, setIbanOrIfsc] = useState('');

  useEffect(() => {
    fetch('/api/portal/profile')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d?.agency) return;
        const a = d.agency;
        setTier(a.tier || 'STANDARD');
        setAgencyCode(a.code || 'EE-PARTNER');
        setStats(d.stats || { studentsCount: 0, visaApprovedCount: 0, enrolledCount: 0 });
        setShowUsdEstimate(Boolean(a.showUsdEstimate));

        setOwnerName(a.ownerName || user.fullName);
        setCompanyName(a.name || '');
        setPhone(a.contactPhone || '');
        setWhatsapp(a.whatsapp || '');
        setWechat(a.wechat || '');
        setCountry(a.country || '');
        setCity(a.city || '');
        setTradeLicenseUrl(a.tradeLicenseUrl || '');

        setPayoutMethod((a.payoutMethod as 'SEPA' | 'SWIFT' | 'WISE') || 'SWIFT');
        setBankAccountName(a.bankAccountName || '');
        setBankAccountNumber(a.bankAccountNumber || '');
        setBankName(a.bankName || '');
        setBankBranch(a.bankBranch || '');
        setSwiftCode(a.swiftCode || '');
        setIbanOrIfsc(a.ibanOrIfsc || '');
        setNotifyEmailUpdates(a.notifyEmailUpdates !== false);
        setNotifyDeadlineAlerts(a.notifyDeadlineAlerts !== false);
        setNotifyCommissionAlerts(a.notifyCommissionAlerts !== false);
      })
      .finally(() => setLoading(false));
  }, [user.fullName]);

  const toggleEstimate = async () => {
    const next = !showUsdEstimate;
    setShowUsdEstimate(next);
    setTogglingEstimate(true);
    try {
      const res = await fetch('/api/portal/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ showUsdEstimate: next }),
      });
      if (res.ok) {
        router.refresh();
      } else {
        setShowUsdEstimate(!next);
      }
    } finally {
      setTogglingEstimate(false);
    }
  };

  const saveBusinessDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSavingProfile(true);
    try {
      const res = await fetch('/api/portal/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ownerName,
          name: companyName,
          contactPhone: phone,
          whatsapp,
          wechat,
          country,
          city,
          tradeLicenseUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ tone: 'err', text: data.error || 'Unable to save details.' });
        return;
      }
      setFeedback({ tone: 'ok', text: 'Business details updated.' });
      router.refresh();
    } finally {
      setSavingProfile(false);
    }
  };

  const savePayoutBank = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSavingBank(true);
    try {
      const res = await fetch('/api/portal/payout-settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          payoutMethod,
          bankAccountName,
          bankAccountNumber,
          bankName,
          bankBranch,
          swiftCode,
          ibanOrIfsc,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ tone: 'err', text: data.error || 'Check required banking fields.' });
        return;
      }
      setFeedback({ tone: 'ok', text: 'Payout & refund bank account saved.' });
    } finally {
      setSavingBank(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (newPassword.length < 8) {
      setFeedback({ tone: 'err', text: 'New password must be at least 8 characters long.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setFeedback({ tone: 'err', text: 'New password and confirmation do not match.' });
      return;
    }
    setSavingPassword(true);
    try {
      const res = await fetch('/api/portal/profile/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ tone: 'err', text: data.error || 'Could not update password.' });
        return;
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setFeedback({ tone: 'ok', text: 'Portal password updated successfully.' });
    } finally {
      setSavingPassword(false);
    }
  };

  const updateNotificationPref = async (
    key: 'notifyEmailUpdates' | 'notifyDeadlineAlerts' | 'notifyCommissionAlerts',
    next: boolean
  ) => {
    if (key === 'notifyEmailUpdates') setNotifyEmailUpdates(next);
    if (key === 'notifyDeadlineAlerts') setNotifyDeadlineAlerts(next);
    if (key === 'notifyCommissionAlerts') setNotifyCommissionAlerts(next);
    setSavingNotifs(true);
    try {
      const res = await fetch('/api/portal/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [key]: next }),
      });
      if (res.ok) {
        setFeedback({ tone: 'ok', text: 'Notification preference saved.' });
      }
    } finally {
      setSavingNotifs(false);
    }
  };

  const tierTitle =
    tier.charAt(0).toUpperCase() + tier.slice(1).toLowerCase() + ' partner';

  return (
    <PortalShell user={user}>
      <div className="mx-auto max-w-4xl space-y-6">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-ink">Profile &amp; settings</h1>
          <p className="mt-0.5 text-sm text-ink-soft">
            Your agency details, currency display preference, and payout / refund bank account.
          </p>
        </div>

        {loading ? (
          <div className="ap-card flex items-center justify-center gap-2 py-14 text-sm text-ink-mute">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading partner profile...
          </div>
        ) : (
          <>
            {/* Warm Gold Partner Status Banner (modeled on GAConnt's Profile header card) */}
            <div className="ap-stat ap-hue-gold flex flex-wrap items-center justify-between gap-4 p-6">
              <div>
                <div className="text-xs font-semibold text-marigold-700">Partner status</div>
                <div className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-marigold-200 bg-marigold-100/80 px-3 py-1 text-xs font-bold text-marigold-700">
                  <Award className="h-3.5 w-3.5 text-marigold-600" /> {tierTitle}
                </div>
                <p className="mt-2 max-w-lg text-xs leading-relaxed text-ink-soft">
                  Partner code <strong className="font-mono text-ink">{agencyCode}</strong>. Reach 5
                  approved China visas to unlock <strong>Silver (-$50/file)</strong> or 15 for{' '}
                  <strong>Gold (-$100/file &amp; priority quotas)</strong>.
                </p>
              </div>
              <div className="text-right">
                <div className="font-display text-3xl font-extrabold text-ink ap-num">
                  {stats.studentsCount}
                </div>
                <div className="text-xs font-semibold text-marigold-700">students registered</div>
                <div className="mt-0.5 text-[11px] text-ink-mute ap-num">
                  {stats.visaApprovedCount} visa approved · {stats.enrolledCount} enrolled
                </div>
              </div>
            </div>

            {feedback && (
              <div
                className={`flex items-center justify-between gap-2 rounded-xl border px-4 py-3 text-xs font-medium ${
                  feedback.tone === 'ok'
                    ? 'border-jade-600/30 bg-jade-50 text-jade-700'
                    : 'border-clay-600/30 bg-clay-50 text-clay-700'
                }`}
              >
                <span className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0" /> {feedback.text}
                </span>
                <button type="button" onClick={() => setFeedback(null)}>
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* White-Label Branding & Logo Quick Banner */}
            <div className="ap-card flex flex-wrap items-center justify-between gap-4 border-[var(--ap-brand)]/25 bg-[var(--ap-tint)]/35 p-5">
              <div className="flex items-center gap-3.5">
                {user.branding?.logoUrl ? (
                  <div className="flex h-12 max-w-[130px] items-center justify-center rounded-xl border border-slate-200 bg-white px-3 py-1.5 shadow-2xs">
                    <img
                      src={user.branding.logoUrl}
                      alt={user.branding.displayName || companyName || 'Agency Logo'}
                      className="max-h-9 w-auto object-contain"
                    />
                  </div>
                ) : (
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-[var(--ap-brand)] shadow-2xs">
                    <Palette className="h-5 w-5" />
                  </span>
                )}
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-ink">White-Label Portal &amp; Custom Logo</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        user.branding?.whiteLabelEnabled || user.branding?.logoUrl
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {user.branding?.whiteLabelEnabled || user.branding?.logoUrl ? 'Active' : 'Default'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-ink-soft">
                    Upload your agency logo, set your brand color, and customize your white-labeled
                    portal &amp; student intake page.
                  </p>
                </div>
              </div>
              <Link href={toHref('/branding')} className="btn-primary py-2 text-xs">
                <Palette className="h-3.5 w-3.5" /> Open Branding Studio
              </Link>
            </div>

            {/* Converted Estimate Toggle Switch (pure international B2B: CNY official + optional ≈ USD) */}
            <div className="ap-card flex items-center justify-between gap-4 p-5">
              <div>
                <div className="text-sm font-bold text-ink">USD estimate on university fees</div>
                <p className="mt-0.5 text-xs text-ink-soft">
                  Show an approximate <code className="font-mono">≈ $USD</code> figure beside
                  official Chinese university fees. Official university fees are always CNY and
                  EduExpress B2B service charges are always USD.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={showUsdEstimate}
                disabled={togglingEstimate}
                onClick={() => void toggleEstimate()}
                className={`ap-switch ${showUsdEstimate ? 'bg-brand-700' : 'bg-slate-300'}`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                    showUsdEstimate ? 'translate-x-5' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </div>

            {/* Business Details Card */}
            <form onSubmit={saveBusinessDetails} className="ap-card space-y-5 p-6">
              <div>
                <h2 className="font-display text-base font-bold text-ink">Business details</h2>
                <p className="text-xs text-ink-mute">
                  Used on written ClearCost schedules, partner certificates, and MOU records.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label-text" htmlFor="prof-owner">
                    Your name
                  </label>
                  <input
                    id="prof-owner"
                    type="text"
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    className="input-field"
                  />
                </div>

                <div>
                  <label className="label-text" htmlFor="prof-company">
                    Agency / company *
                  </label>
                  <input
                    id="prof-company"
                    type="text"
                    required
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    className="input-field"
                  />
                </div>

                <div>
                  <label className="label-text" htmlFor="prof-phone">
                    Phone
                  </label>
                  <input
                    id="prof-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="input-field"
                  />
                </div>

                <div>
                  <label className="label-text" htmlFor="prof-wa">
                    WhatsApp
                  </label>
                  <input
                    id="prof-wa"
                    type="tel"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    className="input-field"
                  />
                </div>

                <div>
                  <label className="label-text" htmlFor="prof-country">
                    Country
                  </label>
                  <input
                    id="prof-country"
                    type="text"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="input-field"
                  />
                </div>

                <div>
                  <label className="label-text" htmlFor="prof-city">
                    City
                  </label>
                  <input
                    id="prof-city"
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="input-field"
                  />
                </div>

                <div>
                  <label className="label-text" htmlFor="prof-wechat">
                    WeChat ID (optional)
                  </label>
                  <input
                    id="prof-wechat"
                    type="text"
                    value={wechat}
                    onChange={(e) => setWechat(e.target.value)}
                    placeholder="Recommended for China ops coordination"
                    className="input-field"
                  />
                </div>

                <div>
                  <label className="label-text" htmlFor="prof-license">
                    Business licence link (optional)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id="prof-license"
                      type="text"
                      value={tradeLicenseUrl}
                      onChange={(e) => setTradeLicenseUrl(e.target.value)}
                      placeholder="https://... (PDF/JPG link)"
                      className="input-field"
                    />
                    {tradeLicenseUrl && (
                      <a
                        href={tradeLicenseUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="shrink-0 text-xs font-semibold text-brand-700 hover:underline"
                      >
                        View <ExternalLink className="inline h-3 w-3" />
                      </a>
                    )}
                  </div>
                </div>
              </div>

              <div>
                <button type="submit" disabled={savingProfile} className="btn-primary text-xs">
                  {savingProfile ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" /> Saving...
                    </>
                  ) : (
                    'Save details'
                  )}
                </button>
              </div>
            </form>

            {/* Payout & Refund Bank Account Card */}
            <form id="payout" onSubmit={savePayoutBank} className="ap-card scroll-mt-10 space-y-5 p-6">
              <div>
                <h2 className="font-display text-base font-bold text-ink">
                  Payout &amp; refund account
                </h2>
                <p className="text-xs text-ink-soft">
                  Where EduExpress sends USD refunds (if an admission/JW202 is not issued) or
                  commissions earned on eligible self-funded tracks.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label-text" htmlFor="bank-rail">
                    Transfer rail *
                  </label>
                  <select
                    id="bank-rail"
                    value={payoutMethod}
                    onChange={(e) => setPayoutMethod(e.target.value as 'SEPA' | 'SWIFT' | 'WISE')}
                    className="input-field"
                  >
                    <option value="SWIFT">SWIFT (International USD Wire)</option>
                    <option value="WISE">Wise Business / Personal</option>
                    <option value="SEPA">SEPA (Europe EUR)</option>
                  </select>
                </div>

                <div>
                  <label className="label-text" htmlFor="bank-holder">
                    Account holder / beneficiary name *
                  </label>
                  <input
                    id="bank-holder"
                    type="text"
                    required
                    value={bankAccountName}
                    onChange={(e) => setBankAccountName(e.target.value)}
                    className="input-field"
                  />
                </div>

                <div>
                  <label className="label-text" htmlFor="bank-name">
                    Bank name *
                  </label>
                  <input
                    id="bank-name"
                    type="text"
                    required
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    className="input-field"
                  />
                </div>

                <div>
                  <label className="label-text" htmlFor="bank-acc">
                    Account number / IBAN *
                  </label>
                  <input
                    id="bank-acc"
                    type="text"
                    required
                    value={bankAccountNumber}
                    onChange={(e) => setBankAccountNumber(e.target.value)}
                    className="input-field font-mono"
                  />
                </div>

                <div>
                  <label className="label-text" htmlFor="bank-swift">
                    SWIFT / BIC code *
                  </label>
                  <input
                    id="bank-swift"
                    type="text"
                    required
                    value={swiftCode}
                    onChange={(e) => setSwiftCode(e.target.value.toUpperCase())}
                    className="input-field font-mono"
                  />
                </div>

                <div>
                  <label className="label-text" htmlFor="bank-branch">
                    Branch / Routing / IFSC (optional)
                  </label>
                  <input
                    id="bank-branch"
                    type="text"
                    value={bankBranch}
                    onChange={(e) => setBankBranch(e.target.value)}
                    className="input-field"
                  />
                </div>
              </div>

              <div>
                <button type="submit" disabled={savingBank} className="btn-primary text-xs">
                  {savingBank ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" /> Saving bank account...
                    </>
                  ) : (
                    'Save payout account'
                  )}
                </button>
              </div>
            </form>

            {/* Change Password Card (#password) */}
            <form
              id="password"
              onSubmit={handleChangePassword}
              className="ap-card scroll-mt-20 space-y-4 p-6"
            >
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-[var(--ap-brand)]" />
                <div>
                  <h2 className="font-display text-base font-bold text-ink">Change password</h2>
                  <p className="text-xs text-ink-soft">
                    Update your partner portal login password. Minimum 8 characters required.
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="label-text" htmlFor="pw-current">
                    Current password *
                  </label>
                  <input
                    id="pw-current"
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-text" htmlFor="pw-new">
                    New password *
                  </label>
                  <input
                    id="pw-new"
                    type="password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-text" htmlFor="pw-confirm">
                    Confirm new password *
                  </label>
                  <input
                    id="pw-confirm"
                    type="password"
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="input-field"
                  />
                </div>
              </div>

              <div>
                <button type="submit" disabled={savingPassword} className="btn-primary text-xs">
                  {savingPassword ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" /> Updating password…
                    </>
                  ) : (
                    'Update password'
                  )}
                </button>
              </div>
            </form>

            {/* Notification Settings Card (#notifications) */}
            <div id="notifications" className="ap-card scroll-mt-20 space-y-4 p-6">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-[var(--ap-brand)]" />
                <div>
                  <h2 className="font-display text-base font-bold text-ink">
                    Notification settings
                  </h2>
                  <p className="text-xs text-ink-soft">
                    Choose which operational and deadline alerts your agency receives.
                  </p>
                </div>
              </div>

              <div className="divide-y divide-slate-100">
                {[
                  {
                    key: 'notifyEmailUpdates' as const,
                    title: 'Application status & offer letter updates',
                    desc: 'Receive alerts whenever an offer letter, JW202, or document request is logged.',
                    value: notifyEmailUpdates,
                  },
                  {
                    key: 'notifyDeadlineAlerts' as const,
                    title: 'University intake deadlines & mailbox bulletins',
                    desc: 'Stay notified about upcoming Spring/Autumn intake cutoffs and scholarship alerts.',
                    value: notifyDeadlineAlerts,
                  },
                  {
                    key: 'notifyCommissionAlerts' as const,
                    title: 'Commission claims & invoice settlement alerts',
                    desc: 'Track wallet credits, commission approvals, and wire transfer confirmations.',
                    value: notifyCommissionAlerts,
                  },
                ].map((pref) => (
                  <div
                    key={pref.key}
                    className="flex items-center justify-between gap-4 py-3 first:pt-1 last:pb-0"
                  >
                    <div>
                      <div className="text-xs font-bold text-ink">{pref.title}</div>
                      <div className="text-[11.5px] text-ink-soft">{pref.desc}</div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={pref.value}
                      disabled={savingNotifs}
                      onClick={() => void updateNotificationPref(pref.key, !pref.value)}
                      className={`ap-switch ${pref.value ? 'bg-emerald-600' : 'bg-slate-300'}`}
                    >
                      <span
                        className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                          pref.value ? 'translate-x-5' : 'translate-x-0.5'
                        }`}
                      />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Quick Links to Governance Modules */}
            <div className="grid gap-4 sm:grid-cols-2">
              <Link
                href={toHref('/agreement')}
                className="ap-card flex items-center justify-between p-4 transition hover:border-brand-300"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                    <FileSignature className="h-4 w-4" />
                  </span>
                  <div>
                    <div className="text-sm font-bold text-ink">MOU Agreement &amp; Certificate</div>
                    <div className="text-xs text-ink-mute">
                      Sign bilateral B2B terms &amp; verify partner badge
                    </div>
                  </div>
                </div>
              </Link>

              <Link
                href={toHref('/team')}
                className="ap-card flex items-center justify-between p-4 transition hover:border-brand-300"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                    <Users className="h-4 w-4" />
                  </span>
                  <div>
                    <div className="text-sm font-bold text-ink">Team &amp; Counselors</div>
                    <div className="text-xs text-ink-mute">
                      Add branch staff &amp; control B2B fee visibility
                    </div>
                  </div>
                </div>
              </Link>
            </div>
          </>
        )}
      </div>
    </PortalShell>
  );
}
