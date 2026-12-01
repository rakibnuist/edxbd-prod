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

const { computeEmployeeKpiReport, normalizeDateParam } = await import('./kpi-workflow.ts');

test('normalizeDateParam validates calendar dates and falls back to Dhaka today', () => {
  const fixedNow = Date.parse('2026-12-01T12:00:00.000Z'); // 2026-12-01 18:00 Dhaka
  assert.equal(normalizeDateParam('2026-11-30', fixedNow), '2026-11-30');
  assert.equal(normalizeDateParam('2026-02-30', fixedNow), '2026-12-01');
  assert.equal(normalizeDateParam('invalid', fixedNow), '2026-12-01');
  assert.equal(normalizeDateParam(null, fixedNow), '2026-12-01');
});

test('computeEmployeeKpiReport calculates daily employee KPI and dailySummary for selected date', () => {
  const fixedNow = Date.parse('2026-12-02T09:00:00.000Z'); // 2026-12-02 15:00 Dhaka
  const report = computeEmployeeKpiReport({
    month: '2026-12',
    date: '2026-12-01',
    nowMs: fixedNow,
    employees: [
      {
        id: 'emp-1',
        empId: 'E-01',
        name: 'Shamoyla Narmin',
        role: 'counselor',
        email: 'shamoyla@example.com',
        phone: '+8801700000001',
        team: 'china',
        specialization: 'China',
        active: true,
        userId: 'u-1',
      },
      {
        id: 'emp-2',
        empId: 'E-02',
        name: 'Afsana Rahman',
        role: 'counselor',
        email: 'afsana@example.com',
        phone: '+8801700000002',
        team: 'china',
        specialization: 'China',
        active: true,
        userId: 'u-2',
      },
    ],
    attendances: [
      {
        id: 'att-1',
        employeeId: 'emp-1',
        empId: 'E-01',
        date: '2026-12-01',
        checkIn: '11:02',
        checkOut: '18:02',
        hoursWorked: 7,
        status: 'present',
        source: 'office',
        notes: null,
      },
      {
        id: 'att-2',
        employeeId: 'emp-2',
        empId: 'E-02',
        date: '2026-12-01',
        checkIn: '11:45',
        checkOut: null,
        hoursWorked: 0,
        status: 'late',
        source: 'office',
        notes: null,
      },
    ],
    dailyLogs: [
      {
        id: 'log-1',
        employeeId: 'emp-1',
        empId: 'E-01',
        date: '2026-12-01',
        accomplishments: 'Called 4 China leads and opened 1 file',
        challenges: null,
        tomorrowPlan: 'Follow up with HSC applicants',
        metricsJson: null,
        submittedAt: '2026-12-01T12:00:00.000Z',
      },
    ],
    targets: [
      {
        employeeId: 'emp-1',
        consultant: 'Shamoyla Narmin',
        month: '2026-12',
        targetLeads: 30,
        targetEnrolled: 5,
        targetRevenue: 0,
        targetDailyActions: 12,
        targetFollowups: 10,
        maxSlaHours: 24,
      },
    ],
    tasks: [
      {
        id: 'task-1',
        title: 'Prepare JW202 pack',
        details: null,
        assignedTo: 'Shamoyla Narmin',
        employeeId: 'emp-1',
        assignedBy: 'Admin',
        dueDate: '2026-12-01',
        priority: 'high',
        status: 'done',
        category: 'documents',
        leadId: 'lead-1',
        completedAt: '2026-12-01T10:00:00.000Z',
        createdAt: '2026-12-01T05:00:00.000Z',
        updatedAt: '2026-12-01T10:00:00.000Z',
      },
    ],
    leads: [
      {
        id: 'lead-1',
        name: 'Student One',
        phone: '+8801800000001',
        country: 'China',
        status: 'application_started',
        isApplication: true,
        applicationStage: 'file_opened',
        assignedTo: 'Shamoyla Narmin',
        assignedEmployeeId: 'emp-1',
        nextFollowup: '2026-12-05',
        gpa: 4.8,
        assessAcademicResults: 'HSC 4.8',
        createdAt: '2026-12-01T04:00:00.000Z',
        updatedAt: '2026-12-01T10:00:00.000Z',
      },
    ],
    activities: [
      {
        id: 'act-1',
        type: 'call_logged',
        actorName: 'Shamoyla Narmin',
        actorUserId: 'u-1',
        employeeId: 'emp-1',
        leadId: 'lead-1',
        leadName: 'Student One',
        fromValue: null,
        toValue: 'answered',
        details: 'Spoke about China CS',
        createdAt: '2026-12-01T06:00:00.000Z',
      },
      {
        id: 'act-2',
        type: 'call_logged',
        actorName: 'Shamoyla Narmin',
        actorUserId: 'u-1',
        employeeId: 'emp-1',
        leadId: 'lead-1',
        leadName: 'Student One',
        fromValue: null,
        toValue: 'answered',
        details: 'Confirmed documents',
        createdAt: '2026-12-01T07:00:00.000Z',
      },
      {
        id: 'act-3',
        type: 'application_opened',
        actorName: 'Shamoyla Narmin',
        actorUserId: 'u-1',
        employeeId: 'emp-1',
        leadId: 'lead-1',
        leadName: 'Student One',
        fromValue: 'qualified',
        toValue: 'application_started',
        details: 'Opened China application file',
        createdAt: '2026-12-01T08:00:00.000Z',
      },
      {
        id: 'act-4',
        type: 'task_completed',
        actorName: 'Shamoyla Narmin',
        actorUserId: 'u-1',
        employeeId: 'emp-1',
        leadId: 'lead-1',
        leadName: 'Student One',
        fromValue: 'open',
        toValue: 'done',
        details: 'JW202 ready',
        createdAt: '2026-12-01T10:00:00.000Z',
      },
    ],
  });

  assert.equal(report.selectedDate, '2026-12-01');
  assert.equal(report.isWorkingDaySelectedDate, true);
  assert.equal(report.dailySummary.checkedIn, 2);
  assert.equal(report.dailySummary.checkedOut, 1);
  assert.equal(report.dailySummary.lateCount, 1);
  assert.equal(report.dailySummary.logsSubmitted, 1);
  assert.equal(report.dailySummary.totalActions, 4);
  assert.equal(report.dailySummary.totalCalls, 2);
  assert.equal(report.dailySummary.totalFilesOpened, 1);
  assert.equal(report.dailySummary.totalTasksDone, 1);
  assert.equal(report.dailySummary.totalHoursWorked, 7);

  const emp1 = report.employees.find((e) => e.employee.id === 'emp-1');
  const emp2 = report.employees.find((e) => e.employee.id === 'emp-2');
  assert.ok(emp1 && emp2);
  assert.equal(emp1.daily.pillars.attendance, 25);
  assert.equal(emp1.daily.pillars.discipline, 15);
  assert.equal(emp1.daily.pillars.activity, 35); // weighted 3+3+3+3 = 12 / 12 target = 35
  assert.equal(emp1.daily.activity.callsLogged, 2);
  assert.equal(emp1.daily.activity.filesOpened, 1);
  assert.equal(emp1.daily.activity.tasksDone, 1);
  assert.equal(emp1.daily.log.submitted, true);
  assert.ok(emp1.daily.score >= 90);

  assert.equal(emp2.daily.pillars.attendance, 20); // late
  assert.equal(emp2.daily.pillars.discipline, 0);
  assert.equal(emp2.daily.activity.totalEvents, 0);
  assert.equal(emp2.daily.score, 20);

  const dec1Point = emp1.dailySeries.find((pt) => pt.date === '2026-12-01');
  assert.ok(dec1Point);
  assert.equal(dec1Point.actions, 4);
  assert.equal(dec1Point.calls, 2);
  assert.equal(dec1Point.filesOpened, 1);
  assert.equal(dec1Point.dailyScore, emp1.daily.score);
});
