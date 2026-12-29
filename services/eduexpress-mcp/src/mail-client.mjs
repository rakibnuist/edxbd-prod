/**
 * Hostinger Mail API v1 client scoped to info@eduexpressint.com.
 * Uses Bearer token auth (no mailbox password required).
 */

const DEFAULT_API_BASE = 'https://api.mail.hostinger.com';

export class HostingerMailClient {
  constructor({ apiBase, token, mailboxId, officialEmail, displayName, allowSend }) {
    this.apiBase = (apiBase || DEFAULT_API_BASE).replace(/\/+$/, '');
    this.token = (token || '').trim();
    this.mailboxId = (mailboxId || '').trim();
    this.officialEmail = (officialEmail || 'info@eduexpressint.com').trim();
    this.displayName = (displayName || 'EduExpress International').trim();
    this.allowSend = allowSend !== false;
  }

  isConfigured() {
    return Boolean(this.token && this.mailboxId);
  }

  async request(method, path, { query, body } = {}) {
    if (!this.isConfigured()) {
      throw new Error('Official email connector is not configured (missing Hostinger Mail API token or mailbox ID).');
    }
    const url = new URL(`${this.apiBase}${path}`);
    if (query) {
      for (const [k, v] of Object.entries(query)) {
        if (v !== undefined && v !== null && v !== '') {
          url.searchParams.set(k, String(v));
        }
      }
    }

    const res = await fetch(url, {
      method,
      headers: {
        Authorization: `Bearer ${this.token}`,
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(20_000),
    });

    const contentType = res.headers.get('content-type') || '';
    const text = await res.text();
    let parsed = null;
    if (text && contentType.includes('application/json')) {
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = { raw: text };
      }
    }

    if (!res.ok) {
      const errMsg =
        parsed?.message ||
        parsed?.error ||
        (typeof text === 'string' && text.slice(0, 300)) ||
        `Hostinger Mail API returned HTTP ${res.status}`;
      throw new Error(`Mail API error (${res.status}): ${errMsg}`);
    }

    return parsed ?? { text };
  }

  mailboxPath(subPath) {
    return `/api/v1/mailboxes/${encodeURIComponent(this.mailboxId)}${subPath}`;
  }

  async getAccountInfo() {
    return this.request('GET', '/api/v1/me');
  }

  async listFolders({ page = 1, perPage = 50 } = {}) {
    return this.request('GET', this.mailboxPath('/folders'), {
      query: { page, perPage: Math.min(Math.max(1, perPage), 100) },
    });
  }

  async listMessages({ folder = 'INBOX', page = 1, perPage = 20, sort = '-uid' } = {}) {
    const safeFolder = encodeURIComponent(folder || 'INBOX');
    return this.request('GET', this.mailboxPath(`/folders/${safeFolder}/messages`), {
      query: {
        page: Math.max(1, Number(page) || 1),
        perPage: Math.min(Math.max(1, Number(perPage) || 20), 50),
        sort: ['-uid', 'uid', '-date', 'date', '-size', 'size'].includes(sort) ? sort : '-uid',
      },
    });
  }

  async searchMessages({
    folder = 'INBOX',
    text,
    from,
    to,
    cc,
    subject,
    body,
    since,
    before,
    flags,
    page = 1,
    perPage = 20,
    sort = '-uid',
  } = {}) {
    const safeFolder = encodeURIComponent(folder || 'INBOX');
    const criteria = {};
    if (text) criteria.text = String(text).slice(0, 1024);
    if (from) criteria.from = String(from).slice(0, 320);
    if (to) criteria.to = String(to).slice(0, 320);
    if (cc) criteria.cc = String(cc).slice(0, 320);
    if (subject) criteria.subject = String(subject).slice(0, 1024);
    if (body) criteria.body = String(body).slice(0, 1024);
    if (since) criteria.since = String(since).slice(0, 10);
    if (before) criteria.before = String(before).slice(0, 10);
    if (Array.isArray(flags) && flags.length > 0) {
      criteria.flags = flags.map((f) => String(f).trim()).filter(Boolean).slice(0, 10);
    }

    return this.request('POST', this.mailboxPath(`/folders/${safeFolder}/messages/search`), {
      query: {
        page: Math.max(1, Number(page) || 1),
        perPage: Math.min(Math.max(1, Number(perPage) || 20), 50),
        sort: ['-uid', 'uid', '-date', 'date', '-size', 'size'].includes(sort) ? sort : '-uid',
      },
      body: criteria,
    });
  }

  async readMessage({ folder = 'INBOX', uid }) {
    const numUid = Number.parseInt(String(uid), 10);
    if (!Number.isFinite(numUid) || numUid < 1) {
      throw new Error('A valid positive integer message UID is required.');
    }
    const safeFolder = encodeURIComponent(folder || 'INBOX');
    const [meta, content] = await Promise.all([
      this.request('GET', this.mailboxPath(`/folders/${safeFolder}/messages/${numUid}`)),
      this.request('GET', this.mailboxPath(`/folders/${safeFolder}/messages/${numUid}/text`)).catch(() => null),
    ]);
    return {
      mailbox: this.officialEmail,
      folder,
      uid: numUid,
      message: meta,
      content,
    };
  }

  async createDraft({ to, cc, bcc, subject, text, html, displayName }) {
    const payload = {
      displayName: (displayName || this.displayName).slice(0, 255),
    };
    if (Array.isArray(to) && to.length > 0) payload.to = to.map((v) => String(v).trim()).filter(Boolean);
    if (Array.isArray(cc) && cc.length > 0) payload.cc = cc.map((v) => String(v).trim()).filter(Boolean);
    if (Array.isArray(bcc) && bcc.length > 0) payload.bcc = bcc.map((v) => String(v).trim()).filter(Boolean);
    if (subject !== undefined) payload.subject = String(subject).slice(0, 998);
    if (text !== undefined) payload.text = String(text);
    if (html !== undefined) payload.html = String(html);

    const created = await this.request('POST', this.mailboxPath('/drafts'), { body: payload });
    return {
      mailbox: this.officialEmail,
      status: 'draft_saved',
      draft: created,
    };
  }

  async sendEmail({ to, cc, bcc, subject, text, html, displayName, replyToUid, replyToFolder }) {
    if (!this.allowSend) {
      throw new Error('Direct email sending is disabled (ALLOW_EMAIL_SEND=false). Use email_create_draft instead.');
    }
    const cleanTo = Array.isArray(to) ? to.map((v) => String(v).trim()).filter(Boolean) : [];
    const cleanCc = Array.isArray(cc) ? cc.map((v) => String(v).trim()).filter(Boolean) : [];
    const cleanBcc = Array.isArray(bcc) ? bcc.map((v) => String(v).trim()).filter(Boolean) : [];
    if (cleanTo.length === 0 && cleanCc.length === 0 && cleanBcc.length === 0) {
      throw new Error('At least one recipient (to, cc, or bcc) is required to send an email.');
    }
    if (!subject || !String(subject).trim()) {
      throw new Error('Email subject is required.');
    }
    if (!text && !html) {
      throw new Error('Email text or html body is required.');
    }

    const payload = {
      displayName: (displayName || this.displayName).slice(0, 255),
      ...(cleanTo.length > 0 ? { to: cleanTo } : {}),
      ...(cleanCc.length > 0 ? { cc: cleanCc } : {}),
      ...(cleanBcc.length > 0 ? { bcc: cleanBcc } : {}),
      subject: String(subject).trim().slice(0, 998),
      ...(text ? { text: String(text) } : {}),
      ...(html ? { html: String(html) } : {}),
    };

    if (replyToUid) {
      const uid = Number.parseInt(String(replyToUid), 10);
      if (Number.isFinite(uid) && uid >= 1) {
        payload.inReplyTo = {
          uid,
          folder: String(replyToFolder || 'INBOX'),
        };
      }
    }

    const sent = await this.request('POST', this.mailboxPath('/send'), { body: payload });
    return {
      mailbox: this.officialEmail,
      status: 'sent',
      to: cleanTo,
      subject: payload.subject,
      result: sent,
    };
  }

  async updateFlags({ folder = 'INBOX', uid, addFlags, removeFlags }) {
    const numUid = Number.parseInt(String(uid), 10);
    if (!Number.isFinite(numUid) || numUid < 1) {
      throw new Error('A valid positive integer message UID is required.');
    }
    const payload = {};
    if (Array.isArray(addFlags) && addFlags.length > 0) {
      payload.addFlags = addFlags.map((f) => String(f).trim()).filter(Boolean);
    }
    if (Array.isArray(removeFlags) && removeFlags.length > 0) {
      payload.removeFlags = removeFlags.map((f) => String(f).trim()).filter(Boolean);
    }
    if (!payload.addFlags && !payload.removeFlags) {
      throw new Error('Provide addFlags and/or removeFlags (e.g. ["\\\\Seen"], ["\\\\Flagged"]).');
    }

    const safeFolder = encodeURIComponent(folder || 'INBOX');
    const updated = await this.request('PATCH', this.mailboxPath(`/folders/${safeFolder}/messages/${numUid}`), {
      body: payload,
    });
    return { mailbox: this.officialEmail, folder, uid: numUid, result: updated };
  }
}
