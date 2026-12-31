import test from 'node:test';
import assert from 'node:assert/strict';

import {
  getFinancialCycle,
  getFinancialCycleForMonthOffset
} from '../src/utils/dateCycle.js';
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
import {
  validateStrongPassword,
  evaluatePasswordStrength,
  isExistingSupabaseAccountResponse,
  isAlreadyRegisteredErrorMessage,
  isRateLimitAuthError,
  isNetworkOrUnavailableError
} from '../src/utils/security.js';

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

test('getFinancialCycleForMonthOffset matches active cycle when startDay > 15 and avoids month overflow', () => {
  // 27 Dec 2026 with cut-off 25: offset 0 must match 25 Dec 2026 - 24 Jan 2027 (NOT 25 Nov - 24 Dec)
  const ref = new Date(2026, 11, 27);
  const c0 = getFinancialCycleForMonthOffset(25, ref, 0);
  const direct = getFinancialCycle(25, ref);
  assert.deepEqual({ start: c0.startDate, end: c0.endDate }, { start: direct.startDate, end: direct.endDate });
  assert.equal(c0.startDate, '2026-12-25');
  assert.equal(c0.endDate, '2027-01-24');

  const c1 = getFinancialCycleForMonthOffset(25, ref, 1);
  assert.equal(c1.startDate, '2026-11-25');
  assert.equal(c1.endDate, '2026-12-24');

  const c2 = getFinancialCycleForMonthOffset(25, ref, 2);
  assert.equal(c2.startDate, '2026-10-25');
  assert.equal(c2.endDate, '2026-11-24');

  // March 31 with startDay 1 -> offset 1 must land cleanly on February 1..28
  const mar31 = new Date(2026, 2, 31);
  const febCycle = getFinancialCycleForMonthOffset(1, mar31, 1);
  assert.equal(febCycle.startDate, '2026-02-01');
  assert.equal(febCycle.endDate, '2026-02-28');

  // March 31 with startDay 31 (clamped to 28) -> offset 1 must land cleanly on Feb 28..Mar 27
  const clamped1 = getFinancialCycleForMonthOffset(31, mar31, 1);
  assert.equal(clamped1.startDate, '2026-02-28');
  assert.equal(clamped1.endDate, '2026-03-27');
});

// --- formatters ---
test('formatRupiahNumber & parseRupiahNumber handle Indonesian thousand separators and typing sequence', () => {
  // Typing 50000 digit by digit: "5" -> "50" -> "500" -> "5.000" -> "5.0000" (must NOT reset to "5")
  let value = '';
  const expectedSequence = ['5', '50', '500', '5.000', '50.000', '500.000', '5.000.000'];
  for (let i = 0; i < expectedSequence.length; i++) {
    const ch = i === 0 ? '5' : '0';
    value = formatRupiahNumber(value + ch);
    assert.equal(value, expectedSequence[i]);
  }

  // Backspace on formatted 4-6 digit strings (must NOT treat dot as decimal point)
  assert.equal(formatRupiahNumber('5.00'), '500');
  assert.equal(formatRupiahNumber('1.50'), '150');
  assert.equal(formatRupiahNumber('50.00'), '5.000');

  // Parsing formatted Rupiah strings (single dot and multiple dots)
  assert.equal(parseRupiahNumber('5.000'), 5000);
  assert.equal(parseRupiahNumber('25.000'), 25000);
  assert.equal(parseRupiahNumber('50.000'), 50000);
  assert.equal(parseRupiahNumber('500.000'), 500000);
  assert.equal(parseRupiahNumber('1.500.000'), 1500000);

  // Numeric values (including floats and negatives)
  assert.equal(formatRupiahNumber(15000.5), '15.001');
  assert.equal(parseRupiahNumber(15000.5), 15001);
  assert.equal(parseRupiahNumber(-5000), 5000);
  assert.equal(formatRupiahNumber(20000), '20.000');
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

// --- password strength ---
test('evaluatePasswordStrength blocks predictable words+digits and requires complexity for Kuat', () => {
  // Simple common words with plain digits -> Lemah
  assert.equal(evaluatePasswordStrength('Password12').label, 'Lemah');
  assert.equal(validateStrongPassword('Password12').valid, false);
  assert.equal(evaluatePasswordStrength('Password123').label, 'Lemah');
  assert.equal(evaluatePasswordStrength('Admin123').label, 'Lemah');
  assert.equal(evaluatePasswordStrength('Qwerty99').label, 'Lemah');

  // Unique without special symbol -> Sedang (not Kuat)
  assert.equal(evaluatePasswordStrength('KopiKampus92').label, 'Sedang');
  assert.equal(validateStrongPassword('KopiKampus92').valid, true);

  // Complex passwords WITH special symbols & mixed case -> Kuat (even if containing a common word)
  assert.equal(evaluatePasswordStrength('Kopi#Kampus92').label, 'Kuat');
  assert.equal(validateStrongPassword('Kopi#Kampus92').valid, true);
  assert.equal(evaluatePasswordStrength('Password@123_2-22-2').label, 'Kuat');
  assert.equal(validateStrongPassword('Password@123_2-22-2').valid, true);
});

// --- Option A auth helpers ---
test('Option A auth helpers safely distinguish existing vs new Supabase signUp responses', () => {
  // Confirm Email ON + existing confirmed user -> session null & identities: []
  assert.equal(
    isExistingSupabaseAccountResponse({ user: { id: 'u1', identities: [] }, session: null }),
    true
  );

  // Confirm Email ON + genuinely new user -> session null & identities: [{ provider: 'email' }]
  assert.equal(
    isExistingSupabaseAccountResponse({ user: { id: 'u2', identities: [{ provider: 'email' }] }, session: null }),
    false
  );

  // Confirm Email OFF + new signup -> session present
  assert.equal(
    isExistingSupabaseAccountResponse({ user: { id: 'u3', identities: [] }, session: { access_token: 'tok' } }),
    false
  );

  // Fail-safe: missing / null identities must NOT be misclassified as existing
  assert.equal(isExistingSupabaseAccountResponse({ user: { id: 'u4' }, session: null }), false);
  assert.equal(isExistingSupabaseAccountResponse({ user: { id: 'u5', identities: null }, session: null }), false);
  assert.equal(isExistingSupabaseAccountResponse(null), false);

  // Error classifiers
  assert.equal(isAlreadyRegisteredErrorMessage('User already registered'), true);
  assert.equal(isAlreadyRegisteredErrorMessage('user_already_exists'), true);
  assert.equal(isAlreadyRegisteredErrorMessage('Invalid login credentials'), false);

  assert.equal(isRateLimitAuthError('For security purposes, you can only request this once every 60 seconds'), true);
  assert.equal(isRateLimitAuthError('over_email_send_rate_limit'), true);
  assert.equal(isRateLimitAuthError('Invalid email'), false);

  assert.equal(isNetworkOrUnavailableError('Failed to fetch'), true);
  assert.equal(isNetworkOrUnavailableError('Layanan cloud saat ini belum aktif.'), true);
  assert.equal(isNetworkOrUnavailableError('User already registered'), false);
});
