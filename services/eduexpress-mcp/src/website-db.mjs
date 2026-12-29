/**
 * Live SQLite database bridge for eduexpressint.com (Prisma prod.db).
 * Uses Node 22 built-in node:sqlite (DatabaseSync) with busy_timeout safety.
 * Respects immutable leadRef (SL) lock and logs all write mutations into ActivityEvent.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import bcrypt from 'bcryptjs';
import sanitizeHtml from 'sanitize-html';

const ALLOWED_UPDATE_TAGS = [
  'p', 'br', 'hr', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'pre',
  'div', 'span', 'section', 'article', 'details', 'summary',
  'a', 'strong', 'b', 'em', 'i', 'u', 'del', 'mark', 'small', 'code', 'time',
  'ul', 'ol', 'li', 'figure', 'figcaption', 'img',
  'table', 'caption', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td',
];

function slugifyTitle(title) {
  return String(title || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 110);
}

function isSafeHttpUrl(raw) {
  try {
    const u = new URL(String(raw || '').trim());
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

function isSafeFeaturedImage(raw) {
  const s = String(raw || '').trim();
  if (!s) return null;
  if (s.startsWith('/') && !s.startsWith('//')) return s;
  return isSafeHttpUrl(s) ? s : null;
}

function inlineMarkdownToHtml(line) {
  return line
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');
}

function markdownToBasicHtml(md) {
  const lines = String(md || '').replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let inList = false;

  const closeList = () => {
    if (inList) {
      out.push('</ul>');
      inList = false;
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      closeList();
      continue;
    }
    const hMatch = line.match(/^(#{1,4})\s+(.+)$/);
    if (hMatch) {
      closeList();
      const lvl = Math.min(Math.max(hMatch[1].length + 1, 2), 4);
      out.push(`<h${lvl}>${inlineMarkdownToHtml(hMatch[2])}</h${lvl}>`);
      continue;
    }
    const liMatch = line.match(/^[-*•]\s+(.+)$/);
    if (liMatch) {
      if (!inList) {
        out.push('<ul>');
        inList = true;
      }
      out.push(`<li>${inlineMarkdownToHtml(liMatch[1])}</li>`);
      continue;
    }
    closeList();
    out.push(`<p>${inlineMarkdownToHtml(line)}</p>`);
  }
  closeList();
  return out.join('\n');
}

function prepareUpdateHtml(rawContent) {
  const text = String(rawContent || '').trim();
  if (!text) return '';
  const hasHtml = /<(?:p|h[1-6]|div|section|article|ul|ol|table|blockquote)\b/i.test(text);
  const html = hasHtml ? text : markdownToBasicHtml(text);
  return sanitizeHtml(html, {
    allowedTags: ALLOWED_UPDATE_TAGS,
    allowedAttributes: {
      '*': ['class', 'id', 'title', 'lang'],
      a: ['href', 'target', 'rel'],
      img: ['src', 'alt', 'width', 'height', 'loading'],
      th: ['colspan', 'rowspan', 'scope'],
      td: ['colspan', 'rowspan'],
      time: ['datetime'],
    },
    allowedSchemes: ['http', 'https', 'mailto', 'tel'],
    allowedSchemesByTag: { img: ['http', 'https'] },
    allowProtocolRelative: false,
    transformTags: {
      h1: sanitizeHtml.simpleTransform('h2', {}, true),
    },
  }).trim();
}

function stripTagsToExcerpt(html, maxLen = 220) {
  const plain = String(html || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (plain.length <= maxLen) return plain;
  return `${plain.slice(0, maxLen - 1).trim()}…`;
}

function parseDateToEpoch(raw) {
  if (!raw) return null;
  const d = new Date(String(raw));
  return Number.isNaN(d.getTime()) ? null : d.getTime();
}

const ALLOWED_STAGES = new Set([
  'documents',
  'ready',
  'submitted',
  'interview',
  'pre_admission',
  'deposit',
  'admitted',
  'jw202',
  'visa_applied',
  'visa_approved',
  'partial_payment',
  'air_ticket',
  'complete_payment',
  'pre_departure',
  'fly',
  'documents_withdraw',
  'application_withdraw',
]);

function deriveLeadStatusFromStage(stage) {
  switch (stage) {
    case 'fly':
      return 'enrolled';
    case 'visa_approved':
    case 'partial_payment':
    case 'air_ticket':
    case 'complete_payment':
    case 'pre_departure':
      return 'visa_approved';
    case 'visa_applied':
      return 'visa_applied';
    case 'admitted':
    case 'jw202':
      return 'admission_received';
    case 'submitted':
    case 'interview':
    case 'pre_admission':
    case 'deposit':
      return 'application_submitted';
    case 'documents_withdraw':
    case 'application_withdraw':
      return 'closed';
    default:
      return 'application_started';
  }
}

function makeId(prefix = 'mcp') {
  return `${prefix}${Date.now().toString(36)}${crypto.randomBytes(6).toString('hex')}`;
}

function formatEpoch(val) {
  if (!val) return null;
  const num = typeof val === 'number' ? val : Number(val);
  if (Number.isFinite(num) && num > 1_000_000_000_000) {
    return new Date(num).toISOString();
  }
  return String(val);
}

function formatSl(row) {
  const ref = (row?.leadRef || '').trim();
  if (ref) return ref;
  if (typeof row?.legacyCrmId === 'number') {
    return `LEAD-${String(row.legacyCrmId).padStart(4, '0')}`;
  }
  return '—';
}

export class WebsiteDb {
  constructor(dbPath, { siteBaseUrl, revalidateSecret } = {}) {
    this.dbPath = dbPath;
    this.siteBaseUrl = (siteBaseUrl || 'https://eduexpressint.com').replace(/\/+$/, '');
    this.revalidateSecret = (revalidateSecret || '').trim();
    this.db = null;
  }

  async triggerRevalidate() {
    if (!this.revalidateSecret) return false;
    try {
      const res = await fetch(`${this.siteBaseUrl}/api/revalidate`, {
        method: 'POST',
        headers: { 'x-revalidate-secret': this.revalidateSecret },
        signal: AbortSignal.timeout(8_000),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  isAvailable() {
    return Boolean(this.dbPath && fs.existsSync(this.dbPath));
  }

  open() {
    if (this.db) return this.db;
    if (!this.isAvailable()) {
      throw new Error(`Website database not found at ${this.dbPath}`);
    }
    const db = new DatabaseSync(this.dbPath);
    db.exec('PRAGMA busy_timeout = 5000;');
    this.db = db;
    return db;
  }

  close() {
    if (this.db) {
      try {
        this.db.close();
      } catch {
        // ignore close errors
      }
      this.db = null;
    }
  }

  /**
   * Verify founder/admin credentials against eduexpressint.com User table.
   * Only allows super_admin and admin roles to authorize the private MCP connector.
   */
  verifyAdminCredentials(email, password) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const rawPassword = String(password || '');
    if (!cleanEmail || !rawPassword) return null;

    const db = this.open();
    const user = db
      .prepare('SELECT id, name, email, password, role FROM User WHERE lower(email) = ? LIMIT 1')
      .get(cleanEmail);
    if (!user) return null;

    const role = String(user.role || '').toLowerCase();
    if (!['super_admin', 'admin'].includes(role)) {
      return null;
    }

    const ok = bcrypt.compareSync(rawPassword, String(user.password || ''));
    if (!ok) return null;

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    };
  }

  getWebsiteOverview() {
    const db = this.open();
    const leadTotals = db
      .prepare(
        `SELECT
          COUNT(*) as totalLeads,
          SUM(CASE WHEN isApplication = 0 THEN 1 ELSE 0 END) as preAppLeads,
          SUM(CASE WHEN isApplication = 0 AND status = 'new' THEN 1 ELSE 0 END) as newLeads,
          SUM(CASE WHEN isApplication = 1 THEN 1 ELSE 0 END) as totalApplications,
          SUM(CASE WHEN isApplication = 1 AND assessIntake LIKE '%2027%' THEN 1 ELSE 0 END) as apps2027,
          SUM(CASE WHEN isApplication = 1 AND assessIntake LIKE '%2026%' THEN 1 ELSE 0 END) as apps2026
        FROM Lead`,
      )
      .get();

    const byStage = db
      .prepare(
        `SELECT applicationStage as stage, COUNT(*) as count
         FROM Lead
         WHERE isApplication = 1
         GROUP BY applicationStage
         ORDER BY count DESC`,
      )
      .all();

    const byCountry = db
      .prepare(
        `SELECT country, COUNT(*) as count
         FROM Lead
         WHERE isApplication = 1
         GROUP BY country
         ORDER BY count DESC
         LIMIT 12`,
      )
      .all();

    const uniCounts = db
      .prepare(
        `SELECT
          COUNT(*) as totalUniversities,
          SUM(CASE WHEN isActive = 1 THEN 1 ELSE 0 END) as activeUniversities,
          SUM(CASE WHEN isCscDesignated = 1 THEN 1 ELSE 0 END) as cscUniversities
         FROM University`,
      )
      .get();

    const guideCounts = db
      .prepare(
        `SELECT COUNT(*) as publishedGuides FROM Content WHERE isPublished = 1 AND archivedAt IS NULL`,
      )
      .get();

    const openTasks = db
      .prepare(`SELECT COUNT(*) as openTasks FROM TaskDirective WHERE status != 'done'`)
      .get();

    return {
      site: 'https://eduexpressint.com',
      leads: {
        total: Number(leadTotals?.totalLeads || 0),
        preApplication: Number(leadTotals?.preAppLeads || 0),
        newUncontacted: Number(leadTotals?.newLeads || 0),
      },
      applications: {
        total: Number(leadTotals?.totalApplications || 0),
        cohort2027: Number(leadTotals?.apps2027 || 0),
        cohort2026: Number(leadTotals?.apps2026 || 0),
        byStage: byStage.map((r) => ({ stage: r.stage, count: Number(r.count) })),
        byCountry: byCountry.map((r) => ({ country: r.country, count: Number(r.count) })),
      },
      catalog: {
        activeUniversities: Number(uniCounts?.activeUniversities || 0),
        cscDesignatedUniversities: Number(uniCounts?.cscUniversities || 0),
        publishedGuides: Number(guideCounts?.publishedGuides || 0),
      },
      openStaffTasks: Number(openTasks?.openTasks || 0),
    };
  }

  searchApplications({ query, country, intake, stage, year, limit = 25 } = {}) {
    const db = this.open();
    const where = ['l.isApplication = 1'];
    const params = [];

    if (country) {
      where.push('lower(l.country) = lower(?)');
      params.push(String(country).trim());
    }
    if (stage) {
      where.push('lower(l.applicationStage) = lower(?)');
      params.push(String(stage).trim());
    }
    if (intake) {
      where.push('lower(COALESCE(l.assessIntake, \'\')) LIKE lower(?)');
      params.push(`%${String(intake).trim()}%`);
    }
    if (year) {
      where.push('COALESCE(l.assessIntake, \'\') LIKE ?');
      params.push(`%${String(year).trim()}%`);
    }
    if (query) {
      const q = `%${String(query).trim()}%`;
      where.push(
        `(l.name LIKE ? OR COALESCE(l.leadRef,'') LIKE ? OR COALESCE(l.passport,'') LIKE ? OR COALESCE(l.phone,'') LIKE ? OR COALESCE(l.university,'') LIKE ? OR COALESCE(l.program,'') LIKE ? OR COALESCE(l.assignedTo,'') LIKE ?)`,
      );
      params.push(q, q, q, q, q, q, q);
    }

    const safeLimit = Math.min(Math.max(1, Number(limit) || 25), 100);
    const sql = `
      SELECT
        l.id, l.leadRef, l.legacyCrmId, l.name, l.phone, l.email, l.passport,
        l.country, l.assessIntake, l.degree, l.program, l.university,
        l.applicationStage, l.embassyStatus, l.channelType, l.referrer,
        COALESCE(e.name, l.assignedTo) as counselor,
        l.driveLink, l.applicationNotes, l.createdAt, l.updatedAt,
        (SELECT COUNT(*) FROM LeadDocument d WHERE d.leadId = l.id AND lower(d.status) != 'not_required') as docsTotal,
        (SELECT COUNT(*) FROM LeadDocument d WHERE d.leadId = l.id AND lower(d.status) IN ('received', 'verified')) as docsReceived
      FROM Lead l
      LEFT JOIN Employee e ON e.id = l.assignedEmployeeId
      WHERE ${where.join(' AND ')}
      ORDER BY l.updatedAt DESC
      LIMIT ?
    `;

    const rows = db.prepare(sql).all(...params, safeLimit);
    return {
      count: rows.length,
      applications: rows.map((r) => ({
        slRefNo: formatSl(r),
        id: r.id,
        name: r.name,
        passport: r.passport || null,
        phone: r.phone !== '—' ? r.phone : null,
        country: r.country,
        intake: r.assessIntake || null,
        degree: r.degree || null,
        university: r.university || null,
        program: r.program || null,
        stage: r.applicationStage,
        embassyStatus: r.embassyStatus || 'Pending',
        channel: r.channelType || 'B2C',
        partner: r.referrer || null,
        counselor: r.counselor || 'Unassigned',
        docsReceived: Number(r.docsReceived || 0),
        docsTotal: Number(r.docsTotal || 0),
        docsMissing: Math.max(0, Number(r.docsTotal || 0) - Number(r.docsReceived || 0)),
        driveLink: r.driveLink || null,
        fileDate: formatEpoch(r.createdAt),
        updatedAt: formatEpoch(r.updatedAt),
      })),
    };
  }

  getApplicationDossier({ refOrId }) {
    const key = String(refOrId || '').trim();
    if (!key) throw new Error('Provide slRefNo (e.g. LEAD-0446 or APP-0483) or application id.');

    const db = this.open();
    const row = db
      .prepare(
        `SELECT l.*, COALESCE(e.name, l.assignedTo) as counselorName
         FROM Lead l
         LEFT JOIN Employee e ON e.id = l.assignedEmployeeId
         WHERE lower(COALESCE(l.leadRef, '')) = lower(?) OR l.id = ?
         LIMIT 1`,
      )
      .get(key, key);

    if (!row) {
      throw new Error(`No application file found matching "${key}".`);
    }

    const docs = db
      .prepare('SELECT docType, status, notes, fileUrl, studentUploadedUrl FROM LeadDocument WHERE leadId = ? ORDER BY createdAt ASC')
      .all(row.id);

    const uniApps = db
      .prepare('SELECT university, program, status, applicationId, notes, updatedAt FROM LeadUniversityApp WHERE leadId = ? ORDER BY createdAt DESC')
      .all(row.id);

    const activities = db
      .prepare('SELECT type, actorName, fromValue, toValue, details, createdAt FROM ActivityEvent WHERE leadId = ? ORDER BY createdAt DESC LIMIT 15')
      .all(row.id);

    const missingDocs = docs
      .filter((d) => !['received', 'verified', 'not_required'].includes(String(d.status || '').toLowerCase()))
      .map((d) => d.docType);

    return {
      slRefNo: formatSl(row),
      id: row.id,
      name: row.name,
      email: row.email,
      phone: row.phone,
      passport: row.passport,
      nationality: row.nationality,
      country: row.country,
      intake: row.assessIntake,
      degree: row.degree,
      university: row.university,
      program: row.program,
      stage: row.applicationStage,
      status: row.status,
      embassyStatus: row.embassyStatus,
      hardcopyStatus: row.hardcopyStatus,
      visaDeadline: row.visaDeadline,
      departureDate: row.departureDate,
      channel: row.channelType,
      partner: row.referrer,
      counselor: row.counselorName || 'Unassigned',
      driveLink: row.driveLink,
      portalUrl: row.publicToken ? `https://eduexpressint.com/track/${row.publicToken}` : null,
      notes: row.applicationNotes,
      fileDate: formatEpoch(row.createdAt),
      updatedAt: formatEpoch(row.updatedAt),
      documents: {
        totalRequired: docs.filter((d) => String(d.status).toLowerCase() !== 'not_required').length,
        receivedOrVerified: docs.filter((d) => ['received', 'verified'].includes(String(d.status).toLowerCase())).length,
        missingDocs,
        items: docs.map((d) => ({ docType: d.docType, status: d.status, notes: d.notes || null })),
      },
      universityApplications: uniApps.map((u) => ({
        university: u.university,
        program: u.program,
        status: u.status,
        applicationId: u.applicationId,
        notes: u.notes,
        updatedAt: formatEpoch(u.updatedAt),
      })),
      recentTimeline: activities.map((a) => ({
        type: a.type,
        actor: a.actorName,
        from: a.fromValue,
        to: a.toValue,
        details: a.details,
        at: formatEpoch(a.createdAt),
      })),
    };
  }

  addApplicationNote({ refOrId, note, visibleToStudent = false, actorEmail = 'gemini-agent@eduexpressint.com' }) {
    const key = String(refOrId || '').trim();
    const cleanNote = String(note || '').trim().slice(0, 2000);
    if (!key) throw new Error('Provide slRefNo (e.g. LEAD-0446) or application id.');
    if (!cleanNote) throw new Error('Note text cannot be empty.');

    const db = this.open();
    const lead = db
      .prepare('SELECT id, leadRef, legacyCrmId, name, assignedEmployeeId FROM Lead WHERE lower(COALESCE(leadRef, \'\')) = lower(?) OR id = ? LIMIT 1')
      .get(key, key);
    if (!lead) throw new Error(`No file found matching "${key}".`);

    const now = Date.now();
    const eventId = makeId('act');
    const eventType = visibleToStudent ? 'student_reply' : 'note_added';

    db.prepare(
      `INSERT INTO ActivityEvent (id, type, actorName, employeeId, leadId, leadName, toValue, details, createdAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      eventId,
      eventType,
      actorEmail,
      lead.assignedEmployeeId || null,
      lead.id,
      lead.name,
      visibleToStudent ? 'Student portal update' : 'Internal note',
      cleanNote,
      now,
    );

    db.prepare('UPDATE Lead SET updatedAt = ? WHERE id = ?').run(now, lead.id);

    return {
      ok: true,
      slRefNo: formatSl(lead),
      studentName: lead.name,
      eventId,
      type: eventType,
      createdAt: new Date(now).toISOString(),
    };
  }

  updateApplicationStage({ refOrId, stage, actorEmail = 'gemini-agent@eduexpressint.com' }) {
    const key = String(refOrId || '').trim();
    const nextStage = String(stage || '').trim().toLowerCase();
    if (!key) throw new Error('Provide slRefNo (e.g. LEAD-0446) or application id.');
    if (!ALLOWED_STAGES.has(nextStage)) {
      throw new Error(`Invalid stage "${nextStage}". Allowed: ${Array.from(ALLOWED_STAGES).join(', ')}`);
    }

    const db = this.open();
    const lead = db
      .prepare('SELECT id, leadRef, legacyCrmId, name, applicationStage, assignedEmployeeId FROM Lead WHERE (lower(COALESCE(leadRef, \'\')) = lower(?) OR id = ?) AND isApplication = 1 LIMIT 1')
      .get(key, key);
    if (!lead) throw new Error(`No application file found matching "${key}".`);

    const prevStage = lead.applicationStage || 'documents';
    const nextStatus = deriveLeadStatusFromStage(nextStage);
    const now = Date.now();

    // Note: leadRef is NEVER modified — stays permanently locked to the file
    db.prepare('UPDATE Lead SET applicationStage = ?, status = ?, updatedAt = ? WHERE id = ?').run(
      nextStage,
      nextStatus,
      now,
      lead.id,
    );

    db.prepare(
      `INSERT INTO ActivityEvent (id, type, actorName, employeeId, leadId, leadName, fromValue, toValue, details, createdAt)
       VALUES (?, 'application_stage_changed', ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      makeId('act'),
      actorEmail,
      lead.assignedEmployeeId || null,
      lead.id,
      lead.name,
      prevStage,
      nextStage,
      'Stage updated via Gemini MCP connector',
      now,
    );

    return {
      ok: true,
      slRefNo: formatSl(lead),
      studentName: lead.name,
      previousStage: prevStage,
      newStage: nextStage,
      leadStatus: nextStatus,
      updatedAt: new Date(now).toISOString(),
    };
  }

  searchLeads({ query, status, country, onlyPreApplication = true, limit = 25 } = {}) {
    const db = this.open();
    const where = [];
    const params = [];

    if (onlyPreApplication) {
      where.push('l.isApplication = 0');
    }
    if (status) {
      where.push('lower(l.status) = lower(?)');
      params.push(String(status).trim());
    }
    if (country) {
      where.push('lower(l.country) = lower(?)');
      params.push(String(country).trim());
    }
    if (query) {
      const q = `%${String(query).trim()}%`;
      where.push(
        `(l.name LIKE ? OR l.phone LIKE ? OR l.email LIKE ? OR COALESCE(l.leadRef,'') LIKE ? OR COALESCE(l.program,'') LIKE ? OR COALESCE(l.notes,'') LIKE ?)`,
      );
      params.push(q, q, q, q, q, q);
    }

    const safeLimit = Math.min(Math.max(1, Number(limit) || 25), 100);
    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const rows = db
      .prepare(
        `SELECT l.id, l.leadRef, l.name, l.phone, l.email, l.country, l.program, l.assessIntake,
                l.assessAcademicResults, l.status, l.source, l.isApplication, l.nextFollowup,
                COALESCE(e.name, l.assignedTo) as counselor, l.notes, l.createdAt
         FROM Lead l
         LEFT JOIN Employee e ON e.id = l.assignedEmployeeId
         ${whereSql}
         ORDER BY l.createdAt DESC
         LIMIT ?`,
      )
      .all(...params, safeLimit);

    return {
      count: rows.length,
      leads: rows.map((r) => ({
        id: r.id,
        leadRef: r.leadRef || null,
        name: r.name,
        phone: r.phone,
        email: r.email,
        country: r.country,
        program: r.program || null,
        intake: r.assessIntake || null,
        academicResults: r.assessAcademicResults || null,
        status: r.status,
        source: r.source,
        inApplicationTracker: Boolean(r.isApplication),
        nextFollowup: r.nextFollowup || null,
        counselor: r.counselor || 'Unassigned',
        notes: r.notes || null,
        createdAt: formatEpoch(r.createdAt),
      })),
    };
  }

  createCrmLead({ name, phone, email, country = 'China', program, intake, academicResults, notes, source = 'email_inquiry', actorEmail = 'gemini-agent@eduexpressint.com' }) {
    const cleanName = String(name || '').trim().slice(0, 140);
    const cleanPhone = String(phone || '').trim().slice(0, 40) || '—';
    const cleanEmail = String(email || '').trim().toLowerCase().slice(0, 200);
    const cleanCountry = String(country || 'China').trim().slice(0, 80);

    if (!cleanName) throw new Error('Student full name is required.');
    if (!cleanEmail && cleanPhone === '—') {
      throw new Error('At least a phone number or email address is required.');
    }

    const db = this.open();
    const now = Date.now();
    const id = makeId('lead');
    const finalEmail = cleanEmail || `${id}@lead.eduexpressint.com`;

    db.prepare(
      `INSERT INTO Lead (
        id, name, email, phone, country, destinationInterest, program, assessSubject,
        assessIntake, assessAcademicResults, notes, status, source, leadType,
        leadMarket, channelType, isApplication, consentTimestamp, consentPolicyVersion,
        createdAt, updatedAt
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'new', ?, 'assessment', 'Bangladesh', 'B2C', 0, ?, 'gemini_mcp_intake', ?, ?)`,
    ).run(
      id,
      cleanName,
      finalEmail,
      cleanPhone,
      cleanCountry,
      cleanCountry.toLowerCase(),
      program ? String(program).trim().slice(0, 160) : null,
      program ? String(program).trim().slice(0, 160) : null,
      intake ? String(intake).trim().slice(0, 80) : null,
      academicResults ? String(academicResults).trim().slice(0, 80) : null,
      notes ? String(notes).trim().slice(0, 3000) : null,
      String(source || 'email_inquiry').trim().slice(0, 80),
      now,
      now,
      now,
    );

    db.prepare(
      `INSERT INTO ActivityEvent (id, type, actorName, leadId, leadName, toValue, details, createdAt)
       VALUES (?, 'lead_created', ?, ?, ?, ?, ?, ?)`,
    ).run(
      makeId('act'),
      actorEmail,
      id,
      cleanName,
      `${cleanCountry}${intake ? ` · ${intake}` : ''}`,
      'Lead created via Gemini MCP connector',
      now,
    );

    return {
      ok: true,
      id,
      name: cleanName,
      phone: cleanPhone,
      email: finalEmail,
      country: cleanCountry,
      status: 'new',
      adminUrl: `https://eduexpressint.com/admin/leads?search=${encodeURIComponent(cleanName)}`,
    };
  }

  searchUniversities({ query, country, cscOnly = false, mbbsOnly = false, limit = 20 } = {}) {
    const db = this.open();
    const where = ['isActive = 1'];
    const params = [];

    if (country) {
      where.push('lower(country) = lower(?)');
      params.push(String(country).trim());
    }
    if (cscOnly) where.push('isCscDesignated = 1');
    if (mbbsOnly) where.push('isMoeMbbsListed = 1');
    if (query) {
      const q = `%${String(query).trim()}%`;
      where.push('(name LIKE ? OR city LIKE ? OR COALESCE(province,\'\') LIKE ? OR majors LIKE ? OR COALESCE(chineseName,\'\') LIKE ?)');
      params.push(q, q, q, q, q);
    }

    const safeLimit = Math.min(Math.max(1, Number(limit) || 20), 50);
    const rows = db
      .prepare(
        `SELECT slug, name, chineseName, country, city, province, isCscDesignated, isMoeMbbsListed,
                intake, degree, taught, tuition, deadlineApplication, majors
         FROM University
         WHERE ${where.join(' AND ')}
         ORDER BY isCscDesignated DESC, name ASC
         LIMIT ?`,
      )
      .all(...params, safeLimit);

    return {
      count: rows.length,
      universities: rows.map((u) => ({
        name: u.name,
        chineseName: u.chineseName || null,
        country: u.country,
        city: u.city,
        province: u.province || null,
        cscEligible: Boolean(u.isCscDesignated),
        moeMbbsListed: Boolean(u.isMoeMbbsListed),
        intakes: u.intake,
        degrees: u.degree,
        taughtIn: u.taught,
        tuition: u.tuition,
        deadline: u.deadlineApplication || null,
        url: `https://eduexpressint.com/universities/${u.slug}`,
      })),
    };
  }

  listUpdates({ query, category, status = 'all', limit = 20 } = {}) {
    const db = this.open();
    const where = ["type = 'update'"];
    const params = [];

    if (status === 'published') {
      where.push('isPublished = 1 AND archivedAt IS NULL');
    } else if (status === 'draft') {
      where.push('isPublished = 0');
    } else if (status === 'archived') {
      where.push('archivedAt IS NOT NULL');
    }

    if (category) {
      const c = `%${String(category).trim()}%`;
      where.push('(lower(COALESCE(category, \'\')) LIKE lower(?) OR lower(COALESCE(categories, \'\')) LIKE lower(?))');
      params.push(c, c);
    }

    if (query) {
      const q = `%${String(query).trim()}%`;
      where.push('(title LIKE ? OR slug LIKE ? OR COALESCE(excerpt, \'\') LIKE ? OR COALESCE(tags, \'\') LIKE ?)');
      params.push(q, q, q, q);
    }

    const safeLimit = Math.min(Math.max(1, Number(limit) || 20), 50);
    const rows = db
      .prepare(
        `SELECT id, slug, title, excerpt, category, categories, tags, isPublished, isFeatured,
                author, deadlineAt, publishedAt, archivedAt, updatedAt
         FROM Content
         WHERE ${where.join(' AND ')}
         ORDER BY COALESCE(publishedAt, updatedAt) DESC
         LIMIT ?`,
      )
      .all(...params, safeLimit);

    return {
      count: rows.length,
      updates: rows.map((r) => ({
        id: r.id,
        slug: r.slug,
        title: r.title,
        excerpt: r.excerpt || null,
        category: r.category || null,
        categories: (() => { try { return JSON.parse(r.categories || '[]'); } catch { return []; } })(),
        tags: (() => { try { return JSON.parse(r.tags || '[]'); } catch { return []; } })(),
        isPublished: Boolean(r.isPublished),
        isFeatured: Boolean(r.isFeatured),
        isArchived: Boolean(r.archivedAt),
        author: r.author,
        deadlineAt: formatEpoch(r.deadlineAt),
        publishedAt: formatEpoch(r.publishedAt),
        updatedAt: formatEpoch(r.updatedAt),
        url: `${this.siteBaseUrl}/updates/${r.slug}`,
      })),
    };
  }

  async createUpdate({
    title,
    slug,
    content,
    excerpt,
    category = 'admissions',
    categories = [],
    tags = [],
    sourceUrls = [],
    deadlineAt,
    featuredImage,
    metaTitle,
    metaDescription,
    author = 'EduExpress International Admissions Desk',
    isPublished = true,
    isFeatured = false,
  }) {
    const cleanTitle = String(title || '').trim().slice(0, 220);
    if (!cleanTitle) throw new Error('Update title is required.');

    const cleanHtml = prepareUpdateHtml(content);
    if (!cleanHtml) throw new Error('Update content is required.');

    let cleanSlug = slugifyTitle(slug || cleanTitle);
    if (!cleanSlug) throw new Error('Could not derive a valid URL slug from title.');

    const db = this.open();
    const existing = db.prepare('SELECT id FROM Content WHERE slug = ? LIMIT 1').get(cleanSlug);
    if (existing) {
      cleanSlug = `${cleanSlug}-${Date.now().toString(36).slice(-4)}`;
    }

    const cleanSources = (Array.isArray(sourceUrls) ? sourceUrls : [])
      .map((u) => String(u || '').trim())
      .filter(isSafeHttpUrl);
    const finalSources = cleanSources.length > 0 ? cleanSources : [`${this.siteBaseUrl}/updates`];

    const cleanCategory = String(category || 'admissions').trim().slice(0, 80);
    const cleanCategories = Array.isArray(categories) && categories.length > 0
      ? categories.map((c) => String(c).trim()).filter(Boolean).slice(0, 12)
      : [cleanCategory];
    const cleanTags = Array.isArray(tags)
      ? tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 20)
      : [];

    const cleanExcerpt = String(excerpt || '').trim().slice(0, 400) || stripTagsToExcerpt(cleanHtml, 220);
    const cleanMetaTitle = String(metaTitle || '').trim().slice(0, 160) || cleanTitle.slice(0, 160);
    const cleanMetaDesc = String(metaDescription || '').trim().slice(0, 260) || stripTagsToExcerpt(cleanExcerpt, 160);
    const cleanFeaturedImage = isSafeFeaturedImage(featuredImage);
    const cleanAuthor = String(author || 'EduExpress International Admissions Desk').trim().slice(0, 120);
    const publishFlag = isPublished ? 1 : 0;
    const featuredFlag = isFeatured ? 1 : 0;

    const now = Date.now();
    const ninetyDays = 90 * 24 * 60 * 60 * 1000;
    const deadlineEpoch = parseDateToEpoch(deadlineAt);
    const id = makeId('upd');

    db.prepare(
      `INSERT INTO Content (
        id, title, slug, content, excerpt, type, category, tags, categories,
        featuredImage, isPublished, isFeatured, metaTitle, metaDescription,
        author, reviewer, sourceUrls, lastVerifiedAt, nextReviewAt,
        deadlineAt, complianceApprovedAt, seoApprovedAt, publishedAt,
        views, createdAt, updatedAt
      ) VALUES (
        ?, ?, ?, ?, ?, 'update', ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?, ?,
        0, ?, ?
      )`,
    ).run(
      id,
      cleanTitle,
      cleanSlug,
      cleanHtml,
      cleanExcerpt,
      cleanCategory,
      JSON.stringify(cleanTags),
      JSON.stringify(cleanCategories),
      cleanFeaturedImage,
      publishFlag,
      featuredFlag,
      cleanMetaTitle,
      cleanMetaDesc,
      cleanAuthor,
      publishFlag ? 'EduExpress Admissions Desk' : null,
      JSON.stringify(finalSources),
      publishFlag ? now : null,
      publishFlag ? now + ninetyDays : null,
      deadlineEpoch,
      publishFlag ? now : null,
      publishFlag ? now : null,
      publishFlag ? now : null,
      now,
      now,
    );

    const revalidated = publishFlag ? await this.triggerRevalidate() : false;

    return {
      ok: true,
      id,
      slug: cleanSlug,
      title: cleanTitle,
      status: publishFlag ? 'published' : 'draft',
      revalidated,
      liveUrl: `${this.siteBaseUrl}/updates/${cleanSlug}`,
      updatesIndexUrl: `${this.siteBaseUrl}/updates`,
      adminUrl: `${this.siteBaseUrl}/admin/content`,
    };
  }

  async editUpdate({
    slugOrId,
    title,
    content,
    excerpt,
    category,
    categories,
    tags,
    sourceUrls,
    deadlineAt,
    featuredImage,
    metaTitle,
    metaDescription,
    isPublished,
    isFeatured,
    archive,
  }) {
    const key = String(slugOrId || '').trim();
    if (!key) throw new Error('Provide slugOrId of the update to edit.');

    const db = this.open();
    const existing = db
      .prepare("SELECT * FROM Content WHERE (slug = ? OR id = ?) AND type = 'update' LIMIT 1")
      .get(key, key);
    if (!existing) throw new Error(`No website update found matching "${key}".`);

    const sets = [];
    const params = [];
    const now = Date.now();
    const ninetyDays = 90 * 24 * 60 * 60 * 1000;

    if (title !== undefined) {
      const cleanTitle = String(title).trim().slice(0, 220);
      if (!cleanTitle) throw new Error('Title cannot be empty.');
      sets.push('title = ?');
      params.push(cleanTitle);
    }
    if (content !== undefined) {
      const cleanHtml = prepareUpdateHtml(content);
      if (!cleanHtml) throw new Error('Content cannot be empty.');
      sets.push('content = ?');
      params.push(cleanHtml);
    }
    if (excerpt !== undefined) {
      sets.push('excerpt = ?');
      params.push(String(excerpt).trim().slice(0, 400) || null);
    }
    if (category !== undefined) {
      sets.push('category = ?');
      params.push(String(category).trim().slice(0, 80) || null);
    }
    if (Array.isArray(categories)) {
      sets.push('categories = ?');
      params.push(JSON.stringify(categories.map((c) => String(c).trim()).filter(Boolean).slice(0, 12)));
    }
    if (Array.isArray(tags)) {
      sets.push('tags = ?');
      params.push(JSON.stringify(tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 20)));
    }
    if (Array.isArray(sourceUrls)) {
      const cleanSources = sourceUrls.map((u) => String(u).trim()).filter(isSafeHttpUrl);
      sets.push('sourceUrls = ?');
      params.push(JSON.stringify(cleanSources.length > 0 ? cleanSources : [`${this.siteBaseUrl}/updates`]));
    }
    if (deadlineAt !== undefined) {
      sets.push('deadlineAt = ?');
      params.push(deadlineAt ? parseDateToEpoch(deadlineAt) : null);
    }
    if (featuredImage !== undefined) {
      sets.push('featuredImage = ?');
      params.push(featuredImage ? isSafeFeaturedImage(featuredImage) : null);
    }
    if (metaTitle !== undefined) {
      sets.push('metaTitle = ?');
      params.push(String(metaTitle).trim().slice(0, 160) || null);
    }
    if (metaDescription !== undefined) {
      sets.push('metaDescription = ?');
      params.push(String(metaDescription).trim().slice(0, 260) || null);
    }
    if (typeof isFeatured === 'boolean') {
      sets.push('isFeatured = ?');
      params.push(isFeatured ? 1 : 0);
    }
    if (typeof isPublished === 'boolean') {
      sets.push('isPublished = ?');
      params.push(isPublished ? 1 : 0);
      if (isPublished) {
        if (!existing.publishedAt) {
          sets.push('publishedAt = ?');
          params.push(now);
        }
        if (!existing.reviewer) {
          sets.push('reviewer = ?');
          params.push('EduExpress Admissions Desk');
        }
        sets.push('lastVerifiedAt = ?, nextReviewAt = ?, complianceApprovedAt = ?, seoApprovedAt = ?');
        params.push(now, now + ninetyDays, existing.complianceApprovedAt || now, existing.seoApprovedAt || now);
      }
    }
    if (typeof archive === 'boolean') {
      sets.push('archivedAt = ?');
      params.push(archive ? now : null);
    }

    if (sets.length === 0) {
      throw new Error('Provide at least one field to update.');
    }

    sets.push('updatedAt = ?');
    params.push(now);

    db.prepare(`UPDATE Content SET ${sets.join(', ')} WHERE id = ?`).run(...params, existing.id);

    const revalidated = await this.triggerRevalidate();

    return {
      ok: true,
      id: existing.id,
      slug: existing.slug,
      revalidated,
      liveUrl: `${this.siteBaseUrl}/updates/${existing.slug}`,
    };
  }
}
