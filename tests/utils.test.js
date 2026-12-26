import test from 'node:test';
import assert from 'node:assert/strict';

import { getFinancialCycle } from '../src/utils/dateCycle.js';
import {
  formatRupiahNumber,
  parseRupiahNumber,
  getLocalDateString
} from '../src/utils/formatters.js';
import { computeAttendanceStats } from '../src/utils/academicHelpers.js';
import {
  evaluateScheduleStatus,
  computeMaintenanceOverview
} from '../src/utils/maintenanceHelpers.js';
import { canAddTime, collectExistingTimes } from '../src/utils/medScheduler.js';
import {
  calculateRemBedtimes,
  build7DayMetrics
} from '../src/utils/wellnessAnalytics.js';

// --- dateCycle ---
test('getFinancialCycle computes exact totalDays and daysRemaining without off-by-one', () => {
  const cycle = getFinancialCycle(1, new Date(2026, 8, 30)); // 30 Sep 2026
  assert.equal(cycle.startDate, '2026-09-01');
  assert.equal(cycle.endDate, '2026-09-30');
  assert.equal(cycle.totalDays, 30);
  assert.equal(cycle.daysRemaining, 1);
  assert.equal(cycle.label, '1 Sep - 30 Sep 2026');
});

test('getFinancialCycle clamps out-of-range startDay to 1..28 without month overflow', () => {
  const cycle = getFinancialCycle(31, new Date(2026, 2, 15)); // 15 Mar 2026
  assert.equal(cycle.startDay, 28);
  assert.equal(cycle.startDate, '2026-02-28');
  assert.equal(cycle.endDate, '2026-03-27');
});

test('getFinancialCycle isDateInCycle handles ISO timestamps on end date', () => {
  const cycle = getFinancialCycle(1, new Date(2026, 8, 15));
  assert.equal(cycle.isDateInCycle('2026-09-30T14:00:00Z'), true);
  assert.equal(cycle.isDateInCycle('2026-10-01'), false);
});

// --- formatters ---
test('formatRupiahNumber & parseRupiahNumber handle decimals and negative values', () => {
  assert.equal(formatRupiahNumber('15000.50'), '15.001');
  assert.equal(parseRupiahNumber('15000.50'), 15001);
  assert.equal(parseRupiahNumber(-5000), 5000);
  assert.equal(formatRupiahNumber(20000), '20.000');
  assert.equal(parseRupiahNumber('1.500.000'), 1500000);
});

test('getLocalDateString preserves date-only strings and parses ISO timestamps locally', () => {
  assert.equal(getLocalDateString('2026-09-30'), '2026-09-30');
  const d = new Date(2026, 9, 1, 5, 0, 0);
  assert.equal(getLocalDateString(d), '2026-10-01');
});

// --- academicHelpers ---
test('computeAttendanceStats does not prematurely disqualify early semester absences', () => {
  const course = {
    attendance: [
      { meeting: 1, status: 'present' },
      { meeting: 2, status: 'present' },
      { meeting: 3, status: 'absent' },
      { meeting: 4, status: 'absent' }
    ]
  };
  const stats = computeAttendanceStats(course);
  assert.equal(stats.absentCount, 2);
  assert.equal(stats.remainingAlpaAllowance, 1);
  assert.equal(stats.isDisqualified, false);

  const disqCourse = {
    attendance: [
      { meeting: 1, status: 'absent' },
      { meeting: 2, status: 'absent' },
      { meeting: 3, status: 'absent' },
      { meeting: 4, status: 'absent' }
    ]
  };
  assert.equal(computeAttendanceStats(disqCourse).isDisqualified, true);
});

// --- maintenanceHelpers ---
test('evaluateScheduleStatus marks schedule untracked when both triggers are null', () => {
  const res = evaluateScheduleStatus(
    {
      componentKey: 'custom_check',
      label: 'Cek Custom',
      lastServiceKm: 1000,
      lastServiceDate: null,
      intervalKm: 0,
      intervalMonths: 0
    },
    1500,
    '2026-12-26'
  );
  assert.equal(res.status, 'untracked');
});

test('evaluateScheduleStatus handles Jan 31 + 1 month without March overflow', () => {
  const res = evaluateScheduleStatus(
    {
      componentKey: 'oil_engine',
      label: 'Oli Mesin',
      lastServiceKm: null,
      lastServiceDate: '2026-01-31',
      intervalKm: 0,
      intervalMonths: 1
    },
    0,
    '2026-02-15'
  );
  assert.equal(res.nextServiceDate, '2026-02-28');
});

test('computeMaintenanceOverview uses todayIso year for thisYearSpent', () => {
  const ov = computeMaintenanceOverview(
    [],
    [
      { id: '1', date: '2025-05-01', totalCost: 50000, items: [] },
      { id: '2', date: '2024-05-01', totalCost: 75000, items: [] }
    ],
    { motorType: 'Matic', currentOdometer: 0 },
    '2025-12-01'
  );
  assert.equal(ov.thisYearSpent, 50000);
  assert.equal(ov.totalSpent, 125000);
});

// --- medScheduler ---
test('canAddTime enforces 60-minute minimum across midnight wrap-around', () => {
  assert.equal(canAddTime(['23:30'], '00:15'), false);
  assert.equal(canAddTime(['23:30'], '00:30'), true);
  assert.equal(canAddTime(['08:00'], '08:45'), false);
  assert.equal(canAddTime(['08:00'], '09:00'), true);
});

test('collectExistingTimes filters out falsy entries', () => {
  const res = collectExistingTimes([
    { id: '1', status: 'active', scheduleTimes: ['08:00', '', null, undefined, '20:00'] }
  ]);
  assert.deepEqual(res, ['08:00', '20:00']);
});

// --- wellnessAnalytics ---
test('calculateRemBedtimes respects 00 minutes and 00 hours without shifting', () => {
  const sixAm = calculateRemBedtimes('06:00');
  // 5 cycles (450m) + 15m onset = 465m = 7h45m before 06:00 -> 22:15
  assert.equal(sixAm[1].bedtime, '22:15');

  const midnightThirty = calculateRemBedtimes('00:30');
  // 465m before 00:30 -> 16:45
  assert.equal(midnightThirty[1].bedtime, '16:45');
});

test('build7DayMetrics ignores deleted habit IDs when computing habitCompleted', () => {
  const today = getLocalDateString();
  const { series } = build7DayMetrics({
    dailyHabits: [{ id: 'h1', label: 'Jalan Pagi' }],
    habitLogs: [{ date: today, completedIds: ['h1', 'deleted-h2', 'deleted-h3'] }]
  });
  const todayRow = series[series.length - 1];
  assert.equal(todayRow.habitCompleted, 1);
  assert.equal(todayRow.habitTotal, 1);
});
