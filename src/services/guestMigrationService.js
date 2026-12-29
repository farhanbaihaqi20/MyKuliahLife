import { supabase, isSupabaseConfigured } from './supabase';
import { generateUUID, storageService } from './supabaseService';
import { isValidUUID } from '../utils/security';
import { getLocalDateString } from '../utils/formatters';
import {
  DEFAULT_DAILY_HABITS,
  DEFAULT_WELLNESS_PREFERENCES,
  normalizeBudgetCategories
} from '../constants/initialData';

const CHUNK_SIZE = 100;

const VALID_DAYS = new Set(['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu']);
const VALID_ACCOUNT_TYPES = new Set(['bank', 'ewallet', 'cash', 'investment']);
const VALID_TX_TYPES = new Set(['expense', 'income', 'transfer']);
const VALID_ASG_PRIORITIES = new Set(['low', 'medium', 'high']);
const VALID_ASG_STATUSES = new Set(['pending', 'in_progress', 'completed']);
const VALID_ATTENDANCE_STATUSES = new Set(['present', 'permission', 'sick', 'absent']);
const VALID_DEBT_TYPES = new Set(['receivable', 'payable']);
const VALID_DEBT_STATUSES = new Set(['active', 'settled']);
const VALID_MED_FORMS = new Set(['tablet', 'kapsul', 'sirup', 'salep', 'injeksi', 'lainnya']);
const VALID_MED_STATUSES = new Set(['active', 'completed', 'stopped']);

const TIME_RE = /^[0-2][0-9]:[0-5][0-9]$/;
const COLOR_RE = /^#[0-9a-fA-F]{3,8}$|^rgba?\([0-9,. ]+\)$|^hsla?\([0-9%,. ]+\)$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const clipStr = (val, maxLen, fallback = '') => {
  if (val === null || val === undefined) return fallback;
  const s = String(val).trim();
  if (!s) return fallback;
  return s.length > maxLen ? s.slice(0, maxLen) : s;
};

const safeColor = (val, fallback = '#1665D8') => {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim();
  if (trimmed.length <= 35 && COLOR_RE.test(trimmed)) return trimmed;
  return fallback;
};

const safeDate = (val, fallback = null) => {
  if (!val || typeof val !== 'string') return fallback;
  const trimmed = val.trim().slice(0, 10);
  if (!DATE_RE.test(trimmed)) return fallback;
  if (trimmed < '2000-01-01' || trimmed > '2100-12-31') return fallback;
  return trimmed;
};

const safeTime = (val, fallback = '08:00') => {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim().slice(0, 5);
  return TIME_RE.test(trimmed) ? trimmed : fallback;
};

const safeHttpUrl = (val, maxLen = 1000) => {
  if (!val || typeof val !== 'string') return null;
  const trimmed = val.trim();
  if (trimmed.length === 0 || trimmed.length > maxLen) return null;
  return /^https?:\/\//i.test(trimmed) ? trimmed : null;
};

const safeNum = (val, fallback = 0) => {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
};

const clampNum = (val, min, max, fallback = null) => {
  if (val === null || val === undefined || val === '') return fallback;
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(Math.max(n, min), max);
};

const isOptionalSchemaError = (err) => {
  if (!err) return false;
  const code = String(err.code || '');
  const msg = String(err.message || '');
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    code === 'PGRST204' ||
    code === '42703' ||
    msg.includes('schema cache') ||
    msg.includes('does not exist')
  );
};

const chunkArray = (arr, size = CHUNK_SIZE) => {
  const out = [];
  for (let i = 0; i < arr.length; i += size) {
    out.push(arr.slice(i, i + size));
  }
  return out;
};

/**
 * Pure builder: converts a local guest snapshot into schema-valid Supabase payloads
 * with deterministic UUID remapping and intact foreign key references.
 */
export const buildMigrationPayloads = (userId, guestData) => {
  const data = guestData && typeof guestData === 'object' ? guestData : {};
  const today = getLocalDateString();
  const idMap = new Map();

  const normalizeId = (rawId) => {
    if (rawId && typeof rawId === 'string') {
      if (idMap.has(rawId)) return idMap.get(rawId);
      if (isValidUUID(rawId)) {
        idMap.set(rawId, rawId);
        return rawId;
      }
      const next = generateUUID();
      idMap.set(rawId, next);
      return next;
    }
    return generateUUID();
  };

  const resolveExistingId = (rawId, allowedSet) => {
    if (!rawId || typeof rawId !== 'string') return null;
    const mapped = idMap.get(rawId) || (isValidUUID(rawId) ? rawId : null);
    if (!mapped) return null;
    return allowedSet.has(mapped) ? mapped : null;
  };

  // Profile
  const activeSemester = Math.min(Math.max(Math.round(safeNum(data.activeSemester || data.profile?.semester, 1)), 1), 14);
  const rawUnlocked = Array.isArray(data.unlockedSemesters) && data.unlockedSemesters.length > 0
    ? data.unlockedSemesters
    : [activeSemester];
  const unlockedSemesters = Array.from(
    new Set(rawUnlocked.map((s) => Math.min(Math.max(Math.round(safeNum(s, 1)), 1), 14)).concat(activeSemester))
  ).sort((a, b) => a - b);

  const monthlyBudget = Math.max(0, safeNum(data.budget?.totalBudget, 1000000));
  const startDayOfMonth = Math.min(Math.max(Math.round(safeNum(data.budget?.startDayOfMonth, 1)), 1), 28);
  const targetGpa = clampNum(data.profile?.targetGpa, 1.0, 4.0, 3.80);

  const profilePayload = {
    id: userId,
    full_name: clipStr(data.profile?.fullName, 150, 'Mahasiswa'),
    university: clipStr(data.profile?.university, 200, ''),
    major: clipStr(data.profile?.major, 200, ''),
    active_semester: activeSemester,
    unlocked_semesters: unlockedSemesters,
    target_gpa: targetGpa,
    start_day_of_month: startDayOfMonth,
    monthly_budget: monthlyBudget,
    budget_categories: normalizeBudgetCategories(data.budget?.categories, monthlyBudget),
    updated_at: new Date().toISOString()
  };

  // Wave 1: Accounts (reject duplicate wallet names; track unambiguous name -> id map)
  const accountIdSet = new Set();
  const accountNameCounts = new Map();
  const duplicateAccountNames = [];
  const rawValidAccounts = (Array.isArray(data.accounts) ? data.accounts : [])
    .filter((a) => a && typeof a === 'object' && clipStr(a.name, 100));

  for (const a of rawValidAccounts) {
    const norm = clipStr(a.name, 100, 'Dompet').trim().toLowerCase();
    accountNameCounts.set(norm, (accountNameCounts.get(norm) || 0) + 1);
  }
  for (const [norm, count] of accountNameCounts.entries()) {
    if (count > 1) duplicateAccountNames.push(norm);
  }

  const accountIdByUniqueName = new Map();
  const seenAccountNorms = new Set();
  const accounts = rawValidAccounts
    .map((a) => {
      const id = normalizeId(a.id);
      const name = clipStr(a.name, 100, 'Dompet').trim();
      const norm = name.toLowerCase();
      if (seenAccountNorms.has(norm)) {
        return null;
      }
      seenAccountNorms.add(norm);
      accountIdSet.add(id);
      if (accountNameCounts.get(norm) === 1) {
        accountIdByUniqueName.set(norm, id);
      }
      return {
        id,
        user_id: userId,
        name,
        type: VALID_ACCOUNT_TYPES.has(a.type) ? a.type : 'bank',
        balance: safeNum(a.balance, 0),
        icon: clipStr(a.icon, 20, '💳'),
        color: safeColor(a.color, '#1665D8'),
        is_primary: Boolean(a.isPrimary),
        account_number: clipStr(a.accountNumber, 80, '') || null,
        notes: clipStr(a.notes, 500, '') || null,
        archived_at: a.archivedAt || a.archived_at || null
      };
    })
    .filter(Boolean);

  const resolveUniqueAccountId = (rawId, rawName) => {
    const byId = resolveExistingId(rawId, accountIdSet);
    if (byId) return byId;
    if (!rawName) return null;
    return accountIdByUniqueName.get(String(rawName).trim().toLowerCase()) || null;
  };

  // Wave 1: Courses
  const courseIdSet = new Set();
  const rawCourses = Array.isArray(data.courses) ? data.courses : [];
  const courses = rawCourses
    .filter((c) => c && typeof c === 'object' && clipStr(c.name, 200))
    .map((c) => {
      const id = normalizeId(c.id);
      courseIdSet.add(id);
      const dayCandidate = clipStr(c.dayOfWeek, 20, 'Senin');
      return {
        id,
        user_id: userId,
        semester: Math.min(Math.max(Math.round(safeNum(c.semester, activeSemester)), 1), 14),
        code: clipStr(c.code, 30, 'MK'),
        name: clipStr(c.name, 200),
        sks: Math.min(Math.max(Math.round(safeNum(c.sks, 3)), 0), 24),
        lecturer: clipStr(c.lecturer, 150, ''),
        room: clipStr(c.room, 100, ''),
        day_of_week: VALID_DAYS.has(dayCandidate) ? dayCandidate : 'Senin',
        start_time: safeTime(c.startTime, '08:00'),
        end_time: safeTime(c.endTime, '10:30'),
        color: safeColor(c.color, '#1665D8'),
        grade_letter: clipStr(c.grade?.letter, 10, 'E'),
        grade_point: clampNum(c.grade?.point, 0, 4, 0),
        is_graded: Boolean(c.grade?.isGraded)
      };
    });

  // Wave 1: Debts
  const debtIdSet = new Set();
  const debts = (Array.isArray(data.debts) ? data.debts : [])
    .filter((d) => d && typeof d === 'object' && clipStr(d.personName, 150))
    .map((d) => {
      const id = normalizeId(d.id);
      debtIdSet.add(id);
      const type = VALID_DEBT_TYPES.has(d.type) ? d.type : 'payable';
      const totalAmount = Math.max(0, safeNum(d.totalAmount ?? d.amount, 0));
      const remainingAmount = Math.max(0, safeNum(d.remainingAmount ?? totalAmount, 0));
      return {
        id,
        user_id: userId,
        type,
        affects_balance: Boolean(d.affectsBalance),
        person_name: clipStr(d.personName, 150),
        person_avatar: clipStr(d.personAvatar, 20, type === 'receivable' ? '🧑' : '🤝'),
        description: clipStr(d.description, 500, ''),
        total_amount: totalAmount,
        remaining_amount: remainingAmount,
        account_id: resolveUniqueAccountId(d.accountId || d.account_id, d.accountName),
        account_name: clipStr(d.accountName, 100, '') || null,
        created_date: safeDate(d.createdDate, today),
        due_date: safeDate(d.dueDate, null),
        status: VALID_DEBT_STATUSES.has(d.status) ? d.status : 'active',
        settled_date: safeDate(d.settledDate, null),
        payments: Array.isArray(d.payments) ? d.payments : []
      };
    });

  // Wave 1: Bills
  const bills = (Array.isArray(data.bills) ? data.bills : [])
    .filter((b) => b && typeof b === 'object' && clipStr(b.title || b.name, 200))
    .map((b) => ({
      id: normalizeId(b.id),
      user_id: userId,
      name: clipStr(b.title || b.name, 200),
      amount: Math.max(0, safeNum(b.amount, 0)),
      due_date: clipStr(b.dueDate || b.due_date, 50, '1'),
      category: clipStr(b.category, 100, 'Kost & Rumah'),
      is_paid: Boolean(b.isPaid)
    }));

  // Wave 1: Savings Targets
  const savingsTargets = (Array.isArray(data.savingsTargets) ? data.savingsTargets : [])
    .filter((t) => t && typeof t === 'object' && clipStr(t.title, 200))
    .map((t) => ({
      id: normalizeId(t.id),
      user_id: userId,
      title: clipStr(t.title, 200),
      target_amount: Math.max(0, safeNum(t.targetAmount, 0)),
      current_amount: Math.max(0, safeNum(t.currentAmount, 0)),
      deadline: safeDate(t.deadline, null),
      category: clipStr(t.category, 100, 'Pendidikan'),
      icon: clipStr(t.icon, 20, '🎯')
    }));

  // Wave 1: Doctor Visits (pre-register IDs; transaction_id resolved after transactions built)
  const visitIdSet = new Set();
  const rawVisits = (Array.isArray(data.doctorVisits) ? data.doctorVisits : []).filter((v) => v && typeof v === 'object');
  const visitsIntermediate = rawVisits.map((v) => {
    const id = normalizeId(v.id);
    visitIdSet.add(id);
    return { raw: v, id };
  });

  // Wave 2: Transactions
  const txIdSet = new Set();
  const transactions = (Array.isArray(data.transactions) ? data.transactions : [])
    .filter((tx) => tx && typeof tx === 'object')
    .map((tx) => {
      const id = normalizeId(tx.id);
      txIdSet.add(id);
      const accountName = clipStr(tx.accountName, 100, '') || null;
      const toAccountName = tx.type === 'transfer' ? (clipStr(tx.toAccountName || tx.to_account_name, 100, '') || null) : null;
      const resolvedAccountId = resolveUniqueAccountId(tx.accountId || tx.account_id, accountName);
      const resolvedToAccountId = tx.type === 'transfer'
        ? resolveUniqueAccountId(tx.toAccountId || tx.to_account_id, toAccountName)
        : null;
      return {
        id,
        user_id: userId,
        account_id: resolvedAccountId,
        to_account_id: resolvedToAccountId,
        account_name: accountName,
        to_account_name: toAccountName,
        type: VALID_TX_TYPES.has(tx.type) ? tx.type : 'expense',
        amount: Math.max(0, safeNum(tx.amount, 0)),
        category: clipStr(tx.category, 100, 'Lainnya'),
        merchant: clipStr(tx.merchant, 200, ''),
        note: clipStr(tx.note, 500, ''),
        icon: clipStr(tx.icon, 20, '💸'),
        date: safeDate(tx.date, today),
        debt_id: resolveExistingId(tx.debtId, debtIdSet)
      };
    });

  // Finalize Doctor Visits (now txIdSet is ready)
  const doctorVisits = visitsIntermediate.map(({ raw: v, id }) => ({
    id,
    user_id: userId,
    visit_date: safeDate(v.visitDate, today),
    doctor_name: clipStr(v.doctorName, 150, ''),
    facility_name: clipStr(v.facilityName, 200, ''),
    specialty: clipStr(v.specialty, 120, ''),
    diagnosis: clipStr(v.diagnosis, 500, ''),
    notes: clipStr(v.notes, 1000, ''),
    cost: Math.max(0, safeNum(v.cost, 0)),
    account_id: resolveUniqueAccountId(v.accountId || v.account_id, v.accountName),
    account_name: clipStr(v.accountName, 100, '') || null,
    transaction_id: resolveExistingId(v.transactionId, txIdSet),
    next_visit_date: safeDate(v.nextVisitDate, null)
  }));

  // Wave 2: Assignments
  const assignments = (Array.isArray(data.assignments) ? data.assignments : [])
    .filter((a) => a && typeof a === 'object' && clipStr(a.title, 250))
    .map((a) => {
      let deadlineIso = new Date().toISOString();
      if (a.deadline) {
        const d = new Date(a.deadline);
        if (!Number.isNaN(d.getTime())) deadlineIso = d.toISOString();
      }
      return {
        id: normalizeId(a.id),
        user_id: userId,
        course_id: resolveExistingId(a.courseId, courseIdSet),
        course_name: clipStr(a.courseName, 200, '') || null,
        semester: Math.min(Math.max(Math.round(safeNum(a.semester, activeSemester)), 1), 14),
        title: clipStr(a.title, 250),
        description: clipStr(a.description, 2000, ''),
        deadline: deadlineIso,
        priority: VALID_ASG_PRIORITIES.has(a.priority) ? a.priority : 'medium',
        status: VALID_ASG_STATUSES.has(a.status) ? a.status : 'pending'
      };
    });

  // Wave 2: Course Notes
  const courseNotes = (Array.isArray(data.courseNotes) ? data.courseNotes : [])
    .filter((n) => n && typeof n === 'object' && clipStr(n.topic, 250))
    .map((n) => ({
      id: normalizeId(n.id),
      user_id: userId,
      course_id: resolveExistingId(n.courseId, courseIdSet),
      course_name: clipStr(n.courseName, 200, '') || null,
      semester: Math.min(Math.max(Math.round(safeNum(n.semester, activeSemester)), 1), 14),
      week_number: Math.min(Math.max(Math.round(safeNum(n.weekNumber, 1)), 1), 32),
      topic: clipStr(n.topic, 250),
      content: typeof n.content === 'string' ? n.content : '',
      material_url: safeHttpUrl(n.materialUrl, 1000)
    }));

  // Wave 2: Attendance (flattened from courses[].attendance)
  const attendanceMap = new Map();
  rawCourses.forEach((c) => {
    const mappedCourseId = resolveExistingId(c?.id, courseIdSet);
    if (!mappedCourseId || !Array.isArray(c.attendance)) return;
    c.attendance.forEach((att) => {
      const meetingNumber = Math.round(safeNum(att?.meeting ?? att?.meetingNumber ?? att?.meeting_number, 0));
      const status = att?.status;
      if (meetingNumber < 1 || meetingNumber > 16) return;
      if (!VALID_ATTENDANCE_STATUSES.has(status)) return;
      const key = `${mappedCourseId}_${meetingNumber}`;
      attendanceMap.set(key, {
        user_id: userId,
        course_id: mappedCourseId,
        meeting_number: meetingNumber,
        status
      });
    });
  });
  const attendance = Array.from(attendanceMap.values());

  // Wave 2: Medications
  const medications = (Array.isArray(data.medications) ? data.medications : [])
    .filter((m) => m && typeof m === 'object' && clipStr(m.name, 200))
    .map((m) => ({
      id: normalizeId(m.id),
      user_id: userId,
      name: clipStr(m.name, 200),
      dosage: clipStr(m.dosage, 100, ''),
      form: VALID_MED_FORMS.has(m.form) ? m.form : 'tablet',
      instructions: clipStr(m.instructions, 500, ''),
      schedule_times: Array.isArray(m.scheduleTimes) ? m.scheduleTimes : [],
      start_date: safeDate(m.startDate, today),
      end_date: safeDate(m.endDate, null),
      stock_remaining: m.stockRemaining !== null && m.stockRemaining !== undefined && m.stockRemaining !== ''
        ? Math.max(0, Math.round(safeNum(m.stockRemaining, 0)))
        : null,
      status: VALID_MED_STATUSES.has(m.status) ? m.status : 'active',
      dose_logs: Array.isArray(m.doseLogs) ? m.doseLogs : [],
      doctor_visit_id: resolveExistingId(m.doctorVisitId, visitIdSet),
      cost: Math.max(0, safeNum(m.cost, 0)),
      account_id: resolveUniqueAccountId(m.accountId || m.account_id, m.accountName),
      account_name: clipStr(m.accountName, 100, '') || null,
      transaction_id: resolveExistingId(m.transactionId, txIdSet)
    }));

  // Wave 3: Fuel Settings
  const fs = data.fuelSettings && typeof data.fuelSettings === 'object' ? data.fuelSettings : null;
  const fuelSettingsPayload = fs
    ? {
        user_id: userId,
        motor_name: clipStr(fs.motorName, 120, 'Motor Saya'),
        motor_type: clipStr(fs.motorType, 60, 'Matic'),
        tank_capacity: Math.max(0.1, safeNum(fs.tankCapacity, 4.2)),
        current_tank_level: clampNum(fs.currentTankLevel, 0, 100, 50),
        current_odometer: clampNum(fs.currentOdometer, 0, 9999999, 0),
        province_slug: clipStr(fs.provinceSlug, 100, 'jawa-timur'),
        province_name: clipStr(fs.provinceName, 150, 'Jawa Timur'),
        last_price_sync: fs.lastPriceSync || null,
        fuel_prices: fs.fuelPrices && typeof fs.fuelPrices === 'object' ? fs.fuelPrices : {},
        updated_at: new Date().toISOString()
      }
    : null;

  // Wave 3: Fuel Logs
  const fuelLogs = (Array.isArray(data.fuelLogs) ? data.fuelLogs : [])
    .filter((f) => f && typeof f === 'object')
    .map((f) => ({
      id: normalizeId(f.id),
      user_id: userId,
      date: safeDate(f.date, today),
      fuel_type: clipStr(f.fuelType, 60, 'pertalite'),
      amount: Math.max(0, safeNum(f.amount, 0)),
      liters: Math.max(0, safeNum(f.liters, 0)),
      price_per_liter: Math.max(0, safeNum(f.pricePerLiter, 0)),
      station: clipStr(f.station, 150, ''),
      odometer: clampNum(f.odometer, 0, 9999999, null),
      tank_level: clampNum(f.tankLevel, 0, 100, 100),
      note: clipStr(f.note, 500, ''),
      account_id: resolveUniqueAccountId(f.accountId || f.account_id, f.accountName),
      account_name: clipStr(f.accountName, 100, '') || null,
      transaction_id: resolveExistingId(f.transactionId, txIdSet)
    }));

  // Wave 3: Maintenance Schedules (dedupe by component_key)
  const schedMap = new Map();
  (Array.isArray(data.maintenanceSchedules) ? data.maintenanceSchedules : []).forEach((s) => {
    const key = clipStr(s?.componentKey, 100);
    if (!key) return;
    schedMap.set(key, {
      id: normalizeId(s.id),
      user_id: userId,
      component_key: key,
      label: clipStr(s.label, 150, key),
      category: clipStr(s.category, 60, 'fluid'),
      interval_km: Math.max(0, Math.round(safeNum(s.intervalKm, 0))),
      interval_months: Math.max(0, Math.round(safeNum(s.intervalMonths, 0))),
      last_service_km: clampNum(s.lastServiceKm, 0, 9999999, null),
      last_service_date: safeDate(s.lastServiceDate, null),
      last_brand: clipStr(s.lastBrand, 120, ''),
      estimated_cost: Math.max(0, safeNum(s.estimatedCost, 0)),
      tip: clipStr(s.tip, 500, ''),
      is_active: s.isActive !== false,
      is_custom: Boolean(s.isCustom),
      updated_at: new Date().toISOString()
    });
  });
  const maintenanceSchedules = Array.from(schedMap.values());

  // Wave 3: Maintenance Logs
  const maintenanceLogs = (Array.isArray(data.maintenanceLogs) ? data.maintenanceLogs : [])
    .filter((l) => l && typeof l === 'object')
    .map((l) => ({
      id: normalizeId(l.id),
      user_id: userId,
      date: safeDate(l.date, today),
      odometer: clampNum(l.odometer, 0, 9999999, null),
      items: Array.isArray(l.items) ? l.items : [],
      total_cost: Math.max(0, safeNum(l.totalCost, 0)),
      workshop_name: clipStr(l.workshopName, 150, ''),
      oil_brand: clipStr(l.oilBrand, 120, ''),
      note: clipStr(l.note, 500, ''),
      account_id: resolveUniqueAccountId(l.accountId || l.account_id, l.accountName),
      account_name: clipStr(l.accountName, 100, '') || null,
      transaction_id: resolveExistingId(l.transactionId, txIdSet)
    }));

  // Wellness JSONB payload
  const waterTarget = Number(data.waterIntakeTarget);
  const hasWellness =
    (Array.isArray(data.waterIntakeLogs) && data.waterIntakeLogs.length > 0) ||
    (Array.isArray(data.sleepLogs) && data.sleepLogs.length > 0) ||
    (Array.isArray(data.bmiLogs) && data.bmiLogs.length > 0) ||
    (Array.isArray(data.moodLogs) && data.moodLogs.length > 0) ||
    (Array.isArray(data.habitLogs) && data.habitLogs.length > 0) ||
    (Array.isArray(data.symptomLogs) && data.symptomLogs.length > 0) ||
    (Array.isArray(data.focusBreathLogs) && data.focusBreathLogs.length > 0) ||
    (Number.isFinite(waterTarget) && waterTarget !== 2000);

  const wellnessPayload = hasWellness
    ? {
        user_id: userId,
        water_intake_target: Math.max(200, Math.round(safeNum(data.waterIntakeTarget, 2000))),
        water_intake_logs: Array.isArray(data.waterIntakeLogs) ? data.waterIntakeLogs : [],
        sleep_logs: Array.isArray(data.sleepLogs) ? data.sleepLogs : [],
        bmi_logs: Array.isArray(data.bmiLogs) ? data.bmiLogs : [],
        mood_logs: Array.isArray(data.moodLogs) ? data.moodLogs : [],
        daily_habits: Array.isArray(data.dailyHabits) && data.dailyHabits.length > 0 ? data.dailyHabits : DEFAULT_DAILY_HABITS,
        habit_logs: Array.isArray(data.habitLogs) ? data.habitLogs : [],
        symptom_logs: Array.isArray(data.symptomLogs) ? data.symptomLogs : [],
        focus_breath_logs: Array.isArray(data.focusBreathLogs) ? data.focusBreathLogs : [],
        wellness_preferences: data.wellnessPreferences && typeof data.wellnessPreferences === 'object'
          ? data.wellnessPreferences
          : DEFAULT_WELLNESS_PREFERENCES,
        updated_at: new Date().toISOString()
      }
    : null;

  return {
    profilePayload,
    accounts,
    duplicateAccountNames,
    courses,
    debts,
    bills,
    savingsTargets,
    doctorVisits,
    transactions,
    assignments,
    courseNotes,
    attendance,
    medications,
    fuelSettingsPayload,
    fuelLogs,
    maintenanceSchedules,
    maintenanceLogs,
    wellnessPayload
  };
};

/**
 * Checks whether a Supabase account already contains user data.
 * Used to strictly enforce fresh-account-only linking from Guest Mode.
 */
export const checkCloudAccountHasData = async (userId) => {
  if (!isSupabaseConfigured() || !supabase || !userId) return false;
  try {
    const [profRes, accRes, txRes, courseRes, debtRes] = await Promise.all([
      supabase.from('profiles').select('id').eq('id', userId).maybeSingle(),
      supabase.from('accounts').select('id', { count: 'exact', head: true }).eq('user_id', userId),
      supabase.from('transactions').select('id', { count: 'exact', head: true }).eq('user_id', userId),
      supabase.from('courses').select('id', { count: 'exact', head: true }).eq('user_id', userId),
      supabase.from('debts').select('id', { count: 'exact', head: true }).eq('user_id', userId)
    ]);

    const firstErr = [profRes, accRes, txRes, courseRes, debtRes].find((r) => r?.error)?.error;
    if (firstErr) throw firstErr;

    if (profRes?.data?.id) return true;
    if ((accRes?.count || 0) > 0) return true;
    if ((txRes?.count || 0) > 0) return true;
    if ((courseRes?.count || 0) > 0) return true;
    if ((debtRes?.count || 0) > 0) return true;

    return false;
  } catch (err) {
    console.warn('checkCloudAccountHasData error:', err);
    // Fail-safe: treat as existing so we never accidentally overwrite an account on transient error
    throw err;
  }
};

const upsertChunked = async (table, rows, onConflict, { optional = false, stripColumnsOnSchemaErr = [] } = {}) => {
  if (!rows || rows.length === 0) return { ok: true, count: 0 };
  const chunks = chunkArray(rows, CHUNK_SIZE);
  let total = 0;

  for (const chunk of chunks) {
    let { error } = await supabase.from(table).upsert(chunk, { onConflict });

    if (error && stripColumnsOnSchemaErr.length > 0 && isOptionalSchemaError(error)) {
      const fallbackChunk = chunk.map((row) => {
        const clone = { ...row };
        stripColumnsOnSchemaErr.forEach((col) => {
          delete clone[col];
        });
        return clone;
      });
      const retry = await supabase.from(table).upsert(fallbackChunk, { onConflict });
      error = retry.error;
    }

    if (error) {
      if (optional && isOptionalSchemaError(error)) {
        return { ok: true, count: total, skipped: true };
      }
      return { ok: false, error: error.message || 'Gagal menyimpan data ke cloud.' };
    }
    total += chunk.length;
  }

  return { ok: true, count: total };
};

const dataUrlToBlob = async (dataUrl) => {
  const res = await fetch(dataUrl);
  return await res.blob();
};

/**
 * Migrates a local guest snapshot into a fresh Supabase account in 3 topological waves.
 * Safe to retry (idempotent upserts).
 */
export const migrateGuestDataToCloud = async (userId, guestData, { onProgress, localAvatar } = {}) => {
  if (!isSupabaseConfigured() || !supabase || !userId) {
    return {
      success: false,
      counts: {},
      errors: [{ table: 'connection', message: 'Layanan cloud belum aktif.' }]
    };
  }

  const report = (label) => {
    if (typeof onProgress === 'function') onProgress(label);
  };

  const errors = [];
  const p = buildMigrationPayloads(userId, guestData);

  if (p.duplicateAccountNames && p.duplicateAccountNames.length > 0) {
    return {
      success: false,
      error: `Ditemukan nama dompet duplikat (${p.duplicateAccountNames.join(', ')}). Ganti nama dompet agar unik terlebih dahulu sebelum migrasi ke cloud.`,
      errors: [{ table: 'accounts', message: 'Duplicate account names detected' }]
    };
  }

  // Wave 1: Root entities
  report('Menyiapkan profil, dompet, dan mata kuliah...');
  const profRes = await upsertChunked('profiles', [p.profilePayload], 'id');
  if (!profRes.ok) errors.push({ table: 'profiles', message: profRes.error });

  const wave1 = [
    ['accounts', p.accounts, 'id', { stripColumnsOnSchemaErr: ['archived_at'] }],
    ['courses', p.courses, 'id', {}],
    ['debts', p.debts, 'id', { optional: true, stripColumnsOnSchemaErr: ['account_id'] }],
    ['bills', p.bills, 'id', {}],
    ['savings_targets', p.savingsTargets, 'id', {}]
  ];

  for (const [table, rows, conflict, opts] of wave1) {
    if (rows.length === 0) continue;
    const res = await upsertChunked(table, rows, conflict, opts);
    if (!res.ok) errors.push({ table, message: res.error });
  }

  // Wave 2: Transactions & Course children
  report('Memindahkan transaksi, tugas, catatan, dan presensi...');
  const txRes = await upsertChunked('transactions', p.transactions, 'id', {
    stripColumnsOnSchemaErr: ['to_account_id', 'to_account_name']
  });
  if (!txRes.ok) errors.push({ table: 'transactions', message: txRes.error });

  const wave2 = [
    ['assignments', p.assignments, 'id', {}],
    ['course_notes', p.courseNotes, 'id', {}],
    ['attendance', p.attendance, 'user_id,course_id,meeting_number', {}],
    ['doctor_visits', p.doctorVisits, 'id', { optional: true, stripColumnsOnSchemaErr: ['account_id'] }]
  ];

  for (const [table, rows, conflict, opts] of wave2) {
    if (rows.length === 0) continue;
    const res = await upsertChunked(table, rows, conflict, opts);
    if (!res.ok) errors.push({ table, message: res.error });
  }

  if (p.medications.length > 0) {
    const medRes = await upsertChunked('medications', p.medications, 'id', {
      optional: true,
      stripColumnsOnSchemaErr: ['account_id']
    });
    if (!medRes.ok) errors.push({ table: 'medications', message: medRes.error });
  }

  // Wave 3: Fuel, Maintenance, & Wellness
  report('Memindahkan data kendaraan dan SehatKu...');
  if (p.fuelSettingsPayload) {
    const fsRes = await upsertChunked('fuel_settings', [p.fuelSettingsPayload], 'user_id', { optional: true });
    if (!fsRes.ok) errors.push({ table: 'fuel_settings', message: fsRes.error });
  }

  if (p.fuelLogs.length > 0) {
    const flRes = await upsertChunked('fuel_logs', p.fuelLogs, 'id', {
      optional: true,
      stripColumnsOnSchemaErr: ['transaction_id', 'account_id', 'account_name']
    });
    if (!flRes.ok) errors.push({ table: 'fuel_logs', message: flRes.error });
  }

  if (p.maintenanceSchedules.length > 0) {
    const msRes = await upsertChunked('maintenance_schedules', p.maintenanceSchedules, 'user_id,component_key', {
      optional: true
    });
    if (!msRes.ok) errors.push({ table: 'maintenance_schedules', message: msRes.error });
  }

  if (p.maintenanceLogs.length > 0) {
    const mlRes = await upsertChunked('maintenance_logs', p.maintenanceLogs, 'id', {
      optional: true,
      stripColumnsOnSchemaErr: ['account_id']
    });
    if (!mlRes.ok) errors.push({ table: 'maintenance_logs', message: mlRes.error });
  }

  if (p.wellnessPayload) {
    const wRes = await upsertChunked('user_wellness', [p.wellnessPayload], 'user_id', {
      optional: true,
      stripColumnsOnSchemaErr: [
        'daily_habits',
        'habit_logs',
        'symptom_logs',
        'focus_breath_logs',
        'wellness_preferences'
      ]
    });
    if (!wRes.ok) errors.push({ table: 'user_wellness', message: wRes.error });
  }

  // Best-effort avatar upload (never fails overall migration)
  if (localAvatar && typeof localAvatar === 'string' && localAvatar.startsWith('data:image/')) {
    report('Mengunggah foto profil...');
    try {
      const blob = await dataUrlToBlob(localAvatar);
      const uploadRes = await storageService.uploadAvatar(userId, blob);
      const uploadedUrl = typeof uploadRes === 'string' ? uploadRes : uploadRes?.publicUrl;
      if (uploadedUrl) {
        await supabase.from('profiles').update({ avatar_url: uploadedUrl }).eq('id', userId);
      }
    } catch (err) {
      console.warn('Best-effort local avatar migration skipped:', err);
    }
  }

  const counts = {
    accounts: p.accounts.length,
    transactions: p.transactions.length,
    courses: p.courses.length,
    assignments: p.assignments.length,
    courseNotes: p.courseNotes.length,
    attendance: p.attendance.length,
    bills: p.bills.length,
    savingsTargets: p.savingsTargets.length,
    debts: p.debts.length,
    fuelLogs: p.fuelLogs.length,
    maintenanceSchedules: p.maintenanceSchedules.length,
    maintenanceLogs: p.maintenanceLogs.length,
    doctorVisits: p.doctorVisits.length,
    medications: p.medications.length,
    wellness: p.wellnessPayload ? 1 : 0
  };

  return {
    success: errors.length === 0,
    counts,
    errors
  };
};
