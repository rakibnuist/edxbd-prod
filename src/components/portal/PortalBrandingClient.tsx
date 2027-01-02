'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Check,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  ImagePlus,
  Loader2,
  Palette,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { SessionUser } from '@/lib/b2b-portal/auth';
import {
  BRAND_COLOR_PRESETS,
  darkenHex,
  DEFAULT_BRAND_COLOR,
  isValidHexColor,
} from '@/lib/b2b-portal/branding';
import { PortalShell } from '@/components/portal/PortalShell';

interface BrandingAgency {
  id: string;
  code: string;
  name: string;
  country: string;
  city: string;
  contactEmail: string;
  contactPhone: string;
  whiteLabelEnabled: boolean;
  brandLogoUrl: string | null;
  brandDisplayName: string | null;
  brandTagline: string | null;
  brandPrimaryColor: string | null;
  brandSupportEmail: string | null;
  brandSupportPhone: string | null;
  brandFooterText: string | null;
}

interface AdminAgencyOption {
  id: string;
  code: string;
  name: string;
  whiteLabelEnabled: boolean;
  brandLogoUrl: string | null;
}

export function PortalBrandingClient({ user }: { user: SessionUser }) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [canEdit, setCanEdit] = useState(user.role !== 'AGENCY_COUNSELOR');
  const [agencies, setAgencies] = useState<AdminAgencyOption[]>([]);
  const [selectedAgencyId, setSelectedAgencyId] = useState<string>('');
  const [previewAgencyId, setPreviewAgencyId] = useState<string | null>(
    user.previewAgencyId ?? null
  );
  const [agency, setAgency] = useState<BrandingAgency | null>(null);

  // Editable branding fields
  const [whiteLabelEnabled, setWhiteLabelEnabled] = useState(false);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [tagline, setTagline] = useState('');
  const [primaryColor, setPrimaryColor] = useState(DEFAULT_BRAND_COLOR);
  const [supportEmail, setSupportEmail] = useState('');
  const [supportPhone, setSupportPhone] = useState('');
  const [footerText, setFooterText] = useState('');

  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [removingLogo, setRemovingLogo] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  const hydrateBranding = useCallback((d: {
    isAdmin?: boolean;
    canEdit?: boolean;
    agencies?: AdminAgencyOption[];
    previewAgencyId?: string | null;
    agency?: BrandingAgency | null;
  }) => {
    setIsAdmin(Boolean(d.isAdmin));
    setCanEdit(Boolean(d.canEdit));
    setAgencies(d.agencies || []);
    setPreviewAgencyId(d.previewAgencyId ?? null);
    if (d.agency) {
      const a = d.agency;
      setAgency(a);
      setSelectedAgencyId(a.id);
      setWhiteLabelEnabled(Boolean(a.whiteLabelEnabled));
      setLogoUrl(a.brandLogoUrl || null);
      setDisplayName(a.brandDisplayName || a.name || '');
      setTagline(a.brandTagline || 'Admissions Partner Portal');
      setPrimaryColor(isValidHexColor(a.brandPrimaryColor) ? a.brandPrimaryColor : DEFAULT_BRAND_COLOR);
      setSupportEmail(a.brandSupportEmail || a.contactEmail || '');
      setSupportPhone(a.brandSupportPhone || a.contactPhone || '');
      setFooterText(
        a.brandFooterText ||
          `© ${new Date().getFullYear()} - ${a.brandDisplayName || a.name}. All Rights Reserved.`
      );
    }
  }, []);

  const loadBranding = useCallback(
    async (agencyIdParam?: string) => {
      setLoading(true);
      try {
        const qs = agencyIdParam ? `?agencyId=${encodeURIComponent(agencyIdParam)}` : '';
        const res = await fetch(`/api/portal/branding${qs}`, { cache: 'no-store' });
        if (!res.ok) return;
        hydrateBranding(await res.json());
      } finally {
        setLoading(false);
      }
    },
    [hydrateBranding]
  );

  useEffect(() => {
    let active = true;
    fetch('/api/portal/branding', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((d) => {
        if (active && d) hydrateBranding(d);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [hydrateBranding]);

  const uploadLogoFile = async (file: File) => {
    setFeedback(null);
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setFeedback({ tone: 'err', text: 'Please upload a PNG, WebP, or JPG logo image.' });
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setFeedback({ tone: 'err', text: 'Logo file must be smaller than 4 MB.' });
      return;
    }

    setUploadingLogo(true);
    try {
      const fd = new FormData();
      fd.append('logo', file);
      if (isAdmin && selectedAgencyId) {
        fd.append('agencyId', selectedAgencyId);
      }
      const res = await fetch('/api/portal/branding/logo', {
        method: 'POST',
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ tone: 'err', text: data.error || 'Logo upload failed.' });
        return;
      }
      setLogoUrl(data.logoUrl);
      setWhiteLabelEnabled(true);
      setFeedback({
        tone: 'ok',
        text: 'Logo uploaded and White-Label Mode activated across your portal and student registration page!',
      });
      router.refresh();
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleRemoveLogo = async () => {
    setFeedback(null);
    setRemovingLogo(true);
    try {
      const qs = isAdmin && selectedAgencyId ? `?agencyId=${encodeURIComponent(selectedAgencyId)}` : '';
      const res = await fetch(`/api/portal/branding/logo${qs}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ tone: 'err', text: data.error || 'Could not remove logo.' });
        return;
      }
      setLogoUrl(null);
      setFeedback({ tone: 'ok', text: 'Custom logo removed.' });
      router.refresh();
    } finally {
      setRemovingLogo(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (primaryColor && !isValidHexColor(primaryColor)) {
      setFeedback({ tone: 'err', text: 'Brand color must be a valid hex code like #0f3a5c.' });
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/portal/branding', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          agencyId: isAdmin && selectedAgencyId ? selectedAgencyId : undefined,
          whiteLabelEnabled,
          brandDisplayName: displayName,
          brandTagline: tagline,
          brandPrimaryColor: primaryColor,
          brandSupportEmail: supportEmail,
          brandSupportPhone: supportPhone,
          brandFooterText: footerText,
          previewInShell: isAdmin && !user.agencyId ? whiteLabelEnabled : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ tone: 'err', text: data.error || 'Could not save white-label settings.' });
        return;
      }
      setFeedback({
        tone: 'ok',
        text: 'White-label branding saved! Your top bar, footer, and student intake link now reflect your brand.',
      });
      router.refresh();
    } finally {
      setSaving(false);
    }
  };

  const toggleShellPreview = async (enable: boolean) => {
    if (!selectedAgencyId) return;
    await fetch('/api/portal/branding', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        agencyId: selectedAgencyId,
        previewInShell: enable,
      }),
    });
    setPreviewAgencyId(enable ? selectedAgencyId : null);
    router.refresh();
    window.location.reload();
  };

  const safeColor = isValidHexColor(primaryColor) ? primaryColor : DEFAULT_BRAND_COLOR;
  const safeDark = darkenHex(safeColor, 0.24);
  const previewBrandName = (displayName || agency?.name || 'Your Agency Name').trim();
  const previewTagline = (tagline || 'Admissions Partner Portal').trim();

  return (
    <PortalShell user={user}>
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[10.5px] font-extrabold uppercase tracking-wider text-indigo-700">
              <Palette className="h-3 w-3" /> White-Label Portal Studio
            </div>
            <h1 className="mt-1 font-display text-2xl font-extrabold text-slate-900">
              White-Label Branding &amp; Custom Logo
            </h1>
            <p className="mt-0.5 max-w-2xl text-sm text-slate-500">
              Upload your agency logo, choose your brand color, and run the portal under your own
              agency identity — including your student self-registration page and QR intake link.
            </p>
          </div>

          {agency?.code && (
            <a
              href={`/register/${agency.code}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-outline py-2 text-xs"
            >
              Preview Student Registration Page <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>

        {/* HQ Admin Agency Picker */}
        {isAdmin && agencies.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-bold text-slate-700">Configure agency branding:</span>
              <select
                value={selectedAgencyId}
                onChange={(e) => {
                  setSelectedAgencyId(e.target.value);
                  void loadBranding(e.target.value);
                }}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800"
              >
                {agencies.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.code}) {a.brandLogoUrl ? '★ Logo Set' : ''}
                  </option>
                ))}
              </select>
            </div>
            {!user.agencyId && selectedAgencyId && (
              <button
                type="button"
                onClick={() => void toggleShellPreview(previewAgencyId !== selectedAgencyId)}
                className="btn-outline py-1.5 text-xs"
              >
                {previewAgencyId === selectedAgencyId ? (
                  <>
                    <EyeOff className="h-3.5 w-3.5" /> Exit Live Topbar Preview
                  </>
                ) : (
                  <>
                    <Eye className="h-3.5 w-3.5" /> Preview in Live Topbar
                  </>
                )}
              </button>
            )}
          </div>
        )}

        {feedback && (
          <div
            className={`flex items-center justify-between gap-2 rounded-xl border px-4 py-3 text-xs font-semibold ${
              feedback.tone === 'ok'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-rose-200 bg-rose-50 text-rose-800'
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

        {loading ? (
          <div className="ap-card flex items-center justify-center gap-2 py-16 text-sm text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading branding studio…
          </div>
        ) : !agency ? (
          <div className="ap-card p-10 text-center text-sm text-slate-500">
            No active agency profile found for this account.
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left Column (7 cols): Upload Logo + Identity Form */}
            <div className="space-y-6 lg:col-span-7">
              {/* 1. Logo Upload Dropzone */}
              <div className="ap-card space-y-4 p-6">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-base font-bold text-slate-900">
                      Agency Logo Upload
                    </h2>
                    <p className="text-xs text-slate-500">
                      Transparent PNG or WebP recommended (horizontal lockup up to 640×220px, max 4
                      MB).
                    </p>
                  </div>
                  {logoUrl && canEdit && (
                    <button
                      type="button"
                      disabled={removingLogo}
                      onClick={() => void handleRemoveLogo()}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> {removingLogo ? 'Removing…' : 'Remove'}
                    </button>
                  )}
                </div>

                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (canEdit) setDragOver(true);
                  }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOver(false);
                    if (!canEdit) return;
                    const f = e.dataTransfer.files?.[0];
                    if (f) void uploadLogoFile(f);
                  }}
                  className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition ${
                    dragOver
                      ? 'border-[var(--ap-brand)] bg-[var(--ap-tint)]/50'
                      : 'border-slate-300 bg-slate-50/70'
                  }`}
                >
                  {logoUrl ? (
                    <div className="mb-3 flex h-20 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-2 shadow-2xs">
                      <img
                        src={logoUrl}
                        alt={previewBrandName}
                        className="max-h-14 w-auto max-w-[260px] object-contain"
                      />
                    </div>
                  ) : (
                    <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-white text-slate-400 shadow-2xs">
                      <ImagePlus className="h-6 w-6" />
                    </div>
                  )}

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    disabled={!canEdit || uploadingLogo}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void uploadLogoFile(f);
                      e.target.value = '';
                    }}
                    className="hidden"
                  />

                  <button
                    type="button"
                    disabled={!canEdit || uploadingLogo}
                    onClick={() => fileInputRef.current?.click()}
                    className="btn-primary py-2 text-xs"
                  >
                    {uploadingLogo ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" /> Uploading logo…
                      </>
                    ) : (
                      <>
                        <Upload className="h-3.5 w-3.5" />{' '}
                        {logoUrl ? 'Replace Agency Logo' : 'Upload Agency Logo'}
                      </>
                    )}
                  </button>
                  <p className="mt-2 text-[11px] text-slate-500">
                    Or drag and drop a PNG, WebP, or JPG file here. Automatically enables
                    white-label branding.
                  </p>
                </div>
              </div>

              {/* 2. White-Label Identity & Theme Settings Form */}
              <form onSubmit={handleSaveSettings} className="ap-card space-y-5 p-6">
                {/* White-Label Mode Toggle */}
                <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/80 p-4">
                  <div>
                    <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                      <ShieldCheck className="h-4 w-4 text-emerald-600" />
                      White-Label Mode
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Hide platform branding across the portal top bar, browser title, footer, and
                      your student self-registration page.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={whiteLabelEnabled}
                    disabled={!canEdit}
                    onClick={() => setWhiteLabelEnabled((v) => !v)}
                    className={`ap-switch ${whiteLabelEnabled ? 'bg-emerald-600' : 'bg-slate-300'}`}
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                        whiteLabelEnabled ? 'translate-x-5' : 'translate-x-0.5'
                      }`}
                    />
                  </button>
                </div>

                {/* Brand Name & Tagline */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="label-text" htmlFor="wl-name">
                      Portal Brand Display Name
                    </label>
                    <input
                      id="wl-name"
                      type="text"
                      disabled={!canEdit}
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder={agency.name}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="label-text" htmlFor="wl-tagline">
                      Subtitle / Tagline
                    </label>
                    <input
                      id="wl-tagline"
                      type="text"
                      disabled={!canEdit}
                      value={tagline}
                      onChange={(e) => setTagline(e.target.value)}
                      placeholder="Admissions Partner Portal"
                      className="input-field"
                    />
                  </div>
                </div>

                {/* Theme Accent Color Picker */}
                <div>
                  <label className="label-text">Brand Accent Color (Top Bar &amp; Buttons)</label>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    {BRAND_COLOR_PRESETS.map((preset) => {
                      const active = safeColor.toLowerCase() === preset.hex.toLowerCase();
                      return (
                        <button
                          key={preset.hex}
                          type="button"
                          disabled={!canEdit}
                          onClick={() => setPrimaryColor(preset.hex)}
                          title={`${preset.name} (${preset.hex})`}
                          style={{ backgroundColor: preset.hex }}
                          className={`flex h-8 w-8 items-center justify-center rounded-full border-2 transition ${
                            active ? 'scale-110 border-slate-900 ring-2 ring-slate-300' : 'border-white shadow-xs'
                          }`}
                        >
                          {active && <Check className="h-4 w-4 text-white" />}
                        </button>
                      );
                    })}
                    <div className="ml-1 flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1">
                      <input
                        type="color"
                        disabled={!canEdit}
                        value={safeColor}
                        onChange={(e) => setPrimaryColor(e.target.value)}
                        aria-label="Pick custom brand color"
                        className="h-6 w-6 cursor-pointer border-0 bg-transparent p-0"
                      />
                      <input
                        type="text"
                        disabled={!canEdit}
                        value={primaryColor}
                        onChange={(e) => setPrimaryColor(e.target.value)}
                        className="w-20 font-mono text-xs font-semibold text-slate-700 focus:outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={!canEdit}
                      onClick={() => setPrimaryColor(DEFAULT_BRAND_COLOR)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-800"
                    >
                      <RotateCcw className="h-3 w-3" /> Reset
                    </button>
                  </div>
                </div>

                {/* Support Contact & Footer */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="label-text" htmlFor="wl-email">
                      White-Label Support Email
                    </label>
                    <input
                      id="wl-email"
                      type="email"
                      disabled={!canEdit}
                      value={supportEmail}
                      onChange={(e) => setSupportEmail(e.target.value)}
                      placeholder="admissions@youragency.com"
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="label-text" htmlFor="wl-phone">
                      White-Label Support Phone / WhatsApp
                    </label>
                    <input
                      id="wl-phone"
                      type="text"
                      disabled={!canEdit}
                      value={supportPhone}
                      onChange={(e) => setSupportPhone(e.target.value)}
                      placeholder="+880 1XXX-XXXXXX"
                      className="input-field"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="label-text" htmlFor="wl-footer">
                      Custom Footer Copyright Line
                    </label>
                    <input
                      id="wl-footer"
                      type="text"
                      disabled={!canEdit}
                      value={footerText}
                      onChange={(e) => setFooterText(e.target.value)}
                      placeholder={`© ${new Date().getFullYear()} - ${previewBrandName}. All Rights Reserved.`}
                      className="input-field"
                    />
                  </div>
                </div>

                {canEdit ? (
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button type="submit" disabled={saving} className="btn-primary text-xs">
                      {saving ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" /> Saving branding…
                        </>
                      ) : (
                        'Save White-Label Branding'
                      )}
                    </button>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">
                    Only Agency Admins can modify white-label branding settings.
                  </p>
                )}
              </form>
            </div>

            {/* Right Column (5 cols): Live Interactive Preview */}
            <div className="space-y-5 lg:col-span-5">
              {/* Preview 1: White-Label Portal Topbar */}
              <div className="ap-card overflow-hidden">
                <div className="border-b border-slate-100 px-4 py-3">
                  <div className="text-xs font-bold text-slate-900">
                    Live Preview · Portal Top Navigation
                  </div>
                  <div className="text-[11px] text-slate-500">
                    How your counselors and walk-in students see your workspace.
                  </div>
                </div>
                <div className="bg-slate-100 p-4">
                  <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                    <div
                      style={{
                        background: `linear-gradient(135deg, ${safeDark} 0%, ${safeColor} 100%)`,
                      }}
                      className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-white"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        {logoUrl ? (
                          <div className="flex h-8 max-w-[110px] items-center justify-center rounded-md bg-white/95 px-2 py-1">
                            <img
                              src={logoUrl}
                              alt={previewBrandName}
                              className="max-h-6 w-auto object-contain"
                            />
                          </div>
                        ) : (
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-white/15 text-[11px] font-extrabold">
                            {previewBrandName.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="truncate text-xs font-extrabold">{previewBrandName}</div>
                          <div className="truncate text-[9px] uppercase tracking-wider text-white/75">
                            {previewTagline}
                          </div>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-md bg-white px-2 py-1 text-[10px] font-extrabold text-slate-900">
                        + Apply now
                      </span>
                    </div>
                    <div className="p-4">
                      <div className="h-2.5 w-28 rounded bg-slate-200" />
                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <div className="rounded-lg border border-slate-100 bg-slate-50 p-2.5">
                          <div className="text-[9px] font-bold uppercase text-slate-400">
                            Applications
                          </div>
                          <div className="mt-1 font-display text-base font-extrabold text-slate-800">
                            12
                          </div>
                        </div>
                        <div className="rounded-lg border border-slate-100 bg-slate-50 p-2.5">
                          <div className="text-[9px] font-bold uppercase text-slate-400">
                            Visa Success
                          </div>
                          <div className="mt-1 font-display text-base font-extrabold text-emerald-700">
                            9
                          </div>
                        </div>
                      </div>
                      <div className="mt-3 border-t border-slate-100 pt-2.5 text-center text-[10px] text-slate-400">
                        {footerText || `© ${new Date().getFullYear()} - ${previewBrandName}. All Rights Reserved.`}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Preview 2: Student Registration Page */}
              <div className="ap-card overflow-hidden">
                <div className="border-b border-slate-100 px-4 py-3">
                  <div className="text-xs font-bold text-slate-900">
                    Live Preview · Student Self-Registration Link
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Shared via your intake URL &amp; QR code (/register/{agency.code})
                  </div>
                </div>
                <div className="bg-slate-50 p-5 text-center">
                  {logoUrl ? (
                    <img
                      src={logoUrl}
                      alt={previewBrandName}
                      className="mx-auto mb-3 max-h-12 w-auto object-contain"
                    />
                  ) : (
                    <div
                      style={{ backgroundColor: safeColor }}
                      className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl text-sm font-extrabold text-white"
                    >
                      {previewBrandName.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="font-display text-sm font-extrabold text-slate-900">
                    Register Your Profile with {previewBrandName}
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500">
                    {whiteLabelEnabled
                      ? `100% branded to ${previewBrandName} — zero third-party platform logos shown.`
                      : 'Enable White-Label Mode to hide platform branding on student intake forms.'}
                  </p>
                  <div className="mt-3 inline-block rounded-lg px-4 py-1.5 text-[11px] font-bold text-white" style={{ backgroundColor: safeColor }}>
                    Complete Student Registration
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </PortalShell>
  );
}
