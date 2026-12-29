import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import bcrypt from 'bcryptjs';
import { createMcpServer } from './src/server.mjs';

function createTempFixtureDb() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'eduexpress-mcp-test-'));
  const dbPath = path.join(tmpDir, 'test.db');
  const db = new DatabaseSync(dbPath);

  db.exec(`
    CREATE TABLE User (
      id TEXT PRIMARY KEY, name TEXT, email TEXT UNIQUE, password TEXT, role TEXT, tokenVersion INTEGER DEFAULT 1, createdAt INTEGER, updatedAt INTEGER
    );
    CREATE TABLE Employee (
      id TEXT PRIMARY KEY, empId TEXT UNIQUE, name TEXT, role TEXT, email TEXT, active INTEGER DEFAULT 1
    );
    CREATE TABLE Lead (
      id TEXT PRIMARY KEY, name TEXT, email TEXT, phone TEXT, country TEXT, destinationInterest TEXT,
      program TEXT, assessSubject TEXT, assessIntake TEXT, assessAcademicResults TEXT, notes TEXT,
      status TEXT, source TEXT, leadType TEXT, leadMarket TEXT, channelType TEXT, isApplication INTEGER,
      leadRef TEXT, legacyCrmId INTEGER, passport TEXT, nationality TEXT, university TEXT, degree TEXT,
      applicationStage TEXT, embassyStatus TEXT, hardcopyStatus TEXT, visaDeadline TEXT, departureDate TEXT,
      nextFollowup TEXT, referrer TEXT, driveLink TEXT, publicToken TEXT, applicationNotes TEXT,
      assignedEmployeeId TEXT, assignedTo TEXT, consentTimestamp INTEGER, consentPolicyVersion TEXT,
      createdAt INTEGER, updatedAt INTEGER
    );
    CREATE TABLE LeadDocument (
      id TEXT PRIMARY KEY, leadId TEXT, docType TEXT, status TEXT, notes TEXT, fileUrl TEXT, studentUploadedUrl TEXT, createdAt INTEGER
    );
    CREATE TABLE LeadUniversityApp (
      id TEXT PRIMARY KEY, leadId TEXT, university TEXT, program TEXT, status TEXT, applicationId TEXT, notes TEXT, createdAt INTEGER, updatedAt INTEGER
    );
    CREATE TABLE ActivityEvent (
      id TEXT PRIMARY KEY, type TEXT, actorName TEXT, actorUserId TEXT, employeeId TEXT, leadId TEXT, leadName TEXT, fromValue TEXT, toValue TEXT, details TEXT, createdAt INTEGER
    );
    CREATE TABLE University (
      id TEXT PRIMARY KEY, slug TEXT, name TEXT, chineseName TEXT, country TEXT, city TEXT, province TEXT,
      isCscDesignated INTEGER, isMoeMbbsListed INTEGER, intake TEXT, degree TEXT, taught TEXT,
      tuition TEXT, deadlineApplication TEXT, majors TEXT, isActive INTEGER
    );
    CREATE TABLE Content (
      id TEXT PRIMARY KEY, title TEXT, slug TEXT UNIQUE, content TEXT, excerpt TEXT, type TEXT,
      category TEXT, tags TEXT, categories TEXT, featuredImage TEXT, isPublished INTEGER, isFeatured INTEGER,
      metaTitle TEXT, metaDescription TEXT, author TEXT, reviewer TEXT, sourceUrls TEXT,
      lastVerifiedAt INTEGER, nextReviewAt INTEGER, expiresAt INTEGER, deadlineAt INTEGER,
      complianceApprovedAt INTEGER, seoApprovedAt INTEGER, publishedAt INTEGER, archivedAt INTEGER,
      views INTEGER DEFAULT 0, createdAt INTEGER, updatedAt INTEGER
    );
    CREATE TABLE TaskDirective (id TEXT PRIMARY KEY, status TEXT);
  `);

  const hash = bcrypt.hashSync('TestAdminPass#2027', 8);
  const now = Date.now();
  db.prepare('INSERT INTO User (id, name, email, password, role, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
    'u1',
    'Admin',
    'admin@eduexpressint.com',
    hash,
    'super_admin',
    now,
    now,
  );
  db.prepare(
    `INSERT INTO Lead (id, name, email, phone, country, assessIntake, status, source, leadMarket, channelType, isApplication, leadRef, passport, university, degree, program, applicationStage, embassyStatus, createdAt, updatedAt)
     VALUES ('app1', 'AHMED SHAFKAT', 'ahmed@test.com', '+8801700000000', 'China', 'March 2027', 'application_submitted', 'In-House', 'Bangladesh', 'B2C', 1, 'LEAD-0446', 'A18896456', 'NUIST', 'PhD', 'Computer Science', 'submitted', 'Pending', ?, ?)`,
  ).run(now, now);
  db.prepare(
    `INSERT INTO LeadDocument (id, leadId, docType, status, createdAt) VALUES ('d1', 'app1', 'Passport', 'received', ?), ('d2', 'app1', 'Bank Solvency Statement', 'pending', ?)`,
  ).run(now, now);
  db.prepare(
    `INSERT INTO University (id, slug, name, country, city, isCscDesignated, isMoeMbbsListed, intake, degree, taught, tuition, majors, isActive)
     VALUES ('uni1', 'nuist', 'Nanjing University of Information Science & Technology', 'China', 'Nanjing', 1, 0, 'March,September', 'Bachelor,Masters,PhD', 'English', 'CNY 20,000', 'Computer Science,AI', 1)`,
  ).run();
  db.close();

  return { tmpDir, dbPath };
}

test('MCP Streamable HTTP enforces auth, supports OAuth 2.1 + PKCE + DCR, and runs website + email tools', async () => {
  const { tmpDir, dbPath } = createTempFixtureDb();
  const mockMail = {
    isConfigured: () => true,
    listFolders: async () => ({ data: [{ path: 'INBOX', unseen: 2 }] }),
    listMessages: async () => ({ data: [{ uid: 101, subject: 'CSC 2027 Inquiry', from: 'student@example.com' }] }),
    searchMessages: async () => ({ data: [{ uid: 101, subject: 'CSC 2027 Inquiry' }] }),
    readMessage: async ({ uid }) => ({ mailbox: 'info@eduexpressint.com', uid, content: { text: 'Hello EduExpress' } }),
    createDraft: async ({ subject }) => ({ status: 'draft_saved', subject }),
    sendEmail: async ({ to, subject }) => ({ status: 'sent', to, subject }),
    updateFlags: async ({ uid }) => ({ uid, ok: true }),
  };

  let port = 0;
  let serverObj = null;
  try {
    // Bind ephemeral port first to get exact URL
    const tmpServer = createMcpServer({
      publicBaseUrl: 'http://127.0.0.1',
      dbPath,
      dataDir: path.join(tmpDir, 'oauth-data'),
      oauthSigningSecret: 'test-signing-secret-1234567890abcdef',
      oauthClientId: 'eduexpress-gemini-agent',
      oauthClientSecret: 'static-secret-xyz',
      staticBearerToken: 'static-bearer-xyz',
      mailClient: mockMail,
    });
    await new Promise((resolve) => tmpServer.server.listen(0, '127.0.0.1', resolve));
    port = tmpServer.server.address().port;
    tmpServer.oauth.baseUrl = `http://127.0.0.1:${port}`;
    serverObj = tmpServer;

    const base = `http://127.0.0.1:${port}`;

    // 1. Health & Discovery
    const healthRes = await fetch(`${base}/health`);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.status, 'ok');
    assert.equal(health.toolsCount, 18);

    const prmRes = await fetch(`${base}/.well-known/oauth-protected-resource`);
    assert.equal(prmRes.status, 200);
    const prm = await prmRes.json();
    assert.equal(prm.resource, `${base}/mcp`);

    // 2. Unauthenticated /mcp returns 401 + WWW-Authenticate
    const unauth = await fetch(`${base}/mcp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} }),
    });
    assert.equal(unauth.status, 401);
    assert.match(unauth.headers.get('www-authenticate') || '', /resource_metadata=/);

    // 3. Dynamic Client Registration + OAuth 2.1 Authorization Code + PKCE S256
    const dcrRes = await fetch(`${base}/oauth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_name: 'Gemini Test Agent',
        redirect_uris: ['https://vertexaisearch.cloud.google.com/oauth-redirect'],
        token_endpoint_auth_method: 'none',
      }),
    });
    assert.equal(dcrRes.status, 201);
    const dcr = await dcrRes.json();

    const verifier = crypto.randomBytes(32).toString('base64url');
    const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');

    const authPost = await fetch(`${base}/oauth/authorize`, {
      method: 'POST',
      redirect: 'manual',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: dcr.client_id,
        redirect_uri: 'https://vertexaisearch.cloud.google.com/oauth-redirect',
        response_type: 'code',
        state: 'st123',
        code_challenge: challenge,
        code_challenge_method: 'S256',
        email: 'admin@eduexpressint.com',
        password: 'TestAdminPass#2027',
      }),
    });
    assert.equal(authPost.status, 302);
    const loc = new URL(authPost.headers.get('location'));
    assert.equal(loc.searchParams.get('state'), 'st123');
    const code = loc.searchParams.get('code');
    assert.ok(code);

    const tokenRes = await fetch(`${base}/oauth/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        client_id: dcr.client_id,
        redirect_uri: 'https://vertexaisearch.cloud.google.com/oauth-redirect',
        code_verifier: verifier,
      }),
    });
    assert.equal(tokenRes.status, 200);
    const tokens = await tokenRes.json();
    assert.ok(tokens.access_token);
    assert.ok(tokens.refresh_token);

    // 4. Call MCP initialize, tools/list, and tools/call with OAuth access token
    const mcpCall = async (method, params, id = 1, bearer = tokens.access_token) => {
      const r = await fetch(`${base}/mcp`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${bearer}`,
        },
        body: JSON.stringify({ jsonrpc: '2.0', id, method, params }),
      });
      assert.equal(r.status, 200);
      return r.json();
    };

    const init = await mcpCall('initialize', { protocolVersion: '2025-06-18' });
    assert.equal(init.result.protocolVersion, '2025-06-18');

    const list = await mcpCall('tools/list', {}, 2);
    assert.equal(list.result.tools.length, 18);

    const dossier = await mcpCall('tools/call', { name: 'get_application_dossier', arguments: { refOrId: 'LEAD-0446' } }, 3);
    assert.equal(dossier.result.isError, false);
    const dossierData = JSON.parse(dossier.result.content[0].text);
    assert.equal(dossierData.slRefNo, 'LEAD-0446');
    assert.deepEqual(dossierData.documents.missingDocs, ['Bank Solvency Statement']);

    // Update stage & verify permanent SL stays unchanged
    const stageUpdate = await mcpCall(
      'tools/call',
      { name: 'update_application_stage', arguments: { refOrId: 'LEAD-0446', stage: 'admitted' } },
      4,
    );
    const stageData = JSON.parse(stageUpdate.result.content[0].text);
    assert.equal(stageData.slRefNo, 'LEAD-0446');
    assert.equal(stageData.newStage, 'admitted');

    // Call email tool with static Bearer token
    const inbox = await mcpCall('tools/call', { name: 'email_list_messages', arguments: {} }, 5, 'static-bearer-xyz');
    const inboxData = JSON.parse(inbox.result.content[0].text);
    assert.equal(inboxData.data[0].subject, 'CSC 2027 Inquiry');

    // Create, list, and edit website Update (verifies Markdown conversion & XSS stripping)
    const createdUpd = await mcpCall(
      'tools/call',
      {
        name: 'create_update',
        arguments: {
          title: 'NUIST 2027 CSC Scholarship Alert',
          content: '## Key Deadlines\n- Apply before **March 31, 2027**\n<script>alert(1)</script>',
          category: 'scholarships',
          categories: ['Scholarships', 'China'],
          tags: ['NUIST', 'CSC 2027'],
          sourceUrls: ['https://gjy.nuist.edu.cn'],
          deadlineAt: '2027-03-31',
          isPublished: true,
        },
      },
      6,
    );
    assert.equal(createdUpd.result.isError, false);
    const updData = JSON.parse(createdUpd.result.content[0].text);
    assert.equal(updData.slug, 'nuist-2027-csc-scholarship-alert');
    assert.equal(updData.status, 'published');

    const listedUpds = await mcpCall('tools/call', { name: 'list_updates', arguments: { query: 'NUIST', status: 'published' } }, 7);
    const listedData = JSON.parse(listedUpds.result.content[0].text);
    assert.equal(listedData.count, 1);
    assert.equal(listedData.updates[0].slug, 'nuist-2027-csc-scholarship-alert');

    const editedUpd = await mcpCall(
      'tools/call',
      { name: 'edit_update', arguments: { slugOrId: updData.slug, isFeatured: true } },
      8,
    );
    assert.equal(editedUpd.result.isError, false);
    assert.equal(JSON.parse(editedUpd.result.content[0].text).ok, true);

    // Ensure <script> was stripped from stored Content.content
    const rawRow = serverObj.websiteDb.open().prepare('SELECT content FROM Content WHERE slug = ?').get(updData.slug);
    assert.doesNotMatch(rawRow.content, /<script/i);
    assert.match(rawRow.content, /<h3>Key Deadlines<\/h3>/);
    assert.match(rawRow.content, /<strong>March 31, 2027<\/strong>/);
  } finally {
    if (serverObj) {
      await new Promise((resolve) => serverObj.server.close(resolve));
      serverObj.websiteDb.close();
    }
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
