import {
  INITIAL_DATA,
  CLEAN_DATA,
  DEFAULT_DAILY_HABITS,
  DEFAULT_WELLNESS_PREFERENCES,
  normalizeBudgetCategories,
  normalizeCategoryName
} from '../constants/initialData';
import { supabase, isSupabaseConfigured } from './supabase';
import { profileService, dataSyncService, cloudService } from './supabaseService';
import { getLocalDateString } from '../utils/formatters';
import { backfillLocalAccountIds } from '../utils/financeLedger';

const BASE_STORAGE_KEY = 'mykuliahlife_app_data';
const LEGACY_STORAGE_KEY = 'myuang_app_data';
const SESSION_MODE_KEY = 'mkl_session_mode';
const GUEST_INITIALIZED_KEY = 'mkl_guest_initialized';
const PENDING_MIGRATION_KEY = 'mkl_pending_guest_migration';

export const getStorageKey = (userId = null) => {
  return userId ? `${BASE_STORAGE_KEY}_${userId}` : `${BASE_STORAGE_KEY}_guest`;
};

export const getLegacyStorageKey = (userId = null) => {
  return userId ? `${LEGACY_STORAGE_KEY}_${userId}` : `${LEGACY_STORAGE_KEY}_guest`;
};

export const getSessionMode = () => {
  try {
    const val = localStorage.getItem(SESSION_MODE_KEY);
    return val === 'guest' ? 'guest' : null;
  } catch {
    return null;
  }
};

export const setSessionMode = (mode) => {
  try {
    if (mode === 'guest') {
      localStorage.setItem(SESSION_MODE_KEY, 'guest');
    } else {
      localStorage.removeItem(SESSION_MODE_KEY);
    }
  } catch {
    // ignore storage errors
  }
};

export const isGuestInitialized = () => {
  try {
    return localStorage.getItem(GUEST_INITIALIZED_KEY) === '1';
  } catch {
    return false;
  }
};

export const markGuestInitialized = (value = true) => {
  try {
    if (value) {
      localStorage.setItem(GUEST_INITIALIZED_KEY, '1');
    } else {
      localStorage.removeItem(GUEST_INITIALIZED_KEY);
    }
  } catch {
    // ignore storage errors
  }
};

export const getPendingGuestMigration = () => {
  try {
    const raw = localStorage.getItem(PENDING_MIGRATION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && parsed.source === 'guest') {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
};

export const setPendingGuestMigration = (provider = 'email') => {
  try {
    localStorage.setItem(
      PENDING_MIGRATION_KEY,
      JSON.stringify({
        source: 'guest',
        provider: provider === 'google' ? 'google' : 'email',
        startedAt: new Date().toISOString()
      })
    );
  } catch {
    // ignore storage errors
  }
};

export const clearPendingGuestMigration = () => {
  try {
    localStorage.removeItem(PENDING_MIGRATION_KEY);
  } catch {
    // ignore storage errors
  }
};

export const isDemoSnapshot = (snapshot) => {
  if (!snapshot || typeof snapshot !== 'object') return false;
  const email = (snapshot.profile?.email || '').trim().toLowerCase();
  const name = (snapshot.profile?.fullName || '').trim().toLowerCase();
  return email === 'demo@mahasiswa.id' || name === 'mahasiswa demo';
};

export const countGuestDataItems = (snapshot) => {
  if (!snapshot || typeof snapshot !== 'object') {
    return {
      accounts: 0,
      transactions: 0,
      courses: 0,
      assignments: 0,
      courseNotes: 0,
      bills: 0,
      savingsTargets: 0,
      debts: 0,
      fuelLogs: 0,
      maintenanceSchedules: 0,
      maintenanceLogs: 0,
      doctorVisits: 0,
      medications: 0,
      wellnessLogs: 0,
      total: 0
    };
  }

  const countArr = (arr) => (Array.isArray(arr) ? arr.length : 0);
  const wellnessLogs =
    countArr(snapshot.waterIntakeLogs) +
    countArr(snapshot.sleepLogs) +
    countArr(snapshot.bmiLogs) +
    countArr(snapshot.moodLogs) +
    countArr(snapshot.habitLogs) +
    countArr(snapshot.symptomLogs) +
    countArr(snapshot.focusBreathLogs);

  const counts = {
    accounts: countArr(snapshot.accounts),
    transactions: countArr(snapshot.transactions),
    courses: countArr(snapshot.courses),
    assignments: countArr(snapshot.assignments),
    courseNotes: countArr(snapshot.courseNotes),
    bills: countArr(snapshot.bills),
    savingsTargets: countArr(snapshot.savingsTargets),
    debts: countArr(snapshot.debts),
    fuelLogs: countArr(snapshot.fuelLogs),
    maintenanceSchedules: countArr(snapshot.maintenanceSchedules),
    maintenanceLogs: countArr(snapshot.maintenanceLogs),
    doctorVisits: countArr(snapshot.doctorVisits),
    medications: countArr(snapshot.medications),
    wellnessLogs
  };

  counts.total =
    counts.transactions +
    counts.courses +
    counts.assignments +
    counts.courseNotes +
    counts.bills +
    counts.savingsTargets +
    counts.debts +
    counts.fuelLogs +
    counts.maintenanceSchedules +
    counts.maintenanceLogs +
    counts.doctorVisits +
    counts.medications +
    counts.wellnessLogs;

  return counts;
};

export const hasMeaningfulGuestData = (snapshot) => {
  if (!snapshot || typeof snapshot !== 'object' || isDemoSnapshot(snapshot)) {
    return false;
  }

  const counts = countGuestDataItems(snapshot);
  if (counts.total > 0) return true;

  const hasCustomProfile = Boolean(
    (snapshot.profile?.fullName && snapshot.profile.fullName.trim() !== '' && snapshot.profile.fullName.trim().toLowerCase() !== 'mahasiswa') ||
    (snapshot.profile?.university && snapshot.profile.university.trim() !== '') ||
    (snapshot.profile?.major && snapshot.profile.major.trim() !== '')
  );
  if (hasCustomProfile) return true;

  const accounts = Array.isArray(snapshot.accounts) ? snapshot.accounts : [];
  if (accounts.length > 1) return true;
  if (accounts.length === 1 && (Number(accounts[0]?.balance) !== 0 || (accounts[0]?.id && accounts[0].id !== 'acc-clean-1'))) {
    return true;
  }

  return false;
};

export const clearGuestLocalData = () => {
  try {
    localStorage.removeItem(getStorageKey(null));
    localStorage.removeItem(getLegacyStorageKey(null));
    localStorage.removeItem(SESSION_MODE_KEY);
    localStorage.removeItem(GUEST_INITIALIZED_KEY);
    localStorage.removeItem(PENDING_MIGRATION_KEY);
  } catch {
    // ignore storage errors
  }
};

export const loadLocalData = (userId = null) => {
  try {
    const key = getStorageKey(userId);
    let raw = localStorage.getItem(key);
    if (!raw) {
      const legacyKey = getLegacyStorageKey(userId);
      raw = localStorage.getItem(legacyKey);
    }
    if (raw) {
      const parsed = JSON.parse(raw);
      if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
        return CLEAN_DATA;
      }

      // Eliminate prototype pollution threats
      delete parsed.__proto__;
      delete parsed.constructor;
      delete parsed.prototype;

      if (parsed.budget) {
        const tot = Number(parsed.budget.totalBudget) || 1000000;
        parsed.budget.categories = normalizeBudgetCategories(parsed.budget.categories, tot);
      }
      if (Array.isArray(parsed.transactions)) {
        parsed.transactions = parsed.transactions.map(t => {
          let txDate = t.date;
          const createdAt = t.createdAt || t.created_at;
          if (createdAt && t.date) {
            const createdLocal = new Date(createdAt);
            const localCreatedDate = getLocalDateString(createdLocal);
            if (!isNaN(createdLocal.getTime()) && localCreatedDate && localCreatedDate !== t.date) {
              const utcCreatedDate = createdLocal.toISOString().slice(0, 10);
              const tzOffsetHours = Math.ceil(-createdLocal.getTimezoneOffset() / 60);
              if (tzOffsetHours > 0 && utcCreatedDate === t.date && createdLocal.getHours() < tzOffsetHours) {
                txDate = localCreatedDate;
              }
            }
          }
          return {
            ...t,
            date: txDate,
            toAccountName: t.toAccountName || t.to_account_name || null,
            category: t.type === 'transfer' ? 'Transfer Antar Akun' : normalizeCategoryName(t.category)
          };
        });
      }
      // Ensure consistency for activeSemester and unlockedSemesters
      const safeActiveSemester = Math.min(
        Math.max(Number(parsed.activeSemester) || Number(parsed.profile?.semester) || 1, 1),
        14
      );
      parsed.activeSemester = safeActiveSemester;
      if (parsed.profile && typeof parsed.profile === 'object') {
        parsed.profile.semester = safeActiveSemester;
      }
      if (!Array.isArray(parsed.unlockedSemesters) || parsed.unlockedSemesters.length === 0) {
        parsed.unlockedSemesters = [safeActiveSemester];
      } else if (!parsed.unlockedSemesters.includes(safeActiveSemester)) {
        parsed.unlockedSemesters = Array.from(new Set([...parsed.unlockedSemesters, safeActiveSemester])).sort((a, b) => a - b);
      }

      // Sanitize old stale developer cache if present in localStorage
      if (parsed.profile?.fullName === 'Han (Farhan)') {
        parsed.profile.fullName = '';
        parsed.profile.email = '';
      }
      if (Array.isArray(parsed.accounts) && parsed.accounts.some(a => a.name === 'Sea Bank' && a.balance === 5313358)) {
        parsed.accounts = CLEAN_DATA.accounts;
      }

      const hydrated = {
        ...CLEAN_DATA,
        ...parsed,
        accounts: Array.isArray(parsed.accounts) ? parsed.accounts : CLEAN_DATA.accounts,
        transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
        courses: Array.isArray(parsed.courses) ? parsed.courses : [],
        assignments: Array.isArray(parsed.assignments) ? parsed.assignments : [],
        courseNotes: Array.isArray(parsed.courseNotes) ? parsed.courseNotes : [],
        semesters: Array.isArray(parsed.semesters) ? parsed.semesters : [],
        fuelLogs: Array.isArray(parsed.fuelLogs) ? parsed.fuelLogs : [],
        fuelSettings: (typeof parsed.fuelSettings === 'object' && parsed.fuelSettings !== null && !Array.isArray(parsed.fuelSettings))
          ? { ...CLEAN_DATA.fuelSettings, ...parsed.fuelSettings }
          : CLEAN_DATA.fuelSettings,
        bills: Array.isArray(parsed.bills) ? parsed.bills : [],
        savingsTargets: Array.isArray(parsed.savingsTargets) ? parsed.savingsTargets : [],
        debts: Array.isArray(parsed.debts) ? parsed.debts : [],
        maintenanceSchedules: Array.isArray(parsed.maintenanceSchedules) ? parsed.maintenanceSchedules : [],
        maintenanceLogs: Array.isArray(parsed.maintenanceLogs) ? parsed.maintenanceLogs : [],
        doctorVisits: Array.isArray(parsed.doctorVisits) ? parsed.doctorVisits : [],
        medications: Array.isArray(parsed.medications) ? parsed.medications : [],
        waterIntakeLogs: Array.isArray(parsed.waterIntakeLogs) ? parsed.waterIntakeLogs : [],
        waterIntakeTarget: Number(parsed.waterIntakeTarget) || 2000,
        sleepLogs: Array.isArray(parsed.sleepLogs) ? parsed.sleepLogs : [],
        bmiLogs: Array.isArray(parsed.bmiLogs) ? parsed.bmiLogs : [],
        moodLogs: Array.isArray(parsed.moodLogs) ? parsed.moodLogs : [],
        dailyHabits: Array.isArray(parsed.dailyHabits) && parsed.dailyHabits.length > 0 ? parsed.dailyHabits : DEFAULT_DAILY_HABITS,
        habitLogs: Array.isArray(parsed.habitLogs) ? parsed.habitLogs : [],
        symptomLogs: Array.isArray(parsed.symptomLogs) ? parsed.symptomLogs : [],
        focusBreathLogs: Array.isArray(parsed.focusBreathLogs) ? parsed.focusBreathLogs : [],
        wellnessPreferences: {
          ...DEFAULT_WELLNESS_PREFERENCES,
          ...(typeof parsed.wellnessPreferences === 'object' && parsed.wellnessPreferences !== null ? parsed.wellnessPreferences : {})
        },
        profile: {
          ...CLEAN_DATA.profile,
          ...(typeof parsed.profile === 'object' && parsed.profile !== null ? parsed.profile : {})
        }
      };
      return backfillLocalAccountIds(hydrated);
    }
  } catch (e) {
    console.error('Error loading local storage data:', e);
  }
  return CLEAN_DATA;
};

let guestWriteLocked = false;

export const setGuestWriteLock = (locked) => {
  guestWriteLocked = Boolean(locked);
};

export const isGuestWriteLocked = () => guestWriteLocked;

let storageErrorListener = null;

export const registerStorageErrorListener = (fn) => {
  storageErrorListener = typeof fn === 'function' ? fn : null;
};

export const saveLocalData = (data, userId = null) => {
  try {
    // Protect saved local guest account from being overwritten by Demo Mode or unauthenticated AuthView state
    if (!userId && guestWriteLocked) return { ok: true, skipped: true };
    if (!userId && isDemoSnapshot(data)) return { ok: true, skipped: true };
    const key = getStorageKey(userId);
    localStorage.setItem(key, JSON.stringify(data));
    const legacyKey = getLegacyStorageKey(userId);
    localStorage.removeItem(legacyKey);
    return { ok: true };
  } catch (e) {
    const isQuota = Boolean(
      e && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22 || e.code === 1014)
    );
    const errorMsg = isQuota
      ? 'Penyimpanan perangkat penuh. Data terbaru gagal disimpan secara lokal — hapus data tidak perlu atau ekspor cadangan.'
      : 'Data gagal disimpan ke penyimpanan lokal browser.';
    console.error('Error saving local storage data:', e);
    if (storageErrorListener) {
      try {
        storageErrorListener({ isQuota, message: errorMsg, rawError: e });
      } catch {
        // ignore listener errors
      }
    }
    return { ok: false, isQuota, error: errorMsg };
  }
};

/**
 * Sync Local Snapshot with Supabase Cloud
 */
export const syncWithCloud = async (localData, userId = null) => {
  if (!isSupabaseConfigured() || !supabase) {
    return { success: false, mode: 'offline', message: 'Koneksi Supabase belum terkonfigurasi' };
  }

  try {
    let targetUserId = userId;
    if (!targetUserId) {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session || !session.user) {
        return { success: false, mode: 'local', message: 'Belum login ke akun Supabase' };
      }
      targetUserId = session.user.id;
    }

    // 1. Sync Profile & Semester (Safe Partial Update, never overwrite with default placeholders)
    const semNum = Number(localData.activeSemester || localData.profile?.semester || 1);
    await profileService.updateProfile(targetUserId, {
      fullName: localData.profile?.fullName,
      university: localData.profile?.university,
      major: localData.profile?.major,
      activeSemester: semNum,
      unlockedSemesters: localData.unlockedSemesters || [semNum],
      targetGpa: localData.profile?.targetGpa
    });

    // 2. Sync Wellness to Supabase Cloud
    await cloudService.syncUserWellness(targetUserId, {
      waterIntakeTarget: localData.waterIntakeTarget || 2000,
      waterIntakeLogs: localData.waterIntakeLogs || [],
      sleepLogs: localData.sleepLogs || [],
      bmiLogs: localData.bmiLogs || [],
      moodLogs: localData.moodLogs || [],
      dailyHabits: localData.dailyHabits || DEFAULT_DAILY_HABITS,
      habitLogs: localData.habitLogs || [],
      symptomLogs: localData.symptomLogs || [],
      focusBreathLogs: localData.focusBreathLogs || [],
      wellnessPreferences: localData.wellnessPreferences || DEFAULT_WELLNESS_PREFERENCES
    });

    return { success: true, mode: 'cloud', message: 'Data berhasil disinkronkan ke Supabase Cloud!' };
  } catch (err) {
    console.error('Cloud sync error:', err);
    return { success: false, mode: 'error', message: err.message };
  }
};
