/**
 * OAuth 2.1 / 2.0 + PKCE + Dynamic Client Registration (RFC 7591)
 * + Protected Resource Metadata (RFC 9728) + Static Bearer Token support.
 *
 * Designed for Google Gemini (gemini.google.com/agent, Gemini Enterprise, Gemini CLI),
 * Claude, ChatGPT, and other Streamable HTTP MCP clients.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const SCOPES = ['eduexpress:read', 'eduexpress:write', 'email:read', 'email:write'];
const ACCESS_TOKEN_TTL_SEC = 24 * 60 * 60; // 24 hours
const REFRESH_TOKEN_TTL_SEC = 30 * 24 * 60 * 60; // 30 days
const AUTH_CODE_TTL_MS = 5 * 60 * 1000; // 5 minutes

function base64UrlEncode(input) {
  return Buffer.from(input).toString('base64url');
}

function base64UrlDecode(input) {
  return Buffer.from(input, 'base64url').toString('utf8');
}

function safeEqual(a, b) {
  const ba = Buffer.from(String(a || ''));
  const bb = Buffer.from(String(b || ''));
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isAllowedRedirectUri(uri) {
  try {
    const parsed = new URL(uri);
    if (parsed.protocol === 'https:') return true;
    if (
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export class OAuthManager {
  constructor({
    publicBaseUrl,
    signingSecret,
    staticClientId,
    staticClientSecret,
    staticBearerToken,
    dataDir,
    verifyAdmin,
  }) {
    this.baseUrl = String(publicBaseUrl || 'https://mcp.eduexpressint.com').replace(/\/+$/, '');
    this.signingSecret = String(signingSecret || '').trim();
    if (this.signingSecret.length < 16) {
      throw new Error('OAUTH_SIGNING_SECRET must be at least 16 characters.');
    }
    this.staticClientId = String(staticClientId || 'eduexpress-gemini-agent').trim();
    this.staticClientSecret = String(staticClientSecret || '').trim();
    this.staticBearerToken = String(staticBearerToken || '').trim();
    this.dataDir = dataDir || '/data';
    this.clientsFile = path.join(this.dataDir, 'oauth-clients.json');
    this.verifyAdmin = verifyAdmin;

    this.clients = new Map();
    this.authCodes = new Map();
    this.rateLimits = new Map();

    this.loadClients();
  }

  loadClients() {
    try {
      if (fs.existsSync(this.clientsFile)) {
        const parsed = JSON.parse(fs.readFileSync(this.clientsFile, 'utf8'));
        if (parsed && typeof parsed === 'object') {
          for (const [id, rec] of Object.entries(parsed)) {
            this.clients.set(id, rec);
          }
        }
      }
    } catch (err) {
      console.error('[oauth] Could not load persisted clients:', err.message);
    }
  }

  saveClients() {
    try {
      fs.mkdirSync(this.dataDir, { recursive: true });
      const obj = Object.fromEntries(this.clients.entries());
      fs.writeFileSync(this.clientsFile, JSON.stringify(obj, null, 2), { mode: 0o600 });
    } catch (err) {
      console.error('[oauth] Could not persist clients:', err.message);
    }
  }

  checkRateLimit(key, maxAttempts = 15, windowMs = 15 * 60 * 1000) {
    const now = Date.now();
    const rec = this.rateLimits.get(key);
    if (!rec || now > rec.resetAt) {
      this.rateLimits.set(key, { count: 1, resetAt: now + windowMs });
      return true;
    }
    if (rec.count >= maxAttempts) return false;
    rec.count += 1;
    return true;
  }

  getProtectedResourceMetadata() {
    return {
      resource: `${this.baseUrl}/mcp`,
      authorization_servers: [this.baseUrl],
      scopes_supported: SCOPES,
      bearer_methods_supported: ['header'],
    };
  }

  getAuthorizationServerMetadata() {
    return {
      issuer: this.baseUrl,
      authorization_endpoint: `${this.baseUrl}/oauth/authorize`,
      token_endpoint: `${this.baseUrl}/oauth/token`,
      registration_endpoint: `${this.baseUrl}/oauth/register`,
      response_types_supported: ['code'],
      response_modes_supported: ['query'],
      grant_types_supported: ['authorization_code', 'refresh_token'],
      code_challenge_methods_supported: ['S256', 'plain'],
      token_endpoint_auth_methods_supported: ['client_secret_post', 'client_secret_basic', 'none'],
      scopes_supported: SCOPES,
    };
  }

  registerDynamicClient(body) {
    const redirectUris = Array.isArray(body?.redirect_uris)
      ? body.redirect_uris.map((u) => String(u).trim()).filter(isAllowedRedirectUri)
      : [];

    if (redirectUris.length === 0) {
      return { status: 400, json: { error: 'invalid_redirect_uri', error_description: 'At least one valid HTTPS redirect_uri is required.' } };
    }

    const clientId = `dcr_${crypto.randomBytes(12).toString('hex')}`;
    const authMethod = ['none', 'client_secret_post', 'client_secret_basic'].includes(body?.token_endpoint_auth_method)
      ? body.token_endpoint_auth_method
      : 'client_secret_post';
    const clientSecret = authMethod === 'none' ? undefined : crypto.randomBytes(24).toString('hex');

    const record = {
      client_id: clientId,
      ...(clientSecret ? { client_secret: clientSecret, client_secret_expires_at: 0 } : {}),
      client_name: String(body?.client_name || 'MCP Client').slice(0, 120),
      redirect_uris: redirectUris,
      grant_types: Array.isArray(body?.grant_types) && body.grant_types.length > 0
        ? body.grant_types
        : ['authorization_code', 'refresh_token'],
      response_types: Array.isArray(body?.response_types) && body.response_types.length > 0
        ? body.response_types
        : ['code'],
      token_endpoint_auth_method: authMethod,
      ...(typeof body?.scope === 'string' && body.scope.trim() ? { scope: body.scope.trim() } : { scope: SCOPES.join(' ') }),
      client_id_issued_at: Math.floor(Date.now() / 1000),
    };

    this.clients.set(clientId, record);
    this.saveClients();

    return { status: 201, json: record };
  }

  getClient(clientId) {
    if (!clientId) return null;
    if (clientId === this.staticClientId) {
      return {
        client_id: this.staticClientId,
        client_secret: this.staticClientSecret || undefined,
        client_name: 'EduExpress Gemini Agent',
        isStatic: true,
        redirect_uris: [
          'https://oauth-redirect.googleusercontent.com/r/user_bound_custom-mcp-ff3260c5de3e7e902202427c',
          'https://oauth-redirect-sandbox.googleusercontent.com/r/user_bound_custom-mcp-ff3260c5de3e7e902202427c',
          'https://oauth-redirect-test.googleusercontent.com/r/user_bound_custom-mcp-ff3260c5de3e7e902202427c',
          'https://vertexaisearch.cloud.google.com/oauth-redirect',
          'https://gemini.google.com/oauth-redirect',
          'https://gemini.google.com/auth/callback',
          'https://claude.ai/api/mcp/auth_callback',
          'https://chatgpt.com/connector_platform_oauth_redirect',
        ],
        token_endpoint_auth_method: this.staticClientSecret ? 'client_secret_post' : 'none',
      };
    }
    return this.clients.get(clientId) || null;
  }

  isRedirectAllowedForClient(client, redirectUri) {
    if (!isAllowedRedirectUri(redirectUri)) return false;
    if (client.redirect_uris.includes(redirectUri)) return true;
    // Allow official Google / Gemini OAuth callback hosts for pre-registered static client
    if (client.isStatic) {
      try {
        const u = new URL(redirectUri);
        if (
          u.protocol === 'https:' &&
          (u.hostname === 'vertexaisearch.cloud.google.com' ||
            u.hostname === 'gemini.google.com' ||
            u.hostname.endsWith('.google.com') ||
            u.hostname.endsWith('.googleusercontent.com'))
        ) {
          return true;
        }
      } catch {
        return false;
      }
    }
    return false;
  }

  signJwt(payload, expiresInSec) {
    const now = Math.floor(Date.now() / 1000);
    const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const body = base64UrlEncode(
      JSON.stringify({
        ...payload,
        iss: this.baseUrl,
        aud: `${this.baseUrl}/mcp`,
        iat: now,
        exp: now + expiresInSec,
      }),
    );
    const sig = crypto
      .createHmac('sha256', this.signingSecret)
      .update(`${header}.${body}`)
      .digest('base64url');
    return `${header}.${body}.${sig}`;
  }

  verifyJwt(token) {
    const parts = String(token || '').split('.');
    if (parts.length !== 3) return null;
    const [header, body, sig] = parts;
    const expected = crypto
      .createHmac('sha256', this.signingSecret)
      .update(`${header}.${body}`)
      .digest('base64url');
    if (!safeEqual(sig, expected)) return null;

    try {
      const payload = JSON.parse(base64UrlDecode(body));
      const now = Math.floor(Date.now() / 1000);
      if (typeof payload.exp !== 'number' || payload.exp < now) return null;
      if (payload.iss !== this.baseUrl) return null;
      return payload;
    } catch {
      return null;
    }
  }

  authenticateBearer(authHeader) {
    if (!authHeader || typeof authHeader !== 'string') return null;
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (!match) return null;
    const token = match[1].trim();
    if (!token) return null;

    // 1. Static Bearer token (for Gemini CLI / scripts)
    if (this.staticBearerToken && safeEqual(token, this.staticBearerToken)) {
      return {
        type: 'static_bearer',
        email: 'admin@eduexpressint.com',
        scope: SCOPES.join(' '),
      };
    }

    // 2. OAuth access JWT
    const payload = this.verifyJwt(token);
    if (!payload || payload.token_use !== 'access') return null;
    return {
      type: 'oauth',
      userId: payload.sub,
      email: payload.email,
      clientId: payload.client_id,
      scope: payload.scope || SCOPES.join(' '),
    };
  }

  renderAuthorizePage({ params, clientName, errorMessage }) {
    const hiddenInputs = [
      'client_id',
      'redirect_uri',
      'response_type',
      'state',
      'scope',
      'code_challenge',
      'code_challenge_method',
      'resource',
    ]
      .filter((k) => params[k])
      .map((k) => `<input type="hidden" name="${k}" value="${escapeHtml(params[k])}" />`)
      .join('\n');

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Authorize ${escapeHtml(clientName)} — EduExpress International</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #fbfbf8; color: #101f1b; min-height: 100vh; display: grid; place-items: center; padding: 20px; }
    .card { width: 100%; max-width: 420px; background: #fff; border: 1px solid #e4e4dc; border-radius: 14px; padding: 28px; box-shadow: 0 8px 30px rgba(16, 31, 27, 0.06); }
    .brand { font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #0c3733; }
    h1 { margin: 8px 0 6px; font-size: 20px; color: #101f1b; }
    p { margin: 0 0 18px; font-size: 13.5px; line-height: 1.5; color: #48564f; }
    .scopes { background: #f5f6f2; border: 1px solid #e4e4dc; border-radius: 10px; padding: 12px 14px; margin-bottom: 18px; font-size: 12.5px; color: #101f1b; }
    .scopes ul { margin: 6px 0 0; padding-left: 18px; color: #48564f; }
    .scopes li { margin: 3px 0; }
    label { display: block; font-size: 12px; font-weight: 600; color: #48564f; margin-bottom: 5px; }
    input[type="email"], input[type="password"] { width: 100%; padding: 10px 12px; border: 1px solid #d5d7ce; border-radius: 9px; font-size: 14px; margin-bottom: 14px; }
    input:focus { outline: 2px solid #0c3733; border-color: #0c3733; }
    .err { background: #fef2f2; border: 1px solid #fecaca; color: #991b1b; padding: 10px 12px; border-radius: 9px; font-size: 12.5px; font-weight: 600; margin-bottom: 14px; }
    button { width: 100%; background: #0c3733; color: #fff; border: none; border-radius: 10px; padding: 11px 16px; font-size: 14px; font-weight: 700; cursor: pointer; }
    button:hover { background: #0f4a42; }
    .foot { margin-top: 14px; font-size: 11.5px; color: #6b7770; text-align: center; }
  </style>
</head>
<body>
  <main class="card">
    <div class="brand">EduExpress International · Private MCP</div>
    <h1>Connect ${escapeHtml(clientName)}</h1>
    <p>Sign in with your <strong>eduexpressint.com</strong> admin account to authorize access to your website CRM and official mailbox.</p>
    <div class="scopes">
      <strong>Permissions granted:</strong>
      <ul>
        <li>Search &amp; update Application Tracker and Leads (<code>eduexpressint.com</code>)</li>
        <li>Read, search, draft &amp; reply to official email (<code>info@eduexpressint.com</code>)</li>
      </ul>
    </div>
    ${errorMessage ? `<div class="err">${escapeHtml(errorMessage)}</div>` : ''}
    <form method="POST" action="/oauth/authorize">
      ${hiddenInputs}
      <label for="email">Admin Email</label>
      <input id="email" name="email" type="email" required autocomplete="username" placeholder="admin@eduexpressint.com" />
      <label for="password">Admin Password</label>
      <input id="password" name="password" type="password" required autocomplete="current-password" placeholder="••••••••" />
      <button type="submit">Approve &amp; Connect</button>
    </form>
    <div class="foot">Protected OAuth 2.1 + PKCE · Only super_admin &amp; admin accounts permitted</div>
  </main>
</body>
</html>`;
  }

  handleAuthorizeGet(url) {
    const params = Object.fromEntries(url.searchParams.entries());
    const client = this.getClient(params.client_id);
    if (!client) {
      console.log('[oauth] authorize GET rejected: unknown client_id', params.client_id || '(empty)');
      return { status: 400, contentType: 'text/plain', body: 'Unknown OAuth client_id.' };
    }
    if (!params.redirect_uri || !this.isRedirectAllowedForClient(client, params.redirect_uri)) {
      console.log('[oauth] authorize GET rejected: redirect_uri not allowed', params.redirect_uri || '(empty)');
      return { status: 400, contentType: 'text/plain', body: 'Invalid or unregistered redirect_uri.' };
    }
    if (params.response_type && params.response_type !== 'code') {
      return { status: 400, contentType: 'text/plain', body: 'Only response_type=code is supported.' };
    }

    return {
      status: 200,
      contentType: 'text/html; charset=utf-8',
      body: this.renderAuthorizePage({ params, clientName: client.client_name }),
    };
  }

  handleAuthorizePost(formParams, clientIp) {
    if (!this.checkRateLimit(`auth:${clientIp}`, 12, 15 * 60 * 1000)) {
      return { status: 429, contentType: 'text/plain', body: 'Too many login attempts. Please try again in 15 minutes.' };
    }

    const client = this.getClient(formParams.client_id);
    if (!client) {
      return { status: 400, contentType: 'text/plain', body: 'Unknown OAuth client_id.' };
    }
    if (!formParams.redirect_uri || !this.isRedirectAllowedForClient(client, formParams.redirect_uri)) {
      return { status: 400, contentType: 'text/plain', body: 'Invalid or unregistered redirect_uri.' };
    }

    const admin = this.verifyAdmin(formParams.email, formParams.password);
    if (!admin) {
      return {
        status: 401,
        contentType: 'text/html; charset=utf-8',
        body: this.renderAuthorizePage({
          params: formParams,
          clientName: client.client_name,
          errorMessage: 'Invalid admin email/password, or account does not have admin privileges.',
        }),
      };
    }

    const code = crypto.randomBytes(24).toString('base64url');
    this.authCodes.set(code, {
      clientId: client.client_id,
      redirectUri: formParams.redirect_uri,
      codeChallenge: formParams.code_challenge || null,
      codeChallengeMethod: formParams.code_challenge_method || null,
      scope: formParams.scope || SCOPES.join(' '),
      userId: admin.id,
      email: admin.email,
      expiresAt: Date.now() + AUTH_CODE_TTL_MS,
    });

    // Clean expired codes
    const now = Date.now();
    for (const [k, v] of this.authCodes.entries()) {
      if (v.expiresAt < now) this.authCodes.delete(k);
    }

    const redirect = new URL(formParams.redirect_uri);
    redirect.searchParams.set('code', code);
    if (formParams.state) redirect.searchParams.set('state', formParams.state);

    return { status: 302, location: redirect.toString() };
  }

  handleTokenPost(params, authHeader, clientIp) {
    if (!this.checkRateLimit(`token:${clientIp}`, 30, 15 * 60 * 1000)) {
      return { status: 429, json: { error: 'temporarily_unavailable', error_description: 'Rate limit exceeded.' } };
    }

    let clientId = params.client_id || '';
    let clientSecret = params.client_secret || '';
    if (authHeader && /^Basic\s+/i.test(authHeader)) {
      try {
        const decoded = Buffer.from(authHeader.replace(/^Basic\s+/i, '').trim(), 'base64').toString('utf8');
        const idx = decoded.indexOf(':');
        if (idx >= 0) {
          clientId = decodeURIComponent(decoded.slice(0, idx));
          clientSecret = decodeURIComponent(decoded.slice(idx + 1));
        }
      } catch {
        // ignore invalid basic header
      }
    }

    const grantType = params.grant_type;

    if (grantType === 'authorization_code') {
      const code = params.code;
      const record = code ? this.authCodes.get(code) : null;
      if (!record || record.expiresAt < Date.now()) {
        console.log('[oauth] token rejected: invalid/expired code');
        if (code) this.authCodes.delete(code);
        return { status: 400, json: { error: 'invalid_grant', error_description: 'Authorization code is invalid or expired.' } };
      }
      // Single-use code
      this.authCodes.delete(code);

      if (clientId && clientId !== record.clientId) {
        console.log('[oauth] token rejected: client mismatch');
        return { status: 400, json: { error: 'invalid_client', error_description: 'Client mismatch.' } };
      }
      const client = this.getClient(record.clientId);
      if (client?.client_secret) {
        if (!clientSecret || !safeEqual(clientSecret, client.client_secret)) {
          console.log('[oauth] token rejected: invalid client_secret');
          return { status: 401, json: { error: 'invalid_client', error_description: 'Invalid client_secret.' } };
        }
      }
      if (params.redirect_uri && params.redirect_uri !== record.redirectUri) {
        console.log('[oauth] token rejected: redirect_uri mismatch');
        return { status: 400, json: { error: 'invalid_grant', error_description: 'redirect_uri mismatch.' } };
      }

      // PKCE verification if code_challenge was used
      if (record.codeChallenge) {
        const verifier = String(params.code_verifier || '');
        if (!verifier) {
          console.log('[oauth] token rejected: missing PKCE verifier');
          return { status: 400, json: { error: 'invalid_grant', error_description: 'Missing PKCE code_verifier.' } };
        }
        const computed =
          record.codeChallengeMethod === 'plain'
            ? verifier
            : crypto.createHash('sha256').update(verifier).digest('base64url');
        if (!safeEqual(computed, record.codeChallenge)) {
          console.log('[oauth] token rejected: PKCE mismatch');
          return { status: 400, json: { error: 'invalid_grant', error_description: 'Invalid PKCE code_verifier.' } };
        }
      }

      const accessToken = this.signJwt(
        {
          token_use: 'access',
          sub: record.userId,
          email: record.email,
          client_id: record.clientId,
          scope: record.scope,
        },
        ACCESS_TOKEN_TTL_SEC,
      );
      const refreshToken = this.signJwt(
        {
          token_use: 'refresh',
          sub: record.userId,
          email: record.email,
          client_id: record.clientId,
          scope: record.scope,
        },
        REFRESH_TOKEN_TTL_SEC,
      );

      return {
        status: 200,
        json: {
          access_token: accessToken,
          token_type: 'Bearer',
          expires_in: ACCESS_TOKEN_TTL_SEC,
          refresh_token: refreshToken,
          scope: record.scope,
        },
      };
    }

    if (grantType === 'refresh_token') {
      const payload = this.verifyJwt(params.refresh_token);
      if (!payload || payload.token_use !== 'refresh') {
        return { status: 400, json: { error: 'invalid_grant', error_description: 'Invalid or expired refresh_token.' } };
      }
      const client = this.getClient(payload.client_id);
      if (client?.client_secret && (!clientSecret || !safeEqual(clientSecret, client.client_secret))) {
        return { status: 401, json: { error: 'invalid_client', error_description: 'Invalid client_secret.' } };
      }

      const accessToken = this.signJwt(
        {
          token_use: 'access',
          sub: payload.sub,
          email: payload.email,
          client_id: payload.client_id,
          scope: payload.scope,
        },
        ACCESS_TOKEN_TTL_SEC,
      );
      const nextRefresh = this.signJwt(
        {
          token_use: 'refresh',
          sub: payload.sub,
          email: payload.email,
          client_id: payload.client_id,
          scope: payload.scope,
        },
        REFRESH_TOKEN_TTL_SEC,
      );

      return {
        status: 200,
        json: {
          access_token: accessToken,
          token_type: 'Bearer',
          expires_in: ACCESS_TOKEN_TTL_SEC,
          refresh_token: nextRefresh,
          scope: payload.scope,
        },
      };
    }

    return { status: 400, json: { error: 'unsupported_grant_type', error_description: 'Use authorization_code or refresh_token.' } };
  }
}
