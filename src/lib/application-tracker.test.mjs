import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('./') && !/\.[a-z]+$/i.test(specifier) && context.parentURL) {
      const candidate = new URL(`${specifier}.ts`, context.parentURL);
      if (fs.existsSync(fileURLToPath(candidate))) {
        return { url: pathToFileURL(fileURLToPath(candidate)).href, shortCircuit: true };
      }
    }
    return nextResolve(specifier, context);
  },
});

const {
  computeDocumentSummary,
  formatFileReference,
  formatTrackerDate,
  sortApplicationRows,
} = await import('./application-tracker.ts');

function makeRow(overrides) {
  return {
    id: 'id-1',
    legacyCrmId: null,
    leadRef: 'APP-001',
    name: 'Student A',
    email: 'a@example.com',
    phone: '+8801700000000',
    country: 'China',
    leadMarket: 'Bangladesh',
    channelType: 'B2C',
    source: 'website',
    referrer: null,
    nationality: 'Bangladeshi',
    passport: null,
    assessIntake: 'September 2026',
    degree: 'Bachelor',
    program: 'Computer Science',
    university: 'Sichuan University',
    gpa: 4.5,
    assessAcademicLevel: 'HSC',
    assessAcademicResults: '4.5',
    assessLanguage: 'English',
    status: 'application_started',
    applicationStage: 'documents',
    embassyStatus: 'Pending',
    embassyDate: null,
    hardcopyStatus: null,
    visaDeadline: null,
    departureDate: null,
    nextFollowup: null,
    driveLink: null,
    serviceFee: 200000,
    paidAmount: 0,
    deposit: 0,
    applicationNotes: null,
    notes: null,
    bloodGroup: null,
    dateOfBirth: null,
    emergencyContact: null,
    medicalNotes: null,
    publicToken: null,
    publicEnabled: false,
    assignedTo: 'Shamoyla',
    assignedEmployeeId: 'emp-1',
    employeeName: 'Shamoyla',
    docsTotal: 10,
    docsRequiredTotal: 10,
    docsReceived: 5,
    docsMissingCount: 5,
    missingDocs: ['Passport', 'Bank Solvency Statement'],
    uniTotal: 1,
    uniAdmitted: 0,
    uniList: 'Sichuan University',
    financeReceivedTotal: 0,
    financeSpentTotal: 0,
    createdAt: '2026-11-01T10:00:00.000Z',
    updatedAt: '2026-11-10T10:00:00.000Z',
    ...overrides,
  };
}

test('sortApplicationRows sorts by name, ref (numeric), stage, docs, intake, created date, and paid amount', () => {
  const rows = [
    makeRow({
      id: '1',
      leadRef: 'APP-100',
      name: 'Zara Khan',
      assessIntake: 'March 2027',
      applicationStage: 'visa_approved',
      docsTotal: 10,
      docsReceived: 9,
      university: 'Zhejiang University',
      employeeName: 'Taj',
      paidAmount: 15000,
      financeReceivedTotal: 200000,
      createdAt: '2026-11-05T10:00:00.000Z',
      updatedAt: '2026-11-20T10:00:00.000Z',
    }),
    makeRow({
      id: '2',
      leadRef: 'APP-9',
      name: 'Arif Hossain',
      assessIntake: 'September 2026',
      applicationStage: 'documents',
      docsTotal: 10,
      docsReceived: 2,
      university: 'Beihang University',
      employeeName: 'Afsana',
      paidAmount: 0,
      financeReceivedTotal: 0,
      createdAt: '2026-11-15T10:00:00.000Z',
      updatedAt: '2026-11-25T10:00:00.000Z',
    }),
    makeRow({
      id: '3',
      leadRef: 'APP-25',
      name: 'Mahmud Hasan',
      assessIntake: null,
      applicationStage: 'admitted',
      docsTotal: 10,
      docsReceived: 6,
      university: null,
      uniList: '',
      employeeName: null,
      assignedTo: null,
      paidAmount: 50000,
      financeReceivedTotal: 15000,
      createdAt: '2026-11-01T10:00:00.000Z',
      updatedAt: '2026-11-12T10:00:00.000Z',
    }),
  ];

  assert.deepEqual(sortApplicationRows(rows, 'name_asc').map((r) => r.id), ['2', '3', '1']);
  assert.deepEqual(sortApplicationRows(rows, 'name_desc').map((r) => r.id), ['1', '3', '2']);
  assert.deepEqual(sortApplicationRows(rows, 'ref_asc').map((r) => r.id), ['2', '3', '1']);
  assert.deepEqual(sortApplicationRows(rows, 'ref_desc').map((r) => r.id), ['1', '3', '2']);
  assert.deepEqual(sortApplicationRows(rows, 'stage_desc').map((r) => r.id), ['1', '3', '2']);
  assert.deepEqual(sortApplicationRows(rows, 'stage_asc').map((r) => r.id), ['2', '3', '1']);
  assert.deepEqual(sortApplicationRows(rows, 'docs_desc').map((r) => r.id), ['1', '3', '2']);
  assert.deepEqual(sortApplicationRows(rows, 'docs_asc').map((r) => r.id), ['2', '3', '1']);
  assert.deepEqual(sortApplicationRows(rows, 'intake_desc').map((r) => r.id), ['1', '2', '3']);
  assert.deepEqual(sortApplicationRows(rows, 'intake_asc').map((r) => r.id), ['2', '1', '3']);
  assert.deepEqual(sortApplicationRows(rows, 'created_desc').map((r) => r.id), ['2', '1', '3']);
  assert.deepEqual(sortApplicationRows(rows, 'created_asc').map((r) => r.id), ['3', '1', '2']);
  assert.deepEqual(sortApplicationRows(rows, 'updated_desc').map((r) => r.id), ['2', '1', '3']);
  assert.deepEqual(sortApplicationRows(rows, 'university_asc').map((r) => r.id), ['2', '1', '3']);
  assert.deepEqual(sortApplicationRows(rows, 'counselor_asc').map((r) => r.id), ['2', '1', '3']);
  assert.deepEqual(sortApplicationRows(rows, 'paid_desc').map((r) => r.id), ['1', '3', '2']);
  assert.deepEqual(sortApplicationRows(rows, 'paid_asc').map((r) => r.id), ['2', '3', '1']);
});

test('computeDocumentSummary, formatTrackerDate, and missing_desc sort work accurately', () => {
  const summary = computeDocumentSummary([
    { docType: 'Passport', status: 'verified' },
    { docType: 'Passport-size Photo', status: 'received' },
    { docType: 'Bank Solvency Statement', status: 'pending' },
    { docType: 'Police Clearance Certificate', status: 'rejected' },
    { docType: 'IELTS Score', status: 'not_required' },
  ]);

  assert.equal(summary.docsTotal, 4);
  assert.equal(summary.docsRequiredTotal, 4);
  assert.equal(summary.docsReceived, 2);
  assert.equal(summary.docsMissingCount, 2);
  assert.deepEqual(summary.missingDocs, [
    'Bank Solvency Statement',
    'Police Clearance Certificate',
  ]);

  assert.equal(formatFileReference({ leadRef: 'LEAD-0446', legacyCrmId: 427 }), 'LEAD-0446');
  assert.equal(formatFileReference({ leadRef: '  APP-0483  ', legacyCrmId: null }), 'APP-0483');
  assert.equal(formatFileReference({ leadRef: null, legacyCrmId: 78 }), 'LEAD-0078');
  assert.equal(formatFileReference({ leadRef: null, legacyCrmId: null }), '—');

  assert.equal(formatTrackerDate('2026-12-15'), '15 Dec 2026');
  assert.equal(formatTrackerDate(''), '—');
  assert.equal(formatTrackerDate(null), '—');

  const rows = [
    makeRow({ id: 'a', docsMissingCount: 1, docsReceived: 9, docsTotal: 10 }),
    makeRow({ id: 'b', docsMissingCount: 5, docsReceived: 5, docsTotal: 10 }),
    makeRow({ id: 'c', docsMissingCount: 0, docsReceived: 10, docsTotal: 10 }),
  ];
  assert.deepEqual(
    sortApplicationRows(rows, 'missing_desc').map((r) => r.id),
    ['b', 'a', 'c'],
  );
});
