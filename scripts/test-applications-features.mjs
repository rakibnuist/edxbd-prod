import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { register } from 'node:module';

register(new URL('./lib/typescript-source-resolver.mjs', import.meta.url));

const {
  APPLICATION_TRACKER_STAGES,
  ALLOWED_TRACKER_STAGE_KEYS,
  TRACKER_UNI_STATUSES,
  composeIntakeTerm,
  deriveLeadStatusFromStage,
  extractIntakeSession,
  extractIntakeYear,
  getDocsTemplateForDestination,
  getDocsTemplateForProgram,
  normalizeDegreeCategory,
  getIntakeSortValue,
  getStageBucket,
  getStageDef,
  normalizeTrackerStage,
  validateApplicationPatchPayload,
  validateSafeDriveOrLink,
} = await import('../src/lib/application-tracker.ts');

const { resolvePortalMilestoneStep } = await import('../src/lib/student-portal.ts');
const {
  buildCounselorApplicationWhere,
  buildCounselorVisibleLeadWhere,
  canAccessApplicationScope,
  canAccessLeadScope,
  isB2BRecord,
} = await import('../src/lib/counselor-scope.ts');

test('Application Tracker defines all 17 stages, 11 university statuses, and accurate stage buckets', () => {
  assert.equal(APPLICATION_TRACKER_STAGES.length, 17);
  assert.equal(TRACKER_UNI_STATUSES.length, 11);
  assert.ok(ALLOWED_TRACKER_STAGE_KEYS.has('pre_admission'));
  assert.ok(ALLOWED_TRACKER_STAGE_KEYS.has('air_ticket'));
  assert.ok(ALLOWED_TRACKER_STAGE_KEYS.has('application_withdraw'));

  assert.equal(normalizeTrackerStage('enrolled'), 'fly');
  assert.equal(normalizeTrackerStage('visa'), 'visa_approved');
  assert.equal(normalizeTrackerStage('review'), 'submitted');
  assert.equal(normalizeTrackerStage(''), 'documents');
  assert.equal(normalizeTrackerStage('unknown_stage_xyz'), 'documents');

  assert.equal(getStageBucket('documents'), 'docs');
  assert.equal(getStageBucket('ready'), 'docs');
  assert.equal(getStageBucket('submitted'), 'submitted');
  assert.equal(getStageBucket('deposit'), 'submitted');
  assert.equal(getStageBucket('admitted'), 'admitted');
  assert.equal(getStageBucket('jw202'), 'admitted');
  assert.equal(getStageBucket('visa_applied'), 'visa');
  assert.equal(getStageBucket('visa_approved'), 'visa');
  assert.equal(getStageBucket('air_ticket'), 'flight');
  assert.equal(getStageBucket('fly'), 'flight');
  assert.equal(getStageBucket('application_withdraw'), 'withdrawn');
  assert.equal(getStageDef('air_ticket').shortLabel, 'Air Ticket');
});

test('getIntakeSortValue, extractIntakeYear, extractIntakeSession, and composeIntakeTerm work accurately', () => {
  assert.ok(getIntakeSortValue('September 2027') > getIntakeSortValue('March 2027'));
  assert.ok(getIntakeSortValue('March 2027') > getIntakeSortValue('September 2026'));
  assert.ok(getIntakeSortValue('September 2026') > getIntakeSortValue('March 2026'));
  assert.ok(getIntakeSortValue('Fall 2026') > getIntakeSortValue('Spring 2026'));
  assert.equal(getIntakeSortValue(''), 0);
  assert.equal(getIntakeSortValue(null), 0);

  assert.equal(extractIntakeYear('March 2027'), '2027');
  assert.equal(extractIntakeYear('September 2026'), '2026');
  assert.equal(extractIntakeYear('January 2027'), '2027');
  assert.equal(extractIntakeYear(null), 'Unscheduled');

  assert.equal(extractIntakeSession('March 2027'), 'March');
  assert.equal(extractIntakeSession('Spring 2027'), 'March');
  assert.equal(extractIntakeSession('September 2026'), 'September');
  assert.equal(extractIntakeSession('January 2027'), 'January');
  assert.equal(extractIntakeSession(null), 'Other');

  assert.equal(composeIntakeTerm('March', '2027'), 'March 2027');
  assert.equal(composeIntakeTerm('September', '2026'), 'September 2026');
});

test('deriveLeadStatusFromStage and resolvePortalMilestoneStep handle all granular stages', () => {
  assert.equal(deriveLeadStatusFromStage('fly'), 'enrolled');
  assert.equal(deriveLeadStatusFromStage('air_ticket'), 'visa_approved');
  assert.equal(deriveLeadStatusFromStage('visa_applied'), 'visa_applied');
  assert.equal(deriveLeadStatusFromStage('admitted'), 'admission_received');
  assert.equal(deriveLeadStatusFromStage('submitted'), 'application_submitted');
  assert.equal(deriveLeadStatusFromStage('application_withdraw'), 'closed');
  assert.equal(deriveLeadStatusFromStage('documents'), 'application_started');

  assert.equal(resolvePortalMilestoneStep('documents'), 1);
  assert.equal(resolvePortalMilestoneStep('submitted'), 1);
  assert.equal(resolvePortalMilestoneStep('interview'), 2);
  assert.equal(resolvePortalMilestoneStep('pre_admission'), 3);
  assert.equal(resolvePortalMilestoneStep('admitted'), 3);
  assert.equal(resolvePortalMilestoneStep('jw202'), 4);
  assert.equal(resolvePortalMilestoneStep('visa_approved'), 5);
  assert.equal(resolvePortalMilestoneStep('air_ticket'), 5);
  assert.equal(resolvePortalMilestoneStep('fly'), 6);
});

test('getDocsTemplateForProgram and getDocsTemplateForDestination return program- and destination-specific checklists', () => {
  // China PhD
  const phd = getDocsTemplateForProgram('China', 'PhD', 'Computer Science');
  assert.equal(phd.length, 14);
  assert.ok(phd.includes("Master's Degree Certificate"));
  assert.ok(phd.includes('Academic Publications / Papers'));

  // China Masters
  const masters = getDocsTemplateForProgram('China', 'Masters', 'Finance');
  assert.equal(masters.length, 12);
  assert.ok(masters.includes("Bachelor's Degree Certificate"));

  // China MBBS
  const mbbs = getDocsTemplateForProgram('China', 'Bachelor', 'MBBS (Clinical Medicine)');
  assert.equal(mbbs.length, 13);
  assert.ok(mbbs.includes('HSC Certificate (Pre-Medical Science)'));

  // China Bachelor
  const bsc = getDocsTemplateForProgram('China', 'Bachelor', 'Mechanical');
  assert.equal(bsc.length, 13);
  assert.ok(bsc.includes('HSC Certificate'));

  // China Language
  const lang = getDocsTemplateForProgram('China', 'Language', 'Chinese Language');
  assert.equal(lang.length, 9);
  assert.ok(lang.includes('Highest Academic Certificate'));

  // Normalization check: L+Bachelor maps to Bachelor, not standalone language
  assert.equal(normalizeDegreeCategory('L+Bachelor', 'Business Administration'), 'Bachelor');

  // Malaysia
  assert.equal(getDocsTemplateForDestination('Malaysia').length, 7);
  assert.equal(getDocsTemplateForProgram('Malaysia', 'PhD').length, 9);
  assert.equal(getDocsTemplateForProgram('Malaysia', 'Masters').length, 9);

  // Europe
  assert.equal(getDocsTemplateForProgram('Hungary', 'Masters').length, 10);
  assert.equal(getDocsTemplateForProgram('Finland', 'Masters').length, 10);
});

test('validateApplicationPatchPayload enforces safe dates, amounts, stages, and URLs', () => {
  const ok = validateApplicationPatchPayload({
    name: '  MD Saiful Haque  ',
    applicationStage: 'air_ticket',
    embassyStatus: 'Done',
    visaDeadline: '2026-08-15',
    deposit: 25000,
    gpa: 4.75,
    driveLink: 'https://drive.google.com/drive/folders/abc123',
    channelType: 'b2b',
    leadMarket: 'Bangladesh',
  });
  assert.equal(ok.error, undefined);
  assert.equal(ok.data?.name, 'MD Saiful Haque');
  assert.equal(ok.data?.applicationStage, 'air_ticket');
  assert.equal(ok.data?.channelType, 'B2B');
  assert.equal(ok.data?.deposit, 25000);
  assert.equal(ok.data?.gpa, 4.75);

  // Legacy folder label without protocol is permitted, dangerous schemes are blocked
  assert.equal(validateSafeDriveOrLink('MD SAIFUL HAQUE'), 'MD SAIFUL HAQUE');
  const badUrl = validateApplicationPatchPayload({ driveLink: 'javascript:alert(1)' });
  assert.ok(badUrl.error);

  const badStage = validateApplicationPatchPayload({ applicationStage: 'hacked_stage' });
  assert.ok(badStage.error);

  const badDate = validateApplicationPatchPayload({ visaDeadline: '15/08/2026' });
  assert.ok(badDate.error);

  const badDeposit = validateApplicationPatchPayload({ deposit: -500 });
  assert.ok(badDeposit.error);
});

test('Counselor Application Tracker isolation strictly allows own B2C students and blocks B2B, unassigned, China, and other users', () => {
  const empAfsana = {
    id: 'emp_afsana',
    empId: 'E-04',
    name: 'Afsana Meme',
    team: 'china',
    email: 'afsana@eduexpressint.com',
  };
  const empMukta = {
    id: 'emp_mukta',
    empId: 'E-07',
    name: 'Mukta Rahaman',
    team: 'all',
    email: 'mukta@eduexpressint.com',
  };

  const counselorAfsana = { role: 'counselor', employee: empAfsana };
  const unlinkedCounselor = { role: 'counselor', employee: null };
  const opsAdmin = { role: 'operations_admin', employee: null };
  const superAdmin = { role: 'super_admin', employee: null };

  // B2B detection
  assert.equal(isB2BRecord({ channelType: 'B2B', source: 'In-House' }), true);
  assert.equal(isB2BRecord({ channelType: 'B2C', source: 'B2B' }), true);
  assert.equal(isB2BRecord({ channelType: 'B2C', source: 'Agent' }), true);
  assert.equal(isB2BRecord({ channelType: 'B2C', source: 'b2b_agent' }), true);
  assert.equal(isB2BRecord({ channelType: 'B2C', source: 'partner_referral' }), true);
  assert.equal(isB2BRecord({ channelType: 'B2C', source: 'office_walkin' }), false);
  assert.equal(isB2BRecord({ channelType: 'B2C', source: 'meta_ads' }), false);

  // Own assigned B2C application -> ALLOWED
  assert.equal(
    canAccessApplicationScope(counselorAfsana, {
      isApplication: true,
      leadMarket: 'Bangladesh',
      channelType: 'B2C',
      source: 'In-House',
      assignedEmployeeId: empAfsana.id,
      assignedTo: empAfsana.name,
    }),
    true,
  );
  // Legacy own assigned by name only -> ALLOWED
  assert.equal(
    canAccessApplicationScope(counselorAfsana, {
      isApplication: true,
      leadMarket: 'Bangladesh',
      channelType: 'B2C',
      source: 'office_walkin',
      assignedEmployeeId: null,
      assignedTo: 'afsana meme',
    }),
    true,
  );

  // Unassigned B2C application -> DENIED for counselor
  assert.equal(
    canAccessApplicationScope(counselorAfsana, {
      isApplication: true,
      leadMarket: 'Bangladesh',
      channelType: 'B2C',
      source: 'Meta',
      assignedEmployeeId: null,
      assignedTo: null,
    }),
    false,
  );
  // Another counselor's application -> DENIED
  assert.equal(
    canAccessApplicationScope(counselorAfsana, {
      isApplication: true,
      leadMarket: 'Bangladesh',
      channelType: 'B2C',
      source: 'In-House',
      assignedEmployeeId: empMukta.id,
      assignedTo: empMukta.name,
    }),
    false,
  );
  // B2B partner application (unassigned) -> DENIED
  assert.equal(
    canAccessApplicationScope(counselorAfsana, {
      isApplication: true,
      leadMarket: 'Bangladesh',
      channelType: 'B2B',
      source: 'B2B',
      assignedEmployeeId: null,
      assignedTo: null,
    }),
    false,
  );
  // B2B partner application even if assigned to counselor -> DENIED
  assert.equal(
    canAccessApplicationScope(counselorAfsana, {
      isApplication: true,
      leadMarket: 'Bangladesh',
      channelType: 'B2B',
      source: 'Agent',
      assignedEmployeeId: empAfsana.id,
      assignedTo: empAfsana.name,
    }),
    false,
  );
  // China market application -> DENIED
  assert.equal(
    canAccessApplicationScope(counselorAfsana, {
      isApplication: true,
      leadMarket: 'China',
      channelType: 'B2C',
      source: 'In-House',
      assignedEmployeeId: empAfsana.id,
      assignedTo: empAfsana.name,
    }),
    false,
  );
  // Unlinked counselor -> DENIED everything
  assert.equal(
    canAccessApplicationScope(unlinkedCounselor, {
      isApplication: true,
      leadMarket: 'Bangladesh',
      channelType: 'B2C',
      source: 'In-House',
      assignedEmployeeId: null,
      assignedTo: null,
    }),
    false,
  );

  // Lead-level access helper also strictly blocks unassigned/B2B applications (prevents /api/admin/leads/[id] bypass)
  assert.equal(
    canAccessLeadScope(counselorAfsana, {
      isApplication: true,
      leadMarket: 'Bangladesh',
      channelType: 'B2C',
      source: 'In-House',
      assignedEmployeeId: null,
      assignedTo: null,
    }),
    false,
  );
  assert.equal(
    canAccessLeadScope(counselorAfsana, {
      isApplication: false,
      leadMarket: 'Bangladesh',
      channelType: 'B2B',
      source: 'b2b_agent',
      assignedEmployeeId: null,
      assignedTo: null,
    }),
    false,
  );
  // Pre-application unassigned B2C lead remains claimable in Leads queue
  assert.equal(
    canAccessLeadScope(counselorAfsana, {
      isApplication: false,
      leadMarket: 'Bangladesh',
      channelType: 'B2C',
      source: 'website_organic',
      assignedEmployeeId: null,
      assignedTo: null,
    }),
    true,
  );

  // Admin roles retain full operational access across B2B, unassigned, and all counselors
  for (const adminActor of [opsAdmin, superAdmin]) {
    assert.equal(
      canAccessApplicationScope(adminActor, {
        isApplication: true,
        leadMarket: 'China',
        channelType: 'B2B',
        source: 'B2B',
        assignedEmployeeId: null,
        assignedTo: null,
      }),
      true,
    );
  }

  // Prisma WHERE builders: unlinked counselor matches nothing; linked counselor excludes unassigned & B2B
  const unlinkedWhere = buildCounselorApplicationWhere(null);
  assert.equal(unlinkedWhere.id, '__counselor_unlinked_no_access__');
  const linkedWhereJson = JSON.stringify(buildCounselorApplicationWhere(empAfsana));
  assert.match(linkedWhereJson, /"assignedEmployeeId":"emp_afsana"/);
  assert.match(linkedWhereJson, /"channelType":"B2B"/);
  assert.doesNotMatch(linkedWhereJson, /"assignedTo":null/);
  const visibleWhereJson = JSON.stringify(buildCounselorVisibleLeadWhere(empAfsana));
  assert.match(visibleWhereJson, /"isApplication":true/);
  assert.match(visibleWhereJson, /"isApplication":false/);
});

test('Application Tracker API routes & UI enforce strict counselor isolation, B2B/China blocks, safe URLs, and admin navigation', () => {
  const listRoute = fs.readFileSync('src/app/api/admin/applications/route.ts', 'utf8');
  assert.match(listRoute, /verifyLiveAdminUser/);
  assert.match(listRoute, /verifyLiveStaffUser/);
  assert.match(listRoute, /buildCounselorApplicationWhere/);
  assert.match(listRoute, /canAccessApplicationScope/);
  assert.match(listRoute, /isB2BRecord/);
  assert.match(listRoute, /leadMarket:\s*\{\s*not:\s*'China'\s*\}/);
  assert.match(listRoute, /readLimitedJson/);
  assert.match(listRoute, /no-store, private/);

  const detailRoute = fs.readFileSync('src/app/api/admin/applications/[id]/route.ts', 'utf8');
  assert.match(detailRoute, /verifyLiveAdminUser/);
  assert.match(detailRoute, /verifyLiveStaffUser/);
  assert.match(detailRoute, /canAccessApplicationScope/);
  assert.match(detailRoute, /isB2BRecord/);
  assert.match(detailRoute, /lead\.leadMarket === 'China'/);
  assert.match(detailRoute, /readLimitedJson/);
  assert.match(detailRoute, /locked to this student file and cannot be changed/);

  const trackerUi = fs.readFileSync('src/components/admin/ApplicationTrackerClient.tsx', 'utf8');
  assert.match(trackerUi, /formatFileReference/);
  assert.match(trackerUi, /SL \(Ref No\.\)/);
  assert.doesNotMatch(trackerUi, /const serialNo = pageStartIndex/);

  const bulkRoute = fs.readFileSync('src/app/api/admin/applications/bulk/route.ts', 'utf8');
  assert.match(bulkRoute, /verifyLiveAdminUser/);
  assert.doesNotMatch(bulkRoute, /verifyLiveStaffUser/);
  assert.match(bulkRoute, /readLimitedJson/);

  const portalRoute = fs.readFileSync('src/app/api/admin/leads/[id]/portal/route.ts', 'utf8');
  assert.match(portalRoute, /export async function DELETE/);
  assert.match(portalRoute, /lead\.leadMarket === 'China'/);
  assert.match(portalRoute, /isB2BRecord/);
  assert.match(portalRoute, /isApplication:\s*true/);

  const employeesRoute = fs.readFileSync('src/app/api/admin/employees/route.ts', 'utf8');
  assert.match(employeesRoute, /id:\s*selfEmp\.id/);

  const layoutSrc = fs.readFileSync('src/app/admin/AdminLayoutClient.tsx', 'utf8');
  assert.match(layoutSrc, /href:\s*'\/admin\/applications'/);
  assert.match(layoutSrc, /COUNSELOR_ALLOWED_PREFIXES[\s\S]*'\/admin\/applications'/);

  for (const uiPath of [
    'src/components/admin/ApplicationTrackerClient.tsx',
    'src/components/admin/ApplicationDetailDrawer.tsx',
  ]) {
    const src = fs.readFileSync(uiPath, 'utf8');
    assert.match(src, /toSafeExternalUrl/, `${uiPath} must sanitize external URLs`);
  }
});
