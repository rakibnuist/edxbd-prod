export type B2BPortalAlignmentState =
  | 'PORTAL_ACTIVE_SIGNED'
  | 'PORTAL_ACTIVE_MOU_PENDING'
  | 'PORTAL_ACTIVE_NO_MOU'
  | 'PORTAL_SUSPENDED'
  | 'NEEDS_PORTAL_PROVISIONING'
  | 'PENDING_REVIEW'
  | 'REJECTED';

export type UnifiedPartnerStatus = 'PENDING' | 'APPROVED' | 'SUSPENDED' | 'REJECTED';

export interface PartnerPortalLinkSummary {
  agencyId: string | null;
  agencyCode: string | null;
  agencyName: string | null;
  agencyStatus: string | null;
  agencyTier: string | null;
  portalEmail: string | null;
  lastLoginAt: string | null;
  portalAppId: string | null;
  portalAppStatus: string | null;
  latestAgreementId: string | null;
  latestAgreementNo: string | null;
  latestAgreementStatus: string | null;
  certificateCode: string | null;
  portalStudents: number;
  portalApplications: number;
  trackerFiles: number;
  alignmentState: B2BPortalAlignmentState;
}

export interface PartnerAgentOption {
  label: string;
  value: string;
  agencyCode: string | null;
  agencyStatus: string | null;
  source: 'portal' | 'crm' | 'tracker';
}

const COUNTRY_ISO_PREFIX: Record<string, string> = {
  bangladesh: 'BD',
  china: 'CN',
  malaysia: 'MY',
  pakistan: 'PK',
  india: 'IN',
  imdia: 'IN',
  thailand: 'TH',
  turkey: 'TR',
  turkiye: 'TR',
  'türkiye': 'TR',
  nigeria: 'NG',
  kazakhstan: 'KZ',
  'united kingdom': 'UK',
  uk: 'UK',
  germany: 'DE',
  nepal: 'NP',
  'sri lanka': 'LK',
  indonesia: 'ID',
  vietnam: 'VN',
  egypt: 'EG',
  kenya: 'KE',
  ghana: 'GH',
  'united arab emirates': 'AE',
  uae: 'AE',
  'saudi arabia': 'SA',
  'south korea': 'KR',
  hungary: 'HU',
  finland: 'FI',
  cyprus: 'CY',
  georgia: 'GE',
  greece: 'GR',
  croatia: 'HR',
  malta: 'MT',
};

export function countryToIsoPrefix(country?: string | null): string {
  const key = (country || '').trim().toLowerCase();
  if (key && COUNTRY_ISO_PREFIX[key]) return COUNTRY_ISO_PREFIX[key];
  const letters = (country || 'BD').replace(/[^A-Za-z]/g, '').slice(0, 2).toUpperCase();
  return letters.length === 2 ? letters : 'BD';
}

export function normalizeAgentEmail(email?: string | null): string {
  return (email || '').trim().toLowerCase();
}

export function normalizeAgentNameKey(name?: string | null): string {
  return (name || '')
    .toLowerCase()
    .replace(/\((?:agent|demo partner|sub-agent|partner|b2b)\)/gi, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function isDemoAgencyRecord(agency: {
  code?: string | null;
  contactEmail?: string | null;
  name?: string | null;
}): boolean {
  const code = (agency.code || '').trim().toUpperCase();
  const email = normalizeAgentEmail(agency.contactEmail);
  const name = (agency.name || '').toLowerCase();
  return (
    code === 'EE-INT-DEMO' ||
    code.endsWith('-DEMO') ||
    email === 'partner@demoagency.eu' ||
    name.includes('(demo partner)')
  );
}

export function isGenericTrackerAgentName(name?: string | null): boolean {
  const cleaned = normalizeAgentNameKey(name);
  return (
    !cleaned ||
    cleaned === 'agent' ||
    cleaned === 'partner' ||
    cleaned === 'partner agent' ||
    cleaned === 'b2b' ||
    cleaned === 'b2b agent' ||
    cleaned === 'direct' ||
    cleaned === 'n a' ||
    cleaned === 'na' ||
    cleaned === 'unknown'
  );
}

export function isB2BTrackerRow(record: {
  channelType?: string | null;
  source?: string | null;
}): boolean {
  if ((record.channelType || '').trim().toUpperCase() === 'B2B') {
    return true;
  }
  const src = (record.source || '').trim().toLowerCase();
  if (!src) return false;
  return (
    src === 'b2b' ||
    src === 'agent' ||
    src === 'b2b_agent' ||
    src.startsWith('b2b_') ||
    src.includes('partner')
  );
}

export function parseTargetCountriesList(raw?: string | null): string[] {
  if (!raw) return ['China'];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      const cleaned = parsed.map((v) => String(v).trim()).filter(Boolean);
      if (cleaned.length > 0) return cleaned;
    }
  } catch {
    const split = raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (split.length > 0) return split;
  }
  return ['China'];
}

export function mapCrmStatusToPortalAppStatus(status?: string | null): 'PENDING' | 'APPROVED' | 'REJECTED' {
  const normalized = (status || 'pending').trim().toLowerCase();
  if (normalized === 'approved' || normalized === 'active') return 'APPROVED';
  if (normalized === 'rejected') return 'REJECTED';
  return 'PENDING';
}

export function mapCrmStatusToAgencyStatus(status?: string | null): 'ACTIVE' | 'SUSPENDED' | null {
  const normalized = (status || '').trim().toLowerCase();
  if (normalized === 'approved' || normalized === 'active') return 'ACTIVE';
  if (normalized === 'suspended' || normalized === 'on_hold' || normalized === 'rejected') return 'SUSPENDED';
  return null;
}

export function mapPortalStatusToCrmStatus(
  portalAppStatus?: string | null,
  agencyStatus?: string | null,
): 'pending' | 'approved' | 'active' | 'suspended' | 'rejected' {
  const ag = (agencyStatus || '').trim().toUpperCase();
  if (ag === 'SUSPENDED') return 'suspended';
  if (ag === 'ACTIVE') return 'active';

  const app = (portalAppStatus || '').trim().toUpperCase();
  if (app === 'APPROVED') return 'approved';
  if (app === 'REJECTED') return 'rejected';
  return 'pending';
}

export function resolveUnifiedPartnerStatus(input: {
  crmStatus?: string | null;
  portalAppStatus?: string | null;
  agencyStatus?: string | null;
}): UnifiedPartnerStatus {
  const crm = (input.crmStatus || '').trim().toLowerCase();
  const portal = (input.portalAppStatus || '').trim().toUpperCase();
  const agency = (input.agencyStatus || '').trim().toUpperCase();

  if (agency === 'SUSPENDED' || crm === 'suspended' || crm === 'on_hold') {
    return 'SUSPENDED';
  }
  if (agency === 'ACTIVE') {
    return 'APPROVED';
  }
  if (crm === 'rejected' || portal === 'REJECTED') {
    return 'REJECTED';
  }
  if (crm === 'approved' || crm === 'active' || portal === 'APPROVED') {
    return 'APPROVED';
  }
  return 'PENDING';
}

export function computePortalAlignmentState(input: {
  crmStatus?: string | null;
  portalAppStatus?: string | null;
  agencyStatus?: string | null;
  latestAgreementStatus?: string | null;
  hasActiveCertificate?: boolean;
}): B2BPortalAlignmentState {
  const agency = (input.agencyStatus || '').trim().toUpperCase();
  const crm = (input.crmStatus || '').trim().toLowerCase();
  const portal = (input.portalAppStatus || '').trim().toUpperCase();
  const agr = (input.latestAgreementStatus || '').trim().toUpperCase();

  if (agency === 'SUSPENDED') {
    return 'PORTAL_SUSPENDED';
  }
  if (agency === 'ACTIVE') {
    if (input.hasActiveCertificate || agr === 'APPROVED') {
      return 'PORTAL_ACTIVE_SIGNED';
    }
    if (agr === 'SENT' || agr === 'SUBMITTED' || agr === 'REVISION_REQUIRED') {
      return 'PORTAL_ACTIVE_MOU_PENDING';
    }
    return 'PORTAL_ACTIVE_NO_MOU';
  }
  if (crm === 'approved' || crm === 'active' || portal === 'APPROVED') {
    return 'NEEDS_PORTAL_PROVISIONING';
  }
  if (crm === 'rejected' || portal === 'REJECTED') {
    return 'REJECTED';
  }
  return 'PENDING_REVIEW';
}

export function alignmentStateMeta(state: B2BPortalAlignmentState): {
  label: string;
  badgeClass: string;
} {
  switch (state) {
    case 'PORTAL_ACTIVE_SIGNED':
      return { label: 'Portal Active · MOU Signed', badgeClass: 'bg-emerald-100 text-emerald-800' };
    case 'PORTAL_ACTIVE_MOU_PENDING':
      return { label: 'Portal Active · MOU Pending', badgeClass: 'bg-sky-100 text-sky-900' };
    case 'PORTAL_ACTIVE_NO_MOU':
      return { label: 'Portal Active · No MOU', badgeClass: 'bg-indigo-100 text-indigo-800' };
    case 'PORTAL_SUSPENDED':
      return { label: 'Portal Suspended', badgeClass: 'bg-rose-100 text-rose-800' };
    case 'NEEDS_PORTAL_PROVISIONING':
      return { label: 'Approved · Portal Missing', badgeClass: 'bg-amber-100 text-amber-900' };
    case 'REJECTED':
      return { label: 'Rejected', badgeClass: 'bg-rose-100 text-rose-700' };
    default:
      return { label: 'Pending Vetting', badgeClass: 'bg-slate-100 text-slate-700' };
  }
}

export function matchesTrackerReferrerToPartner(
  referrer: string | null | undefined,
  partner: {
    code?: string | null;
    name?: string | null;
    contactName?: string | null;
    email?: string | null;
  },
): boolean {
  const refRaw = (referrer || '').trim();
  if (!refRaw) return false;

  const refLower = refRaw.toLowerCase();
  const code = (partner.code || '').trim().toLowerCase();
  if (code && (refLower === code || refLower.includes(code))) return true;

  const email = normalizeAgentEmail(partner.email);
  if (email && refLower === email) return true;

  const refKey = normalizeAgentNameKey(refRaw);
  if (!refKey || isGenericTrackerAgentName(refKey)) return false;

  const nameKey = normalizeAgentNameKey(partner.name);
  const contactKey = normalizeAgentNameKey(partner.contactName);

  if (nameKey && (refKey === nameKey || (refKey.length >= 4 && nameKey.includes(refKey)))) {
    return true;
  }
  if (contactKey && refKey === contactKey) {
    return true;
  }
  return false;
}
