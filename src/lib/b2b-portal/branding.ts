export interface AgencyBranding {
  whiteLabelEnabled: boolean;
  logoUrl: string | null;
  displayName: string | null;
  tagline: string | null;
  primaryColor: string | null;
  supportEmail: string | null;
  supportPhone: string | null;
  footerText: string | null;
}

export interface AgencyAccountManager {
  name: string;
  email: string;
  whatsapp: string;
  phone: string;
  wechat: string;
}

export const DEFAULT_BRAND_COLOR = '#0f3a5c';

export const BRAND_COLOR_PRESETS: Array<{ name: string; hex: string }> = [
  { name: 'Deep Petrol', hex: '#0f3a5c' },
  { name: 'Royal Indigo', hex: '#4f46e5' },
  { name: 'Executive Violet', hex: '#5b21b6' },
  { name: 'Forest Emerald', hex: '#0b6b4c' },
  { name: 'Academic Navy', hex: '#1e3a8a' },
  { name: 'Ocean Teal', hex: '#0f766e' },
  { name: 'Crimson Slate', hex: '#991b1b' },
  { name: 'Charcoal', hex: '#1e293b' },
];

export const EMPTY_BRANDING: AgencyBranding = {
  whiteLabelEnabled: false,
  logoUrl: null,
  displayName: null,
  tagline: null,
  primaryColor: null,
  supportEmail: null,
  supportPhone: null,
  footerText: null,
};

export function isValidHexColor(value: string | null | undefined): value is string {
  return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value.trim());
}

export function hexToRgbTuple(hex: string): string {
  const clean = (isValidHexColor(hex) ? hex : DEFAULT_BRAND_COLOR).replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `${r}, ${g}, ${b}`;
}

export function darkenHex(hex: string, factor = 0.22): string {
  const clean = (isValidHexColor(hex) ? hex : DEFAULT_BRAND_COLOR).replace('#', '');
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  const r = clamp(parseInt(clean.slice(0, 2), 16) * (1 - factor));
  const g = clamp(parseInt(clean.slice(2, 4), 16) * (1 - factor));
  const b = clamp(parseInt(clean.slice(4, 6), 16) * (1 - factor));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b
    .toString(16)
    .padStart(2, '0')}`;
}

export function lightenHex(hex: string, factor = 0.9): string {
  const clean = (isValidHexColor(hex) ? hex : DEFAULT_BRAND_COLOR).replace('#', '');
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  const r = clamp(parseInt(clean.slice(0, 2), 16) + (255 - parseInt(clean.slice(0, 2), 16)) * factor);
  const g = clamp(parseInt(clean.slice(2, 4), 16) + (255 - parseInt(clean.slice(2, 4), 16)) * factor);
  const b = clamp(parseInt(clean.slice(4, 6), 16) + (255 - parseInt(clean.slice(4, 6), 16)) * factor);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b
    .toString(16)
    .padStart(2, '0')}`;
}

export interface ResolvedPortalBrand {
  isWhiteLabel: boolean;
  brandName: string;
  tagline: string;
  logoUrl: string | null;
  primaryColor: string;
  primaryDarkColor: string;
  primaryTintColor: string;
  primaryRgb: string;
  footerText: string;
  supportEmail: string | null;
  supportPhone: string | null;
}

export function resolvePortalBrand(params: {
  branding?: AgencyBranding | null;
  agencyName?: string | null;
}): ResolvedPortalBrand {
  const b = params.branding ?? EMPTY_BRANDING;
  const isWhiteLabel = Boolean(b.whiteLabelEnabled || b.logoUrl);
  const year = new Date().getFullYear();

  const primaryColor = isValidHexColor(b.primaryColor) ? b.primaryColor : DEFAULT_BRAND_COLOR;
  const primaryDarkColor = darkenHex(primaryColor, 0.24);
  const primaryTintColor = lightenHex(primaryColor, 0.9);
  const primaryRgb = hexToRgbTuple(primaryColor);

  if (isWhiteLabel) {
    const brandName = (b.displayName || params.agencyName || 'Partner Admissions Portal').trim();
    const tagline = (b.tagline || 'Admissions Partner Portal').trim();
    const footerText = (b.footerText || `© ${year} - ${brandName}. All Rights Reserved.`).trim();
    return {
      isWhiteLabel: true,
      brandName,
      tagline,
      logoUrl: b.logoUrl || null,
      primaryColor,
      primaryDarkColor,
      primaryTintColor,
      primaryRgb,
      footerText,
      supportEmail: b.supportEmail || null,
      supportPhone: b.supportPhone || null,
    };
  }

  return {
    isWhiteLabel: false,
    brandName: 'EduExpress International',
    tagline: 'B2B Partner Portal',
    logoUrl: '/emblem-icon.png',
    primaryColor,
    primaryDarkColor,
    primaryTintColor,
    primaryRgb,
    footerText: `© ${year} - EduExpress International. All Rights Reserved.`,
    supportEmail: 'info@eduexpressint.com',
    supportPhone: '+86 185 5062 9808',
  };
}
