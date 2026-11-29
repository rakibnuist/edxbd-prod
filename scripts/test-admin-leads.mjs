import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { register } from 'node:module';

register(new URL('./lib/typescript-source-resolver.mjs', import.meta.url));
const {
  LEAD_STATUSES,
  leadCounts,
  filterLeads,
  validateLeadUpdate,
  leadContactLinks,
  formatFollowupDisplay,
  getFollowupClassification,
  parseMetaLeadsCsv,
  extractMetaFormFields,
  mapMetaGraphLeadToImportPayload,
} = await import('../src/lib/lead-workflow.ts');
const { validateAdminLeadCreate } = await import('../src/lib/payload-validation.ts');
const rows = [
  { id: 'a', name: 'Sample inquiry A', email: 'a@example.test', phone: '01712345678', country: 'China', program: 'Computer Science', status: 'new', source: 'website', createdAt: '2026-01-01', updatedAt: '2026-01-06' },
  { id: 'b', name: 'Sample inquiry B', email: 'b@example.test', phone: '+447123456789', country: 'UK', status: 'no_response', source: 'assessment', createdAt: '2026-01-02', updatedAt: '2026-01-05' },
  { id: 'c', name: 'Sample inquiry C', email: 'c@example.test', country: 'China', status: 'qualified', source: 'website', createdAt: '2026-01-03', updatedAt: '2026-01-04' },
  { id: 'd', name: 'Sample inquiry D', email: 'd@example.test', country: 'China', status: 'closed', source: 'website', createdAt: '2026-01-04', updatedAt: '2026-01-03' },
];
const defaults = { search: '', queue: 'all', status: 'all', country: 'all', source: 'all', sort: 'newest' };
test('No Response is a single shared, writable workflow state', () => {
  assert.equal(LEAD_STATUSES.filter(([key]) => key === 'no_response').length, 1);
  assert.deepEqual(validateLeadUpdate({ status: 'no_response' }), { data: { status: 'no_response' } });
});
test('queue counts partition all leads, including unanswered, scheduled follow-ups and closed enquiries', () => {
  assert.deepEqual(leadCounts(rows), { all: 4, new: 1, follow_up: 0, no_response: 1, in_progress: 1, closed: 1 });
  assert.deepEqual(leadCounts([]), { all: 0, new: 0, follow_up: 0, no_response: 0, in_progress: 0, closed: 0 });

  const rowsWithFollowup = [
    ...rows,
    { id: 'e', name: 'Scheduled Lead', email: 'e@example.test', country: 'China', status: 'contacted', source: 'website', nextFollowup: '2026-11-28T15:00', createdAt: '2026-01-05', updatedAt: '2026-01-05' },
  ];
  assert.deepEqual(leadCounts(rowsWithFollowup), { all: 5, new: 1, follow_up: 1, no_response: 1, in_progress: 2, closed: 1 });
});
test('follow-up scheduling validates date and datetime-local formats', () => {
  assert.deepEqual(validateLeadUpdate({ nextFollowup: '2026-11-28' }), { data: { nextFollowup: '2026-11-28' } });
  assert.deepEqual(validateLeadUpdate({ nextFollowup: '2026-11-28T14:30' }), { data: { nextFollowup: '2026-11-28T14:30' } });
  assert.deepEqual(validateLeadUpdate({ nextFollowup: null }), { data: { nextFollowup: null } });
  assert.deepEqual(validateLeadUpdate({ nextFollowup: '' }), { data: { nextFollowup: null } });
  assert.ok(validateLeadUpdate({ nextFollowup: 'invalid-date' }).error);
  assert.ok(validateLeadUpdate({ nextFollowup: '2026/11/28' }).error);
});
test('formatFollowupDisplay and getFollowupClassification handle timestamps and SLA status', () => {
  const fixedNow = new Date('2026-11-26T10:00:00.000Z').getTime(); // 4:00 PM Dhaka (16:00)
  assert.equal(formatFollowupDisplay('2026-11-26T17:00', fixedNow), 'Today at 5:00 PM');
  assert.equal(formatFollowupDisplay('2026-11-27T11:00', fixedNow), 'Tomorrow at 11:00 AM');
  assert.equal(formatFollowupDisplay('2026-11-25T11:00', fixedNow), 'Yesterday at 11:00 AM');

  const todayUpcoming = getFollowupClassification('2026-11-26T17:00', fixedNow);
  assert.equal(todayUpcoming.classification, 'today');
  assert.equal(todayUpcoming.isToday, true);

  const overduePastDay = getFollowupClassification('2026-11-25T10:00', fixedNow);
  assert.equal(overduePastDay.classification, 'overdue');
  assert.equal(overduePastDay.isOverdue, true);

  const upcomingFuture = getFollowupClassification('2026-11-28T10:00', fixedNow);
  assert.equal(upcomingFuture.classification, 'upcoming');
  assert.equal(upcomingFuture.isUpcoming, true);
});
test('filterLeads correctly filters by follow_up queue and presets', () => {
  const nowDhakaStr = new Date(Date.now() + 6 * 3600 * 1000).toISOString();
  const todayDhaka = nowDhakaStr.slice(0, 10);
  const sampleLeads = [
    { id: 'f1', name: 'Lead Due Today', email: 'f1@test.com', country: 'China', status: 'contacted', source: 'website', nextFollowup: `${todayDhaka}T23:59`, createdAt: '2026-01-01', updatedAt: '2026-01-01' },
    { id: 'f2', name: 'Lead Overdue', email: 'f2@test.com', country: 'China', status: 'contacted', source: 'website', nextFollowup: '2020-01-01T10:00', createdAt: '2026-01-01', updatedAt: '2026-01-01' },
    { id: 'f3', name: 'Lead Upcoming', email: 'f3@test.com', country: 'China', status: 'contacted', source: 'website', nextFollowup: '2030-01-01T10:00', createdAt: '2026-01-01', updatedAt: '2026-01-01' },
    { id: 'f4', name: 'Lead No Followup', email: 'f4@test.com', country: 'China', status: 'contacted', source: 'website', nextFollowup: null, createdAt: '2026-01-01', updatedAt: '2026-01-01' },
  ];
  const followups = filterLeads(sampleLeads, { ...defaults, queue: 'follow_up' });
  assert.equal(followups.length, 3);
  assert.deepEqual(followups.map(l => l.id), ['f1', 'f2', 'f3']);

  const dueToday = filterLeads(sampleLeads, { ...defaults, quickPreset: 'followup_today' });
  assert.deepEqual(dueToday.map(l => l.id), ['f1']);

  const overdue = filterLeads(sampleLeads, { ...defaults, quickPreset: 'followup_overdue' });
  assert.deepEqual(overdue.map(l => l.id), ['f2']);

  const upcoming = filterLeads(sampleLeads, { ...defaults, quickPreset: 'followup_upcoming' });
  assert.deepEqual(upcoming.map(l => l.id), ['f3']);
});
test('opened application files (isApplication: true) are excluded from leads queues and counts by default', () => {
  const mixed = [
    ...rows,
    { id: 'app1', name: 'Student In Tracker', email: 'app1@test.com', country: 'China', status: 'application_started', isApplication: true, source: 'website', createdAt: '2026-01-05', updatedAt: '2026-01-05' },
  ];
  // Default count excludes opened files
  assert.deepEqual(leadCounts(mixed), { all: 4, new: 1, follow_up: 0, no_response: 1, in_progress: 1, closed: 1 });
  // Explicit count including applications
  assert.deepEqual(leadCounts(mixed, true), { all: 5, new: 1, follow_up: 0, no_response: 1, in_progress: 2, closed: 1 });

  // Default filter excludes opened files
  const filtered = filterLeads(mixed, defaults);
  assert.equal(filtered.some(l => l.id === 'app1'), false);
  assert.equal(filtered.length, 4);

  // Explicit filter including applications
  const filteredWithApps = filterLeads(mixed, { ...defaults, includeApplications: true });
  assert.equal(filteredWithApps.some(l => l.id === 'app1'), true);
  assert.equal(filteredWithApps.length, 5);
});
test('search, queue, country and source filters combine without changing original data', () => {
  assert.deepEqual(filterLeads(rows, { ...defaults, queue: 'no_response' }).map(row => row.id), ['b']);
  assert.deepEqual(filterLeads(rows, { ...defaults, search: 'COMPUTER', country: 'China', source: 'website' }).map(row => row.id), ['a']);
  assert.deepEqual(filterLeads(rows, { ...defaults, status: 'no_response', country: 'China' }), []);
  assert.equal(rows[0].id, 'a');
});
test('sorting uses creation or activity time as selected', () => {
  assert.equal(filterLeads(rows, defaults)[0].id, 'd');
  assert.equal(filterLeads(rows, { ...defaults, sort: 'oldest' })[0].id, 'a');
  assert.equal(filterLeads(rows, { ...defaults, sort: 'updated' })[0].id, 'a');
});
test('updates reject unknown statuses and protected columns while allowing bounded notes', () => {
  for (const data of [{ status: 'invented' }, { id: 'other' }, { consentTimestamp: 'today' }, { notes: 5 }, { notes: 'x'.repeat(12001) }, {}]) assert.ok(validateLeadUpdate(data).error);
  assert.deepEqual(validateLeadUpdate({ notes: '  Follow up by phone  ' }), { data: { notes: 'Follow up by phone' } });
});
test('contact links normalize Bangladeshi numbers and preserve foreign country codes', () => {
  assert.equal(leadContactLinks(rows[0]).whatsapp, 'https://wa.me/8801712345678');
  assert.equal(leadContactLinks(rows[1]).whatsapp, 'https://wa.me/447123456789');
  assert.equal(leadContactLinks({ phone: '+88001639659911', email: '', name: '' }).whatsapp, 'https://wa.me/8801639659911');
  assert.equal(leadContactLinks({ phone: '', email: '', name: '' }).call, null);
});
test('parseMetaLeadsCsv parses Meta Leads Center CSV, normalizes +88001 phones, and orders chronologically', () => {
  const sampleCsv = [
    'Created,Name,Email,Source,Form,Channel,Stage,Owner,Labels,Phone,Secondary phone number,WhatsApp number',
    '11/14/2026 8:28pm,Jibon Chandra Roy,,Paid,WebLead&InstantForm_18_4_2026,Phone,Intake,Unassigned,,+8801846107433,,',
    '11/14/2026 7:33pm,Humayun Kabir,,Paid,WebLead&InstantForm_18_4_2026,Phone,Intake,Unassigned,,+88001639659911,,',
  ].join('\n');
  const parsed = parseMetaLeadsCsv(sampleCsv);
  assert.equal(parsed.length, 2);
  // Oldest first
  assert.equal(parsed[0].name, 'Humayun Kabir');
  assert.equal(parsed[0].phone, '+8801639659911');
  assert.equal(parsed[0].source, 'meta_china_march_2027');
  assert.equal(parsed[0].assignedTeam, 'china');
  assert.equal(parsed[1].name, 'Jibon Chandra Roy');
  assert.equal(parsed[1].phone, '+8801846107433');
});
test('10-digit BD numbers and admin import timestamps normalize cleanly', () => {
  assert.equal(leadContactLinks({ phone: '1712345678', email: '', name: '' }).whatsapp, 'https://wa.me/8801712345678');
  assert.equal(leadContactLinks({ phone: '1712345678', email: '', name: '' }).call, 'tel:+8801712345678');

  const historical = validateAdminLeadCreate({
    name: 'WebLead Student',
    email: 'no-email+8801712345678@leads.eduexpressint.com',
    phone: '+88001712345678',
    country: 'China',
    assignedTeam: 'china',
    consentTimestamp: '2026-11-12T10:00:00.000Z',
  });
  assert.equal(historical.error, undefined);
  assert.equal(historical.data?.phone, '+8801712345678');
  assert.equal(historical.data?.createdAt?.toISOString(), '2026-11-12T10:00:00.000Z');
});

test('extractMetaFormFields and parseMetaLeadsCsv handle WebLead&InstantForm_18_4_2026 Bengali+English labels', () => {
  const fields = extractMetaFormFields({
    'ad_name': 'AD4-NUAA',
    'form_name': 'WebLead&InstantForm_18_4_2026',
    'campaign_name': 'META_Leads_BD_China-Mar2027_2026Q1',
    'সর্বশেষ ডিগ্রি (last degree)': 'HSC / Alim',
    'আপনার নাম (name)': 'Md Amir Hamza',
    'হোয়াটসঅ্যাপ নাম্বার (phone)': '01568387429',
    'রেজাল্ট (gpa)': '4.58',
    'ইংলিশ স্কোর (ielts/duolingo/toefl) - optional': '5.5',
    'phone number': '+8801568387429',
  });
  assert.equal(fields.name, 'Md Amir Hamza');
  assert.equal(fields.phone, '+8801568387429');
  assert.equal(fields.whatsappPhone, '+8801568387429');
  assert.equal(fields.lastDegree, 'HSC / Alim');
  assert.equal(fields.gpa, '4.58');
  assert.equal(fields.englishScore, '5.5');

  const instantCsv = [
    'id,created_time,ad_name,form_name,campaign_name,"সর্বশেষ ডিগ্রি (Last Degree)","আপনার নাম (Name)","হোয়াটসঅ্যাপ নাম্বার (Phone)","রেজাল্ট (GPA)","ইংলিশ স্কোর (IELTS/Duolingo/Toefl) - optional","Phone number"',
    'l:986182003780725_1,2026-11-17T11:57:00+0000,AD4-NUAA,WebLead&InstantForm_18_4_2026,META_Leads_BD_China-Mar2027_2026Q1,"HSC / Alim","Md Amir Hamza","01568387429","4.58","5.5","+8801568387429"',
  ].join('\n');
  const parsedCsv = parseMetaLeadsCsv(instantCsv);
  assert.equal(parsedCsv.length, 1);
  assert.equal(parsedCsv[0].name, 'Md Amir Hamza');
  assert.equal(parsedCsv[0].phone, '+8801568387429');
  assert.equal(parsedCsv[0].assessAcademicLevel, 'HSC / Alim');
  assert.equal(parsedCsv[0].assessAcademicResults, '4.58');
  assert.equal(parsedCsv[0].assessLanguage, '5.5');
  assert.match(parsedCsv[0].message, /Last Degree: HSC \/ Alim/);
  assert.match(parsedCsv[0].message, /GPA: 4\.58/);
  assert.match(parsedCsv[0].message, /Ad: AD4-NUAA/);
});

test('mapMetaGraphLeadToImportPayload converts Graph API field_data from form 986182003780725', () => {
  const mapped = mapMetaGraphLeadToImportPayload({
    id: '153987654321001',
    created_time: '2026-11-17T05:57:00+0000',
    form_id: '986182003780725',
    ad_name: 'AD4-NUAA',
    campaign_name: 'META_Leads_BD_China-Mar2027_2026Q1',
    field_data: [
      { name: 'সর্বশেষ ডিগ্রি (Last Degree)', values: ['HSC / Alim'] },
      { name: 'আপনার নাম (Name)', values: ['Md Sayful Islam Noyon'] },
      { name: 'হোয়াটসঅ্যাপ নাম্বার (Phone)', values: ['01799887766'] },
      { name: 'রেজাল্ট (GPA)', values: ['4.90'] },
      { name: 'ইংলিশ স্কোর (IELTS/Duolingo/Toefl) - optional', values: ['6.0'] },
      { name: 'Phone number', values: ['+8801799887766'] },
    ],
  }, { formName: 'WebLead&InstantForm_18_4_2026' });

  assert.ok(mapped);
  assert.equal(mapped.name, 'Md Sayful Islam Noyon');
  assert.equal(mapped.phone, '+8801799887766');
  assert.equal(mapped.email, 'no-email+8801799887766@leads.eduexpressint.com');
  assert.equal(mapped.assessAcademicLevel, 'HSC / Alim');
  assert.equal(mapped.assessAcademicResults, '4.90');
  assert.equal(mapped.assessLanguage, '6.0');
  assert.equal(mapped.adTrackingConsent, true);
  assert.equal(mapped.consentTimestamp, '2026-11-17T05:57:00.000Z');
  assert.match(mapped.message, /Lead ID: 153987654321001/);
});

test('Manual counselor lead creation accepts WhatsApp/phone leads without email, validates follow-up & channels, and enforces RBAC', () => {
  const waLead = validateAdminLeadCreate({
    name: 'Nusrat Jahan',
    phone: '01712345678',
    country: 'China',
    source: 'whatsapp_direct',
    assessIntake: 'March 2027',
    assessBudget: '3-5 Lakh BDT',
    assessAcademicLevel: 'HSC / Alim',
    assessAcademicResults: '4.75',
    nextFollowup: '2026-12-01T15:00',
    notes: 'Inquired via WhatsApp about CSCA and scholarships.',
  });
  assert.equal(waLead.error, undefined);
  assert.equal(waLead.data?.phone, '+8801712345678');
  assert.equal(waLead.data?.email, 'no-email+8801712345678@leads.eduexpressint.com');
  assert.equal(waLead.data?.source, 'whatsapp_direct');
  assert.equal(waLead.data?.assessIntake, 'March 2027');
  assert.equal(waLead.data?.assessBudget, '3-5 Lakh BDT');
  assert.equal(waLead.data?.nextFollowup, '2026-12-01T15:00');

  // Invalid non-empty email or malformed follow-up still fails validation
  assert.ok(validateAdminLeadCreate({ name: 'Test', phone: '01712345678', country: 'China', email: 'not-an-email' }).error);
  assert.ok(validateAdminLeadCreate({ name: 'Test', phone: '01712345678', country: 'China', nextFollowup: 'tomorrow' }).error);
  assert.ok(validateAdminLeadCreate({ name: 'Test', phone: '01712345678', country: 'China', channelType: 'OTHER' }).error);

  // Route enforces counselor single-lead auto-ownership, blocks counselor B2B & batch import
  const leadsRoute = fs.readFileSync('src/app/api/admin/leads/route.ts', 'utf8');
  assert.match(leadsRoute, /Unauthorized - Admin access required for batch lead import/);
  assert.match(leadsRoute, /Counselor accounts cannot create B2B partner leads/);
  assert.match(leadsRoute, /assignedEmployeeId = staff\.employee\.id/);
});
