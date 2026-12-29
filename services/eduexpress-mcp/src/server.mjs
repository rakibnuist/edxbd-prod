/**
 * EduExpress International — Private Streamable HTTP MCP Server
 * Bridges Google Gemini Agent (gemini.google.com/agent) to:
 *   1) eduexpressint.com live CRM, Application Tracker & University Catalog
 *   2) info@eduexpressint.com official mailbox via Hostinger Mail API
 */

import http from 'node:http';
import { HostingerMailClient } from './mail-client.mjs';
import { OAuthManager } from './oauth.mjs';
import { buildToolRegistry } from './tools.mjs';
import { WebsiteDb } from './website-db.mjs';

const SUPPORTED_PROTOCOL_VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'];
const MAX_BODY_BYTES = 1024 * 1024; // 1 MiB

function readRawBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(new Error('Request body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function getClientIp(req) {
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    return xff.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

function applyCommonHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type, Accept, MCP-Protocol-Version, Mcp-Session-Id');
  res.setHeader('Access-Control-Expose-Headers', 'MCP-Protocol-Version, WWW-Authenticate');
}

function sendJson(res, status, data, extraHeaders = {}) {
  applyCommonHeaders(res);
  for (const [k, v] of Object.entries(extraHeaders)) {
    res.setHeader(k, v);
  }
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

export function createMcpServer(config) {
  const websiteDb =
    config.websiteDb ||
    new WebsiteDb(config.dbPath, {
      siteBaseUrl: config.siteBaseUrl,
      revalidateSecret: config.revalidateSecret,
    });
  const mailClient =
    config.mailClient ||
    new HostingerMailClient({
      apiBase: config.mailApiBase,
      token: config.mailApiToken,
      mailboxId: config.mailboxId,
      officialEmail: config.officialEmail,
      displayName: config.officialDisplayName,
      allowSend: config.allowEmailSend,
    });

  const oauth = new OAuthManager({
    publicBaseUrl: config.publicBaseUrl,
    signingSecret: config.oauthSigningSecret,
    staticClientId: config.oauthClientId,
    staticClientSecret: config.oauthClientSecret,
    staticBearerToken: config.staticBearerToken,
    dataDir: config.dataDir,
    verifyAdmin: (email, password) => websiteDb.verifyAdminCredentials(email, password),
  });

  const registry = buildToolRegistry({ websiteDb, mailClient });

  async function handleJsonRpcMessage(msg, auth) {
    if (!msg || typeof msg !== 'object' || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') {
      return {
        jsonrpc: '2.0',
        id: msg?.id ?? null,
        error: { code: -32600, message: 'Invalid JSON-RPC 2.0 request.' },
      };
    }

    const isNotification = !('id' in msg) || msg.id === undefined;
    const { id, method, params } = msg;

    if (method === 'notifications/initialized' || method === 'notifications/cancelled') {
      return null;
    }

    if (method === 'initialize') {
      const requestedVersion = typeof params?.protocolVersion === 'string' ? params.protocolVersion : '';
      const protocolVersion = SUPPORTED_PROTOCOL_VERSIONS.includes(requestedVersion)
        ? requestedVersion
        : SUPPORTED_PROTOCOL_VERSIONS[0];

      return {
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion,
          capabilities: {
            tools: { listChanged: false },
            resources: { subscribe: false, listChanged: false },
          },
          serverInfo: {
            name: 'eduexpress-mcp',
            version: '1.0.0',
            title: 'EduExpress Website & Official Email',
          },
          instructions:
            'EduExpress International private connector for eduexpressint.com CRM/Application Tracker and info@eduexpressint.com official email. Always preserve permanent SL / Ref No. values, prefer email_create_draft over email_send unless explicitly asked to send, and follow EduExpress fee transparency rules (no visa guarantees; academic higher-education only).',
        },
      };
    }

    if (method === 'ping') {
      return isNotification ? null : { jsonrpc: '2.0', id, result: {} };
    }

    if (method === 'tools/list') {
      return {
        jsonrpc: '2.0',
        id,
        result: { tools: registry.listTools() },
      };
    }

    if (method === 'tools/call') {
      const toolName = typeof params?.name === 'string' ? params.name : '';
      const toolArgs = params?.arguments && typeof params.arguments === 'object' ? params.arguments : {};
      const result = await registry.callTool(toolName, toolArgs, auth);
      return {
        jsonrpc: '2.0',
        id,
        result,
      };
    }

    if (method === 'resources/list') {
      return {
        jsonrpc: '2.0',
        id,
        result: { resources: registry.listResources() },
      };
    }

    if (method === 'resources/read') {
      const uri = typeof params?.uri === 'string' ? params.uri : '';
      try {
        const result = await registry.readResource(uri);
        return { jsonrpc: '2.0', id, result };
      } catch (err) {
        return {
          jsonrpc: '2.0',
          id,
          error: { code: -32002, message: err instanceof Error ? err.message : 'Resource not found.' },
        };
      }
    }

    if (isNotification) return null;

    return {
      jsonrpc: '2.0',
      id,
      error: { code: -32601, message: `Method not found: ${method}` },
    };
  }

  const server = http.createServer(async (req, res) => {
    const reqStart = Date.now();
    const origWriteHead = res.writeHead.bind(res);
    let loggedStatus = 0;
    res.writeHead = (statusCode, ...rest) => {
      loggedStatus = statusCode;
      return origWriteHead(statusCode, ...rest);
    };
    res.on('finish', () => {
      try {
        const u = new URL(req.url || '/', oauth.baseUrl);
        if (u.pathname !== '/health') {
          const safeQueryKeys = Array.from(u.searchParams.keys()).join(',');
          console.log(
            `[mcp] ${req.method} ${u.pathname}${safeQueryKeys ? `?keys=${safeQueryKeys}` : ''} -> ${loggedStatus || res.statusCode} (${Date.now() - reqStart}ms)`,
          );
        }
      } catch {
        // ignore logging error
      }
    });

    try {
      const url = new URL(req.url || '/', oauth.baseUrl);
      const pathname = url.pathname.replace(/\/+$/, '') || '/';
      const method = (req.method || 'GET').toUpperCase();

      if (method === 'OPTIONS') {
        applyCommonHeaders(res);
        res.writeHead(204);
        res.end();
        return;
      }

      // 1. Health check
      if (pathname === '/health' && method === 'GET') {
        sendJson(res, 200, {
          status: 'ok',
          service: 'eduexpress-mcp',
          websiteDb: websiteDb.isAvailable(),
          officialEmailConfigured: mailClient.isConfigured(),
          toolsCount: registry.listTools().length,
        });
        return;
      }

      // 2. Landing / Info page (no secrets exposed)
      if (pathname === '/' && method === 'GET') {
        sendJson(res, 200, {
          service: 'EduExpress International Private MCP Bridge',
          mcpEndpoint: `${oauth.baseUrl}/mcp`,
          transport: 'streamable-http',
          authentication: ['oauth2.1-pkce', 'bearer'],
          discovery: {
            protectedResource: `${oauth.baseUrl}/.well-known/oauth-protected-resource`,
            authorizationServer: `${oauth.baseUrl}/.well-known/oauth-authorization-server`,
          },
        });
        return;
      }

      // 3. OAuth Discovery Metadata (RFC 9728 & RFC 8414)
      if (
        (pathname === '/.well-known/oauth-protected-resource' ||
          pathname === '/.well-known/oauth-protected-resource/mcp') &&
        method === 'GET'
      ) {
        sendJson(res, 200, oauth.getProtectedResourceMetadata());
        return;
      }

      if (
        (pathname === '/.well-known/oauth-authorization-server' ||
          pathname === '/.well-known/openid-configuration') &&
        method === 'GET'
      ) {
        sendJson(res, 200, oauth.getAuthorizationServerMetadata());
        return;
      }

      // 4. OAuth Dynamic Client Registration (RFC 7591)
      if (pathname === '/oauth/register' && method === 'POST') {
        const raw = await readRawBody(req);
        let parsed = {};
        try {
          parsed = raw ? JSON.parse(raw) : {};
        } catch {
          sendJson(res, 400, { error: 'invalid_client_metadata', error_description: 'Invalid JSON body.' });
          return;
        }
        const out = oauth.registerDynamicClient(parsed);
        sendJson(res, out.status, out.json);
        return;
      }

      // 5. OAuth Authorization Endpoint (GET form / POST login & consent)
      if (pathname === '/oauth/authorize' && method === 'GET') {
        const out = oauth.handleAuthorizeGet(url);
        applyCommonHeaders(res);
        res.writeHead(out.status, { 'Content-Type': out.contentType });
        res.end(out.body);
        return;
      }

      if (pathname === '/oauth/authorize' && method === 'POST') {
        const raw = await readRawBody(req);
        const contentType = req.headers['content-type'] || '';
        const formParams = contentType.includes('application/json')
          ? JSON.parse(raw || '{}')
          : Object.fromEntries(new URLSearchParams(raw).entries());

        const out = oauth.handleAuthorizePost(formParams, getClientIp(req));
        applyCommonHeaders(res);
        if (out.status === 302 && out.location) {
          res.writeHead(302, { Location: out.location });
          res.end();
        } else {
          res.writeHead(out.status, { 'Content-Type': out.contentType || 'text/plain' });
          res.end(out.body || '');
        }
        return;
      }

      // 6. OAuth Token Endpoint
      if (pathname === '/oauth/token' && method === 'POST') {
        const raw = await readRawBody(req);
        const contentType = req.headers['content-type'] || '';
        let params = {};
        try {
          params = contentType.includes('application/json')
            ? JSON.parse(raw || '{}')
            : Object.fromEntries(new URLSearchParams(raw).entries());
        } catch {
          sendJson(res, 400, { error: 'invalid_request', error_description: 'Malformed token request body.' });
          return;
        }
        const out = oauth.handleTokenPost(params, req.headers.authorization, getClientIp(req));
        sendJson(res, out.status, out.json);
        return;
      }

      // 7. Streamable HTTP MCP Endpoint (/mcp)
      if (pathname === '/mcp') {
        const auth = oauth.authenticateBearer(req.headers.authorization);
        if (!auth) {
          sendJson(
            res,
            401,
            {
              error: 'unauthorized',
              message: 'Valid OAuth 2.0 or Bearer token required to access EduExpress MCP.',
            },
            {
              'WWW-Authenticate': `Bearer realm="eduexpress-mcp", resource_metadata="${oauth.baseUrl}/.well-known/oauth-protected-resource"`,
            },
          );
          return;
        }

        if (method === 'DELETE') {
          applyCommonHeaders(res);
          res.writeHead(200);
          res.end();
          return;
        }

        if (method === 'GET') {
          applyCommonHeaders(res);
          res.setHeader('Allow', 'POST, DELETE, OPTIONS');
          res.writeHead(405, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Method Not Allowed. Use POST /mcp with JSON-RPC 2.0.' }));
          return;
        }

        if (method !== 'POST') {
          sendJson(res, 405, { error: 'Method Not Allowed' });
          return;
        }

        const raw = await readRawBody(req);
        let parsed;
        try {
          parsed = JSON.parse(raw);
        } catch {
          sendJson(res, 400, {
            jsonrpc: '2.0',
            id: null,
            error: { code: -32700, message: 'Parse error: invalid JSON.' },
          });
          return;
        }

        const reqProto = req.headers['mcp-protocol-version'];
        const protoHeader =
          typeof reqProto === 'string' && SUPPORTED_PROTOCOL_VERSIONS.includes(reqProto)
            ? reqProto
            : SUPPORTED_PROTOCOL_VERSIONS[0];

        if (Array.isArray(parsed)) {
          const responses = [];
          for (const item of parsed) {
            const out = await handleJsonRpcMessage(item, auth);
            if (out) responses.push(out);
          }
          if (responses.length === 0) {
            applyCommonHeaders(res);
            res.setHeader('MCP-Protocol-Version', protoHeader);
            res.writeHead(202);
            res.end();
            return;
          }
          sendJson(res, 200, responses, { 'MCP-Protocol-Version': protoHeader });
          return;
        }

        const out = await handleJsonRpcMessage(parsed, auth);
        if (!out) {
          applyCommonHeaders(res);
          res.setHeader('MCP-Protocol-Version', protoHeader);
          res.writeHead(202);
          res.end();
          return;
        }
        sendJson(res, 200, out, { 'MCP-Protocol-Version': protoHeader });
        return;
      }

      sendJson(res, 404, { error: 'Not Found' });
    } catch (err) {
      console.error('[eduexpress-mcp] unhandled error:', err);
      sendJson(res, 500, { error: 'Internal Server Error' });
    }
  });

  return { server, websiteDb, mailClient, oauth };
}

// Start server when run directly
const isMain = import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  const port = Number.parseInt(process.env.PORT || '3100', 10);
  const { server, websiteDb } = createMcpServer({
    publicBaseUrl: process.env.PUBLIC_BASE_URL || 'https://mcp.eduexpressint.com',
    siteBaseUrl: process.env.SITE_BASE_URL || 'https://eduexpressint.com',
    revalidateSecret: process.env.REVALIDATE_SECRET || '',
    dbPath: process.env.EDXBD_DB_PATH || '/edxbd-data/prod.db',
    dataDir: process.env.DATA_DIR || '/data',
    oauthSigningSecret: process.env.OAUTH_SIGNING_SECRET,
    oauthClientId: process.env.OAUTH_CLIENT_ID || 'eduexpress-gemini-agent',
    oauthClientSecret: process.env.OAUTH_CLIENT_SECRET || '',
    staticBearerToken: process.env.MCP_BEARER_TOKEN || '',
    mailApiBase: process.env.HOSTINGER_MAIL_API_BASE || 'https://api.mail.hostinger.com',
    mailApiToken: process.env.HOSTINGER_MAIL_API_TOKEN || '',
    mailboxId: process.env.HOSTINGER_MAILBOX_ID || '',
    officialEmail: process.env.OFFICIAL_EMAIL || 'info@eduexpressint.com',
    officialDisplayName: process.env.OFFICIAL_DISPLAY_NAME || 'EduExpress International',
    allowEmailSend: process.env.ALLOW_EMAIL_SEND !== 'false',
  });

  server.listen(port, '0.0.0.0', () => {
    console.log(`[eduexpress-mcp] Listening on http://0.0.0.0:${port} (public: ${process.env.PUBLIC_BASE_URL || 'https://mcp.eduexpressint.com'})`);
  });

  const shutdown = () => {
    server.close(() => {
      websiteDb.close();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
