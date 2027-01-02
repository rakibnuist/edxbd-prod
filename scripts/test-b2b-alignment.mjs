import test from 'node:test';
import assert from 'node:assert/strict';

import {
  alignmentStateMeta,
  computePortalAlignmentState,
  countryToIsoPrefix,
  isB2BTrackerRow,
  isDemoAgencyRecord,
  isGenericTrackerAgentName,
  mapCrmStatusToAgencyStatus,
  mapCrmStatusToPortalAppStatus,
  mapPortalStatusToCrmStatus,
  matchesTrackerReferrerToPartner,
  normalizeAgentEmail,
  normalizeAgentNameKey,
  parseTargetCountriesList,
  resolveUnifiedPartnerStatus,
} from '../src/lib/b2b-alignment-shared.ts';

test('email and name normalization handles whitespace, case, and suffixes', () => {
  assert.equal(normalizeAgentEmail('  Partner@Agency.COM '), 'partner@agency.com');
  assert.equal(normalizeAgentNameKey('Taufiq (Agent)'), 'taufiq');
  assert.equal(normalizeAgentNameKey('EuroBridge Education Advisory (Demo Partner)'), 'eurobridge education advisory');
  assert.equal(normalizeAgentNameKey('BheUni'), 'bheuni');
});

test('demo agency detection and generic tracker name detection', () => {
  assert.equal(isDemoAgencyRecord({ code: 'EE-INT-DEMO', contactEmail: 'partner@demoagency.eu' }), true);
  assert.equal(isDemoAgencyRecord({ code: 'EE-BD-102', contactEmail: 'higherstudyguideline@gmail.com', name: 'Higher Study Guideline' }), false);

  assert.equal(isGenericTrackerAgentName('Agent'), true);
  assert.equal(isGenericTrackerAgentName('Partner Agent'), true);
  assert.equal(isGenericTrackerAgentName('B2B'), true);
  assert.equal(isGenericTrackerAgentName('BheUni'), false);
  assert.equal(isGenericTrackerAgentName('Taufiq (Agent)'), false);
});

test('isB2BTrackerRow recognizes b2b_agent as well as B2B channelType and legacy sources', () => {
  assert.equal(isB2BTrackerRow({ channelType: 'B2B', source: 'In-House' }), true);
  assert.equal(isB2BTrackerRow({ channelType: 'B2C', source: 'b2b_agent' }), true);
  assert.equal(isB2BTrackerRow({ channelType: 'B2C', source: 'Agent' }), true);
  assert.equal(isB2BTrackerRow({ channelType: 'B2C', source: 'b2b_china_desk' }), true);
  assert.equal(isB2BTrackerRow({ channelType: 'B2C', source: 'office_walkin' }), false);
});

test('CRM <-> Portal status mapping preserves suspended and rejected states', () => {
  assert.equal(mapCrmStatusToPortalAppStatus('approved'), 'APPROVED');
  assert.equal(mapCrmStatusToPortalAppStatus('active'), 'APPROVED');
  assert.equal(mapCrmStatusToPortalAppStatus('rejected'), 'REJECTED');
  assert.equal(mapCrmStatusToPortalAppStatus('under_review'), 'PENDING');

  assert.equal(mapCrmStatusToAgencyStatus('active'), 'ACTIVE');
  assert.equal(mapCrmStatusToAgencyStatus('suspended'), 'SUSPENDED');
  assert.equal(mapCrmStatusToAgencyStatus('on_hold'), 'SUSPENDED');
  assert.equal(mapCrmStatusToAgencyStatus('pending'), null);

  assert.equal(mapPortalStatusToCrmStatus('APPROVED', 'ACTIVE'), 'active');
  assert.equal(mapPortalStatusToCrmStatus('APPROVED', 'SUSPENDED'), 'suspended');
  assert.equal(mapPortalStatusToCrmStatus('REJECTED', null), 'rejected');

  assert.equal(
    resolveUnifiedPartnerStatus({ crmStatus: 'suspended', portalAppStatus: 'APPROVED', agencyStatus: 'SUSPENDED' }),
    'SUSPENDED',
  );
  assert.equal(
    resolveUnifiedPartnerStatus({ crmStatus: 'approved', portalAppStatus: null, agencyStatus: null }),
    'APPROVED',
  );
  assert.equal(
    resolveUnifiedPartnerStatus({ crmStatus: 'under_review', portalAppStatus: 'PENDING', agencyStatus: null }),
    'PENDING',
  );
});

test('computePortalAlignmentState flags approved CRM records missing Portal provisioning', () => {
  const missing = computePortalAlignmentState({
    crmStatus: 'approved',
    portalAppStatus: 'APPROVED',
    agencyStatus: null,
  });
  assert.equal(missing, 'NEEDS_PORTAL_PROVISIONING');
  assert.equal(alignmentStateMeta(missing).label, 'Approved · Portal Missing');

  const signed = computePortalAlignmentState({
    crmStatus: 'active',
    portalAppStatus: 'APPROVED',
    agencyStatus: 'ACTIVE',
    latestAgreementStatus: 'APPROVED',
    hasActiveCertificate: true,
  });
  assert.equal(signed, 'PORTAL_ACTIVE_SIGNED');

  const pendingMou = computePortalAlignmentState({
    crmStatus: 'approved',
    portalAppStatus: 'APPROVED',
    agencyStatus: 'ACTIVE',
    latestAgreementStatus: 'SENT',
  });
  assert.equal(pendingMou, 'PORTAL_ACTIVE_MOU_PENDING');

  const suspended = computePortalAlignmentState({
    crmStatus: 'suspended',
    portalAppStatus: 'APPROVED',
    agencyStatus: 'SUSPENDED',
  });
  assert.equal(suspended, 'PORTAL_SUSPENDED');
});

test('matchesTrackerReferrerToPartner matches by agency code, name, contact, or email without false positives', () => {
  const partner = {
    code: 'EE-BD-102',
    name: 'Higher Study Guideline',
    contactName: 'Solaiman Hossain',
    email: 'higherstudyguideline@gmail.com',
  };
  assert.equal(matchesTrackerReferrerToPartner('Higher Study Guideline', partner), true);
  assert.equal(matchesTrackerReferrerToPartner('EE-BD-102', partner), true);
  assert.equal(matchesTrackerReferrerToPartner('Solaiman Hossain', partner), true);
  assert.equal(matchesTrackerReferrerToPartner('Agent', partner), false);
  assert.equal(matchesTrackerReferrerToPartner('BheUni', partner), false);
});

test('countryToIsoPrefix maps Bangladesh and major partner countries cleanly', () => {
  assert.equal(countryToIsoPrefix('Bangladesh'), 'BD');
  assert.equal(countryToIsoPrefix('China'), 'CN');
  assert.equal(countryToIsoPrefix('Malaysia'), 'MY');
  assert.equal(countryToIsoPrefix('Türkiye'), 'TR');
  assert.equal(countryToIsoPrefix('PAKISTAN'), 'PK');
});

test('parseTargetCountriesList handles JSON arrays, CSV strings, and empty fallbacks', () => {
  assert.deepEqual(parseTargetCountriesList('["China","Malaysia"]'), ['China', 'Malaysia']);
  assert.deepEqual(parseTargetCountriesList('China, Hungary, UK'), ['China', 'Hungary', 'UK']);
  assert.deepEqual(parseTargetCountriesList(null), ['China']);
});
