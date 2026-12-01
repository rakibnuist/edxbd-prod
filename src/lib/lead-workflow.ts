import { parseLeadFlowConfig, selectCounselorByFlowConfig } from './lead-flow';
import { categorizeLeadSource } from './lead-sources';
import { ALLOWED_APPLICATION_STAGES } from './student-portal';
import { parseNumericGpa } from './wa-templates';

export const LEAD_STATUSES = [
  ['new', 'New'], ['contacted', 'Contacted'], ['no_response', 'No Response'],
  ['consultation_scheduled', 'Consultation scheduled'], ['consultation_completed', 'Consultation completed'],
  ['qualified', 'Qualified'], ['application_started', 'Application started'],
  ['application_submitted', 'Application submitted'], ['admission_received', 'Admission received'],
  ['visa_applied', 'Visa applied'], ['visa_approved', 'Visa approved'], ['enrolled', 'Enrolled'],
  ['converted', 'Converted'], ['not_interested', 'Not interested'], ['closed', 'Closed'],
] as const;
export type LeadStatus = typeof LEAD_STATUSES[number][0];
export type LeadQueue = 'all' | 'new' | 'follow_up' | 'no_response' | 'in_progress' | 'closed';
export type LeadRecord = {
  id: string; name: string; email: string; phone?: string | null; country: string;
  program?: string | null; message?: string | null; status: string; source: string;
  notes?: string | null; assignedTeam?: string | null; assignedTo?: string | null;
  assignedEmployeeId?: string | null;
  isApplication?: boolean; leadRef?: string | null;
  publicToken?: string | null; publicEnabled?: boolean;
  applicationStage?: string | null; university?: string | null; degree?: string | null;
  gpa?: number | null; visaDeadline?: string | null; departureDate?: string | null;
  nextFollowup?: string | null; driveLink?: string | null;
  leadType?: string; riskFlag?: boolean; medicalProgram?: boolean;
  assessAcademicLevel?: string | null; assessAcademicResults?: string | null;
  assessSubject?: string | null; assessBudget?: string | null; assessIntake?: string | null;
  assessLanguage?: string | null; assessCareerGoal?: string | null;
  destinationInterest?: string | null; landingPage?: string | null;
  utm?: string | null; channelType?: string | null;
  createdAt: string; updatedAt: string;
};
export const isLeadStatus = (value: unknown): value is LeadStatus =>
  typeof value === 'string' && LEAD_STATUSES.some(([status]) => status === value);
export const leadStatusLabel = (value: string) => LEAD_STATUSES.find(([status]) => status === value)?.[1]
  ?? value.replaceAll('_', ' ').replace(/^./, value => value.toUpperCase());
const closed = new Set(['closed', 'not_interested', 'enrolled', 'converted']);
export function leadQueue(status: string): Exclude<LeadQueue, 'all' | 'follow_up'> {
  if (status === 'new' || status === 'no_response') return status;
  return closed.has(status) ? 'closed' : 'in_progress';
}
export const leadStatusTone = (status: string) => status === 'no_response' ? 'bg-amber-50 text-amber-900'
  : status === 'new' ? 'bg-sky-50 text-sky-900'
  : ['enrolled', 'converted', 'visa_approved'].includes(status) ? 'bg-emerald-50 text-emerald-900'
  : 'bg-gray-100 text-gray-700';
export function leadCounts(leads: LeadRecord[], includeApplications = false) {
  const counts = { all: 0, new: 0, follow_up: 0, no_response: 0, in_progress: 0, closed: 0 };
  for (const lead of leads) {
    if (!includeApplications && lead.isApplication) continue;
    counts.all++;
    counts[leadQueue(lead.status)]++;
    if (lead.nextFollowup && !closed.has(lead.status)) {
      counts.follow_up++;
    }
  }
  return counts;
}
function extractLeadGpaNumber(lead: Pick<LeadRecord, 'gpa' | 'assessAcademicResults'>): number | null {
  return parseNumericGpa(lead.gpa, lead.assessAcademicResults);
}

export type LeadQuickPreset =
  | 'all'
  | 'positive_clients'
  | 'in_process_apps'
  | 'paid_leads'
  | 'organic_leads'
  | 'china_hot'
  | 'sla_risk'
  | 'followup_due'
  | 'followup_today'
  | 'followup_overdue'
  | 'followup_upcoming';

export function filterLeads(leads: LeadRecord[], filters: {
  search: string;
  queue: LeadQueue;
  status: string;
  country: string;
  source: string;
  sort: string;
  gpaMin?: number | null;
  assignedTo?: string;
  quickPreset?: LeadQuickPreset;
  includeApplications?: boolean;
}) {
  const query = filters.search.trim().toLocaleLowerCase();
  const gpaMin = typeof filters.gpaMin === 'number' && Number.isFinite(filters.gpaMin) ? filters.gpaMin : null;
  const assignedFilter = filters.assignedTo && filters.assignedTo !== 'all' ? filters.assignedTo : null;
  const quick = filters.quickPreset || 'all';
  const nowDhakaStr = new Date(Date.now() + 6 * 3600 * 1000).toISOString();
  const todayDhaka = nowDhakaStr.slice(0, 10);
  const currentTimeDhaka = nowDhakaStr.slice(11, 16);
  const twoHoursAgoMs = Date.now() - 2 * 3600 * 1000;

  return leads.filter(lead => {
    if (!filters.includeApplications && quick !== 'in_process_apps' && lead.isApplication) {
      return false;
    }
    if (query && ![
      lead.name, lead.email, lead.phone, lead.country, lead.program,
      lead.source, lead.university, lead.assignedTo, lead.assessAcademicResults,
    ].some(value => value?.toLocaleLowerCase().includes(query))) {
      return false;
    }
    if (filters.queue !== 'all') {
      if (filters.queue === 'follow_up') {
        if (!lead.nextFollowup || closed.has(lead.status)) return false;
      } else if (leadQueue(lead.status) !== filters.queue) {
        return false;
      }
    }
    if (filters.status !== 'all' && lead.status !== filters.status) return false;
    if (filters.country !== 'all' && lead.country !== filters.country) return false;
    if (filters.source !== 'all') {
      if (filters.source.startsWith('cat:')) {
        const cat = filters.source.slice(4);
        const leadCat = categorizeLeadSource(lead.source, lead.utm, lead.channelType);
        if (leadCat !== cat) return false;
      } else if (lead.source !== filters.source) {
        return false;
      }
    }
    if (assignedFilter) {
      if (assignedFilter === '__unassigned__' && lead.assignedTo) return false;
      if (assignedFilter !== '__unassigned__' && lead.assignedTo !== assignedFilter) return false;
    }
    if (gpaMin !== null) {
      const g = extractLeadGpaNumber(lead);
      if (g === null || g < gpaMin) return false;
    }
    if (quick === 'positive_clients') {
      if (!['qualified', 'consultation_scheduled', 'consultation_completed'].includes(lead.status)) return false;
    } else if (quick === 'in_process_apps') {
      const isApp = lead.isApplication || ['application_started', 'application_submitted', 'admission_received', 'visa_applied'].includes(lead.status);
      if (!isApp || ['closed', 'not_interested', 'enrolled', 'converted'].includes(lead.status)) return false;
    } else if (quick === 'paid_leads') {
      if (categorizeLeadSource(lead.source, lead.utm, lead.channelType) !== 'paid') return false;
    } else if (quick === 'organic_leads') {
      if (categorizeLeadSource(lead.source, lead.utm, lead.channelType) !== 'organic') return false;
    } else if (quick === 'china_hot') {
      const isChina = (lead.country || '').toLowerCase().includes('china') || (lead.destinationInterest || '').toLowerCase().includes('china');
      const g = extractLeadGpaNumber(lead);
      if (!isChina || g === null || g < 3.5) return false;
    } else if (quick === 'sla_risk') {
      const createdMs = Date.parse(lead.createdAt);
      if (lead.status !== 'new' || Number.isNaN(createdMs) || createdMs > twoHoursAgoMs) return false;
    } else if (quick === 'followup_due') {
      if (!lead.nextFollowup || lead.nextFollowup.slice(0, 10) > todayDhaka || closed.has(lead.status)) return false;
    } else if (quick === 'followup_today') {
      if (!lead.nextFollowup || lead.nextFollowup.slice(0, 10) !== todayDhaka || closed.has(lead.status)) return false;
    } else if (quick === 'followup_overdue') {
      if (!lead.nextFollowup || closed.has(lead.status)) return false;
      const fDate = lead.nextFollowup.slice(0, 10);
      const fTime = lead.nextFollowup.length >= 16 ? lead.nextFollowup.slice(11, 16) : null;
      if (fDate > todayDhaka) return false;
      if (fDate === todayDhaka && (!fTime || fTime >= currentTimeDhaka)) return false;
    } else if (quick === 'followup_upcoming') {
      if (!lead.nextFollowup || lead.nextFollowup.slice(0, 10) <= todayDhaka || closed.has(lead.status)) return false;
    }
    return true;
  }).sort((a, b) => filters.sort === 'oldest' ? Date.parse(a.createdAt) - Date.parse(b.createdAt)
    : filters.sort === 'updated' ? Date.parse(b.updatedAt) - Date.parse(a.updatedAt)
    : filters.sort === 'gpa_desc' ? (extractLeadGpaNumber(b) ?? -1) - (extractLeadGpaNumber(a) ?? -1)
    : filters.sort === 'followup_soonest' ? (a.nextFollowup || '9999-99-99').localeCompare(b.nextFollowup || '9999-99-99')
    : filters.sort === 'followup_latest' ? (b.nextFollowup || '').localeCompare(a.nextFollowup || '')
    : Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

export type LeadUpdateData = {
  status?: LeadStatus;
  isApplication?: boolean;
  notes?: string;
  assignedTo?: string | null;
  assignedEmployeeId?: string | null;
  applicationStage?: string;
  university?: string | null;
  degree?: string | null;
  gpa?: number | null;
  nextFollowup?: string | null;
  visaDeadline?: string | null;
  departureDate?: string | null;
  driveLink?: string | null;
  publicEnabled?: boolean;
  riskFlag?: boolean;
  medicalProgram?: boolean;
  assessAcademicLevel?: string | null;
  assessAcademicResults?: string | null;
  assessLanguage?: string | null;
};

function normalizeBoundedHttpUrl(raw: unknown, maxLen = 1000): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > maxLen || /[\u0000-\u001f\u007f]/.test(trimmed)) return null;
  try {
    const parsed = new URL(trimmed);
    if ((parsed.protocol !== 'http:' && parsed.protocol !== 'https:') || !parsed.hostname || parsed.username || parsed.password) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

const ALLOWED_LEAD_UPDATE_KEYS = new Set<string>([
  'status', 'isApplication', 'notes', 'assignedTo', 'assignedEmployeeId', 'applicationStage',
  'university', 'degree', 'gpa', 'nextFollowup', 'visaDeadline', 'departureDate',
  'driveLink', 'publicEnabled', 'riskFlag', 'medicalProgram',
  'assessAcademicLevel', 'assessAcademicResults', 'assessLanguage',
]);

function normalizeOptionalShortText(raw: unknown, field: string, maxLen = 200): { ok: true; value: string | null } | { ok: false; error: string } {
  if (raw === null) return { ok: true, value: null };
  if (typeof raw !== 'string') return { ok: false, error: `${field} must be text.` };
  if (raw.length > maxLen) return { ok: false, error: `${field} must be at most ${maxLen} characters.` };
  const trimmed = raw.trim();
  return { ok: true, value: trimmed || null };
}

export function validateLeadUpdate(value: unknown): { data?: LeadUpdateData; error?: string } {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return { error: 'Provide a lead update.' };
  const body = value as Record<string, unknown>;
  if (Object.keys(body).some(key => !ALLOWED_LEAD_UPDATE_KEYS.has(key))) {
    return { error: 'Only supported lead workflow fields can be updated here.' };
  }
  const data: LeadUpdateData = {};
  if ('status' in body) {
    if (!isLeadStatus(body.status)) return { error: 'Choose a supported lead status.' };
    data.status = body.status;
  }
  if ('isApplication' in body) {
    if (typeof body.isApplication !== 'boolean') return { error: 'isApplication must be true or false.' };
    data.isApplication = body.isApplication;
  }
  if ('notes' in body) {
    if (typeof body.notes !== 'string' || body.notes.length > 12000) return { error: 'Counselor notes must be text of at most 12,000 characters.' };
    data.notes = body.notes.trim();
  }
  if ('applicationStage' in body) {
    if (typeof body.applicationStage !== 'string' || !ALLOWED_APPLICATION_STAGES.has(body.applicationStage)) {
      return { error: 'Choose a supported application milestone stage.' };
    }
    data.applicationStage = body.applicationStage;
  }
  if ('publicEnabled' in body) {
    if (typeof body.publicEnabled !== 'boolean') return { error: 'publicEnabled must be true or false.' };
    data.publicEnabled = body.publicEnabled;
  }
  if ('riskFlag' in body) {
    if (typeof body.riskFlag !== 'boolean') return { error: 'riskFlag must be true or false.' };
    data.riskFlag = body.riskFlag;
  }
  if ('medicalProgram' in body) {
    if (typeof body.medicalProgram !== 'boolean') return { error: 'medicalProgram must be true or false.' };
    data.medicalProgram = body.medicalProgram;
  }
  if ('gpa' in body) {
    if (body.gpa === null || body.gpa === '') {
      data.gpa = null;
    } else {
      const n = typeof body.gpa === 'number' ? body.gpa : Number(body.gpa);
      if (!Number.isFinite(n) || n < 0 || n > 5.5) return { error: 'GPA must be between 0 and 5.5.' };
      data.gpa = Number(n.toFixed(2));
    }
  }
  if ('driveLink' in body) {
    if (body.driveLink === null || body.driveLink === '') {
      data.driveLink = null;
    } else {
      const safe = normalizeBoundedHttpUrl(body.driveLink, 1000);
      if (!safe) return { error: 'Drive link must be a valid http(s) URL.' };
      data.driveLink = safe;
    }
  }
  for (const field of ['assignedTo', 'assignedEmployeeId', 'university', 'degree', 'assessAcademicLevel', 'assessAcademicResults', 'assessLanguage'] as const) {
    if (field in body) {
      const res = normalizeOptionalShortText(body[field], field, 200);
      if (!res.ok) return { error: res.error };
      data[field] = res.value;
    }
  }
  for (const dateField of ['visaDeadline', 'departureDate'] as const) {
    if (dateField in body) {
      const res = normalizeOptionalShortText(body[dateField], dateField, 32);
      if (!res.ok) return { error: res.error };
      if (res.value && !/^\d{4}-\d{2}-\d{2}$/.test(res.value)) {
        return { error: `${dateField} must be YYYY-MM-DD.` };
      }
      data[dateField] = res.value;
    }
  }
  if ('nextFollowup' in body) {
    const rawVal = body.nextFollowup;
    if (rawVal === null || rawVal === '') {
      data.nextFollowup = null;
    } else {
      const res = normalizeOptionalShortText(rawVal, 'nextFollowup', 32);
      if (!res.ok) return { error: res.error };
      if (res.value) {
        const normalized = res.value.replace(' ', 'T');
        if (!/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2})?)?$/.test(normalized)) {
          return { error: 'nextFollowup must be YYYY-MM-DD or YYYY-MM-DDTHH:mm.' };
        }
        data.nextFollowup = normalized.slice(0, 16);
      } else {
        data.nextFollowup = null;
      }
    }
  }
  return Object.keys(data).length ? { data } : { error: 'Choose a field to update.' };
}

export type FollowupClassification = 'none' | 'overdue' | 'today' | 'upcoming';

export function formatFollowupDisplay(followup: string | null | undefined, nowMs = Date.now()): string | null {
  if (!followup) return null;
  const trimmed = followup.trim().replace(' ', 'T');
  const datePart = trimmed.slice(0, 10);
  const timePart = trimmed.length >= 16 ? trimmed.slice(11, 16) : null;

  let formattedTime = '';
  if (timePart) {
    const [hStr, mStr] = timePart.split(':');
    const h = Number.parseInt(hStr, 10);
    const m = Number.parseInt(mStr, 10);
    if (!Number.isNaN(h) && !Number.isNaN(m)) {
      const ampm = h >= 12 ? 'PM' : 'AM';
      const h12 = h % 12 || 12;
      formattedTime = `${h12}:${m.toString().padStart(2, '0')} ${ampm}`;
    }
  }

  const todayDhaka = new Date(nowMs + 6 * 3600 * 1000).toISOString().slice(0, 10);
  const tomorrowDhaka = new Date(nowMs + 30 * 3600 * 1000).toISOString().slice(0, 10);
  const yesterdayDhaka = new Date(nowMs - 18 * 3600 * 1000).toISOString().slice(0, 10);

  if (datePart === todayDhaka) {
    return formattedTime ? `Today at ${formattedTime}` : 'Today';
  }
  if (datePart === tomorrowDhaka) {
    return formattedTime ? `Tomorrow at ${formattedTime}` : 'Tomorrow';
  }
  if (datePart === yesterdayDhaka) {
    return formattedTime ? `Yesterday at ${formattedTime}` : 'Yesterday';
  }

  try {
    const d = new Date(`${datePart}T00:00:00Z`);
    const dateFormatted = new Intl.DateTimeFormat('en-GB', {
      day: 'numeric',
      month: 'short',
      timeZone: 'UTC',
    }).format(d);
    return formattedTime ? `${dateFormatted}, ${formattedTime}` : dateFormatted;
  } catch {
    return formattedTime ? `${datePart} ${formattedTime}` : datePart;
  }
}

/**
 * Extracts the latest follow-up reason / agenda from counselor notes or activity entries
 */
export function extractLatestFollowupAgenda(notes?: string | null): string | null {
  if (!notes) return null;
  // Match `Agenda: ...` or `Outcome: ...` before closing bracket or line end
  const agendaMatch = notes.match(/Agenda:\s*([^\]\r\n]+)/i);
  if (agendaMatch?.[1]?.trim()) return agendaMatch[1].trim();
  const outcomeMatch = notes.match(/Outcome:\s*([^\]\r\n]+)/i);
  if (outcomeMatch?.[1]?.trim()) return outcomeMatch[1].trim();
  return null;
}

export function getFollowupClassification(followup: string | null | undefined, nowMs = Date.now()): {
  classification: FollowupClassification;
  isOverdue: boolean;
  isToday: boolean;
  isUpcoming: boolean;
  label: string;
  badgeClass: string;
} {
  if (!followup) {
    return {
      classification: 'none',
      isOverdue: false,
      isToday: false,
      isUpcoming: false,
      label: 'No follow-up',
      badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
    };
  }

  const trimmed = followup.trim().replace(' ', 'T');
  const datePart = trimmed.slice(0, 10);
  const timePart = trimmed.length >= 16 ? trimmed.slice(11, 16) : null;
  const nowDhakaStr = new Date(nowMs + 6 * 3600 * 1000).toISOString();
  const todayDhaka = nowDhakaStr.slice(0, 10);
  const currentTimeDhaka = nowDhakaStr.slice(11, 16);

  const display = formatFollowupDisplay(followup, nowMs) || followup;

  let isOverdue = false;
  let isToday = false;
  let isUpcoming = false;

  if (datePart < todayDhaka) {
    isOverdue = true;
  } else if (datePart > todayDhaka) {
    isUpcoming = true;
  } else {
    isToday = true;
    if (timePart && timePart < currentTimeDhaka) {
      isOverdue = true;
    }
  }

  if (isOverdue) {
    return {
      classification: 'overdue',
      isOverdue: true,
      isToday,
      isUpcoming: false,
      label: `Overdue: ${display}`,
      badgeClass: 'bg-rose-50 text-rose-800 border-rose-300',
    };
  }

  if (isToday) {
    return {
      classification: 'today',
      isOverdue: false,
      isToday: true,
      isUpcoming: false,
      label: `Due Today (${display})`,
      badgeClass: 'bg-amber-50 text-amber-900 border-amber-300',
    };
  }

  return {
    classification: 'upcoming',
    isOverdue: false,
    isToday: false,
    isUpcoming: true,
    label: display,
    badgeClass: 'bg-sky-50 text-sky-900 border-sky-300',
  };
}
export function leadContactLinks(lead: Pick<LeadRecord, 'phone' | 'email' | 'name'>) {
  const rawDigits = (lead.phone || '').replace(/[^0-9]/g, '');
  const digits = /^88001[0-9]{9}$/.test(rawDigits)
    ? `880${rawDigits.slice(4)}`
    : /^1[3-9][0-9]{8}$/.test(rawDigits)
      ? `880${rawDigits}`
      : rawDigits;
  const whatsapp = digits.startsWith('00880') ? digits.slice(2) : /^01[0-9]{9}$/.test(digits) ? `88${digits}` : digits;
  const callPrefix = (lead.phone || '').trim().startsWith('+') || /^8801[0-9]{9}$/.test(digits) ? '+' : '';
  return {
    call: digits ? `tel:${callPrefix}${digits}` : null,
    email: lead.email ? `mailto:${encodeURIComponent(lead.email)}` : null,
    whatsapp: whatsapp ? `https://wa.me/${whatsapp}` : null,
  };
}

export type MetaLeadImportPayload = {
  name: string;
  email: string;
  phone: string;
  country: string;
  program: string;
  message: string;
  status: 'new';
  source: string;
  leadType: string;
  assignedTeam: string;
  destinationInterest: string;
  landingPage: string;
  utm?: string;
  assessAcademicLevel?: string;
  assessAcademicResults?: string;
  assessLanguage?: string;
  adTrackingConsent: boolean;
  consentTimestamp: string;
  consentPolicyVersion: string;
};

export function buildMetaAttributionUtmJson(meta: {
  platform?: string;
  medium?: string;
  campaignId?: string;
  campaignName?: string;
  adsetId?: string;
  adsetName?: string;
  adId?: string;
  adName?: string;
  formId?: string;
  formName?: string;
  leadId?: string;
}): string | undefined {
  const clean = (v?: string) => (typeof v === 'string' ? v.trim() : '');
  const platform = clean(meta.platform).toLowerCase();
  const utmSource =
    platform === 'ig' || platform === 'instagram'
      ? 'instagram'
      : platform === 'fb' || platform === 'facebook' || !platform
        ? 'facebook'
        : platform;
  const campaignName = clean(meta.campaignName);
  const campaignId = clean(meta.campaignId);
  const adsetName = clean(meta.adsetName);
  const adsetId = clean(meta.adsetId);
  const adName = clean(meta.adName);
  const adId = clean(meta.adId);
  const formId = clean(meta.formId);
  const formName = clean(meta.formName);
  const leadId = clean(meta.leadId);

  if (!campaignName && !campaignId && !adName && !adId && !adsetName && !formName && !formId) {
    return undefined;
  }

  const record: Record<string, string> = {
    utm_source: utmSource,
    utm_medium: clean(meta.medium) || 'meta_instant_form',
  };
  if (campaignName) {
    record.utm_campaign = campaignName;
    record.campaign_name = campaignName;
  }
  if (campaignId) record.campaign_id = campaignId;
  if (adsetId) record.adset_id = adsetId;
  if (adsetName) record.adset_name = adsetName;
  if (adId) {
    record.ad_id = adId;
    record.utm_term = adId;
  }
  if (adName) {
    record.ad_name = adName;
    record.utm_content = adName;
  }
  if (formId) record.form_id = formId;
  if (formName) record.form_name = formName;
  if (leadId) record.meta_lead_id = leadId;
  if (platform) record.platform = platform;

  return JSON.stringify(record);
}

export type ExtractedMetaFormFields = {
  name: string;
  phone: string;
  whatsappPhone: string;
  email: string;
  lastDegree: string;
  gpa: string;
  englishScore: string;
};

const NON_PERSON_NAME_KEY_RE = /(?:^|_|\s)(?:form|ad|adset|campaign|page|owner|stage|source|channel|labels|city|country|university|program)(?:$|_|\s)/i;

function pickFieldValues(
  entries: Array<[string, string]>,
  exactKeys: string[],
  matchers: RegExp[],
  shouldExcludeKey?: (key: string) => boolean,
): string[] {
  const seen = new Set<string>();
  const results: string[] = [];
  const pushVal = (val: string) => {
    const trimmed = val.trim();
    if (trimmed && !seen.has(trimmed)) {
      seen.add(trimmed);
      results.push(trimmed);
    }
  };

  for (const targetKey of exactKeys) {
    for (const [k, v] of entries) {
      if (k === targetKey) pushVal(v);
    }
  }
  for (const matcher of matchers) {
    for (const [k, v] of entries) {
      if (shouldExcludeKey?.(k)) continue;
      if (matcher.test(k)) pushVal(v);
    }
  }
  return results;
}

/**
 * Extracts student name, phone, WhatsApp, email, and academic fields from Meta Instant Form
 * `field_data` maps or CSV columns (including Bengali+English labels on WebLead&InstantForm_18_4_2026).
 */
export function extractMetaFormFields(fieldMap: Record<string, string>): ExtractedMetaFormFields {
  const entries: Array<[string, string]> = Object.entries(fieldMap)
    .map(([k, v]): [string, string] => [k.trim().toLowerCase(), typeof v === 'string' ? v.trim() : ''])
    .filter(([, v]) => Boolean(v));

  const name = pickFieldValues(
    entries,
    ['আপনার নাম (name)', 'আপনার_নাম_(name)', 'full_name', 'full name', 'name', 'first_name', 'first name'],
    [/^(?:full[_\s]?)?name$/i, /(?:\bname\b|নাম|full_?name|first_?name)/i],
    (key) => NON_PERSON_NAME_KEY_RE.test(key),
  )[0] || '';

  const phoneCandidates = pickFieldValues(
    entries,
    [
      'phone_number', 'phone number', 'phone',
      'mobile_number', 'mobile number', 'contact_number', 'contact number',
      'হোয়াটসঅ্যাপ নাম্বার (phone)', 'হোয়াটসঅ্যাপ_নাম্বার_(phone)',
      'whatsapp_number', 'whatsapp number', 'whatsapp',
      'secondary phone number', 'secondary_phone_number',
    ],
    [/(?:phone|whatsapp|mobile|contact[_\s]?number|হোয়াটসঅ্যাপ|নাম্বার|মোবাইল)/i],
    (key) => /(?:^|_)(?:id|code|country)$/i.test(key),
  );

  let phone = '';
  for (const candidate of phoneCandidates) {
    const normalized = normalizeMetaLeadPhone(candidate);
    if (normalized.replace(/\D/g, '').length >= 7) {
      phone = normalized;
      break;
    }
  }
  if (!phone && phoneCandidates[0]) {
    phone = normalizeMetaLeadPhone(phoneCandidates[0]);
  }

  const whatsappCandidates = pickFieldValues(
    entries,
    ['হোয়াটসঅ্যাপ নাম্বার (phone)', 'হোয়াটসঅ্যাপ_নাম্বার_(phone)', 'whatsapp_number', 'whatsapp number', 'whatsapp'],
    [/(?:whatsapp|হোয়াটসঅ্যাপ)/i],
  );
  let whatsappPhone = '';
  for (const candidate of whatsappCandidates) {
    const normalized = normalizeMetaLeadPhone(candidate);
    if (normalized.replace(/\D/g, '').length >= 7) {
      whatsappPhone = normalized;
      break;
    }
  }

  const email = pickFieldValues(
    entries,
    ['email', 'email_address', 'email address'],
    [/(?:email|ইমেইল)/i],
  )[0]?.toLowerCase() || '';

  const lastDegree = pickFieldValues(
    entries,
    ['সর্বশেষ ডিগ্রি (last degree)', 'সর্বশেষ_ডিগ্রি_(last_degree)', 'last_degree', 'last degree', 'degree'],
    [/(?:degree|ডিগ্রি|qualification)/i],
  )[0] || '';

  const gpa = pickFieldValues(
    entries,
    ['রেজাল্ট (gpa)', 'রেজাল্ট_(gpa)', 'gpa', 'cgpa', 'result'],
    [/(?:\bgpa\b|\bcgpa\b|রেজাল্ট|result)/i],
  )[0] || '';

  const englishScore = pickFieldValues(
    entries,
    [
      'ইংলিশ স্কোর (ielts/duolingo/toefl) - optional',
      'ইংলিশ_স্কোর_(ielts/duolingo/toefl)_-_optional',
      'english_score', 'english score', 'ielts',
    ],
    [/(?:ielts|duolingo|toefl|english[_\s]?score|ইংলিশ)/i],
  )[0] || '';

  return { name, phone, whatsappPhone, email, lastDegree, gpa, englishScore };
}

/** Formats consistent summary notes for Meta Instant Form leads across CSV, webhook, and Graph sync. */
export function buildMetaInstantFormMessage(details: {
  formName?: string;
  campaignName?: string;
  adName?: string;
  leadId?: string;
  created?: string;
  lastDegree?: string;
  gpa?: string;
  englishScore?: string;
  whatsappPhone?: string;
  primaryPhone?: string;
}): string {
  const formLabel = details.formName?.trim() || 'WebLead&InstantForm_18_4_2026';
  const campaignLabel = details.campaignName?.trim() || 'META_Leads_BD_China-Mar2027_2026Q1';
  const distinctWhatsapp =
    details.whatsappPhone && details.whatsappPhone !== details.primaryPhone
      ? `WhatsApp: ${details.whatsappPhone}`
      : '';

  return [
    `Meta Instant Form (${formLabel})`,
    `Campaign: ${campaignLabel}`,
    details.adName?.trim() && `Ad: ${details.adName.trim()}`,
    details.lastDegree?.trim() && `Last Degree: ${details.lastDegree.trim()}`,
    details.gpa?.trim() && `GPA: ${details.gpa.trim()}`,
    details.englishScore?.trim() && `English Score: ${details.englishScore.trim()}`,
    distinctWhatsapp,
    details.leadId?.trim() && `Lead ID: ${details.leadId.trim()}`,
    details.created?.trim() && `Created: ${details.created.trim()}`,
  ]
    .filter(Boolean)
    .join(' | ');
}

function parseCsvLine(line: string, delimiter: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

const BENGALI_DIGITS = '০১২৩৪৫৬৭৮৯';
const ARABIC_INDIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

export function normalizeMetaLeadPhone(raw: string): string {
  let ascii = '';
  for (const ch of raw) {
    const bnIdx = BENGALI_DIGITS.indexOf(ch);
    if (bnIdx !== -1) {
      ascii += String(bnIdx);
      continue;
    }
    const arIdx = ARABIC_INDIC_DIGITS.indexOf(ch);
    if (arIdx !== -1) {
      ascii += String(arIdx);
      continue;
    }
    ascii += ch;
  }
  const cleaned = ascii
    .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '')
    .trim()
    .replace(/^(?:p|tel):/i, '')
    .replace(/[^\d+]/g, '');
  if (/^\+?88001[3-9]\d{8}$/.test(cleaned)) {
    return `+880${cleaned.replace(/^\+?8800/, '')}`;
  }
  if (/^\+?8801[3-9]\d{8}$/.test(cleaned)) {
    return `+${cleaned.replace(/^\+/, '')}`;
  }
  if (/^01[3-9]\d{8}$/.test(cleaned)) {
    return `+880${cleaned.slice(1)}`;
  }
  if (/^1[3-9]\d{8}$/.test(cleaned)) {
    return `+880${cleaned}`;
  }
  return cleaned;
}

/** Parses Meta CSV, Leads Center, and Graph API timestamps (unix seconds/ms, Dhaka AM/PM, or ISO) to UTC ISO strings. */
export function parseMetaLeadTimestamp(raw: string | number | undefined): string {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
    const ms = raw < 1e12 ? raw * 1000 : raw;
    return new Date(ms).toISOString();
  }
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (!trimmed) return new Date().toISOString();

  if (/^\d+$/.test(trimmed)) {
    const num = Number(trimmed);
    if (Number.isFinite(num) && num > 0) {
      return new Date(num < 1e12 ? num * 1000 : num).toISOString();
    }
  }

  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})\s*(am|pm)$/i.exec(trimmed);
  if (m) {
    let hour = Number.parseInt(m[4], 10);
    if (m[6].toLowerCase() === 'pm' && hour < 12) hour += 12;
    if (m[6].toLowerCase() === 'am' && hour === 12) hour = 0;
    const isoDhaka = `${m[3]}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}T${String(hour).padStart(2, '0')}:${m[5]}:00+06:00`;
    const parsed = new Date(isoDhaka);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
  }

  const normalized = trimmed
    .replace(/([+-]\d{2})(\d{2})$/, '$1:$2')
    .replace(/(\d{1,2}:\d{2})(am|pm)\b/i, '$1 $2');
  const direct = new Date(normalized);
  if (!Number.isNaN(direct.getTime())) return direct.toISOString();
  return new Date().toISOString();
}

export function parseMetaLeadsCsv(csvText: string): MetaLeadImportPayload[] {
  const lines = csvText
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const delimiter = lines[0].includes('\t') ? '\t' : ',';
  const headers = parseCsvLine(lines[0], delimiter).map((h) => h.toLowerCase().trim());

  const parsedRows: MetaLeadImportPayload[] = [];
  for (const line of lines.slice(1)) {
    const cols = parseCsvLine(line, delimiter);
    const rowMap: Record<string, string> = {};
    for (let i = 0; i < headers.length; i++) {
      const key = headers[i];
      const val = (cols[i] ?? '').trim();
      if (key && val && !rowMap[key]) {
        rowMap[key] = val;
      }
    }

    const extracted = extractMetaFormFields(rowMap);
    const created = rowMap.created || rowMap.created_time || rowMap['created time'] || rowMap.date || '';
    const formId = rowMap.form_id || rowMap['form id'] || '';
    const formName =
      rowMap.form || rowMap.form_name || rowMap['form name'] || 'WebLead&InstantForm_18_4_2026';
    const campaignId = rowMap.campaign_id || rowMap['campaign id'] || '';
    const campaignName =
      rowMap.campaign_name || rowMap['campaign name'] || 'META_Leads_BD_China-Mar2027_2026Q1';
    const adsetId = rowMap.adset_id || rowMap['adset id'] || '';
    const adsetName = rowMap.adset_name || rowMap['adset name'] || rowMap['ad set name'] || '';
    const adId = rowMap.ad_id || rowMap['ad id'] || '';
    const adName = rowMap.ad_name || rowMap['ad name'] || '';
    const platform = rowMap.platform || '';
    const leadId = rowMap.lead_id || rowMap['lead id'] || rowMap.id || '';

    const payload = buildMetaLeadPayload(extracted, {
      created,
      formId,
      formName,
      campaignId,
      campaignName,
      adsetId,
      adsetName,
      adId,
      adName,
      platform,
      leadId,
      includeCreatedText: true,
    });
    if (payload) {
      parsedRows.push(payload);
    }
  }

  return parsedRows.reverse();
}

export type MetaGraphLeadField = {
  name?: string;
  values?: string[];
};

export type MetaGraphLeadInput = {
  id?: string;
  created_time?: string | number;
  form_id?: string;
  form_name?: string;
  ad_id?: string;
  ad_name?: string;
  adset_id?: string;
  adset_name?: string;
  campaign_id?: string;
  campaign_name?: string;
  platform?: string;
  field_data?: MetaGraphLeadField[];
};

function buildMetaLeadPayload(
  extracted: ExtractedMetaFormFields,
  meta: {
    created?: string | number;
    formId?: string;
    formName?: string;
    campaignId?: string;
    campaignName?: string;
    adsetId?: string;
    adsetName?: string;
    adId?: string;
    adName?: string;
    platform?: string;
    leadId?: string;
    includeCreatedText?: boolean;
  },
): MetaLeadImportPayload | null {
  const phone = extracted.phone;
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 7) return null;

  const email =
    extracted.email && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(extracted.email)
      ? extracted.email
      : `no-email+${digits}@leads.eduexpressint.com`;

  const createdStr = typeof meta.created === 'string' ? meta.created.trim() : '';
  const utm = buildMetaAttributionUtmJson({
    platform: meta.platform,
    medium: 'meta_instant_form',
    campaignId: meta.campaignId,
    campaignName: meta.campaignName,
    adsetId: meta.adsetId,
    adsetName: meta.adsetName,
    adId: meta.adId,
    adName: meta.adName,
    formId: meta.formId,
    formName: meta.formName,
    leadId: meta.leadId,
  });

  return {
    name: (extracted.name || 'Student').slice(0, 120),
    email,
    phone,
    country: 'China',
    program: 'China March 2027 Intake',
    message: buildMetaInstantFormMessage({
      formName: meta.formName,
      campaignName: meta.campaignName,
      adName: meta.adName,
      leadId: meta.leadId,
      created: meta.includeCreatedText ? createdStr : undefined,
      lastDegree: extracted.lastDegree,
      gpa: extracted.gpa,
      englishScore: extracted.englishScore,
      whatsappPhone: extracted.whatsappPhone,
      primaryPhone: phone,
    }),
    status: 'new',
    source: 'meta_china_march_2027',
    leadType: 'assessment',
    assignedTeam: 'china',
    destinationInterest: 'china',
    landingPage: '/china-march-2027-intake',
    ...(utm ? { utm } : {}),
    ...(extracted.lastDegree ? { assessAcademicLevel: extracted.lastDegree.slice(0, 120) } : {}),
    ...(extracted.gpa ? { assessAcademicResults: extracted.gpa.slice(0, 120) } : {}),
    ...(extracted.englishScore ? { assessLanguage: extracted.englishScore.slice(0, 120) } : {}),
    adTrackingConsent: true,
    consentTimestamp: parseMetaLeadTimestamp(meta.created),
    consentPolicyVersion: '2026-04-privacy-v1',
  };
}

/** Converts a Meta Graph API `field_data` lead object into a normalized MetaLeadImportPayload, or null if phone is invalid. */
export function mapMetaGraphLeadToImportPayload(
  lead: MetaGraphLeadInput,
  defaults?: {
    formId?: string;
    formName?: string;
    campaignId?: string;
    campaignName?: string;
    adsetId?: string;
    adsetName?: string;
    adId?: string;
    adName?: string;
  },
): MetaLeadImportPayload | null {
  const fieldMap: Record<string, string> = {};
  if (Array.isArray(lead.field_data)) {
    for (const entry of lead.field_data) {
      const key = typeof entry?.name === 'string' ? entry.name.trim().toLowerCase() : '';
      const firstVal = Array.isArray(entry?.values)
        ? entry.values.find((v) => typeof v === 'string' && v.trim())
        : undefined;
      if (key && firstVal) {
        fieldMap[key] = firstVal.trim();
      }
    }
  }

  const extracted = extractMetaFormFields(fieldMap);
  const resolvedFormId = lead.form_id?.trim() || defaults?.formId?.trim() || '';
  const resolvedFormName =
    lead.form_name?.trim() ||
    defaults?.formName?.trim() ||
    (resolvedFormId ? `Form ${resolvedFormId}` : 'WebLead&InstantForm_18_4_2026');

  return buildMetaLeadPayload(extracted, {
    created: lead.created_time,
    formId: resolvedFormId,
    formName: resolvedFormName,
    campaignId: lead.campaign_id?.trim() || defaults?.campaignId?.trim() || '',
    campaignName: lead.campaign_name?.trim() || defaults?.campaignName?.trim() || 'META_Leads_BD_China-Mar2027_2026Q1',
    adsetId: lead.adset_id?.trim() || defaults?.adsetId?.trim() || '',
    adsetName: lead.adset_name?.trim() || defaults?.adsetName?.trim() || '',
    adId: lead.ad_id?.trim() || defaults?.adId?.trim() || '',
    adName: lead.ad_name?.trim() || defaults?.adName?.trim() || '',
    platform: lead.platform?.trim() || '',
    leadId: lead.id?.trim() || '',
  });
}

export type PoolEmployee = {
  id: string;
  empId: string;
  name: string;
  team: string;
  role: string;
  activeCount: number;
};

export function selectCounselorFromPool(
  activeEmployees: PoolEmployee[],
  input: { assignedTeam?: string | null; country?: string | null; destinationInterest?: string | null },
): PoolEmployee | null {
  return selectCounselorByFlowConfig(activeEmployees, input, parseLeadFlowConfig({})).chosen;
}
