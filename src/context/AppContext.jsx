import React, { createContext, useContext, useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { flushSync } from 'react-dom';
import {
  loadLocalData,
  saveLocalData,
  syncWithCloud,
  getSessionMode,
  setSessionMode,
  isGuestInitialized,
  markGuestInitialized,
  getPendingGuestMigration,
  setPendingGuestMigration,
  clearPendingGuestMigration,
  hasMeaningfulGuestData,
  countGuestDataItems,
  clearGuestLocalData,
  setGuestWriteLock,
  registerStorageErrorListener
} from '../services/db';
import {
  readOutbox,
  enqueueOutboxOp,
  removeOutboxOp,
  removeOutboxOpById,
  recordOutboxAttempt,
  recordOutboxAttemptById,
  reconcileCloudSnapshotWithOutbox,
  registerOutboxStorageErrorListener
} from '../services/syncOutbox';
import {
  checkCloudAccountHasData,
  migrateGuestDataToCloud
} from '../services/guestMigrationService';
import { isSupabaseConfigured, supabase } from '../services/supabase';
import { authService, profileService, dataSyncService, cloudService, storageService, generateUUID } from '../services/supabaseService';
import {
  INITIAL_DATA,
  CLEAN_DATA,
  DEFAULT_DAILY_HABITS,
  DEFAULT_WELLNESS_PREFERENCES,
  normalizeBudgetCategories,
  normalizeCategoryName
} from '../constants/initialData';
import { calculateVitalityScore, calculateWellnessStreak } from '../utils/wellnessAnalytics';
import { computeMaintenanceOverview, buildEffectiveSchedules } from '../utils/maintenanceHelpers';
import { getFinancialCycle } from '../utils/dateCycle';
import {
  backfillLocalAccountIds,
  createAccountRecord,
  editAccountRecord,
  archiveAccountRecord,
  restoreAccountRecord,
  deleteAccountRecord,
  deleteAccountWithMode,
  validateUniqueAccountBatch,
  resolveAccountByIdOrName,
  isAccountArchived,
  getActiveAccounts,
  isDetachedAccountTx,
  isSourceAccountDeleted,
  isToAccountDeleted,
  isTransactionAmbiguous,
  applyTransactionBalanceChange,
  revertTransactionBalanceChange,
  editTransactionBalanceChange,
  applyAccountDeltas,
  computeTransactionDeltas
} from '../utils/financeLedger';
import { sanitizeSlug, sanitizeImageUrl } from '../utils/security';
import { getLocalDateString, getRelativeDateInfo } from '../utils/formatters';
import {
  DEFAULT_NAV_STATE,
  sanitizeNavState,
  isSameNavState,
  hasAuthCallbackParams,
  loadInitialNavState,
  saveNavState,
  clearNavState
} from '../utils/navigationState';

const FUEL_API_BASE = 'https://nasgunawann.github.io/bensin-api/v1/provinsi';
const FUEL_PRODUCT_MAP = {
  'PERTALITE': 'pertalite',
  'PERTAMAX': 'pertamax_90',
  'PERTAMAX GREEN 95': 'pertamax_green',
  'PERTAMAX TURBO': 'pertamax_turbo'
};
const DEFAULT_FUEL_PRICES = {
  pertalite: 10000,
  pertamax_90: 15950,
  pertamax_green: 19150,
  pertamax_turbo: 19600
};

const AppContext = createContext();

// Helper to intelligently merge cloud data with local cached data
// If cloud profile has default placeholders ('Mahasiswa', 'Universitas', 'Program Studi', semester 1, etc.)
// but cached has customized values, PRESERVE cached and sync back to cloud so data is never wiped!
const reconcileUserData = (cloudData, cached, userId) => {
  if (!cloudData) return cached || CLEAN_DATA;
  if (!cached) return cloudData;

  let needsCloudHealing = false;
  const healingPayload = {};

  // 1. Reconcile Attendance
  if (cached.courses && Array.isArray(cloudData.courses)) {
    cloudData.courses = cloudData.courses.map(cc => {
      if (!cc.attendance || cc.attendance.length === 0) {
        const cachedC = cached.courses.find(localC => localC.id === cc.id);
        if (cachedC?.attendance && cachedC.attendance.length > 0) {
          cachedC.attendance.forEach(att => {
            if (att.status && att.status !== 'unrecorded') {
              cloudService.upsertAttendance(userId, {
                courseId: cc.id,
                meetingNumber: att.meeting,
                status: att.status
              });
            }
          });
          return { ...cc, attendance: cachedC.attendance };
        }
      }
      return cc;
    });
  }

  // 1b. Ensure semesters array always exists for cloud accounts
  cloudData.semesters = Array.isArray(cloudData.semesters) ? cloudData.semesters : [];

  // 2. Reconcile Profile (Full Name, University, Major)
  const isPlaceholderName = (name) => !name || name.trim() === '' || name.trim().toLowerCase() === 'mahasiswa' || name.trim().toLowerCase() === 'mahasiswa demo' || name.trim() === 'Han (Farhan)';
  const isPlaceholderUniv = (u) => !u || u.trim() === '' || u.trim().toLowerCase() === 'universitas';
  const isPlaceholderMajor = (m) => !m || m.trim() === '' || m.trim().toLowerCase() === 'program studi';

  if (!cloudData.profile) {
    cloudData.profile = { ...(cached.profile || CLEAN_DATA.profile) };
  }

  if (isPlaceholderName(cloudData.profile.fullName) && cached.profile?.fullName && !isPlaceholderName(cached.profile.fullName)) {
    cloudData.profile.fullName = cached.profile.fullName;
    healingPayload.fullName = cached.profile.fullName;
    needsCloudHealing = true;
  }

  if (isPlaceholderUniv(cloudData.profile.university) && cached.profile?.university && !isPlaceholderUniv(cached.profile.university)) {
    cloudData.profile.university = cached.profile.university;
    healingPayload.university = cached.profile.university;
    needsCloudHealing = true;
  }

  if (isPlaceholderMajor(cloudData.profile.major) && cached.profile?.major && !isPlaceholderMajor(cached.profile.major)) {
    cloudData.profile.major = cached.profile.major;
    healingPayload.major = cached.profile.major;
    needsCloudHealing = true;
  }

  // 3. Reconcile Semester (Active Semester & Unlocked Semesters)
  // Cloud is authoritative if set. Fallback to cached only if cloud has no semester specified.
  const cloudSem = Number(cloudData.activeSemester || cloudData.profile?.semester);
  const cachedSem = Number(cached.activeSemester || cached.profile?.semester);
  const finalSem = cloudSem || cachedSem || 1;
  cloudData.activeSemester = finalSem;
  if (cloudData.profile) {
    cloudData.profile.semester = finalSem;
  }

  const cachedUnlocked = Array.isArray(cached.unlockedSemesters) ? cached.unlockedSemesters : [finalSem];
  const cloudUnlocked = Array.isArray(cloudData.unlockedSemesters) && cloudData.unlockedSemesters.length > 0
    ? cloudData.unlockedSemesters
    : [finalSem];
  const mergedUnlocked = Array.from(new Set([...cloudUnlocked, ...cachedUnlocked, finalSem])).sort((a, b) => a - b);
  cloudData.unlockedSemesters = mergedUnlocked;

  // 4. Reconcile Budget (Cloud is authoritative for logged-in user)
  if (cloudData.budget) {
    const tot = Number(cloudData.budget.totalBudget) > 0 ? Number(cloudData.budget.totalBudget) : 1000000;
    cloudData.budget.totalBudget = tot;
    cloudData.budget.categories = normalizeBudgetCategories(cloudData.budget.categories, tot);
  }
  if (Array.isArray(cloudData.transactions)) {
    cloudData.transactions = cloudData.transactions.map(t => {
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

  // 5. Reconcile Fuel Data (keep cached if cloud is empty, merge metadata if cloud exists)
  if ((!cloudData.fuelLogs || cloudData.fuelLogs.length === 0) && cached.fuelLogs && cached.fuelLogs.length > 0) {
    cloudData.fuelLogs = cached.fuelLogs;
  } else if (Array.isArray(cloudData.fuelLogs) && Array.isArray(cached?.fuelLogs)) {
    const cachedMap = new Map(cached.fuelLogs.map(l => [l.id, l]));
    cloudData.fuelLogs = cloudData.fuelLogs.map(fl => {
      const c = cachedMap.get(fl.id);
      return {
        ...fl,
        transactionId: fl.transactionId || c?.transactionId || null,
        accountName: fl.accountName || c?.accountName || null
      };
    });
  }
  if (!cloudData.fuelSettings && cached.fuelSettings) {
    cloudData.fuelSettings = cached.fuelSettings;
  }

  // 5b. Reconcile Maintenance (Servis & Oli)
  if ((!cloudData.maintenanceSchedules || cloudData.maintenanceSchedules.length === 0) && cached?.maintenanceSchedules?.length > 0) {
    cloudData.maintenanceSchedules = cached.maintenanceSchedules;
    if (userId) {
      cached.maintenanceSchedules.forEach(ms => {
        cloudService.upsertMaintenanceSchedule(userId, ms).catch(err => console.warn('Sync cached maintenance schedule error:', err));
      });
    }
  } else if (!cloudData.maintenanceSchedules) {
    cloudData.maintenanceSchedules = cached?.maintenanceSchedules || [];
  }

  if ((!cloudData.maintenanceLogs || cloudData.maintenanceLogs.length === 0) && cached?.maintenanceLogs?.length > 0) {
    cloudData.maintenanceLogs = cached.maintenanceLogs;
    if (userId) {
      cached.maintenanceLogs.forEach(ml => {
        cloudService.insertMaintenanceLog(userId, ml).catch(err => console.warn('Sync cached maintenance log error:', err));
      });
    }
  } else if (!cloudData.maintenanceLogs) {
    cloudData.maintenanceLogs = cached?.maintenanceLogs || [];
  }

  // 6. Reconcile Debts
  // Cloud is authoritative when authenticated so deleted debts are NEVER resurrected from stale localStorage!
  if (Array.isArray(cloudData.debts)) {
    cloudData.debts = cloudData.debts;
  } else {
    cloudData.debts = cached?.debts || [];
  }

  // 7. Reconcile Health (SehatKu: Doctor Visits & Medications)
  if ((!cloudData.doctorVisits || cloudData.doctorVisits.length === 0) && cached?.doctorVisits && cached.doctorVisits.length > 0) {
    cloudData.doctorVisits = cached.doctorVisits;
    if (userId) {
      cached.doctorVisits.forEach(v => {
        cloudService.insertDoctorVisit(userId, v).catch(err => console.warn('Sync cached doctor visit error:', err));
      });
    }
  } else if (!cloudData.doctorVisits) {
    cloudData.doctorVisits = cached?.doctorVisits || [];
  }

  if ((!cloudData.medications || cloudData.medications.length === 0) && cached?.medications && cached.medications.length > 0) {
    cloudData.medications = cached.medications;
    if (userId) {
      cached.medications.forEach(m => {
        cloudService.insertMedication(userId, m).catch(err => console.warn('Sync cached medication error:', err));
      });
    }
  } else if (!cloudData.medications) {
    cloudData.medications = cached?.medications || [];
  }

  // 8. Reconcile SehatKu Wellness (v1 + v2)
  const hasLocalWellness = cached && (
    (cached.waterIntakeLogs && cached.waterIntakeLogs.length > 0) ||
    (cached.sleepLogs && cached.sleepLogs.length > 0) ||
    (cached.bmiLogs && cached.bmiLogs.length > 0) ||
    (cached.moodLogs && cached.moodLogs.length > 0) ||
    (cached.habitLogs && cached.habitLogs.length > 0) ||
    (cached.symptomLogs && cached.symptomLogs.length > 0) ||
    (cached.focusBreathLogs && cached.focusBreathLogs.length > 0)
  );
  const cloudHasWellness = (
    (cloudData.waterIntakeLogs && cloudData.waterIntakeLogs.length > 0) ||
    (cloudData.sleepLogs && cloudData.sleepLogs.length > 0) ||
    (cloudData.bmiLogs && cloudData.bmiLogs.length > 0) ||
    (cloudData.moodLogs && cloudData.moodLogs.length > 0) ||
    (cloudData.habitLogs && cloudData.habitLogs.length > 0) ||
    (cloudData.symptomLogs && cloudData.symptomLogs.length > 0) ||
    (cloudData.focusBreathLogs && cloudData.focusBreathLogs.length > 0)
  );

  if (!cloudHasWellness && hasLocalWellness) {
    cloudData.waterIntakeLogs = cached.waterIntakeLogs || [];
    cloudData.waterIntakeTarget = Number(cached.waterIntakeTarget) || 2000;
    cloudData.sleepLogs = cached.sleepLogs || [];
    cloudData.bmiLogs = cached.bmiLogs || [];
    cloudData.moodLogs = cached.moodLogs || [];
    cloudData.dailyHabits = Array.isArray(cached.dailyHabits) && cached.dailyHabits.length > 0 ? cached.dailyHabits : DEFAULT_DAILY_HABITS;
    cloudData.habitLogs = cached.habitLogs || [];
    cloudData.symptomLogs = cached.symptomLogs || [];
    cloudData.focusBreathLogs = cached.focusBreathLogs || [];
    cloudData.wellnessPreferences = { ...DEFAULT_WELLNESS_PREFERENCES, ...(cached.wellnessPreferences || {}) };
    if (userId) {
      cloudService.syncUserWellness(userId, {
        waterIntakeTarget: cloudData.waterIntakeTarget,
        waterIntakeLogs: cloudData.waterIntakeLogs,
        sleepLogs: cloudData.sleepLogs,
        bmiLogs: cloudData.bmiLogs,
        moodLogs: cloudData.moodLogs,
        dailyHabits: cloudData.dailyHabits,
        habitLogs: cloudData.habitLogs,
        symptomLogs: cloudData.symptomLogs,
        focusBreathLogs: cloudData.focusBreathLogs,
        wellnessPreferences: cloudData.wellnessPreferences
      }).catch(err => console.warn('Background wellness healing error:', err));
    }
  } else {
    cloudData.waterIntakeLogs = Array.isArray(cloudData.waterIntakeLogs) ? cloudData.waterIntakeLogs : (cached?.waterIntakeLogs || []);
    cloudData.waterIntakeTarget = Number(cloudData.waterIntakeTarget) || cached?.waterIntakeTarget || 2000;
    cloudData.sleepLogs = Array.isArray(cloudData.sleepLogs) ? cloudData.sleepLogs : (cached?.sleepLogs || []);
    cloudData.bmiLogs = Array.isArray(cloudData.bmiLogs) ? cloudData.bmiLogs : (cached?.bmiLogs || []);
    cloudData.moodLogs = Array.isArray(cloudData.moodLogs) ? cloudData.moodLogs : (cached?.moodLogs || []);
    cloudData.dailyHabits = (Array.isArray(cloudData.dailyHabits) && cloudData.dailyHabits.length > 0)
      ? cloudData.dailyHabits
      : ((Array.isArray(cached?.dailyHabits) && cached.dailyHabits.length > 0) ? cached.dailyHabits : DEFAULT_DAILY_HABITS);
    cloudData.habitLogs = Array.isArray(cloudData.habitLogs) ? cloudData.habitLogs : (cached?.habitLogs || []);
    cloudData.symptomLogs = Array.isArray(cloudData.symptomLogs) ? cloudData.symptomLogs : (cached?.symptomLogs || []);
    cloudData.focusBreathLogs = Array.isArray(cloudData.focusBreathLogs) ? cloudData.focusBreathLogs : (cached?.focusBreathLogs || []);
    cloudData.wellnessPreferences = {
      ...DEFAULT_WELLNESS_PREFERENCES,
      ...(cached?.wellnessPreferences || {}),
      ...(cloudData.wellnessPreferences || {})
    };
  }

  // Background auto-heal Supabase
  if (needsCloudHealing && userId) {
    profileService.updateProfile(userId, healingPayload).catch(err => {
      console.warn('Background profile healing error:', err);
    });
  }

  return backfillLocalAccountIds(cloudData);
};

export const AppProvider = ({ children }) => {
  // Auth states
  const [session, setSession] = useState(null);
  const [user, setUser] = useState(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [guestModeType, setGuestModeTypeRaw] = useState('none'); // 'none' | 'guest' | 'demo'
  const isGuestMode = guestModeType !== 'none';
  const isLocalAccount = guestModeType === 'guest';
  const isDemoMode = guestModeType === 'demo';
  const setIsGuestMode = useCallback((val) => {
    setGuestModeTypeRaw(val ? 'guest' : 'none');
  }, []);
  const setGuestModeType = useCallback((nextType) => {
    setGuestModeTypeRaw(nextType);
    setGuestWriteLock(nextType !== 'guest');
  }, []);
  const [isLinkAccountModalOpen, setIsLinkAccountModalOpen] = useState(false);
  const [migrationState, setMigrationState] = useState({
    status: 'idle', // 'idle' | 'migrating' | 'account_exists' | 'success' | 'error'
    progressLabel: '',
    counts: null,
    errors: [],
    existingEmail: '',
    provider: 'email'
  });
  const [hasSavedGuestAccount, setHasSavedGuestAccount] = useState(() => {
    try {
      return isGuestInitialized() || hasMeaningfulGuestData(loadLocalData(null));
    } catch {
      return false;
    }
  });

  // Initialize data with cached local data if available
  const [data, setData] = useState(() => {
    try {
      return loadLocalData(null) || CLEAN_DATA;
    } catch {
      return CLEAN_DATA;
    }
  });
  const initialNav = useMemo(() => loadInitialNavState(), []);
  const [activeTab, setActiveTabRaw] = useState(initialNav.activeTab); // 'home' | 'academic' | 'finance' | 'grades' | 'profile' | 'extras'
  const [financeSubtab, setFinanceSubtabRaw] = useState(initialNav.financeSubtab); // 'accounts' | 'budget' | 'history' | 'report' | 'bills' | 'targets'
  const [academicTab, setAcademicTabRaw] = useState(initialNav.academicTab); // 'schedule' | 'assignments' | 'attendance' | 'notes'
  const [extrasSubtab, setExtrasSubtabRaw] = useState(initialNav.extrasSubtab); // 'menu' | 'fuel' | 'debt' | 'health'
  const [exitPromptVisible, setExitPromptVisible] = useState(false);

  const [isBalanceVisible, setIsBalanceVisible] = useState(true);
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [quickAddType, setQuickAddType] = useState('transaction');
  const [quickAddCategory, setQuickAddCategory] = useState(null);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(false);

  // Dev-only preview hook (?onboarding=preview) — tree-shaken out in production builds
  useEffect(() => {
    if (import.meta.env.DEV && typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('onboarding') === 'preview') {
        setIsGuestMode(true);
        setIsOnboardingOpen(true);
        setIsAuthLoading(false);
      }
    }
  }, []);
  const [isResetPasswordModalOpen, setIsResetPasswordModalOpen] = useState(false);
  const [isCycleModalOpen, setIsCycleModalOpen] = useState(false);
  const [currentDateKey, setCurrentDateKey] = useState(() => getLocalDateString());

  // Refresh currentDateKey whenever the tab regains focus or crosses midnight
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const syncTodayKey = () => {
      const next = getLocalDateString();
      setCurrentDateKey(prev => (prev === next ? prev : next));
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') syncTodayKey();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', syncTodayKey);
    const interval = setInterval(syncTodayKey, 60_000);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', syncTodayKey);
      clearInterval(interval);
    };
  }, []);

  // Refs for native back-button history stack, modal-first close handling & race-free state sync
  const navRef = useRef(initialNav);
  const dataRef = useRef(data);
  const loadedUserIdRef = useRef(null);
  const migrationInFlightRef = useRef(false);
  const preserveGuestOnSignOutRef = useRef(false);
  const guestModeTypeRef = useRef('none');
  const modalsRef = useRef({ isQuickAddOpen: false, isCycleModalOpen: false });
  const lastBackPressRef = useRef(0);
  const exitToastTimerRef = useRef(null);
  const historyBootstrappedRef = useRef(false);

  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  useEffect(() => {
    guestModeTypeRef.current = guestModeType;
    setGuestWriteLock(guestModeType !== 'guest');
  }, [guestModeType]);

  useEffect(() => {
    modalsRef.current = { isQuickAddOpen, isCycleModalOpen };
  }, [isQuickAddOpen, isCycleModalOpen]);

  const applyNavLocally = useCallback((nextRaw) => {
    const next = sanitizeNavState(nextRaw);
    navRef.current = next;
    setActiveTabRaw(next.activeTab);
    setFinanceSubtabRaw(next.financeSubtab);
    setAcademicTabRaw(next.academicTab);
    setExtrasSubtabRaw(next.extrasSubtab);
    saveNavState(next);
  }, []);

  const commitNavTransition = useCallback((updater) => {
    const prev = navRef.current;
    const candidate = typeof updater === 'function' ? updater(prev) : { ...prev, ...updater };
    const next = sanitizeNavState(candidate);
    if (isSameNavState(prev, next)) return;

    const wasSehatKu = prev.activeTab === 'extras' && prev.extrasSubtab === 'health';
    const willBeSehatKu = next.activeTab === 'extras' && next.extrasSubtab === 'health';
    const isWorkspaceSwitch = wasSehatKu !== willBeSehatKu;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (
      isWorkspaceSwitch &&
      !prefersReducedMotion &&
      typeof document !== 'undefined' &&
      typeof document.startViewTransition === 'function'
    ) {
      document.documentElement.dataset.appSwitch = willBeSehatKu ? 'to-sehatku' : 'to-mkl';
      try {
        const vt = document.startViewTransition(() => {
          flushSync(() => {
            applyNavLocally(next);
          });
        });
        vt.finished
          .catch(() => {})
          .finally(() => {
            delete document.documentElement.dataset.appSwitch;
          });
      } catch {
        delete document.documentElement.dataset.appSwitch;
        applyNavLocally(next);
      }
    } else {
      applyNavLocally(next);
    }

    if (typeof window !== 'undefined' && !hasAuthCallbackParams()) {
      try {
        window.history.pushState({ __mklNav: true, __mklActive: true, ...next }, '');
      } catch {
        // ignore
      }
    }
  }, [applyNavLocally]);

  const setActiveTab = useCallback((tabOrFn) => {
    commitNavTransition((prev) => {
      const nextTab = typeof tabOrFn === 'function' ? tabOrFn(prev.activeTab) : tabOrFn;
      return { ...prev, activeTab: nextTab };
    });
  }, [commitNavTransition]);

  const setFinanceSubtab = useCallback((subOrFn) => {
    commitNavTransition((prev) => {
      const nextSub = typeof subOrFn === 'function' ? subOrFn(prev.financeSubtab) : subOrFn;
      return { ...prev, financeSubtab: nextSub };
    });
  }, [commitNavTransition]);

  const setAcademicTab = useCallback((subOrFn) => {
    commitNavTransition((prev) => {
      const nextSub = typeof subOrFn === 'function' ? subOrFn(prev.academicTab) : subOrFn;
      return { ...prev, academicTab: nextSub };
    });
  }, [commitNavTransition]);

  const setExtrasSubtab = useCallback((subOrFn) => {
    commitNavTransition((prev) => {
      const nextSub = typeof subOrFn === 'function' ? subOrFn(prev.extrasSubtab) : subOrFn;
      return { ...prev, extrasSubtab: nextSub };
    });
  }, [commitNavTransition]);

  // Global navigation helper that synchronizes active tab and subtab in a single history entry
  const navigateTo = useCallback((mainTab, subTab = null) => {
    commitNavTransition((prev) => {
      const next = { ...prev, activeTab: mainTab };
      if (mainTab === 'finance' && subTab) {
        next.financeSubtab = subTab;
      } else if (mainTab === 'academic' && subTab) {
        next.academicTab = subTab;
      } else if (mainTab === 'extras') {
        next.extrasSubtab = subTab || 'menu';
      }
      return next;
    });
  }, [commitNavTransition]);

  // Bootstrap History Sentinel & Native Back Button Handler (popstate)
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const bootstrapHistory = () => {
      if (historyBootstrappedRef.current || hasAuthCallbackParams()) return;
      historyBootstrappedRef.current = true;
      const current = navRef.current;
      saveNavState(current);
      try {
        if (!window.history.state?.__mklNav) {
          // Establish root sentinel entry at home, then push active state on top
          window.history.replaceState({ __mklNav: true, __mklSentinel: true, ...DEFAULT_NAV_STATE }, '');
          window.history.pushState({ __mklNav: true, __mklActive: true, ...current }, '');
        }
      } catch {
        // ignore
      }
    };

    if (!isAuthLoading) {
      bootstrapHistory();
    }

    const handlePopState = (event) => {
      // 1. Close active global modal first instead of navigating away
      if (modalsRef.current.isQuickAddOpen) {
        setIsQuickAddOpen(false);
        try {
          window.history.pushState({ __mklNav: true, __mklActive: true, ...navRef.current }, '');
        } catch {
          // ignore
        }
        return;
      }

      if (modalsRef.current.isCycleModalOpen) {
        setIsCycleModalOpen(false);
        try {
          window.history.pushState({ __mklNav: true, __mklActive: true, ...navRef.current }, '');
        } catch {
          // ignore
        }
        return;
      }

      const incoming = event.state;

      // 2. Hit root sentinel
      if (!incoming || incoming.__mklSentinel) {
        if (navRef.current.activeTab !== 'home') {
          applyNavLocally(DEFAULT_NAV_STATE);
          try {
            window.history.pushState({ __mklNav: true, __mklActive: true, ...DEFAULT_NAV_STATE }, '');
          } catch {
            // ignore
          }
          return;
        }

        // Already at Beranda (home): Double-Back to Exit Guard
        const now = Date.now();
        if (now - lastBackPressRef.current < 2200) {
          setExitPromptVisible(false);
          if (exitToastTimerRef.current) clearTimeout(exitToastTimerRef.current);
          window.history.back();
          return;
        }

        lastBackPressRef.current = now;
        setExitPromptVisible(true);
        if (exitToastTimerRef.current) clearTimeout(exitToastTimerRef.current);
        exitToastTimerRef.current = setTimeout(() => {
          setExitPromptVisible(false);
        }, 2200);

        try {
          window.history.pushState({ __mklNav: true, __mklActive: true, ...navRef.current }, '');
        } catch {
          // ignore
        }
        return;
      }

      // 3. Normal back/forward navigation to previous in-app screen
      if (incoming.__mklNav) {
        applyNavLocally(incoming);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      if (exitToastTimerRef.current) clearTimeout(exitToastTimerRef.current);
    };
  }, [isAuthLoading, applyNavLocally]);

  // Active semester vs viewed semester
  const activeSemester = data.activeSemester || data.profile?.semester || 1;
  const unlockedSemesters = data.unlockedSemesters || [activeSemester];
  const [viewSemester, setViewSemester] = useState(activeSemester);

  // Sync viewSemester when activeSemester changes
  useEffect(() => {
    setViewSemester(activeSemester);
  }, [activeSemester]);

  const [syncStatus, setSyncStatus] = useState({
    mode: isSupabaseConfigured() ? 'online' : 'offline',
    message: isSupabaseConfigured() ? 'Sinkronisasi Cloud Aktif' : 'Mode Offline Lokal',
    lastSynced: null
  });
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [storageWarning, setStorageWarning] = useState(null);
  const flushingOutboxRef = useRef(false);

  const dismissStorageWarning = useCallback(() => setStorageWarning(null), []);

  useEffect(() => {
    const handleStorageErr = (info) => {
      setStorageWarning(info?.message || 'Penyimpanan perangkat penuh. Data lokal gagal disimpan.');
    };
    registerStorageErrorListener(handleStorageErr);
    registerOutboxStorageErrorListener(handleStorageErr);
    return () => {
      registerStorageErrorListener(null);
      registerOutboxStorageErrorListener(null);
    };
  }, []);

  const refreshPendingSyncCount = useCallback((uid) => {
    if (!uid) {
      setPendingSyncCount(0);
      return 0;
    }
    const count = readOutbox(uid).length;
    setPendingSyncCount(count);
    return count;
  }, []);

  const flushPendingOutbox = useCallback(async (targetUserId = null) => {
    const uid = targetUserId || user?.id;
    if (!uid || !isSupabaseConfigured() || flushingOutboxRef.current) {
      return { flushed: 0, remaining: uid ? readOutbox(uid).length : 0 };
    }
    const ops = readOutbox(uid);
    if (ops.length === 0) {
      setPendingSyncCount(0);
      return { flushed: 0, remaining: 0 };
    }

    flushingOutboxRef.current = true;
    let flushed = 0;
    let lastError = null;
    try {
      for (const op of ops) {
        let res = { success: false, retryable: true, error: 'Operasi tidak dikenal.' };
        if (op.opType === 'tx_create') {
          res = await cloudService.createTransactionAtomic(uid, op.payload);
        } else if (op.opType === 'tx_update') {
          res = await cloudService.updateTransactionAtomic(uid, op.txId, op.payload);
        } else if (op.opType === 'tx_delete') {
          res = await cloudService.deleteTransactionAtomic(uid, op.txId, op.payload?.rollbackBalance !== false);
        } else if (op.opType === 'tx_resolve') {
          res = await cloudService.resolveTransactionAccount(uid, op.txId, op.payload?.accountId, op.payload?.toAccountId || null);
        }

        if (res?.success) {
          if (op.opId) {
            removeOutboxOpById(uid, op.opId);
          } else {
            removeOutboxOp(uid, op.txId, null, op.opType);
          }
          flushed += 1;
        } else {
          lastError = res?.error || 'Gagal menyinkronkan antrean ke cloud.';
          if (op.opId) {
            recordOutboxAttemptById(uid, op.opId, lastError);
          } else {
            recordOutboxAttempt(uid, op.txId, lastError, null, op.opType);
          }
          if (res?.code === 'RPC_MISSING' || res?.code === 'NETWORK_ERROR' || res?.code === 'OFFLINE') {
            break; // Stop FIFO loop to preserve order when offline / RPC missing
          }
        }
      }
    } finally {
      flushingOutboxRef.current = false;
    }

    const remaining = refreshPendingSyncCount(uid);
    if (remaining > 0) {
      setSyncStatus({
        mode: 'pending',
        message: lastError
          ? `${remaining} perubahan menunggu sync cloud (${lastError})`
          : `${remaining} perubahan lokal menunggu sync ke cloud`,
        lastSynced: new Date().toLocaleTimeString('id-ID')
      });
    } else if (flushed > 0) {
      setSyncStatus({
        mode: 'online',
        message: 'Tersinkron Aman ke Cloud',
        lastSynced: new Date().toLocaleTimeString('id-ID')
      });
    }
    return { flushed, remaining, lastError };
  }, [user?.id, refreshPendingSyncCount]);

  const retryPendingSync = useCallback(async () => {
    if (!user?.id) return { flushed: 0, remaining: 0 };
    return flushPendingOutbox(user.id);
  }, [user?.id, flushPendingOutbox]);

  // Flush outbox on startup/login & whenever device comes back online
  useEffect(() => {
    if (!user?.id || !isSupabaseConfigured()) {
      setPendingSyncCount(0);
      return;
    }
    refreshPendingSyncCount(user.id);
    flushPendingOutbox(user.id);

    const handleOnline = () => {
      flushPendingOutbox(user.id);
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [user?.id, flushPendingOutbox, refreshPendingSyncCount]);

  // Save changes to localStorage only after auth finishes resolving and never overwrite guest data from Demo/AuthView
  useEffect(() => {
    if (isAuthLoading) return;
    if (user?.id) {
      saveLocalData(data, user.id);
    } else if (guestModeType === 'guest') {
      saveLocalData(data, null);
      if (hasMeaningfulGuestData(data)) {
        setHasSavedGuestAccount(true);
      }
    }
  }, [data, user?.id, isAuthLoading, guestModeType]);

  const executeGuestMigrationIfNeeded = async (targetUser) => {
    if (!targetUser?.id) return false;
    const pending = getPendingGuestMigration();
    if (!pending) return false;
    if (migrationInFlightRef.current) return true;

    const guestSnapshot = loadLocalData(null);
    if (!hasMeaningfulGuestData(guestSnapshot)) {
      clearPendingGuestMigration();
      return false;
    }

    migrationInFlightRef.current = true;
    setIsLinkAccountModalOpen(false);
    setMigrationState({
      status: 'migrating',
      progressLabel: 'Memeriksa status akun cloud...',
      counts: null,
      errors: [],
      existingEmail: targetUser.email || '',
      provider: pending.provider || 'email'
    });

    try {
      // Strictly enforce fresh-account-only linking
      const hasExistingCloudData = await checkCloudAccountHasData(targetUser.id);
      if (hasExistingCloudData) {
        setMigrationState({
          status: 'account_exists',
          progressLabel: '',
          counts: countGuestDataItems(guestSnapshot),
          errors: [],
          existingEmail: targetUser.email || '',
          provider: pending.provider || 'email'
        });
        setIsOnboardingOpen(false);
        return true;
      }

      const rawAvatar = (() => {
        try {
          return localStorage.getItem('mykuliahlife_local_avatar') || localStorage.getItem('myuang_local_avatar') || '';
        } catch {
          return '';
        }
      })();

      const result = await migrateGuestDataToCloud(targetUser.id, guestSnapshot, {
        localAvatar: rawAvatar,
        onProgress: (label) => {
          setMigrationState((prev) => ({
            ...prev,
            status: 'migrating',
            progressLabel: label
          }));
        }
      });

      if (!result.success) {
        // Keep _guest data & pending flag intact for safe retry
        setMigrationState({
          status: 'error',
          progressLabel: '',
          counts: result.counts,
          errors: result.errors,
          existingEmail: targetUser.email || '',
          provider: pending.provider || 'email'
        });
        setIsOnboardingOpen(false);
        return true;
      }

      // Verify cloud readback before clearing local guest data (lowest-error strategy)
      const verifiedCloud = await dataSyncService.loadUserData(targetUser.id);
      if (!verifiedCloud) {
        setMigrationState({
          status: 'error',
          progressLabel: '',
          counts: result.counts,
          errors: [{ table: 'verification', message: 'Data sudah dikirim namun gagal diverifikasi dari server. Silakan coba lagi.' }],
          existingEmail: targetUser.email || '',
          provider: pending.provider || 'email'
        });
        return true;
      }

      const cloudAvatar = verifiedCloud?.profile?.avatarUrl || targetUser?.user_metadata?.avatar_url || null;
      if (cloudAvatar) {
        saveLocalAvatar(cloudAvatar);
        verifiedCloud.profile = { ...verifiedCloud.profile, avatarUrl: cloudAvatar };
      }

      verifiedCloud.semesters = Array.isArray(verifiedCloud.semesters) ? verifiedCloud.semesters : [];
      verifiedCloud.dailyHabits = Array.isArray(verifiedCloud.dailyHabits) && verifiedCloud.dailyHabits.length > 0
        ? verifiedCloud.dailyHabits
        : DEFAULT_DAILY_HABITS;

      setData(verifiedCloud);
      saveLocalData(verifiedCloud, targetUser.id);
      clearGuestLocalData();
      setHasSavedGuestAccount(false);
      setGuestModeType('none');
      setIsOnboardingOpen(false);
      loadedUserIdRef.current = targetUser.id;
      setMigrationState({
        status: 'success',
        progressLabel: '',
        counts: result.counts,
        errors: [],
        existingEmail: targetUser.email || '',
        provider: pending.provider || 'email'
      });
      return true;
    } catch (err) {
      setMigrationState({
        status: 'error',
        progressLabel: '',
        counts: countGuestDataItems(guestSnapshot),
        errors: [{ table: 'network', message: err?.message || 'Koneksi terganggu saat memindahkan data.' }],
        existingEmail: targetUser.email || '',
        provider: pending.provider || 'email'
      });
      return true;
    } finally {
      migrationInFlightRef.current = false;
    }
  };

  // Supabase Auth & Session Bootstrapping
  useEffect(() => {
    let mounted = true;

    const bootstrapAuth = async () => {
      try {
        const { session: currSession, user: currUser } = await authService.getSession();
        if (!mounted) return;

        setSession(currSession);
        setUser(currUser);

        if (currUser) {
          setSyncStatus({
            mode: 'online',
            message: 'Tersinkron Aman ke Cloud',
            lastSynced: new Date().toLocaleTimeString('id-ID')
          });

          // Handle pending Guest -> Cloud migration (e.g. right after Google OAuth PKCE redirect)
          if (getPendingGuestMigration()) {
            const handled = await executeGuestMigrationIfNeeded(currUser);
            if (handled) return;
          }

          // Check if user has cloud data
          const rawCloudData = await dataSyncService.loadUserData(currUser.id);
          const freshUser = await authService.getUser();

          // Prioritas pencarian avatar Cloud: DB profiles -> user_metadata -> Supabase Storage
          let cloudAvatar = rawCloudData?.profile?.avatarUrl || freshUser?.user_metadata?.avatar_url || currUser.user_metadata?.avatar_url || null;
          if (!cloudAvatar) {
            cloudAvatar = await storageService.checkAvatarExists(currUser.id);
          }

          if (cloudAvatar) {
            saveLocalAvatar(cloudAvatar);
          }

          if (rawCloudData) {
            const cached = loadLocalData(currUser.id);
            const resolvedData = reconcileUserData(rawCloudData, cached, currUser.id);
            if (cloudAvatar) {
              resolvedData.profile = {
                ...resolvedData.profile,
                avatarUrl: cloudAvatar
              };
            }
            setData(resolvedData);
            saveLocalData(resolvedData, currUser.id);
            setIsOnboardingOpen(false);
            loadedUserIdRef.current = currUser.id;
          } else {
            // New user without cloud profile
            const cached = loadLocalData(currUser.id);
            if (cached && cached.profile?.fullName && cached.profile.fullName !== 'Mahasiswa') {
              if (cloudAvatar) {
                cached.profile = { ...cached.profile, avatarUrl: cloudAvatar };
              }
              setData(cached);
              setIsOnboardingOpen(false);
              loadedUserIdRef.current = currUser.id;
            } else {
              setData(CLEAN_DATA);
              setIsOnboardingOpen(true);
              loadedUserIdRef.current = currUser.id;
            }
          }
        } else {
          setSyncStatus({
            mode: 'offline',
            message: 'Belum Masuk Akun',
            lastSynced: null
          });
          // Clear stale pending migration flag if user returned unauthenticated (e.g. canceled Google OAuth)
          const savedMode = getSessionMode();
          if (getPendingGuestMigration() && !hasAuthCallbackParams()) {
            clearPendingGuestMigration();
          }
          const localGuestData = loadLocalData(null);
          if (savedMode === 'guest') {
            setGuestModeType('guest');
            setData(localGuestData || CLEAN_DATA);
            const initialized = isGuestInitialized() || hasMeaningfulGuestData(localGuestData);
            setHasSavedGuestAccount(initialized);
            setIsOnboardingOpen(!initialized);
          } else {
            setGuestModeType('none');
            if (localGuestData) {
              setHasSavedGuestAccount(isGuestInitialized() || hasMeaningfulGuestData(localGuestData));
            }
          }
        }
      } catch (err) {
        console.warn('Auth bootstrapping error:', err);
      } finally {
        if (mounted) setIsAuthLoading(false);
      }
    };

    bootstrapAuth();

    // Listen to real-time auth changes
    const { data: authListener } = authService.onAuthStateChange(async (event, newSession) => {
      if (!mounted) return;
      const newUser = newSession?.user || null;
      const isFreshSignIn = Boolean(
        newUser?.id &&
        (event === 'SIGNED_IN' || event === 'USER_UPDATED') &&
        loadedUserIdRef.current !== newUser.id
      );

      // Hold splash screen synchronously before committing session on fresh sign-in/email confirmation
      // so new users go straight to Welcome Studio without flashing an empty dashboard!
      if (isFreshSignIn) {
        setIsAuthLoading(true);
      }

      setSession(newSession);
      setUser(newUser);

      if (event === 'PASSWORD_RECOVERY') {
        setIsResetPasswordModalOpen(true);
      }

      // Purge sensitive auth tokens from address bar after bootstrap completes (so pending migration checks still see callback params)
      const shouldCleanAuthUrl =
        typeof window !== 'undefined' &&
        (window.location.hash.includes('access_token') ||
          window.location.hash.includes('type=recovery') ||
          window.location.search.includes('code='));

      if (newUser && (event === 'SIGNED_IN' || event === 'USER_UPDATED')) {
        try {
          setSyncStatus({
            mode: 'online',
            message: 'Tersinkron Aman ke Cloud',
            lastSynced: new Date().toLocaleTimeString('id-ID')
          });

          // Handle pending Guest -> Cloud migration (Email OTP or Google OAuth)
          if (getPendingGuestMigration()) {
            const handled = await executeGuestMigrationIfNeeded(newUser);
            if (handled) {
              if (shouldCleanAuthUrl) {
                try {
                  window.history.replaceState(null, document.title, window.location.pathname);
                } catch {
                  // ignore
                }
              }
              return;
            }
          }

          const rawCloudData = await dataSyncService.loadUserData(newUser.id);
          const freshUser = await authService.getUser();

          let cloudAvatar = rawCloudData?.profile?.avatarUrl || freshUser?.user_metadata?.avatar_url || newUser.user_metadata?.avatar_url || null;
          if (!cloudAvatar) {
            cloudAvatar = await storageService.checkAvatarExists(newUser.id);
          }

          if (cloudAvatar) {
            saveLocalAvatar(cloudAvatar);
          }

          if (!mounted) return;

          if (rawCloudData) {
            const cached = loadLocalData(newUser.id);
            const resolvedData = reconcileUserData(rawCloudData, cached, newUser.id);
            if (cloudAvatar) {
              resolvedData.profile = {
                ...resolvedData.profile,
                avatarUrl: cloudAvatar
              };
            }
            setData(resolvedData);
            saveLocalData(resolvedData, newUser.id);
            setIsOnboardingOpen(false);
          } else if (event === 'SIGNED_IN' || loadedUserIdRef.current !== newUser.id) {
            setData(CLEAN_DATA);
            setIsOnboardingOpen(true);
          }
          setGuestModeType('none');
          loadedUserIdRef.current = newUser.id;
        } finally {
          if (mounted && !migrationInFlightRef.current) {
            setIsAuthLoading(false);
          }
          if (shouldCleanAuthUrl) {
            try {
              window.history.replaceState(null, document.title, window.location.pathname);
            } catch {
              // ignore
            }
          }
        }
      } else if (event === 'SIGNED_OUT') {
        loadedUserIdRef.current = null;
        if (preserveGuestOnSignOutRef.current) {
          preserveGuestOnSignOutRef.current = false;
          const preservedGuest = loadLocalData(null) || CLEAN_DATA;
          setSessionMode('guest');
          setGuestModeType('guest');
          setData(preservedGuest);
          setIsOnboardingOpen(false);
          setSyncStatus({
            mode: 'offline',
            message: 'Tersimpan Lokal di Browser',
            lastSynced: null
          });
          setIsAuthLoading(false);
          return;
        }
        setSyncStatus({
          mode: 'offline',
          message: 'Telah Keluar Akun',
          lastSynced: null
        });
        setData(CLEAN_DATA);
        setGuestModeType('none');
        setIsOnboardingOpen(false);
        setIsAuthLoading(false);
        saveLocalAvatar('');
      }
    });

    return () => {
      mounted = false;
      authListener?.subscription?.unsubscribe();
    };
  }, []);

  // Multi-Device Realtime Synchronization (Supabase Realtime)
  useEffect(() => {
    if (!isSupabaseConfigured() || !supabase || !user?.id) return;

    const channel = supabase
      .channel(`realtime:user_profile_${user.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'profiles',
          filter: `id=eq.${user.id}`
        },
        (payload) => {
          if (!payload.new) return;
          const updatedProf = payload.new;

          setData(prev => {
            const newTotalBudget = updatedProf.monthly_budget !== null && updatedProf.monthly_budget !== undefined && !isNaN(Number(updatedProf.monthly_budget))
              ? Number(updatedProf.monthly_budget)
              : (prev.budget?.totalBudget || 1000000);

            const rawCats = updatedProf.budget_categories || prev.budget?.categories;
            const updatedCategories = normalizeBudgetCategories(rawCats, newTotalBudget);

            const nextData = {
              ...prev,
              activeSemester: updatedProf.active_semester || prev.activeSemester,
              unlockedSemesters: updatedProf.unlocked_semesters || prev.unlockedSemesters,
              budget: {
                ...prev.budget,
                totalBudget: newTotalBudget,
                startDayOfMonth: updatedProf.start_day_of_month || prev.budget?.startDayOfMonth || 1,
                categories: updatedCategories
              },
              profile: {
                ...prev.profile,
                fullName: updatedProf.full_name || prev.profile?.fullName,
                university: updatedProf.university || prev.profile?.university,
                major: updatedProf.major || prev.profile?.major,
                targetGpa: Number(updatedProf.target_gpa) || prev.profile?.targetGpa,
                semester: updatedProf.active_semester || prev.profile?.semester,
                avatarUrl: updatedProf.avatar_url !== undefined ? updatedProf.avatar_url : prev.profile?.avatarUrl
              }
            };

            saveLocalData(nextData, user.id);
            return nextData;
          });

          setSyncStatus({
            mode: 'online',
            message: 'Tersinkron Realtime Antar-Perangkat',
            lastSynced: new Date().toLocaleTimeString('id-ID')
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id]);

  // Auto-refresh when tab/window is focused or becomes visible across devices
  useEffect(() => {
    if (!user?.id || !isSupabaseConfigured()) return;

    let lastFetchTime = Date.now();

    const handleVisibilityOrFocus = async () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        const now = Date.now();
        if (now - lastFetchTime < 5000) return; // Throttle 5 seconds
        lastFetchTime = now;

        try {
          // 1. Flush any pending local outbox operations FIRST before reading cloud snapshot
          await flushPendingOutbox(user.id);

          const rawCloudData = await dataSyncService.loadUserData(user.id);
          if (rawCloudData) {
            // 2. Reconcile remaining pending outbox ops strictly by tx.id so local ops are never overwritten
            //    and already-committed ops never double-apply balance deltas.
            const pendingOps = readOutbox(user.id);
            const { data: reconciledCloud, alreadyAppliedOpIds, alreadyAppliedTxIds } = reconcileCloudSnapshotWithOutbox(rawCloudData, pendingOps);
            if (Array.isArray(alreadyAppliedOpIds) && alreadyAppliedOpIds.length > 0) {
              alreadyAppliedOpIds.forEach((opId) => removeOutboxOpById(user.id, opId));
              refreshPendingSyncCount(user.id);
            } else if (alreadyAppliedTxIds.length > 0) {
              alreadyAppliedTxIds.forEach((id) => removeOutboxOp(user.id, id));
              refreshPendingSyncCount(user.id);
            }
            const hydratedCloud = backfillLocalAccountIds(reconciledCloud);

            setData(prev => {
              const newTotalBudget = Number(hydratedCloud.budget?.totalBudget) || prev.budget?.totalBudget;
              const newCats = normalizeBudgetCategories(hydratedCloud.budget?.categories, newTotalBudget);

              const merged = {
                ...prev,
                budget: {
                  ...prev.budget,
                  totalBudget: newTotalBudget,
                  startDayOfMonth: hydratedCloud.budget?.startDayOfMonth || prev.budget?.startDayOfMonth,
                  categories: newCats
                },
                profile: {
                  ...prev.profile,
                  ...hydratedCloud.profile,
                  avatarUrl: hydratedCloud.profile?.avatarUrl || prev.profile?.avatarUrl || null
                },
                accounts: Array.isArray(hydratedCloud.accounts) ? hydratedCloud.accounts : prev.accounts,
                transactions: Array.isArray(hydratedCloud.transactions) ? hydratedCloud.transactions : prev.transactions,
                bills:
                  Array.isArray(rawCloudData.bills)
                    ? rawCloudData.bills.map((cb) => {
                        const localMatch = (prev.bills || []).find((lb) => lb.id === cb.id);
                        return {
                          ...cb,
                          title: cb.title || cb.name,
                          ...(localMatch && cb.isPaid
                            ? {
                                paidAt: localMatch.paidAt || null,
                                paidAccountId: localMatch.paidAccountId || null,
                                paidAccountName: localMatch.paidAccountName || null,
                                paidAmount: localMatch.paidAmount || null,
                                paidTransactionId: localMatch.paidTransactionId || null
                              }
                            : {})
                        };
                      })
                    : prev.bills,
                savingsTargets:
                  Array.isArray(rawCloudData.savingsTargets)
                    ? rawCloudData.savingsTargets.map((ct) => {
                        const localMatch = (prev.savingsTargets || []).find((lt) => lt.id === ct.id);
                        return {
                          ...ct,
                          history: Array.isArray(ct.history) && ct.history.length > 0
                            ? ct.history
                            : (Array.isArray(localMatch?.history) ? localMatch.history : [])
                        };
                      })
                    : prev.savingsTargets,
                debts: Array.isArray(rawCloudData.debts) ? rawCloudData.debts : prev.debts,
                fuelLogs: Array.isArray(rawCloudData.fuelLogs) ? rawCloudData.fuelLogs : prev.fuelLogs,
                fuelSettings: rawCloudData.fuelSettings || prev.fuelSettings,
                maintenanceSchedules: Array.isArray(rawCloudData.maintenanceSchedules) ? rawCloudData.maintenanceSchedules : prev.maintenanceSchedules,
                maintenanceLogs: Array.isArray(rawCloudData.maintenanceLogs) ? rawCloudData.maintenanceLogs : prev.maintenanceLogs,
                doctorVisits: Array.isArray(rawCloudData.doctorVisits) ? rawCloudData.doctorVisits : prev.doctorVisits,
                medications: Array.isArray(rawCloudData.medications) ? rawCloudData.medications : prev.medications,
                waterIntakeLogs: Array.isArray(rawCloudData.waterIntakeLogs) ? rawCloudData.waterIntakeLogs : prev.waterIntakeLogs,
                waterIntakeTarget: Number(rawCloudData.waterIntakeTarget) || prev.waterIntakeTarget || 2000,
                sleepLogs: Array.isArray(rawCloudData.sleepLogs) ? rawCloudData.sleepLogs : prev.sleepLogs,
                bmiLogs: Array.isArray(rawCloudData.bmiLogs) ? rawCloudData.bmiLogs : prev.bmiLogs,
                moodLogs: Array.isArray(rawCloudData.moodLogs) ? rawCloudData.moodLogs : prev.moodLogs,
                dailyHabits: Array.isArray(rawCloudData.dailyHabits) && rawCloudData.dailyHabits.length > 0 ? rawCloudData.dailyHabits : prev.dailyHabits,
                habitLogs: Array.isArray(rawCloudData.habitLogs) ? rawCloudData.habitLogs : prev.habitLogs,
                symptomLogs: Array.isArray(rawCloudData.symptomLogs) ? rawCloudData.symptomLogs : prev.symptomLogs,
                focusBreathLogs: Array.isArray(rawCloudData.focusBreathLogs) ? rawCloudData.focusBreathLogs : prev.focusBreathLogs,
                wellnessPreferences: rawCloudData.wellnessPreferences
                  ? { ...DEFAULT_WELLNESS_PREFERENCES, ...(prev.wellnessPreferences || {}), ...rawCloudData.wellnessPreferences }
                  : prev.wellnessPreferences
              };

              saveLocalData(merged, user.id);
              return merged;
            });
            setSyncStatus({
              mode: 'online',
              message: 'Tersinkron Aman ke Cloud',
              lastSynced: new Date().toLocaleTimeString('id-ID')
            });
          }
        } catch (e) {
          console.warn('Auto focus refresh error:', e);
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
    };
  }, [user?.id]);

  // Auth Action Methods
  const login = async (email, password) => {
    try {
      const authData = await authService.signIn(email, password);
      return { success: true, data: authData };
    } catch (err) {
      return { success: false, error: err.message };
    }
  };

  const register = async (email, password, metadata = {}) => {
    try {
      const authData = await authService.signUp(email, password, metadata);
      return { success: true, data: authData };
    } catch (err) {
      return { success: false, error: err.message };
    }
  };

  const verifySignupOtp = async (email, token) => {
    try {
      const authData = await authService.verifyOtp(email, token, 'signup');
      if (authData?.session && loadedUserIdRef.current !== authData.user?.id) {
        // Show splash screen immediately so Dashboard never flashes before onboarding check finishes
        setIsAuthLoading(true);
        setSession(authData.session);
        setUser(authData.user);
      }
      return { success: true, data: authData };
    } catch (err) {
      setIsAuthLoading(false);
      return { success: false, error: err.message };
    }
  };

  const resendSignupOtp = async (email) => {
    try {
      const res = await authService.resendSignupOtp(email);
      return { success: true, data: res };
    } catch (err) {
      return { success: false, error: err.message };
    }
  };

  const logout = async () => {
    if (guestModeTypeRef.current === 'guest') {
      // Preserve local guest data so user can return anytime
      setSessionMode(null);
      setGuestModeType('none');
      clearNavState();
      applyNavLocally(DEFAULT_NAV_STATE);
      setIsOnboardingOpen(false);
      return;
    }
    if (guestModeTypeRef.current === 'demo') {
      setGuestModeType('none');
      setData(CLEAN_DATA);
      clearNavState();
      applyNavLocally(DEFAULT_NAV_STATE);
      setIsOnboardingOpen(false);
      return;
    }
    await authService.signOut();
    setSession(null);
    setUser(null);
    setGuestModeType('none');
    setData(CLEAN_DATA);
    clearNavState();
    applyNavLocally(DEFAULT_NAV_STATE);
  };

  const enterLocalGuestAccount = () => {
    const existing = loadLocalData(null);
    const initialized = isGuestInitialized() || hasMeaningfulGuestData(existing);
    setSessionMode('guest');
    setGuestModeType('guest');
    setSyncStatus({
      mode: 'offline',
      message: 'Tersimpan Lokal di Browser',
      lastSynced: null
    });
    if (initialized && existing) {
      setData(existing);
      setHasSavedGuestAccount(true);
      setIsOnboardingOpen(false);
    } else {
      setData(CLEAN_DATA);
      setIsOnboardingOpen(true);
    }
  };

  const enterDemoMode = () => {
    setSessionMode(null);
    setGuestModeType('demo');
    setData(INITIAL_DATA);
    setIsOnboardingOpen(false);
    setSyncStatus({
      mode: 'offline',
      message: 'Simulasi Demo (Tidak Disimpan)',
      lastSynced: null
    });
  };

  const enterGuestMode = enterLocalGuestAccount;

  const resetGuestLocalData = () => {
    clearGuestLocalData();
    setHasSavedGuestAccount(false);
    setGuestModeType('none');
    setData(CLEAN_DATA);
    setIsOnboardingOpen(false);
    saveLocalAvatar('');
    clearNavState();
    applyNavLocally(DEFAULT_NAV_STATE);
  };

  const prepareGuestMigration = (provider = 'email') => {
    setPendingGuestMigration(provider);
  };

  const cancelGuestMigration = () => {
    clearPendingGuestMigration();
    setMigrationState({
      status: 'idle',
      progressLabel: '',
      counts: null,
      errors: [],
      existingEmail: '',
      provider: 'email'
    });
  };

  const dismissMigrationModal = () => {
    setMigrationState((prev) => ({
      ...prev,
      status: 'idle',
      errors: []
    }));
  };

  const handleExistingAccountReject = async () => {
    preserveGuestOnSignOutRef.current = true;
    clearPendingGuestMigration();
    setMigrationState({
      status: 'idle',
      progressLabel: '',
      counts: null,
      errors: [],
      existingEmail: '',
      provider: 'email'
    });
    try {
      const signOutRes = await authService.signOut();
      if (signOutRes?.success === false) {
        preserveGuestOnSignOutRef.current = false;
        const preservedGuest = loadLocalData(null) || CLEAN_DATA;
        setSession(null);
        setUser(null);
        setSessionMode('guest');
        setGuestModeType('guest');
        setData(preservedGuest);
      }
    } catch {
      // ensure fallback back to guest even if signOut had a network blip
      preserveGuestOnSignOutRef.current = false;
      const preservedGuest = loadLocalData(null) || CLEAN_DATA;
      setSession(null);
      setUser(null);
      setSessionMode('guest');
      setGuestModeType('guest');
      setData(preservedGuest);
    }
    setIsLinkAccountModalOpen(true);
  };

  const handleProceedExistingCloudAccount = async () => {
    clearPendingGuestMigration();
    setMigrationState({
      status: 'idle',
      progressLabel: '',
      counts: null,
      errors: [],
      existingEmail: '',
      provider: 'email'
    });
    if (!user?.id) return;
    setIsAuthLoading(true);
    try {
      const rawCloudData = await dataSyncService.loadUserData(user.id);
      if (rawCloudData) {
        const cached = loadLocalData(user.id);
        const resolved = reconcileUserData(rawCloudData, cached, user.id);
        setData(resolved);
        saveLocalData(resolved, user.id);
        setIsOnboardingOpen(false);
      } else {
        setData(CLEAN_DATA);
        setIsOnboardingOpen(true);
      }
      setSessionMode(null);
      setGuestModeType('none');
      loadedUserIdRef.current = user.id;
    } finally {
      setIsAuthLoading(false);
    }
  };

  const retryGuestMigration = async () => {
    if (!user?.id) return;
    await executeGuestMigrationIfNeeded(user);
  };

  const loginWithGoogle = async () => {
    try {
      await authService.signInWithGoogle();
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  };

  const linkGoogle = async () => {
    try {
      await authService.linkGoogleIdentity();
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  };

  const unlinkGoogle = async (identity) => {
    try {
      await authService.unlinkGoogleIdentity(identity);
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  };

  const getLinkedIdentities = async () => {
    return await authService.getLinkedIdentities();
  };

  // Sync Action (Pull latest from Cloud & ensure bilateral consistency)
  const triggerSync = async () => {
    if (!user?.id) {
      return { success: false, mode: 'local', message: 'Belum masuk ke akun Supabase' };
    }
    setSyncStatus(prev => ({ ...prev, message: 'Menyinkronkan data dengan Cloud...' }));

    try {
      // 1. Ambil snapshot data paling baru dari Supabase
      const rawCloudData = await dataSyncService.loadUserData(user.id);
      if (rawCloudData) {
        const cached = loadLocalData(user.id);
        const resolvedData = reconcileUserData(rawCloudData, cached, user.id);

        // Sinkronkan juga avatar dari cloud jika akun terhubung
        const freshUser = await authService.getUser();
        let cloudAvatar = rawCloudData?.profile?.avatarUrl || freshUser?.user_metadata?.avatar_url || null;
        if (!cloudAvatar) {
          cloudAvatar = await storageService.checkAvatarExists(user.id);
        }
        if (cloudAvatar) {
          saveLocalAvatar(cloudAvatar);
          resolvedData.profile = {
            ...resolvedData.profile,
            avatarUrl: cloudAvatar
          };
        }

        setData(resolvedData);
        saveLocalData(resolvedData, user.id);
      }

      if (!rawCloudData) {
        setSyncStatus({
          mode: 'error',
          message: 'Gagal memuat data terbaru dari Cloud',
          lastSynced: new Date().toLocaleTimeString('id-ID')
        });
        return { success: false, mode: 'error', message: 'Gagal memuat data dari Cloud' };
      }

      setSyncStatus({
        mode: 'online',
        message: 'Tersinkron Aman ke Cloud',
        lastSynced: new Date().toLocaleTimeString('id-ID')
      });
      return { success: true, mode: 'cloud', message: 'Data berhasil disinkronkan ke Cloud!' };
    } catch (err) {
      console.error('Trigger sync error:', err);
      setSyncStatus(prev => ({
        mode: 'error',
        message: 'Gagal menyinkronkan data',
        lastSynced: new Date().toLocaleTimeString('id-ID')
      }));
      return { success: false, mode: 'error', message: err.message };
    }
  };

  // Local Avatar (Stored in browser localStorage & synced to Cloud Supabase)
  const [localAvatar, setLocalAvatarState] = useState(() => {
    try {
      const raw = localStorage.getItem('mykuliahlife_local_avatar') || localStorage.getItem('myuang_local_avatar') || '';
      return sanitizeImageUrl(raw);
    } catch {
      return '';
    }
  });

  const saveLocalAvatar = (val) => {
    try {
      const safe = sanitizeImageUrl(val);
      if (safe) {
        localStorage.setItem('mykuliahlife_local_avatar', safe);
        localStorage.removeItem('myuang_local_avatar');
        setLocalAvatarState(safe);
      } else {
        localStorage.removeItem('mykuliahlife_local_avatar');
        localStorage.removeItem('myuang_local_avatar');
        setLocalAvatarState('');
      }
    } catch (e) {
      console.warn('Failed to save local avatar:', e);
    }
  };

  const uploadUserAvatar = async (fileBlob, base64Preview) => {
    try {
      // 1. Tampilkan lokal preview segera agar interaksi instan
      if (base64Preview) {
        saveLocalAvatar(base64Preview);
      }

      if (user?.id) {
        let finalAvatarUrl = null;
        let storageErrorNotice = null;

        // 2. Upload file gambar ke Supabase Storage (Bucket 'avatars')
        try {
          const { publicUrl } = await storageService.uploadAvatar(user.id, fileBlob);
          if (publicUrl) {
            finalAvatarUrl = publicUrl;
          }
        } catch (storageErr) {
          console.warn('Supabase storage upload notice:', storageErr);
          storageErrorNotice = storageErr.message;
        }

        // 3. Jika berhasil di-upload ke Storage Cloud (URL publik http/https)
        if (finalAvatarUrl && finalAvatarUrl.startsWith('http')) {
          // A. Simpan ke database profiles table Supabase (lintas browser/perangkat)
          try {
            await profileService.updateProfile(user.id, { avatarUrl: finalAvatarUrl });
          } catch (dbErr) {
            console.warn('Gagal menyimpan avatar_url di tabel profiles:', dbErr);
          }

          // B. Simpan ke user_metadata Supabase Auth
          try {
            await authService.updateUserMetadata({ avatar_url: finalAvatarUrl });
          } catch (metaErr) {
            console.warn('Gagal update user metadata:', metaErr);
          }

          // C. Simpan ke state lokal & React context
          saveLocalAvatar(finalAvatarUrl);
          setData(prev => {
            const next = {
              ...prev,
              profile: {
                ...prev.profile,
                avatarUrl: finalAvatarUrl
              }
            };
            saveLocalData(next, user.id);
            return next;
          });

          return { success: true, url: finalAvatarUrl, cloudError: null };
        }

        // Fallback jika storage bucket belum aktif: simpan lokal saja (jangan simpan base64 besar ke JWT auth)
        return { success: true, url: base64Preview, cloudError: storageErrorNotice };
      }
      return { success: true, url: base64Preview, localOnly: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  };

  const removeUserAvatar = async () => {
    saveLocalAvatar('');
    setData(prev => {
      const next = {
        ...prev,
        profile: {
          ...prev.profile,
          avatarUrl: null
        }
      };
      if (user?.id) saveLocalData(next, user.id);
      return next;
    });

    if (user?.id) {
      try {
        await storageService.removeAvatar(user.id);
        await profileService.updateProfile(user.id, { avatarUrl: null });
        await authService.updateUserMetadata({ avatar_url: null });
      } catch (err) {
        console.warn('Failed to remove avatar from storage or db:', err);
      }
    }
  };

  const resetPassword = async (email) => {
    try {
      await authService.resetPasswordForEmail(email);
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  };

  const updatePassword = async (newPassword) => {
    try {
      await authService.updateUserPassword(newPassword);
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  };

  // Profile Management
  const updateProfile = (fields) => {
    const semNum = Number(fields.semester || fields.activeSemester) || undefined;

    setData(prev => {
      const currentActiveSem = semNum || prev.activeSemester || prev.profile?.semester || 1;
      const currentUnlocked = Array.isArray(prev.unlockedSemesters) && prev.unlockedSemesters.length > 0
        ? prev.unlockedSemesters
        : [currentActiveSem];
      const nextUnlocked = semNum && !currentUnlocked.includes(semNum)
        ? Array.from(new Set([...currentUnlocked, semNum])).sort((a, b) => a - b)
        : currentUnlocked;

      const updated = {
        ...prev,
        activeSemester: currentActiveSem,
        unlockedSemesters: nextUnlocked,
        profile: {
          ...prev.profile,
          ...fields,
          semester: currentActiveSem
        }
      };

      // Always save to localStorage immediately
      saveLocalData(updated, user?.id);

      // Safe partial update to Supabase (profile fields only)
      if (user?.id) {
        profileService.updateProfile(user.id, {
          fullName: updated.profile?.fullName,
          university: updated.profile?.university,
          major: updated.profile?.major,
          activeSemester: currentActiveSem,
          unlockedSemesters: nextUnlocked,
          targetGpa: updated.profile?.targetGpa
        }).catch(err => console.warn('Supabase updateProfile error:', err));
      }

      return updated;
    });

    if (semNum) {
      setViewSemester(semNum);
    }
  };

  // Semester Management (Centrally in Profile)
  const changeActiveSemester = async (targetSem) => {
    const semNum = Number(targetSem);
    if (!Number.isFinite(semNum) || semNum < 1) return;

    const prev = dataRef.current || CLEAN_DATA;
    const currentUnlocked = Array.isArray(prev.unlockedSemesters) && prev.unlockedSemesters.length > 0
      ? prev.unlockedSemesters
      : [prev.activeSemester || 1];
    const nextUnlocked = Array.from(new Set([...currentUnlocked, semNum])).sort((a, b) => a - b);

    const updated = {
      ...prev,
      activeSemester: semNum,
      unlockedSemesters: nextUnlocked,
      profile: {
        ...prev.profile,
        semester: semNum
      }
    };
    dataRef.current = updated;
    setData(updated);
    saveLocalData(updated, user?.id);

    setViewSemester(semNum);

    if (user?.id) {
      try {
        await profileService.updateSemesters(user.id, semNum, nextUnlocked);
      } catch (e) {
        console.warn('Sync semester error:', e);
      }
    }
  };

  const unlockNewSemester = async (targetSem) => {
    const semNum = Number(targetSem);
    if (!Number.isFinite(semNum) || semNum < 1) return;

    const prev = dataRef.current || CLEAN_DATA;
    const currentUnlocked = Array.isArray(prev.unlockedSemesters) && prev.unlockedSemesters.length > 0
      ? prev.unlockedSemesters
      : [prev.activeSemester || 1];
    const nextUnlocked = Array.from(new Set([...currentUnlocked, semNum])).sort((a, b) => a - b);

    const updated = {
      ...prev,
      activeSemester: semNum,
      unlockedSemesters: nextUnlocked,
      profile: {
        ...prev.profile,
        semester: semNum
      }
    };
    dataRef.current = updated;
    setData(updated);
    saveLocalData(updated, user?.id);

    setViewSemester(semNum);

    if (user?.id) {
      try {
        await profileService.updateSemesters(user.id, semNum, nextUnlocked);
      } catch (e) {
        console.warn('Sync unlock semester error:', e);
      }
    }
  };

  // Reset & Onboarding Operations
  const resetToDemoData = () => {
    setData(INITIAL_DATA);
    setIsOnboardingOpen(false);
  };

  const resetToCleanData = () => {
    setData(CLEAN_DATA);
    setIsOnboardingOpen(true);
  };

  const completeOnboarding = async ({ profile, startDayOfMonth, initialAccounts, initialBudget }) => {
    const sem = Math.min(Math.max(Number(profile.semester) || 1, 1), 14);
    const safeDay = Math.min(Math.max(Number(startDayOfMonth) || 1, 1), 28);
    const safeBudget = Math.max(100000, Number(initialBudget) || 1500000);
    const safeTargetGpa = Math.min(Math.max(Number(profile.targetGpa) || 3.80, 1.0), 4.0);
    const cycleInfo = getFinancialCycle(safeDay, new Date());

    const normalizedProfile = {
      ...CLEAN_DATA.profile,
      ...profile,
      semester: sem,
      targetGpa: safeTargetGpa,
      primaryFocus: profile.primaryFocus || 'all'
    };

    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    const rawAccounts = initialAccounts && initialAccounts.length > 0 ? initialAccounts : CLEAN_DATA.accounts;
    const uniqueCheck = validateUniqueAccountBatch(rawAccounts);
    const dedupedAccounts = uniqueCheck.unique.length > 0 ? uniqueCheck.unique : CLEAN_DATA.accounts;
    const normalizedAccounts = dedupedAccounts.map((a) => ({
      ...a,
      id: a.id && uuidRegex.test(a.id) ? a.id : generateUUID(),
      archivedAt: a.archivedAt || null
    }));

    const newData = {
      ...CLEAN_DATA,
      activeSemester: sem,
      unlockedSemesters: [sem],
      profile: normalizedProfile,
      accounts: normalizedAccounts,
      budget: {
        ...CLEAN_DATA.budget,
        startDayOfMonth: safeDay,
        periodLabel: cycleInfo.label,
        startDate: cycleInfo.startDate,
        endDate: cycleInfo.endDate,
        totalBudget: safeBudget,
        categories: normalizeBudgetCategories(CLEAN_DATA.budget.categories, safeBudget)
      }
    };
    setData(newData);
    setIsOnboardingOpen(false);
    if (guestModeTypeRef.current === 'guest' && !user?.id) {
      setGuestWriteLock(false);
      setSessionMode('guest');
      markGuestInitialized(true);
      setHasSavedGuestAccount(true);
      saveLocalData(newData, null);
    } else if (user?.id) {
      saveLocalData(newData, user.id);
    }

    if (user?.id) {
      try {
        await dataSyncService.initializeNewUser(user.id, {
          profile: normalizedProfile,
          startDayOfMonth: safeDay,
          initialAccounts: newData.accounts,
          initialBudget: safeBudget
        });
      } catch (err) {
        console.warn('Failed cloud user init, kept in local storage:', err);
      }
    }
  };

  // Financial Cycle Calculation (refreshes automatically across midnight via currentDateKey)
  const startDayOfMonth = data.budget?.startDayOfMonth || 1;
  const financialCycle = useMemo(() => {
    return getFinancialCycle(startDayOfMonth, new Date());
  }, [startDayOfMonth, currentDateKey]);

  const setStartDayOfMonth = (newDay) => {
    const day = Math.min(Math.max(Math.round(Number(newDay)) || 1, 1), 28);
    setData(prev => {
      const nextData = {
        ...prev,
        budget: {
          ...prev.budget,
          startDayOfMonth: day,
          periodLabel: getFinancialCycle(day, new Date()).label
        }
      };
      if (!isAuthLoading) {
        saveLocalData(nextData, user?.id);
      }
      return nextData;
    });
    if (user?.id) {
      profileService.updateBudget(user.id, {
        startDayOfMonth: day
      }).catch(err => console.warn(err));
    }
  };

  // Filter transactions within active financial cycle
  const cycleExpenses = useMemo(() => {
    return data.transactions
      .filter(t => t.type === 'expense' && financialCycle.isDateInCycle(t.date))
      .reduce((sum, t) => sum + t.amount, 0);
  }, [data.transactions, financialCycle]);

  const cycleIncome = useMemo(() => {
    return data.transactions
      .filter(t => t.type === 'income' && financialCycle.isDateInCycle(t.date))
      .reduce((sum, t) => sum + t.amount, 0);
  }, [data.transactions, financialCycle]);

  // Today's transaction summary (refreshes automatically across midnight via currentDateKey)
  const todayDateStr = currentDateKey;

  const todayTransactions = useMemo(() => {
    return (data.transactions || []).filter(t => {
      if (!t.date) return false;
      const rel = getRelativeDateInfo(t.date);
      return rel.isToday || t.date === todayDateStr || t.date.startsWith(todayDateStr);
    });
  }, [data.transactions, todayDateStr]);

  const todayIncome = useMemo(() => {
    return todayTransactions
      .filter(t => t.type === 'income')
      .reduce((sum, t) => sum + t.amount, 0);
  }, [todayTransactions]);

  const todayExpenses = useMemo(() => {
    return todayTransactions
      .filter(t => t.type === 'expense')
      .reduce((sum, t) => sum + t.amount, 0);
  }, [todayTransactions]);

  const todayNet = todayIncome - todayExpenses;
  const todayTxCount = todayTransactions.length;

  const totalBalance = useMemo(() => {
    return data.accounts.reduce((sum, acc) => sum + acc.balance, 0);
  }, [data.accounts]);

  const rawTotalBudget = data.budget?.totalBudget;
  const totalBudget =
    rawTotalBudget !== undefined && rawTotalBudget !== null && Number.isFinite(Number(rawTotalBudget))
      ? Math.max(0, Number(rawTotalBudget))
      : 1000000;
  const remainingBudget = Math.max(0, totalBudget - cycleExpenses);
  const percentUsed =
    totalBudget > 0
      ? Math.min(100, Math.round((cycleExpenses / totalBudget) * 100))
      : cycleExpenses > 0
      ? 100
      : 0;
  const dailyAllowance = Math.round(remainingBudget / Math.max(1, financialCycle.daysRemaining));

  // --- UTANG & PIUTANG (DEBTS) COMPUTED ---
  const totalReceivable = useMemo(() => {
    return (data.debts || [])
      .filter(d => d.type === 'receivable' && d.status === 'active')
      .reduce((sum, d) => sum + (Number(d.remainingAmount) || 0), 0);
  }, [data.debts]);

  const totalPayable = useMemo(() => {
    return (data.debts || [])
      .filter(d => d.type === 'payable' && d.status === 'active')
      .reduce((sum, d) => sum + (Number(d.remainingAmount) || 0), 0);
  }, [data.debts]);

  const activeDebtsCount = useMemo(() => {
    return (data.debts || []).filter(d => d.status === 'active').length;
  }, [data.debts]);

  const maintenanceOverview = useMemo(() => {
    return computeMaintenanceOverview(
      data.maintenanceSchedules || [],
      data.maintenanceLogs || [],
      data.fuelSettings || {}
    );
  }, [data.maintenanceSchedules, data.maintenanceLogs, data.fuelSettings]);

  const maintenanceAlertCount = maintenanceOverview.alertCount;

  // --- SEHATKU (HEALTH) COMPUTED ---
  const activeMedications = useMemo(() => {
    const todayStr = currentDateKey;
    return (data.medications || []).filter(m => {
      if (m.status !== 'active') return false;
      if (m.endDate && m.endDate < todayStr) return false;
      return true;
    });
  }, [data.medications, currentDateKey]);

  const todayDoseSchedule = useMemo(() => {
    const todayStr = currentDateKey;
    const items = [];
    activeMedications.forEach(med => {
      (med.scheduleTimes || []).forEach(time => {
        const log = (med.doseLogs || []).find(l => l.date === todayStr && l.time === time);
        items.push({
          medId: med.id,
          medName: med.name,
          dosage: med.dosage,
          form: med.form,
          instructions: med.instructions,
          time,
          status: log?.status || 'pending',
          takenAt: log?.takenAt || null
        });
      });
    });
    return items.sort((a, b) => String(a.time).localeCompare(String(b.time)));
  }, [activeMedications, currentDateKey]);

  const upcomingVisit = useMemo(() => {
    const todayStr = currentDateKey;
    const upcoming = (data.doctorVisits || [])
      .filter(v => v.nextVisitDate && v.nextVisitDate >= todayStr)
      .sort((a, b) => String(a.nextVisitDate).localeCompare(String(b.nextVisitDate)));
    return upcoming[0] || null;
  }, [data.doctorVisits, currentDateKey]);

  // --- SEHATKU (WELLNESS) COMPUTED ---
  const todayWaterIntake = useMemo(() => {
    const today = currentDateKey;
    return (data.waterIntakeLogs || [])
      .filter(l => l.date === today)
      .reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  }, [data.waterIntakeLogs, currentDateKey]);

  const todaySleepLog = useMemo(() => {
    const today = currentDateKey;
    const logs = (data.sleepLogs || []).filter(l => l.date === today);
    return logs.length > 0 ? logs[0] : null;
  }, [data.sleepLogs, currentDateKey]);

  const latestBmi = useMemo(() => {
    const logs = [...(data.bmiLogs || [])].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    return logs[0] || null;
  }, [data.bmiLogs]);

  const todayMood = useMemo(() => {
    const today = currentDateKey;
    const logs = (data.moodLogs || []).filter(l => l.date === today);
    return logs.length > 0 ? logs[0] : null;
  }, [data.moodLogs, currentDateKey]);

  const dailyHabits = useMemo(() => {
    return Array.isArray(data.dailyHabits) && data.dailyHabits.length > 0
      ? data.dailyHabits
      : DEFAULT_DAILY_HABITS;
  }, [data.dailyHabits]);

  const todayHabitIds = useMemo(() => {
    const today = currentDateKey;
    const found = (data.habitLogs || []).find(l => l.date === today);
    return Array.isArray(found?.completedIds) ? found.completedIds : [];
  }, [data.habitLogs, currentDateKey]);

  const wellnessPreferences = useMemo(() => ({
    ...DEFAULT_WELLNESS_PREFERENCES,
    ...(data.wellnessPreferences || {})
  }), [data.wellnessPreferences]);

  const todayVitality = useMemo(() => {
    const takenDoses = todayDoseSchedule.filter(d => d.status === 'taken').length;
    return calculateVitalityScore({
      waterMl: todayWaterIntake,
      waterTarget: data.waterIntakeTarget || 2000,
      sleepLog: todaySleepLog,
      sleepTargetHours: wellnessPreferences.sleepTargetHours,
      moodLog: todayMood,
      habitCompleted: todayHabitIds.filter(id => dailyHabits.some(h => h.id === id)).length,
      habitTotal: dailyHabits.length,
      doseTaken: takenDoses,
      doseTotal: todayDoseSchedule.length
    });
  }, [todayWaterIntake, data.waterIntakeTarget, todaySleepLog, wellnessPreferences.sleepTargetHours, todayMood, todayHabitIds, dailyHabits, todayDoseSchedule]);

  const wellnessStreak = useMemo(() => {
    return calculateWellnessStreak({
      waterIntakeLogs: data.waterIntakeLogs || [],
      waterIntakeTarget: data.waterIntakeTarget || 2000,
      sleepLogs: data.sleepLogs || [],
      moodLogs: data.moodLogs || [],
      habitLogs: data.habitLogs || [],
      medications: data.medications || []
    });
  }, [data.waterIntakeLogs, data.waterIntakeTarget, data.sleepLogs, data.moodLogs, data.habitLogs, data.medications]);

  // --- FINANCE HELPERS ---
  const persistLocalIfAllowed = (nextData) => {
    if (isAuthLoading) return;
    if (user?.id || guestModeType === 'guest') {
      saveLocalData(nextData, user?.id);
    }
  };

  const getChangedAccounts = (prevAccounts = [], nextAccounts = []) => {
    const prevMap = new Map(
      (Array.isArray(prevAccounts) ? prevAccounts : []).map(a => [a.id, Number(a.balance) || 0])
    );
    return (Array.isArray(nextAccounts) ? nextAccounts : []).filter(a => {
      if (!prevMap.has(a.id)) return true;
      return (Number(a.balance) || 0) !== prevMap.get(a.id);
    });
  };

  const updateSyncStatusFromResult = (cloudRes, pendingCountOverride = null) => {
    const uid = user?.id;
    const queuedCount = pendingCountOverride !== null
      ? pendingCountOverride
      : (uid ? readOutbox(uid).length : 0);
    if (cloudRes && cloudRes.success === false) {
      if (queuedCount > 0) {
        setSyncStatus({
          mode: 'pending',
          message: cloudRes.code === 'RPC_MISSING'
            ? `${queuedCount} transaksi menunggu sync (migrasi RPC cloud belum diterapkan)`
            : `${queuedCount} perubahan tersimpan lokal, menunggu sync cloud`,
          lastSynced: new Date().toLocaleTimeString('id-ID')
        });
        return;
      }
      setSyncStatus({
        mode: 'offline',
        message: cloudRes.error || 'Gagal Sinkron ke Cloud',
        lastSynced: new Date().toLocaleTimeString('id-ID')
      });
      return;
    }
    if (queuedCount > 0) {
      setSyncStatus({
        mode: 'pending',
        message: `${queuedCount} perubahan lokal menunggu sync ke cloud`,
        lastSynced: new Date().toLocaleTimeString('id-ID')
      });
      return;
    }
    setSyncStatus({
      mode: 'online',
      message: 'Tersinkron Aman ke Cloud',
      lastSynced: new Date().toLocaleTimeString('id-ID')
    });
  };

  // --- ACCOUNTS CRUD ---
  const addAccount = (acc) => {
    const prev = dataRef.current || CLEAN_DATA;
    const prevAccounts = Array.isArray(prev.accounts) ? prev.accounts : [];
    const accId = generateUUID();
    const res = createAccountRecord(prevAccounts, acc, accId);
    if (!res.success) {
      return { success: false, error: res.error };
    }
    const newAccount = res.account;
    const nextData = {
      ...prev,
      accounts: res.accounts
    };
    dataRef.current = nextData;
    setData(nextData);
    persistLocalIfAllowed(nextData);
    if (user?.id) {
      if (newAccount.isPrimary) {
        prevAccounts.filter(a => a.isPrimary).forEach(a => {
          cloudService.updateAccount(a.id, { isPrimary: false }, user.id);
        });
      }
      cloudService.insertAccount(user.id, newAccount);
    }
    return { success: true, account: newAccount };
  };

  const editAccount = (accId, updatedFields) => {
    const prev = dataRef.current || CLEAN_DATA;
    const prevAccounts = Array.isArray(prev.accounts) ? prev.accounts : [];
    const res = editAccountRecord(prevAccounts, accId, updatedFields);
    if (!res.success) {
      return { success: false, error: res.error };
    }
    // No loop rewriting transactions/debts/bills/fuel/maintenance: UI resolves live name via accountId.
    const nextData = {
      ...prev,
      accounts: res.accounts
    };
    dataRef.current = nextData;
    setData(nextData);
    persistLocalIfAllowed(nextData);

    if (user?.id) {
      cloudService.updateAccount(accId, res.fields, user.id);
      if (res.fields.isPrimary) {
        prevAccounts.filter(a => a.id !== accId && a.isPrimary).forEach(a => {
          cloudService.updateAccount(a.id, { isPrimary: false }, user.id);
        });
      }
    }
    return { success: true };
  };

  const archiveAccount = (accId) => {
    const prev = dataRef.current || CLEAN_DATA;
    const prevAccounts = Array.isArray(prev.accounts) ? prev.accounts : [];
    const res = archiveAccountRecord(prevAccounts, accId);
    if (!res.success) return res;
    const archivedAcc = res.accounts.find(a => String(a.id) === String(accId));
    const nextData = {
      ...prev,
      accounts: res.accounts
    };
    dataRef.current = nextData;
    setData(nextData);
    persistLocalIfAllowed(nextData);
    if (user?.id) {
      cloudService.updateAccount(accId, { archivedAt: archivedAcc?.archivedAt || new Date().toISOString(), isPrimary: false }, user.id);
      if (res.promotedAccountId) {
        cloudService.updateAccount(res.promotedAccountId, { isPrimary: true }, user.id);
      }
    }
    return { success: true };
  };

  const restoreAccount = (accId) => {
    const prev = dataRef.current || CLEAN_DATA;
    const prevAccounts = Array.isArray(prev.accounts) ? prev.accounts : [];
    const res = restoreAccountRecord(prevAccounts, accId);
    if (!res.success) return res;
    const nextData = {
      ...prev,
      accounts: res.accounts
    };
    dataRef.current = nextData;
    setData(nextData);
    persistLocalIfAllowed(nextData);
    if (user?.id) {
      cloudService.updateAccount(accId, { archivedAt: null }, user.id);
    }
    return { success: true };
  };

  const setPrimaryAccount = (accId) => {
    const prev = dataRef.current || CLEAN_DATA;
    const prevAccounts = Array.isArray(prev.accounts) ? prev.accounts : [];
    const target = prevAccounts.find(a => String(a.id) === String(accId));
    if (!target || isAccountArchived(target)) return { success: false, error: 'Dompet terarsip tidak dapat dijadikan utama.' };
    const nextData = {
      ...prev,
      accounts: prevAccounts.map(a => ({
        ...a,
        isPrimary: a.id === accId
      }))
    };
    dataRef.current = nextData;
    setData(nextData);
    persistLocalIfAllowed(nextData);
    if (user?.id) {
      prevAccounts.forEach(a => {
        cloudService.updateAccount(a.id, { isPrimary: a.id === accId }, user.id);
      });
    }
    return { success: true };
  };

  const deleteAccount = async (accId, options = {}) => {
    const mode = options?.mode || 'strict';
    const transferToAccountId = options?.transferToAccountId || null;
    const prev = dataRef.current || CLEAN_DATA;
    const res =
      mode === 'strict'
        ? deleteAccountRecord(prev, accId)
        : deleteAccountWithMode(prev, accId, { mode, transferToAccountId });
    if (!res.success) {
      return res;
    }

    const next = {
      ...prev,
      accounts: res.accounts,
      transactions: res.transactions,
      debts: res.debts,
      bills: res.bills,
      fuelLogs: res.fuelLogs,
      maintenanceLogs: res.maintenanceLogs,
      doctorVisits: res.doctorVisits,
      medications: res.medications
    };
    dataRef.current = next;
    setData(next);
    persistLocalIfAllowed(next);
    if (user?.id) {
      if (mode === 'strict') {
        const cloudRes = await cloudService.deleteAccount(accId, user.id);
        if (res.promotedAccountId) {
          cloudService.updateAccount(res.promotedAccountId, { isPrimary: true }, user.id);
        }
        if (cloudRes && cloudRes.success === false) {
          return { ...res, cloudWarning: cloudRes.error };
        }
      } else {
        const cloudRes = await cloudService.deleteAccountWithMode(user.id, accId, mode, transferToAccountId);
        if (cloudRes && cloudRes.success === false) {
          // Restore previous local snapshot if atomic cloud RPC failed so client & server never diverge
          dataRef.current = prev;
          setData(prev);
          persistLocalIfAllowed(prev);
          return {
            success: false,
            code: cloudRes.code,
            error: cloudRes.error || 'Gagal menghapus dompet di cloud.'
          };
        }
      }
    }
    return { success: true, mode, unlinkedCount: res.unlinkedCount, deletedTxCount: res.deletedTxCount };
  };

  const resolveTransactionAccount = async (txId, accountId, toAccountId = null) => {
    const prev = dataRef.current || CLEAN_DATA;
    const prevAccounts = Array.isArray(prev.accounts) ? prev.accounts : [];
    const targetTx = (Array.isArray(prev.transactions) ? prev.transactions : []).find(t => String(t.id) === String(txId));
    if (!targetTx) return { success: false, error: 'Transaksi tidak ditemukan.' };
    const srcAcc = prevAccounts.find(a => String(a.id) === String(accountId));
    if (!srcAcc) return { success: false, error: 'Dompet sumber tidak valid.' };
    let dstAcc = null;
    if (targetTx.type === 'transfer') {
      if (!toAccountId || String(toAccountId) === String(accountId)) {
        return { success: false, error: 'Dompet tujuan transfer wajib dipilih dan berbeda dari dompet sumber.' };
      }
      dstAcc = prevAccounts.find(a => String(a.id) === String(toAccountId));
      if (!dstAcc) return { success: false, error: 'Dompet tujuan tidak valid.' };
    }
    const updatedTx = {
      ...targetTx,
      accountId: srcAcc.id,
      toAccountId: targetTx.type === 'transfer' ? dstAcc.id : null,
      accountName: srcAcc.name,
      toAccountName: targetTx.type === 'transfer' ? dstAcc.name : null,
      needsAccountResolution: false
    };
    const nextData = {
      ...prev,
      transactions: (prev.transactions || []).map(t => String(t.id) === String(txId) ? updatedTx : t)
    };
    dataRef.current = nextData;
    setData(nextData);
    persistLocalIfAllowed(nextData);
    if (user?.id) {
      const cloudRes = await cloudService.resolveTransactionAccount(user.id, txId, srcAcc.id, dstAcc?.id || null);
      if (cloudRes?.success) {
        removeOutboxOp(user.id, txId, null, 'tx_resolve');
      } else {
        enqueueOutboxOp(user.id, {
          txId,
          opType: 'tx_resolve',
          payload: { accountId: srcAcc.id, toAccountId: dstAcc?.id || null },
          lastError: cloudRes?.error || null
        });
      }
      const pending = refreshPendingSyncCount(user.id);
      updateSyncStatusFromResult(cloudRes, pending);
      return cloudRes;
    }
    return { success: true, transaction: updatedTx };
  };

  // --- TRANSACTIONS CRUD ---
  const addTransaction = async (tx) => {
    const txAmount = Number(tx.amount);
    if (!Number.isFinite(txAmount) || txAmount <= 0) return null;

    const prev = dataRef.current || CLEAN_DATA;
    const prevAccounts = Array.isArray(prev.accounts) ? prev.accounts : [];
    const srcRes = resolveAccountByIdOrName(prevAccounts, tx.accountId, tx.accountName);
    if (!srcRes.account) {
      console.warn('Transaction rejected: source account could not be uniquely resolved by ID.');
      return null;
    }
    let dstAccount = null;
    if (tx.type === 'transfer') {
      const dstRes = resolveAccountByIdOrName(prevAccounts, tx.toAccountId, tx.toAccountName);
      if (!dstRes.account || String(dstRes.account.id) === String(srcRes.account.id)) {
        console.warn('Transfer rejected: destination account is missing, ambiguous, or identical to source account.');
        return null;
      }
      dstAccount = dstRes.account;
    }

    const txId = tx.id || generateUUID();
    const newTx = {
      id: txId,
      date: tx.date || getLocalDateString(),
      type: tx.type, // 'expense' | 'income' | 'transfer' | 'debt_out' | 'debt_in'
      category: tx.category,
      amount: txAmount,
      accountId: srcRes.account.id,
      toAccountId: tx.type === 'transfer' ? dstAccount.id : null,
      accountName: srcRes.account.name,
      toAccountName: tx.type === 'transfer' ? dstAccount.name : null,
      merchant: tx.merchant || '-',
      note: tx.note || '',
      icon: tx.icon || '💸',
      debtId: tx.debtId || null,
      needsAccountResolution: false,
      createdAt: tx.createdAt || new Date().toISOString()
    };

    const finalAccounts = applyTransactionBalanceChange(prevAccounts, newTx);
    const changedAccounts = getChangedAccounts(prevAccounts, finalAccounts);

    const nextData = {
      ...prev,
      accounts: finalAccounts,
      transactions: [newTx, ...(Array.isArray(prev.transactions) ? prev.transactions : [])]
    };
    dataRef.current = nextData;
    setData(nextData);
    persistLocalIfAllowed(nextData);

    if (user?.id) {
      const cloudRes = await cloudService.createTransactionAtomic(user.id, newTx);
      if (cloudRes?.success) {
        removeOutboxOp(user.id, newTx.id, null, 'tx_create');
      } else {
        enqueueOutboxOp(user.id, {
          txId: newTx.id,
          opType: 'tx_create',
          payload: newTx,
          lastError: cloudRes?.error || null
        });
      }
      const pending = refreshPendingSyncCount(user.id);
      updateSyncStatusFromResult(cloudRes, pending);
    }

    return newTx;
  };

  const deleteTransaction = async (txId, rollbackBalance = true) => {
    const prev = dataRef.current || CLEAN_DATA;
    const prevAccounts = Array.isArray(prev.accounts) ? prev.accounts : [];
    const targetTx = (Array.isArray(prev.transactions) ? prev.transactions : []).find(t => String(t.id) === String(txId));
    if (!targetTx) return { success: false, error: 'Transaksi tidak ditemukan.' };

    if (rollbackBalance && isTransactionAmbiguous(targetTx)) {
      return {
        success: false,
        reason: 'ambiguous_account',
        error: 'Transaksi lama ini belum terhubung ke ID dompet yang pasti. Pilih dompetnya terlebih dahulu sebelum menghapus.'
      };
    }

    let updatedAccounts = prevAccounts;
    if (rollbackBalance) {
      updatedAccounts = revertTransactionBalanceChange(prevAccounts, targetTx);
    }
    const changedAccounts = getChangedAccounts(prevAccounts, updatedAccounts);

    let updatedDebts = Array.isArray(prev.debts) ? prev.debts : [];
    let debtToSync = null;
    let orphanDebtIdToDelete = null;
    if (targetTx.debtId) {
      const debtIndex = updatedDebts.findIndex(d => String(d.id) === String(targetTx.debtId));
      if (debtIndex !== -1) {
        const d = updatedDebts[debtIndex];
        if (targetTx.category === 'Pelunasan Piutang' || targetTx.category === 'Bayar Utang') {
          const newPayments = (d.payments || []).filter(
            p => String(p.id) !== String(targetTx.id) && String(p.transactionId) !== String(targetTx.id)
          );
          const newRemaining = Math.min(Number(d.totalAmount) || 0, (Number(d.remainingAmount) || 0) + (Number(targetTx.amount) || 0));
          const updatedD = {
            ...d,
            remainingAmount: newRemaining,
            status: newRemaining > 0 ? 'active' : d.status,
            settledDate: newRemaining > 0 ? null : d.settledDate,
            payments: newPayments
          };
          updatedDebts = [...updatedDebts];
          updatedDebts[debtIndex] = updatedD;
          debtToSync = {
            id: d.id,
            remainingAmount: newRemaining,
            status: updatedD.status,
            settledDate: updatedD.settledDate,
            payments: newPayments
          };
        } else if (
          (targetTx.category === 'Piutang Diberikan' || targetTx.category === 'Penerimaan Utang') &&
          (!Array.isArray(d.payments) || d.payments.length === 0)
        ) {
          // Hapus catatan utang/piutang yatim jika transaksi pencairannya dihapus dan belum ada cicilan
          updatedDebts = updatedDebts.filter(item => String(item.id) !== String(d.id));
          orphanDebtIdToDelete = d.id;
        }
      }
    }

    let updatedBills = Array.isArray(prev.bills) ? prev.bills : [];
    const linkedBill = updatedBills.find((b) => b.paidTransactionId && String(b.paidTransactionId) === String(txId));
    if (linkedBill) {
      updatedBills = updatedBills.map((b) =>
        b.id === linkedBill.id
          ? {
              ...b,
              isPaid: false,
              paidAt: null,
              paidAccountId: null,
              paidAccountName: null,
              paidAmount: null,
              paidTransactionId: null
            }
          : b
      );
    }

    const nextData = {
      ...prev,
      accounts: updatedAccounts,
      debts: updatedDebts,
      bills: updatedBills,
      transactions: (Array.isArray(prev.transactions) ? prev.transactions : []).filter(t => String(t.id) !== String(txId))
    };
    dataRef.current = nextData;
    setData(nextData);
    persistLocalIfAllowed(nextData);

    if (user?.id) {
      if (orphanDebtIdToDelete) {
        // Kirim [] agar saldo tidak di-rollback dua kali (sudah ditangani deleteTransaction)
        cloudService.deleteDebt(orphanDebtIdToDelete, user.id, []).catch(err => console.warn(err));
      } else if (debtToSync) {
        cloudService.updateDebt(debtToSync.id, {
          remainingAmount: debtToSync.remainingAmount,
          status: debtToSync.status,
          settledDate: debtToSync.settledDate,
          payments: debtToSync.payments
        }, user.id).catch(err => console.warn(err));
      }
      if (linkedBill) {
        cloudService.toggleBill(linkedBill.id, false, null, user.id).catch((err) => console.warn(err));
      }
      const cloudRes = await cloudService.deleteTransactionAtomic(user.id, txId, rollbackBalance);
      if (cloudRes?.success) {
        removeOutboxOp(user.id, txId, null, 'tx_delete');
      } else {
        enqueueOutboxOp(user.id, {
          txId,
          opType: 'tx_delete',
          payload: { rollbackBalance },
          previousTx: targetTx,
          lastError: cloudRes?.error || null
        });
      }
      const pending = refreshPendingSyncCount(user.id);
      updateSyncStatusFromResult(cloudRes, pending);
    }
    return { success: true };
  };

  const editTransaction = async (txId, updatedFields) => {
    const prev = dataRef.current || CLEAN_DATA;
    const prevAccounts = Array.isArray(prev.accounts) ? prev.accounts : [];
    const oldTx = (Array.isArray(prev.transactions) ? prev.transactions : []).find(t => String(t.id) === String(txId));
    if (!oldTx) {
      console.warn('Transaction to edit not found in current state:', txId);
      return null;
    }

    if (isTransactionAmbiguous(oldTx)) {
      console.warn('Edit rejected: legacy transaction has ambiguous/missing accountId.');
      return null;
    }

    // For transactions with a permanently deleted wallet side, allow safe metadata-only updates without touching balances
    const srcDeleted = isSourceAccountDeleted(oldTx);
    const dstDeleted = isToAccountDeleted(oldTx);
    if (srcDeleted || dstDeleted) {
      const safeMetaTx = {
        ...oldTx,
        category: updatedFields.category !== undefined ? updatedFields.category : oldTx.category,
        merchant: updatedFields.merchant !== undefined ? updatedFields.merchant : oldTx.merchant,
        note: updatedFields.note !== undefined ? updatedFields.note : oldTx.note,
        date: updatedFields.date !== undefined ? updatedFields.date : oldTx.date,
        icon: updatedFields.icon !== undefined ? updatedFields.icon : oldTx.icon
      };
      const nextData = {
        ...prev,
        transactions: (Array.isArray(prev.transactions) ? prev.transactions : []).map((t) =>
          String(t.id) === String(txId) ? safeMetaTx : t
        )
      };
      dataRef.current = nextData;
      setData(nextData);
      persistLocalIfAllowed(nextData);
      return safeMetaTx;
    }

    const nextAmount = updatedFields.amount !== undefined ? Number(updatedFields.amount) : Number(oldTx.amount);
    if (!Number.isFinite(nextAmount) || nextAmount <= 0) return null;

    // Build updated transaction object & validate account IDs strictly
    const nextType = updatedFields.type !== undefined ? updatedFields.type : oldTx.type;
    const srcRes = resolveAccountByIdOrName(
      prevAccounts,
      updatedFields.accountId !== undefined ? updatedFields.accountId : oldTx.accountId,
      updatedFields.accountName !== undefined ? updatedFields.accountName : oldTx.accountName
    );
    if (!srcRes.account) {
      console.warn('Edit rejected: source account could not be uniquely resolved.');
      return null;
    }
    let dstAccount = null;
    if (nextType === 'transfer') {
      const dstRes = resolveAccountByIdOrName(
        prevAccounts,
        updatedFields.toAccountId !== undefined ? updatedFields.toAccountId : oldTx.toAccountId,
        updatedFields.toAccountName !== undefined ? updatedFields.toAccountName : oldTx.toAccountName
      );
      if (!dstRes.account || String(dstRes.account.id) === String(srcRes.account.id)) {
        console.warn('Edit transfer rejected: destination account is missing, ambiguous, or identical to source account.');
        return null;
      }
      dstAccount = dstRes.account;
    }

    const newTx = {
      ...oldTx,
      ...updatedFields,
      type: nextType,
      accountId: srcRes.account.id,
      toAccountId: nextType === 'transfer' ? dstAccount.id : null,
      accountName: srcRes.account.name,
      toAccountName: nextType === 'transfer' ? dstAccount.name : null,
      needsAccountResolution: false,
      amount: nextAmount
    };

    // Rollback old + apply new strictly by accountId
    const finalAccounts = editTransactionBalanceChange(prevAccounts, oldTx, newTx);
    const changedAccounts = getChangedAccounts(prevAccounts, finalAccounts);

    // Sync linked debt if editing a debt disbursement/payment transaction
    let updatedDebts = Array.isArray(prev.debts) ? prev.debts : [];
    let debtToSync = null;
    const effectiveDebtId = newTx.debtId || oldTx.debtId;
    if (effectiveDebtId) {
      const debtIndex = updatedDebts.findIndex(d => String(d.id) === String(effectiveDebtId));
      if (debtIndex !== -1) {
        const d = updatedDebts[debtIndex];
        if (oldTx.category === 'Pelunasan Piutang' || oldTx.category === 'Bayar Utang') {
          let matchedPayment = false;
          const nextPayments = (Array.isArray(d.payments) ? d.payments : []).map(p => {
            if (String(p.id) === String(txId) || String(p.transactionId) === String(txId)) {
              matchedPayment = true;
              return {
                ...p,
                amount: newTx.amount,
                date: newTx.date || p.date,
                accountId: newTx.accountId || p.accountId || null,
                accountName: newTx.accountName || p.accountName,
                note: newTx.note !== undefined ? newTx.note : p.note
              };
            }
            return p;
          });
          const paidSum = nextPayments.reduce((s, p) => s + (Number(p.amount) || 0), 0);
          const totalAmt = Number(d.totalAmount) || 0;
          const newRemaining = matchedPayment
            ? Math.max(0, Math.min(totalAmt, totalAmt - paidSum))
            : Math.max(0, Math.min(totalAmt, (Number(d.remainingAmount) || 0) + ((Number(oldTx.amount) || 0) - newTx.amount)));
          const newStatus = newRemaining === 0 ? 'settled' : 'active';
          const newSettledDate = newRemaining === 0 ? (d.settledDate || newTx.date) : null;
          const updatedD = {
            ...d,
            remainingAmount: newRemaining,
            status: newStatus,
            settledDate: newSettledDate,
            payments: nextPayments
          };
          updatedDebts = [...updatedDebts];
          updatedDebts[debtIndex] = updatedD;
          debtToSync = {
            id: d.id,
            remainingAmount: newRemaining,
            status: newStatus,
            settledDate: newSettledDate,
            payments: nextPayments
          };
        } else if (oldTx.category === 'Piutang Diberikan' || oldTx.category === 'Penerimaan Utang') {
          const newTotal = newTx.amount;
          const diff = newTotal - (Number(oldTx.amount) || 0);
          const newRemaining = Math.max(0, Math.min(newTotal, (Number(d.remainingAmount) || 0) + diff));
          const newStatus = newRemaining === 0 ? 'settled' : 'active';
          const newSettledDate = newRemaining === 0 ? (d.settledDate || newTx.date) : null;
          const updatedD = {
            ...d,
            totalAmount: newTotal,
            remainingAmount: newRemaining,
            accountId: newTx.accountId,
            accountName: newTx.accountName,
            createdDate: newTx.date || d.createdDate,
            status: newStatus,
            settledDate: newSettledDate
          };
          updatedDebts = [...updatedDebts];
          updatedDebts[debtIndex] = updatedD;
          debtToSync = {
            id: d.id,
            totalAmount: newTotal,
            remainingAmount: newRemaining,
            accountId: newTx.accountId,
            accountName: newTx.accountName,
            status: newStatus,
            settledDate: newSettledDate
          };
        }
      }
    }

    // Sync linked bill metadata if editing a bill payment transaction
    let updatedBills = Array.isArray(prev.bills) ? prev.bills : [];
    const linkedBill = updatedBills.find((b) => b.paidTransactionId && String(b.paidTransactionId) === String(txId));
    let billToSync = null;
    if (linkedBill) {
      billToSync = {
        ...linkedBill,
        paidAt: newTx.date || linkedBill.paidAt,
        paidAccountId: newTx.accountId || linkedBill.paidAccountId || null,
        paidAccountName: newTx.accountName || linkedBill.paidAccountName,
        paidAmount: newTx.amount
      };
      updatedBills = updatedBills.map((b) => (b.id === linkedBill.id ? billToSync : b));
    }

    const nextData = {
      ...prev,
      accounts: finalAccounts,
      debts: updatedDebts,
      bills: updatedBills,
      transactions: (Array.isArray(prev.transactions) ? prev.transactions : []).map(t => String(t.id) === String(txId) ? newTx : t)
    };
    dataRef.current = nextData;
    setData(nextData);
    persistLocalIfAllowed(nextData);

    // Sync directly to Supabase cloud
    if (user?.id) {
      if (debtToSync) {
        const { id: syncDebtId, ...debtFields } = debtToSync;
        cloudService.updateDebt(syncDebtId, debtFields, user.id).catch(err => console.warn(err));
      }
      if (billToSync) {
        cloudService.toggleBill(billToSync.id, true, {
          paidAt: billToSync.paidAt ?? null,
          paidAccountId: billToSync.paidAccountId ?? null,
          paidAccountName: billToSync.paidAccountName ?? null,
          paidAmount: billToSync.paidAmount,
          paidTransactionId: billToSync.paidTransactionId
        }, user.id).catch(err => console.warn(err));
      }
      const cloudRes = await cloudService.updateTransactionAtomic(user.id, txId, newTx);
      if (cloudRes?.success) {
        removeOutboxOp(user.id, txId, null, 'tx_update');
      } else {
        enqueueOutboxOp(user.id, {
          txId,
          opType: 'tx_update',
          payload: newTx,
          previousTx: oldTx,
          lastError: cloudRes?.error || null
        });
      }
      const pending = refreshPendingSyncCount(user.id);
      updateSyncStatusFromResult(cloudRes, pending);
    }

    return newTx;
  };

  // Budget Management (Direct Cloud Sync + Safe Local Persistence)
  const updateBudget = async (newTotal, updatedCategories) => {
    const prev = dataRef.current || CLEAN_DATA;
    const targetTotal = newTotal !== undefined && newTotal !== null
      ? Math.max(0, Number(newTotal) || 0)
      : (prev.budget?.totalBudget ?? 1000000);
    const targetStartDay = prev.budget?.startDayOfMonth || 1;
    const targetCategories = normalizeBudgetCategories(
      updatedCategories || prev.budget?.categories,
      targetTotal
    );

    const nextData = {
      ...prev,
      budget: {
        ...prev.budget,
        totalBudget: targetTotal,
        categories: targetCategories
      }
    };
    dataRef.current = nextData;
    setData(nextData);
    persistLocalIfAllowed(nextData);

    if (user?.id) {
      try {
        await profileService.updateBudget(user.id, {
          monthlyBudget: targetTotal,
          startDayOfMonth: targetStartDay,
          budgetCategories: targetCategories
        });
        setSyncStatus({
          mode: 'online',
          message: 'Tersinkron Aman ke Cloud',
          lastSynced: new Date().toLocaleTimeString('id-ID')
        });
      } catch (err) {
        console.error('Failed to sync budget to Supabase profiles:', err);
      }
    }
  };

  // --- BILLS CRUD ---
  const addBill = (bill) => {
    const prev = dataRef.current || CLEAN_DATA;
    const billId = generateUUID();
    const cleanTitle = (bill.title || bill.name || '').trim();
    const newBill = {
      id: billId,
      ...bill,
      title: cleanTitle,
      name: cleanTitle,
      amount: Number(bill.amount),
      isPaid: false
    };
    const nextData = {
      ...prev,
      bills: [newBill, ...(Array.isArray(prev.bills) ? prev.bills : [])]
    };
    dataRef.current = nextData;
    setData(nextData);
    persistLocalIfAllowed(nextData);
    if (user?.id) {
      cloudService.insertBill(user.id, newBill);
    }
  };

  const editBill = (billId, updates) => {
    const prev = dataRef.current || CLEAN_DATA;
    const cleanTitle =
      updates.title !== undefined || updates.name !== undefined
        ? (updates.title || updates.name || '').trim()
        : undefined;

    const nextData = {
      ...prev,
      bills: (Array.isArray(prev.bills) ? prev.bills : []).map(b => {
        if (b.id !== billId) return b;
        return {
          ...b,
          ...updates,
          ...(cleanTitle !== undefined ? { title: cleanTitle, name: cleanTitle } : {}),
          ...(updates.amount !== undefined ? { amount: Number(updates.amount) } : {})
        };
      })
    };
    dataRef.current = nextData;
    setData(nextData);
    persistLocalIfAllowed(nextData);

    if (user?.id) {
      cloudService.updateBill(billId, {
        ...updates,
        ...(cleanTitle !== undefined ? { title: cleanTitle } : {})
      }, user.id);
    }
  };

  const payBill = async (billId, options = {}) => {
    const prevBefore = dataRef.current || CLEAN_DATA;
    const targetBill = (Array.isArray(prevBefore.bills) ? prevBefore.bills : []).find(b => b.id === billId);
    if (!targetBill || targetBill.isPaid) return null;

    const {
      accountId,
      accountName,
      amount = targetBill.amount,
      date = getLocalDateString(),
      category = 'Tagihan & utilitas',
      note = '',
      recordTransaction = true
    } = options;

    const payAmount = Number(amount) || Number(targetBill.amount) || 0;
    if (!Number.isFinite(payAmount) || payAmount <= 0) return null;
    const billTitle = targetBill.title || targetBill.name || 'Tagihan';
    const resolvedAcc = recordTransaction
      ? resolveAccountByIdOrName(prevBefore.accounts || [], accountId, accountName).account
      : null;
    if (recordTransaction && !resolvedAcc) return null;
    let createdTx = null;

    if (recordTransaction && resolvedAcc) {
      const txNote = note.trim()
        ? note.trim()
        : `Pembayaran tagihan ${billTitle}${targetBill.category ? ` (${targetBill.category})` : ''}`;

      createdTx = await addTransaction({
        type: 'expense',
        category: category || 'Tagihan & utilitas',
        amount: payAmount,
        accountId: resolvedAcc.id,
        accountName: resolvedAcc.name,
        date,
        merchant: billTitle,
        note: txNote,
        icon: '🧾'
      });
      if (!createdTx) return null;
    }

    const latest = dataRef.current || CLEAN_DATA;
    const nextData = {
      ...latest,
      bills: (Array.isArray(latest.bills) ? latest.bills : []).map(b => {
        if (b.id !== billId) return b;
        return {
          ...b,
          isPaid: true,
          paidAt: date,
          paidAccountId: recordTransaction ? resolvedAcc?.id || null : null,
          paidAccountName: recordTransaction ? resolvedAcc?.name || null : null,
          paidAmount: payAmount,
          paidTransactionId: createdTx?.id || null
        };
      })
    };
    dataRef.current = nextData;
    setData(nextData);
    persistLocalIfAllowed(nextData);

    if (user?.id) {
      cloudService.toggleBill(billId, true, {
        paidAt: date,
        paidAccountId: recordTransaction ? resolvedAcc?.id || null : null,
        paidAccountName: recordTransaction ? resolvedAcc?.name || null : null,
        paidAmount: payAmount,
        paidTransactionId: createdTx?.id || null
      }, user.id);
    }

    return createdTx;
  };

  const unpayBill = async (billId, { rollbackTransaction = true } = {}) => {
    const prevBefore = dataRef.current || CLEAN_DATA;
    const targetBill = (Array.isArray(prevBefore.bills) ? prevBefore.bills : []).find(b => b.id === billId);
    if (!targetBill) return;

    const linkedTxId = targetBill.paidTransactionId;
    const hasLinkedTx =
      Boolean(linkedTxId) &&
      (Array.isArray(prevBefore.transactions) ? prevBefore.transactions : []).some(t => String(t.id) === String(linkedTxId));

    if (rollbackTransaction && hasLinkedTx) {
      // deleteTransaction automatically clears bill's paid state & refunds wallet balance
      await deleteTransaction(linkedTxId, true);
      return;
    }

    const latest = dataRef.current || CLEAN_DATA;
    const nextData = {
      ...latest,
      bills: (Array.isArray(latest.bills) ? latest.bills : []).map(b => {
        if (b.id !== billId) return b;
        return {
          ...b,
          isPaid: false,
          paidAt: null,
          paidAccountName: null,
          paidAmount: null,
          paidTransactionId: null
        };
      })
    };
    dataRef.current = nextData;
    setData(nextData);
    persistLocalIfAllowed(nextData);

    if (user?.id) {
      cloudService.toggleBill(billId, false, null, user.id);
    }
  };

  const toggleBillPaid = (billId) => {
    const prev = dataRef.current || CLEAN_DATA;
    const targetBill = (Array.isArray(prev.bills) ? prev.bills : []).find(b => b.id === billId);
    if (!targetBill) return;
    const nextPaid = !targetBill.isPaid;

    const next = {
      ...prev,
      bills: (Array.isArray(prev.bills) ? prev.bills : []).map(b => {
        if (b.id === billId) {
          return {
            ...b,
            isPaid: nextPaid,
            ...(nextPaid
              ? { paidAt: getLocalDateString(), paidAmount: Number(b.amount) || 0 }
              : { paidAt: null, paidAccountName: null, paidAmount: null, paidTransactionId: null })
          };
        }
        return b;
      })
    };
    dataRef.current = next;
    setData(next);
    persistLocalIfAllowed(next);
    if (user?.id) {
      cloudService.toggleBill(billId, nextPaid, null, user.id);
    }
  };

  const deleteBill = (billId) => {
    const prev = dataRef.current || CLEAN_DATA;
    const nextData = {
      ...prev,
      bills: (Array.isArray(prev.bills) ? prev.bills : []).filter(b => b.id !== billId)
    };
    dataRef.current = nextData;
    setData(nextData);
    persistLocalIfAllowed(nextData);
    if (user?.id) {
      cloudService.deleteBill(billId, user.id);
    }
  };

  // --- SAVINGS TARGETS CRUD ---
  const addSavingsTarget = (target) => {
    const prev = dataRef.current || CLEAN_DATA;
    const targetId = generateUUID();
    const newTarget = {
      id: targetId,
      ...target,
      targetAmount: Number(target.targetAmount),
      currentAmount: Number(target.currentAmount || 0),
      history: []
    };
    const nextData = {
      ...prev,
      savingsTargets: [newTarget, ...(Array.isArray(prev.savingsTargets) ? prev.savingsTargets : [])]
    };
    dataRef.current = nextData;
    setData(nextData);
    persistLocalIfAllowed(nextData);
    if (user?.id) {
      cloudService.insertTarget(user.id, newTarget);
    }
  };

  const depositToTarget = (targetId, amount, note = 'Setoran tabungan') => {
    const depositAmount = Number(amount);
    const prev = dataRef.current || CLEAN_DATA;
    const prevTargets = Array.isArray(prev.savingsTargets) ? prev.savingsTargets : [];
    const target = prevTargets.find(st => st.id === targetId);
    if (!target || !Number.isFinite(depositAmount) || depositAmount <= 0) return;
    const finalAmount = (Number(target.currentAmount) || 0) + depositAmount;
    const newHistory = [
      {
        id: `sh-${Date.now()}`,
        amount: depositAmount,
        date: getLocalDateString(),
        note
      },
      ...(Array.isArray(target.history) ? target.history : [])
    ];

    const next = {
      ...prev,
      savingsTargets: prevTargets.map(st =>
        st.id === targetId
          ? { ...st, currentAmount: finalAmount, history: newHistory }
          : st
      )
    };
    dataRef.current = next;
    setData(next);
    persistLocalIfAllowed(next);
    if (user?.id) {
      cloudService.updateTargetAmount(targetId, finalAmount, newHistory);
    }
  };

  const deleteSavingsTarget = (targetId) => {
    const prev = dataRef.current || CLEAN_DATA;
    const nextData = {
      ...prev,
      savingsTargets: (Array.isArray(prev.savingsTargets) ? prev.savingsTargets : []).filter(t => t.id !== targetId)
    };
    dataRef.current = nextData;
    setData(nextData);
    persistLocalIfAllowed(nextData);
    if (user?.id) {
      cloudService.deleteTarget(targetId);
    }
  };

  // --- UTANG & PIUTANG (DEBTS) CRUD ---
  const addDebt = async (debt) => {
    const prev = dataRef.current || CLEAN_DATA;
    const prevAccounts = Array.isArray(prev.accounts) ? prev.accounts : [];
    const debtId = debt.id || generateUUID();
    const amount = Number(debt.totalAmount || debt.amount || 0);
    if (!Number.isFinite(amount) || amount <= 0) return null;

    // Jika type receivable, selalu kurangi saldo akun kita.
    // Jika type payable, cek opsi affectsBalance (apakah pinjam cash atau non-cash seperti kasbon warung/makanan)
    const affectsBalance = debt.type === 'receivable' ? true : (debt.affectsBalance !== undefined ? Boolean(debt.affectsBalance) : true);

    const activeAccounts = getActiveAccounts(prevAccounts);
    const resolvedAcc = resolveAccountByIdOrName(prevAccounts, debt.accountId, debt.accountName).account
      || activeAccounts.find(a => a.isPrimary)
      || activeAccounts[0]
      || null;
    if ((debt.type === 'receivable' || affectsBalance) && !resolvedAcc) return null;

    const newDebt = {
      id: debtId,
      type: debt.type, // 'receivable' (piutang: orang pinjam ke kita) | 'payable' (utang: kita berutang)
      affectsBalance,
      personName: (debt.personName || 'Tanpa Nama').trim(),
      personAvatar: debt.personAvatar || (debt.type === 'receivable' ? '🧑' : '🤝'),
      description: debt.description || '',
      totalAmount: amount,
      remainingAmount: amount,
      accountId: resolvedAcc?.id || null,
      accountName: resolvedAcc?.name || debt.accountName || null,
      createdDate: debt.createdDate || getLocalDateString(),
      dueDate: debt.dueDate || null,
      status: 'active',
      settledDate: null,
      payments: []
    };

    let shadowTx = null;
    if (debt.type === 'receivable') {
      shadowTx = {
        id: generateUUID(),
        date: newDebt.createdDate,
        type: 'debt_out',
        category: 'Piutang Diberikan',
        amount: amount,
        accountId: resolvedAcc.id,
        accountName: resolvedAcc.name,
        merchant: newDebt.personName,
        note: `Pinjamkan uang: ${newDebt.description || newDebt.personName}`,
        icon: '📤',
        debtId: debtId
      };
    } else if (debt.type === 'payable' && affectsBalance) {
      shadowTx = {
        id: generateUUID(),
        date: newDebt.createdDate,
        type: 'debt_in',
        category: 'Penerimaan Utang',
        amount: amount,
        accountId: resolvedAcc.id,
        accountName: resolvedAcc.name,
        merchant: newDebt.personName,
        note: `Terima pinjaman cash: ${newDebt.description || newDebt.personName}`,
        icon: '📥',
        debtId: debtId
      };
    }

    // Aritmatika eksak berdasarkan accountId agar saldo lokal & cloud selalu konsisten dan dapat di-rollback akurat
    const computedAccounts = shadowTx
      ? applyTransactionBalanceChange(prevAccounts, shadowTx)
      : prevAccounts;
    const changedAccounts = getChangedAccounts(prevAccounts, computedAccounts);

    const currentDebts = Array.isArray(prev.debts) ? prev.debts : [];
    const currentTxs = Array.isArray(prev.transactions) ? prev.transactions : [];
    const nextData = {
      ...prev,
      accounts: computedAccounts,
      debts: [newDebt, ...currentDebts],
      transactions: shadowTx ? [shadowTx, ...currentTxs] : currentTxs
    };
    dataRef.current = nextData;
    setData(nextData);
    persistLocalIfAllowed(nextData);

    if (user?.id) {
      // Insert debt FIRST so transactions.debt_id FK constraint never fails
      const insertRes = await cloudService.insertDebt(user.id, newDebt);
      if (insertRes?.success !== false && shadowTx) {
        const txRes = await cloudService.createTransactionAtomic(user.id, shadowTx);
        if (txRes?.success) {
          removeOutboxOp(user.id, shadowTx.id, null, 'tx_create');
        } else {
          enqueueOutboxOp(user.id, {
            txId: shadowTx.id,
            opType: 'tx_create',
            payload: shadowTx,
            lastError: txRes?.error || null
          });
        }
        const pending = refreshPendingSyncCount(user.id);
        updateSyncStatusFromResult(txRes, pending);
      } else if (insertRes?.success === false) {
        updateSyncStatusFromResult(insertRes);
      }
    }

    return newDebt;
  };

  const recordDebtPayment = async (debtId, payment) => {
    const payAmount = Number(payment.amount || 0);
    if (!Number.isFinite(payAmount) || payAmount <= 0) return { success: false };

    const prev = dataRef.current || CLEAN_DATA;
    const prevAccounts = Array.isArray(prev.accounts) ? prev.accounts : [];
    const currentDebtsSnapshot = Array.isArray(prev.debts) ? prev.debts : [];
    const targetDebtSnapshot = currentDebtsSnapshot.find(d => String(d.id) === String(debtId));
    if (!targetDebtSnapshot) return { success: false };

    const paymentDate = payment.date || getLocalDateString();
    const activeAccounts = getActiveAccounts(prevAccounts);
    const resolvedAcc = resolveAccountByIdOrName(prevAccounts, payment.accountId, payment.accountName).account
      || activeAccounts.find(a => a.isPrimary)
      || activeAccounts[0]
      || null;
    if (!resolvedAcc) return { success: false, error: 'Dompet tidak valid.' };
    const accountId = resolvedAcc.id;
    const accountName = resolvedAcc.name;
    const note = payment.note || '';
    const paymentTxId = generateUUID();

    const newPayment = {
      id: paymentTxId,
      transactionId: paymentTxId,
      amount: payAmount,
      date: paymentDate,
      accountId,
      accountName,
      note
    };

    const nextRemaining = Math.max(0, (Number(targetDebtSnapshot.remainingAmount) || 0) - payAmount);
    const nextIsSettled = nextRemaining === 0;
    const nextPayments = [newPayment, ...(targetDebtSnapshot.payments || [])];

    const shadowTx =
      targetDebtSnapshot.type === 'receivable'
        ? {
            id: paymentTxId,
            date: paymentDate,
            type: 'debt_in',
            category: 'Pelunasan Piutang',
            amount: payAmount,
            accountId,
            accountName,
            merchant: targetDebtSnapshot.personName,
            note: `Bayar piutang dari ${targetDebtSnapshot.personName}${note ? ': ' + note : ''}`,
            icon: '📥',
            debtId: debtId
          }
        : {
            id: paymentTxId,
            date: paymentDate,
            type: 'debt_out',
            category: 'Bayar Utang',
            amount: payAmount,
            accountId,
            accountName,
            merchant: targetDebtSnapshot.personName,
            note: `Bayar cicilan ke ${targetDebtSnapshot.personName}${note ? ': ' + note : ''}`,
            icon: '📤',
            debtId: debtId
          };

    // Aritmatika eksak berdasarkan accountId agar saldo lokal & cloud selalu identik
    const computedAccounts = applyTransactionBalanceChange(prevAccounts, shadowTx);
    const changedAccounts = getChangedAccounts(prevAccounts, computedAccounts);

    const updatedDebts = currentDebtsSnapshot.map(d => {
      if (String(d.id) === String(debtId)) {
        return {
          ...d,
          remainingAmount: nextRemaining,
          status: nextIsSettled ? 'settled' : d.status,
          settledDate: nextIsSettled ? (d.settledDate || paymentDate) : d.settledDate,
          payments: nextPayments
        };
      }
      return d;
    });

    const currentTxs = Array.isArray(prev.transactions) ? prev.transactions : [];
    const nextData = {
      ...prev,
      accounts: computedAccounts,
      debts: updatedDebts,
      transactions: [shadowTx, ...currentTxs]
    };
    dataRef.current = nextData;
    setData(nextData);
    persistLocalIfAllowed(nextData);

    if (user?.id) {
      const debtRes = await cloudService.updateDebt(debtId, {
        remainingAmount: nextRemaining,
        status: nextIsSettled ? 'settled' : targetDebtSnapshot.status,
        settledDate: nextIsSettled ? (targetDebtSnapshot.settledDate || paymentDate) : targetDebtSnapshot.settledDate,
        payments: nextPayments
      }, user.id);

      const txRes = await cloudService.createTransactionAtomic(user.id, shadowTx);
      if (txRes?.success) {
        removeOutboxOp(user.id, shadowTx.id, null, 'tx_create');
      } else {
        enqueueOutboxOp(user.id, {
          txId: shadowTx.id,
          opType: 'tx_create',
          payload: shadowTx,
          lastError: txRes?.error || null
        });
      }
      const pending = refreshPendingSyncCount(user.id);
      if (debtRes?.success === false) {
        updateSyncStatusFromResult(debtRes, pending);
      } else {
        updateSyncStatusFromResult(txRes, pending);
      }
    }

    return { success: true };
  };

  const settleDebt = async (debtId, accountIdOrName = null) => {
    const prev = dataRef.current || CLEAN_DATA;
    const target = (Array.isArray(prev.debts) ? prev.debts : []).find(d => String(d.id) === String(debtId));
    if (!target || target.remainingAmount <= 0) return;
    const activeAccounts = getActiveAccounts(prev.accounts || []);
    const targetAccObj = resolveAccountByIdOrName(prev.accounts || [], accountIdOrName || target.accountId, target.accountName).account
      || activeAccounts.find(a => a.isPrimary)
      || activeAccounts[0]
      || null;
    if (!targetAccObj) return;
    await recordDebtPayment(debtId, {
      amount: target.remainingAmount,
      date: getLocalDateString(),
      accountId: targetAccObj.id,
      accountName: targetAccObj.name,
      note: 'Pelunasan penuh'
    });
  };

  const editDebt = async (debtId, fields) => {
    const prev = dataRef.current || CLEAN_DATA;
    const currentDebts = Array.isArray(prev.debts) ? prev.debts : [];
    const updatedDebts = currentDebts.map(d => {
      if (String(d.id) === String(debtId)) {
        return {
          ...d,
          ...fields
        };
      }
      return d;
    });
    const nextData = { ...prev, debts: updatedDebts };
    dataRef.current = nextData;
    setData(nextData);
    persistLocalIfAllowed(nextData);

    if (user?.id) {
      const res = await cloudService.updateDebt(debtId, fields, user.id);
      updateSyncStatusFromResult(res);
    }
  };

  const deleteDebt = async (debtId) => {
    // Compute rollback snapshot synchronously from dataRef.current (never stale closure)
    const prevSnapshot = dataRef.current || CLEAN_DATA;
    const prevAccounts = Array.isArray(prevSnapshot.accounts) ? prevSnapshot.accounts : [];
    const currentDebts = Array.isArray(prevSnapshot.debts) ? prevSnapshot.debts : [];
    const targetDebt = currentDebts.find(d => String(d.id) === String(debtId));
    const currentTxs = Array.isArray(prevSnapshot.transactions) ? prevSnapshot.transactions : [];

    const linkedTxs = currentTxs.filter(t => {
      if (t.debtId && String(t.debtId) === String(debtId)) return true;
      if (targetDebt && !t.debtId) {
        const isDebtType = t.type === 'debt_out' || t.type === 'debt_in';
        const matchMerchant = t.merchant && t.merchant.trim().toLowerCase() === targetDebt.personName.trim().toLowerCase();
        const matchCategory = ['Piutang Diberikan', 'Penerimaan Utang', 'Pelunasan Piutang', 'Bayar Utang'].includes(t.category);
        if (isDebtType && matchMerchant && matchCategory) return true;
      }
      return false;
    });

    const linkedTxIds = linkedTxs.map(t => t.id);

    // Aritmatika eksak berdasarkan accountId agar konsisten dengan deleteTransaction & addDebt
    const ambiguousLinked = linkedTxs.filter(t => (Number(t.amount) || 0) > 0 && isTransactionAmbiguous(t));
    if (ambiguousLinked.length > 0) {
      return {
        success: false,
        reason: 'ambiguous_account',
        error: 'Sebagian transaksi utang/piutang ini belum memiliki ID dompet yang pasti. Pilih dompetnya terlebih dahulu sebelum menghapus.'
      };
    }
    const reversalDeltas = linkedTxs
      .filter(t => (Number(t.amount) || 0) > 0)
      .flatMap(tx => computeTransactionDeltas(tx, -1));
    const computedAccounts = applyAccountDeltas(prevAccounts, reversalDeltas);
    const changedAccounts = getChangedAccounts(prevAccounts, computedAccounts);

    const nextData = {
      ...prevSnapshot,
      accounts: computedAccounts,
      debts: currentDebts.filter(d => String(d.id) !== String(debtId)),
      transactions: currentTxs.filter(t => !linkedTxIds.includes(t.id) && String(t.debtId || '') !== String(debtId))
    };

    // Optimistic UI update + synchronous dataRef & localStorage sync
    dataRef.current = nextData;
    setData(nextData);
    persistLocalIfAllowed(nextData);

    if (user?.id) {
      try {
        // 1. Delete debt row, linked transactions by debt_id, and sync ONLY changed account balances
        const cloudRes = await cloudService.deleteDebt(debtId, user.id, changedAccounts);
        if (cloudRes && cloudRes.success === false) {
          // Roll back local state if cloud deletion failed so UI never lies
          dataRef.current = prevSnapshot;
          setData(prevSnapshot);
          persistLocalIfAllowed(prevSnapshot);
          updateSyncStatusFromResult(cloudRes);
          return { success: false, error: cloudRes.error || 'Gagal menghapus catatan di server cloud.' };
        }

        // 2. Explicitly delete only legacy linked transactions matched heuristically (no debtId)
        const legacyOnlyTxIds = linkedTxs.filter(t => !t.debtId).map(t => t.id);
        for (const txId of legacyOnlyTxIds) {
          await cloudService.deleteTransaction(user.id, txId, []);
        }

        setSyncStatus({
          mode: 'online',
          message: 'Tersinkron Aman ke Cloud',
          lastSynced: new Date().toLocaleTimeString('id-ID')
        });
        return { success: true };
      } catch (err) {
        console.warn('Error syncing debt deletion to cloud:', err);
        dataRef.current = prevSnapshot;
        setData(prevSnapshot);
        persistLocalIfAllowed(prevSnapshot);
        return { success: false, error: err.message || 'Gagal menyinkronkan penghapusan ke cloud.' };
      }
    }

    return { success: true };
  };

  // --- FUEL TRACKER CRUD & SYNC ---
  const findLinkedTransaction = (transactions = [], fuelLog) => {
    if (!fuelLog || !Array.isArray(transactions)) return null;
    if (fuelLog.transactionId) {
      const found = transactions.find(t => String(t.id) === String(fuelLog.transactionId));
      if (found) return found;
    }
    // Fallback heuristic: match category Transport & Bensin, same date, same amount, note contains fuel icon or station matches merchant
    const match = transactions.find(t =>
      t.category === 'Transport & Bensin' &&
      t.date === fuelLog.date &&
      Number(t.amount) === Number(fuelLog.amount) &&
      (t.note?.includes('⛽') || (fuelLog.station && t.merchant === fuelLog.station))
    );
    return match || null;
  };

  const addFuelLog = async (logData, autoRecordTransaction = true) => {
    const logId = generateUUID();
    const fuelPrice = Number(logData.pricePerLiter) || 10000;
    const amount = Number(logData.amount) || 0;
    const calculatedLiters = logData.liters ? Number(logData.liters) : Number((amount / fuelPrice).toFixed(3));

    const prevFuelState = dataRef.current || CLEAN_DATA;
    const currSettings = prevFuelState.fuelSettings || {
      motorName: 'Motor Saya',
      motorType: 'Matic',
      tankCapacity: 4.2,
      currentTankLevel: 50,
      currentOdometer: 0,
      provinceSlug: 'jawa-timur',
      provinceName: 'Jawa Timur',
      lastPriceSync: null,
      fuelPrices: DEFAULT_FUEL_PRICES
    };

    const tankCap = Number(currSettings.tankCapacity) || 4.2;
    const baseTankLevel = (
      currSettings.currentTankLevel !== null &&
      currSettings.currentTankLevel !== undefined &&
      currSettings.currentTankLevel !== '' &&
      Number.isFinite(Number(currSettings.currentTankLevel))
    )
      ? Number(currSettings.currentTankLevel)
      : 50;
    const addedPercent = (calculatedLiters / tankCap) * 100;
    const newTankLevel = Math.min(100, Math.round(baseTankLevel + addedPercent));
    const newOdo = logData.odometer !== undefined && logData.odometer !== null && logData.odometer !== ''
      ? Number(logData.odometer)
      : (currSettings.currentOdometer || 0);

    const updatedFuelSettings = {
      ...currSettings,
      currentTankLevel: newTankLevel,
      currentOdometer: Math.max(newOdo, currSettings.currentOdometer || 0)
    };

    const fuelActiveAccs = getActiveAccounts(prevFuelState.accounts || []);
    const fuelResolvedAcc = resolveAccountByIdOrName(prevFuelState.accounts || [], logData.accountId, logData.accountName).account
      || fuelActiveAccs.find(a => a.isPrimary)
      || fuelActiveAccs[0]
      || null;

    let createdTx = null;
    // Auto-record to Financial Transactions (Category: "Transport & Bensin")
    if (autoRecordTransaction && amount > 0 && fuelResolvedAcc) {
      const fuelNames = {
        pertalite: 'Pertalite',
        pertamax_90: 'Pertamax',
        pertamax_green: 'Pertamax Green 95',
        pertamax_turbo: 'Pertamax Turbo'
      };
      const fuelLabel = fuelNames[logData.fuelType] || 'BBM';
      const odoText = logData.odometer ? ` | Odo: ${Number(logData.odometer).toLocaleString('id-ID')} km` : '';

      createdTx = await addTransaction({
        type: 'expense',
        category: 'Transport & Bensin',
        amount,
        accountId: fuelResolvedAcc.id,
        accountName: fuelResolvedAcc.name,
        merchant: logData.station || 'SPBU Pertamina',
        note: `⛽ ${fuelLabel} ${calculatedLiters.toFixed(2)}L @ Rp${fuelPrice.toLocaleString('id-ID')}${odoText}`,
        icon: '⛽',
        date: logData.date || getLocalDateString()
      });
    }

    const newLog = {
      id: logId,
      date: logData.date || getLocalDateString(),
      fuelType: logData.fuelType || 'pertalite',
      amount,
      liters: calculatedLiters,
      pricePerLiter: fuelPrice,
      station: logData.station || '',
      odometer: logData.odometer !== undefined && logData.odometer !== null && logData.odometer !== '' ? Number(logData.odometer) : null,
      tankLevel: newTankLevel,
      note: logData.note || '',
      accountId: fuelResolvedAcc?.id || null,
      accountName: fuelResolvedAcc?.name || null,
      transactionId: createdTx?.id || null
    };

    const latestBeforeFuelSave = dataRef.current || CLEAN_DATA;
    const nextFuelData = {
      ...latestBeforeFuelSave,
      fuelLogs: [newLog, ...(Array.isArray(latestBeforeFuelSave.fuelLogs) ? latestBeforeFuelSave.fuelLogs : [])],
      fuelSettings: updatedFuelSettings
    };
    dataRef.current = nextFuelData;
    setData(nextFuelData);
    persistLocalIfAllowed(nextFuelData);

    if (user?.id) {
      cloudService.insertFuelLog(user.id, newLog);
      cloudService.upsertFuelSettings(user.id, updatedFuelSettings);
      setSyncStatus({
        mode: 'online',
        message: 'Tersinkron Aman ke Cloud',
        lastSynced: new Date().toLocaleTimeString('id-ID')
      });
    }

    return newLog;
  };

  const updateFuelLog = async (logId, updatedData, syncTransaction = true) => {
    const latestBeforeFuelUpdate = dataRef.current || CLEAN_DATA;
    const oldLog = (Array.isArray(latestBeforeFuelUpdate.fuelLogs) ? latestBeforeFuelUpdate.fuelLogs : []).find(fl => fl.id === logId);
    if (!oldLog) {
      console.warn('Fuel log not found for update:', logId);
      return null;
    }

    const fuelPrice = Number(updatedData.pricePerLiter) || Number(oldLog.pricePerLiter) || 10000;
    const amount = Number(updatedData.amount !== undefined ? updatedData.amount : oldLog.amount);
    const calculatedLiters = updatedData.liters !== undefined && updatedData.liters !== null && updatedData.liters !== ''
      ? Number(updatedData.liters)
      : Number((amount / fuelPrice).toFixed(3));

    const prevFuelState = dataRef.current || CLEAN_DATA;
    const currSettings = prevFuelState.fuelSettings || {
      motorName: 'Motor Saya',
      motorType: 'Matic',
      tankCapacity: 4.2,
      currentTankLevel: 50,
      currentOdometer: 0,
      provinceSlug: 'jawa-timur',
      provinceName: 'Jawa Timur',
      lastPriceSync: null,
      fuelPrices: DEFAULT_FUEL_PRICES
    };

    const tankCap = Number(currSettings.tankCapacity) || 4.2;
    const baseTankLevel = (
      currSettings.currentTankLevel !== null &&
      currSettings.currentTankLevel !== undefined &&
      currSettings.currentTankLevel !== '' &&
      Number.isFinite(Number(currSettings.currentTankLevel))
    )
      ? Number(currSettings.currentTankLevel)
      : 50;
    const oldLiters = Number(oldLog.liters) || 0;
    const diffLiters = calculatedLiters - oldLiters;
    const diffPercent = (diffLiters / tankCap) * 100;
    const newTankLevel = Math.max(0, Math.min(100, Math.round(baseTankLevel + diffPercent)));

    const nextLog = {
      ...oldLog,
      ...updatedData,
      amount,
      liters: calculatedLiters,
      pricePerLiter: fuelPrice,
      tankLevel: newTankLevel,
      odometer: updatedData.odometer === undefined
        ? oldLog.odometer
        : (updatedData.odometer !== null && updatedData.odometer !== '' && Number.isFinite(Number(updatedData.odometer))
            ? Number(updatedData.odometer)
            : null)
    };

    // Keep currentOdometer at the highest recorded value without accidentally overwriting downward
    const allLogs = (data.fuelLogs || []).map(fl => fl.id === logId ? nextLog : fl);
    const allOdos = allLogs.map(l => Number(l.odometer)).filter(n => !isNaN(n) && n > 0);
    const maxOdo = Math.max(Number(currSettings.currentOdometer) || 0, ...allOdos);

    const updatedFuelSettings = {
      ...currSettings,
      currentTankLevel: newTankLevel,
      currentOdometer: maxOdo
    };

    let savedUpdatedLog = { ...nextLog };

    // Financial transaction synchronization
    if (syncTransaction) {
      const latestFuelSnap = dataRef.current || CLEAN_DATA;
      const linkedTx = findLinkedTransaction(latestFuelSnap.transactions, oldLog);
      const fuelNames = {
        pertalite: 'Pertalite',
        pertamax_90: 'Pertamax',
        pertamax_green: 'Pertamax Green 95',
        pertamax_turbo: 'Pertamax Turbo'
      };
      const fuelLabel = fuelNames[nextLog.fuelType] || 'BBM';
      const odoText = nextLog.odometer ? ` | Odo: ${Number(nextLog.odometer).toLocaleString('id-ID')} km` : '';
      const txNote = `⛽ ${fuelLabel} ${calculatedLiters.toFixed(2)}L @ Rp${fuelPrice.toLocaleString('id-ID')}${odoText}`;
      const fuelActiveSnap = getActiveAccounts(latestFuelSnap.accounts || []);
      const targetFuelAcc = resolveAccountByIdOrName(
        latestFuelSnap.accounts || [],
        updatedData.accountId || oldLog.accountId || linkedTx?.accountId,
        updatedData.accountName || oldLog.accountName || linkedTx?.accountName
      ).account || fuelActiveSnap.find(a => a.isPrimary) || fuelActiveSnap[0] || null;

      if (linkedTx && targetFuelAcc) {
        savedUpdatedLog.transactionId = linkedTx.id;
        savedUpdatedLog.accountId = targetFuelAcc.id;
        savedUpdatedLog.accountName = targetFuelAcc.name;
        await editTransaction(linkedTx.id, {
          amount,
          accountId: targetFuelAcc.id,
          accountName: targetFuelAcc.name,
          merchant: nextLog.station || 'SPBU Pertamina',
          note: txNote,
          date: nextLog.date || getLocalDateString()
        });
      } else if (amount > 0 && targetFuelAcc) {
        const newTx = await addTransaction({
          type: 'expense',
          category: 'Transport & Bensin',
          amount,
          accountId: targetFuelAcc.id,
          accountName: targetFuelAcc.name,
          merchant: nextLog.station || 'SPBU Pertamina',
          note: txNote,
          icon: '⛽',
          date: nextLog.date || getLocalDateString()
        });
        if (newTx?.id) {
          savedUpdatedLog.transactionId = newTx.id;
          savedUpdatedLog.accountId = targetFuelAcc.id;
          savedUpdatedLog.accountName = targetFuelAcc.name;
        }
      }
    }

    const latestFuelAfterTx = dataRef.current || CLEAN_DATA;
    const nextFuelLogs = (Array.isArray(latestFuelAfterTx.fuelLogs) ? latestFuelAfterTx.fuelLogs : []).map(fl => fl.id === logId ? savedUpdatedLog : fl);
    const nextFuelData = {
      ...latestFuelAfterTx,
      fuelLogs: nextFuelLogs,
      fuelSettings: updatedFuelSettings
    };
    dataRef.current = nextFuelData;
    setData(nextFuelData);
    persistLocalIfAllowed(nextFuelData);

    if (user?.id) {
      await cloudService.updateFuelLog(user.id, logId, savedUpdatedLog);
      await cloudService.upsertFuelSettings(user.id, updatedFuelSettings);
      setSyncStatus({
        mode: 'online',
        message: 'Tersinkron Aman ke Cloud',
        lastSynced: new Date().toLocaleTimeString('id-ID')
      });
    }

    return savedUpdatedLog;
  };

  const deleteFuelLog = async (logId, deleteLinkedTx = false) => {
    let linkedTxId = null;
    const targetLog = (data.fuelLogs || []).find(fl => fl.id === logId);
    if (targetLog && deleteLinkedTx) {
      const linkedTx = findLinkedTransaction(data.transactions, targetLog);
      if (linkedTx) {
        linkedTxId = linkedTx.id;
      }
    }

    const prev = dataRef.current || CLEAN_DATA;
    const remainingLogs = (Array.isArray(prev.fuelLogs) ? prev.fuelLogs : []).filter(fl => fl.id !== logId);
    const allOdos = remainingLogs.map(l => Number(l.odometer)).filter(n => !isNaN(n) && n > 0);
    const currSettings = prev.fuelSettings || {};
    const maxOdo = Math.max(Number(currSettings.currentOdometer) || 0, ...allOdos);

    const updatedFuelSettings = {
      ...currSettings,
      currentOdometer: maxOdo
    };

    const nextData = {
      ...prev,
      fuelLogs: remainingLogs,
      fuelSettings: updatedFuelSettings
    };
    dataRef.current = nextData;
    setData(nextData);
    if (!isAuthLoading) {
      saveLocalData(nextData, user?.id);
    }

    if (linkedTxId) {
      await deleteTransaction(linkedTxId, true);
    }

    if (user?.id) {
      await cloudService.deleteFuelLog(logId);
      await cloudService.upsertFuelSettings(user.id, updatedFuelSettings);
      setSyncStatus({
        mode: 'online',
        message: 'Tersinkron Aman ke Cloud',
        lastSynced: new Date().toLocaleTimeString('id-ID')
      });
    }
  };

  const updateFuelSettings = (newFields) => {
    const prev = dataRef.current || CLEAN_DATA;
    const curr = prev.fuelSettings || {
      motorName: 'Motor Saya',
      motorType: 'Matic',
      tankCapacity: 4.2,
      currentTankLevel: 50,
      currentOdometer: 0,
      provinceSlug: 'jawa-timur',
      provinceName: 'Jawa Timur',
      lastPriceSync: null,
      fuelPrices: DEFAULT_FUEL_PRICES
    };
    const merged = {
      ...curr,
      ...newFields,
      fuelPrices: newFields.fuelPrices ? { ...curr.fuelPrices, ...newFields.fuelPrices } : curr.fuelPrices
    };
    const nextData = {
      ...prev,
      fuelSettings: merged
    };
    dataRef.current = nextData;
    setData(nextData);
    if (!isAuthLoading) {
      saveLocalData(nextData, user?.id);
    }
    if (user?.id) {
      cloudService.upsertFuelSettings(user.id, merged);
    }
    return merged;
  };

  const fetchFuelPrices = async (targetSlug = null) => {
    const rawSlug = targetSlug || data.fuelSettings?.provinceSlug || 'jawa-timur';
    const slug = sanitizeSlug(rawSlug, 'jawa-timur');
    try {
      const res = await fetch(`${FUEL_API_BASE}/${slug}.json`);
      if (!res.ok) throw new Error('Gagal mengambil data dari server bensin-api');
      const json = await res.json();

      const newPrices = {};
      if (Array.isArray(json.products)) {
        json.products.forEach(p => {
          const mappedKey = FUEL_PRODUCT_MAP[p.product];
          if (mappedKey && p.price_rupiah) {
            newPrices[mappedKey] = Number(p.price_rupiah);
          }
        });
      }

      if (Object.keys(newPrices).length > 0) {
        const updated = updateFuelSettings({
          fuelPrices: newPrices,
          provinceSlug: slug,
          provinceName: json.provinsi || data.fuelSettings?.provinceName || 'Jawa Timur',
          lastPriceSync: new Date().toISOString()
        });
        return { success: true, prices: newPrices, updatedAt: json.pertamina_updated_at };
      }
      return { success: false, error: 'Format data produk tidak sesuai' };
    } catch (err) {
      console.warn('Fuel price fetch error:', err);
      return { success: false, error: err.message };
    }
  };

  // --- SERVIS & GANTI OLI (MAINTENANCE TRACKER) CRUD ---
  const quickUpdateOdometer = (newOdoValue) => {
    const num = Number(newOdoValue);
    if (Number.isNaN(num) || num < 0) return null;
    return updateFuelSettings({ currentOdometer: Math.round(num) });
  };

  const saveMaintenanceSchedule = async (scheduleInput) => {
    const motorType = data.fuelSettings?.motorType || 'Matic';
    const effectiveList = buildEffectiveSchedules(data.maintenanceSchedules || [], motorType);
    const existing = effectiveList.find(s => s.componentKey === scheduleInput.componentKey);

    const componentKey =
      scheduleInput.componentKey ||
      `custom_${String(scheduleInput.label || 'item')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_|_$/g, '')}_${Date.now().toString(36)}`;

    const savedSchedule = {
      id: existing?.id || scheduleInput.id || generateUUID(),
      componentKey,
      label: (scheduleInput.label || existing?.label || 'Komponen Servis').trim(),
      category: scheduleInput.category || existing?.category || 'other',
      intervalKm: Math.max(0, Number(scheduleInput.intervalKm ?? existing?.intervalKm ?? 0)),
      intervalMonths: Math.max(0, Number(scheduleInput.intervalMonths ?? existing?.intervalMonths ?? 0)),
      lastServiceKm:
        scheduleInput.lastServiceKm !== undefined
          ? scheduleInput.lastServiceKm !== null && scheduleInput.lastServiceKm !== ''
            ? Number(scheduleInput.lastServiceKm)
            : null
          : existing?.lastServiceKm ?? null,
      lastServiceDate:
        scheduleInput.lastServiceDate !== undefined
          ? scheduleInput.lastServiceDate || null
          : existing?.lastServiceDate || null,
      lastBrand:
        scheduleInput.lastBrand !== undefined
          ? String(scheduleInput.lastBrand || '').trim()
          : existing?.lastBrand || '',
      estimatedCost: Math.max(0, Number(scheduleInput.estimatedCost ?? existing?.estimatedCost ?? 0)),
      tip: scheduleInput.tip !== undefined ? scheduleInput.tip : existing?.tip || '',
      isActive: scheduleInput.isActive !== undefined ? Boolean(scheduleInput.isActive) : existing ? existing.isActive !== false : true,
      isCustom: scheduleInput.isCustom !== undefined ? Boolean(scheduleInput.isCustom) : Boolean(existing?.isCustom)
    };

    setData(prev => {
      const currList = Array.isArray(prev.maintenanceSchedules) ? prev.maintenanceSchedules : [];
      const existsIdx = currList.findIndex(s => s.componentKey === componentKey);
      const nextSchedules =
        existsIdx >= 0
          ? currList.map((s, idx) => (idx === existsIdx ? savedSchedule : s))
          : [...currList, savedSchedule];

      const nextData = {
        ...prev,
        maintenanceSchedules: nextSchedules
      };
      if (!isAuthLoading) {
        saveLocalData(nextData, user?.id);
      }
      return nextData;
    });

    if (user?.id) {
      cloudService.upsertMaintenanceSchedule(user.id, savedSchedule);
      setSyncStatus({
        mode: 'online',
        message: 'Tersinkron Aman ke Cloud',
        lastSynced: new Date().toLocaleTimeString('id-ID')
      });
    }

    return savedSchedule;
  };

  const deleteMaintenanceSchedule = async (componentKey) => {
    if (!componentKey) return;
    setData(prev => {
      const nextSchedules = (prev.maintenanceSchedules || []).filter(
        s => s.componentKey !== componentKey
      );
      const nextData = {
        ...prev,
        maintenanceSchedules: nextSchedules
      };
      if (!isAuthLoading) {
        saveLocalData(nextData, user?.id);
      }
      return nextData;
    });

    if (user?.id) {
      cloudService.deleteMaintenanceSchedule(user.id, componentKey);
    }
  };

  const addMaintenanceLog = async (logData, syncTransaction = true) => {
    const logId = generateUUID();
    const dateStr = logData.date || getLocalDateString();
    const totalCost = Math.max(0, Number(logData.totalCost) || 0);
    const odometerVal =
      logData.odometer !== undefined && logData.odometer !== null && logData.odometer !== ''
        ? Math.max(0, Math.round(Number(logData.odometer)))
        : null;
    const items = Array.isArray(logData.items) ? logData.items : [];
    const workshopName = (logData.workshopName || '').trim() || 'Bengkel Motor';
    const oilBrand = (logData.oilBrand || '').trim();
    const note = (logData.note || '').trim();
    const prevMaintState = dataRef.current || CLEAN_DATA;
    const activeMaintAccs = getActiveAccounts(prevMaintState.accounts || []);
    const resolvedMaintAcc = resolveAccountByIdOrName(prevMaintState.accounts || [], logData.accountId, logData.accountName).account
      || activeMaintAccs.find(a => a.isPrimary)
      || activeMaintAccs[0]
      || null;

    let createdTx = null;
    if (syncTransaction && totalCost > 0 && resolvedMaintAcc) {
      const itemLabels = items.map(it => it.label).filter(Boolean).join(', ');
      const odoText = odometerVal !== null ? ` | Odo: ${odometerVal.toLocaleString('id-ID')} km` : '';
      const brandText = oilBrand ? ` (${oilBrand})` : '';
      createdTx = await addTransaction({
        type: 'expense',
        category: 'Transport & Bensin',
        amount: totalCost,
        accountId: resolvedMaintAcc.id,
        accountName: resolvedMaintAcc.name,
        merchant: workshopName,
        note: `🔧 Servis: ${itemLabels || 'Perawatan Motor'}${brandText}${odoText}`,
        icon: '🔧',
        date: dateStr
      });
    }

    const newLog = {
      id: logId,
      date: dateStr,
      odometer: odometerVal,
      items,
      totalCost,
      workshopName,
      oilBrand,
      note,
      accountId: createdTx ? resolvedMaintAcc?.id || null : null,
      accountName: createdTx ? resolvedMaintAcc?.name || null : null,
      transactionId: createdTx?.id || null,
      createdAt: new Date().toISOString()
    };

    const prevFuelState = dataRef.current || CLEAN_DATA;
    const currSettings = prevFuelState.fuelSettings || {
      motorName: 'Motor Saya',
      motorType: 'Matic',
      tankCapacity: 4.2,
      currentTankLevel: 50,
      currentOdometer: 0,
      provinceSlug: 'jawa-timur',
      provinceName: 'Jawa Timur',
      lastPriceSync: null,
      fuelPrices: DEFAULT_FUEL_PRICES
    };

    const shouldBumpOdo = odometerVal !== null && odometerVal > (Number(currSettings.currentOdometer) || 0);
    const updatedFuelSettings = shouldBumpOdo
      ? { ...currSettings, currentOdometer: odometerVal }
      : currSettings;

    const prev = dataRef.current || CLEAN_DATA;
    const motorType = currSettings.motorType || 'Matic';
    const effectiveList = buildEffectiveSchedules(prev.maintenanceSchedules || [], motorType);
    const effectiveMap = new Map(effectiveList.map(s => [s.componentKey, s]));
    const schedulesToUpsert = [];
    const currSchedules = Array.isArray(prev.maintenanceSchedules) ? [...prev.maintenanceSchedules] : [];

    items.forEach(item => {
      if (!item?.componentKey) return;
      const base =
        currSchedules.find(s => s.componentKey === item.componentKey) ||
        effectiveMap.get(item.componentKey);
      if (!base) return;

      const isNewerDate =
        !base.lastServiceDate || String(dateStr) >= String(base.lastServiceDate);
      const isNewerKm =
        odometerVal === null ||
        base.lastServiceKm === null ||
        base.lastServiceKm === undefined ||
        odometerVal >= Number(base.lastServiceKm);

      if (isNewerDate && isNewerKm) {
        const updatedSched = {
          ...base,
          id: base.id || generateUUID(),
          lastServiceDate: dateStr,
          lastServiceKm: odometerVal !== null ? odometerVal : base.lastServiceKm,
          lastBrand:
            item.brand ||
            (item.componentKey === 'oil_engine' || item.componentKey === 'oil_gear' ? oilBrand : '') ||
            base.lastBrand ||
            '',
          isActive: true
        };
        const idx = currSchedules.findIndex(s => s.componentKey === item.componentKey);
        if (idx >= 0) {
          currSchedules[idx] = updatedSched;
        } else {
          currSchedules.push(updatedSched);
        }
        schedulesToUpsert.push(updatedSched);
      }
    });

    const nextData = {
      ...prev,
      maintenanceLogs: [newLog, ...(Array.isArray(prev.maintenanceLogs) ? prev.maintenanceLogs : [])],
      maintenanceSchedules: currSchedules,
      fuelSettings: updatedFuelSettings
    };
    dataRef.current = nextData;
    setData(nextData);
    if (!isAuthLoading) {
      saveLocalData(nextData, user?.id);
    }

    if (user?.id) {
      cloudService.insertMaintenanceLog(user.id, newLog);
      schedulesToUpsert.forEach(s => {
        cloudService.upsertMaintenanceSchedule(user.id, s);
      });
      if (shouldBumpOdo) {
        cloudService.upsertFuelSettings(user.id, updatedFuelSettings);
      }
      setSyncStatus({
        mode: 'online',
        message: 'Tersinkron Aman ke Cloud',
        lastSynced: new Date().toLocaleTimeString('id-ID')
      });
    }

    return newLog;
  };

  const updateMaintenanceLog = async (logId, updatedData, syncTransaction = true) => {
    const oldLog = (data.maintenanceLogs || []).find(l => l.id === logId);
    if (!oldLog) return null;

    const dateStr = updatedData.date || oldLog.date || getLocalDateString();
    const totalCost = updatedData.totalCost !== undefined
      ? Math.max(0, Number(updatedData.totalCost) || 0)
      : Math.max(0, Number(oldLog.totalCost) || 0);
    const odometerVal = updatedData.odometer === undefined
      ? oldLog.odometer
      : (updatedData.odometer !== null && updatedData.odometer !== '' && Number.isFinite(Number(updatedData.odometer))
          ? Math.max(0, Math.round(Number(updatedData.odometer)))
          : null);
    const items = Array.isArray(updatedData.items) ? updatedData.items : oldLog.items || [];
    const workshopName = updatedData.workshopName !== undefined
      ? ((updatedData.workshopName || '').trim() || 'Bengkel Motor')
      : (oldLog.workshopName || 'Bengkel Motor');
    const oilBrand = updatedData.oilBrand !== undefined
      ? (updatedData.oilBrand || '').trim()
      : (oldLog.oilBrand || '');
    const note = updatedData.note !== undefined
      ? (updatedData.note || '').trim()
      : (oldLog.note || '');
    const maintSnap0 = dataRef.current || CLEAN_DATA;
    const activeMaintSnapAccs = getActiveAccounts(maintSnap0.accounts || []);
    const targetMaintAcc = resolveAccountByIdOrName(
      maintSnap0.accounts || [],
      updatedData.accountId || oldLog.accountId,
      updatedData.accountName || oldLog.accountName
    ).account || activeMaintSnapAccs.find(a => a.isPrimary) || activeMaintSnapAccs[0] || null;

    let nextTxId = oldLog.transactionId || null;
    let nextAccountId = oldLog.accountId || null;
    let nextAccountName = oldLog.accountName || null;

    const itemLabels = items.map(it => it.label).filter(Boolean).join(', ');
    const odoText = odometerVal !== null ? ` | Odo: ${odometerVal.toLocaleString('id-ID')} km` : '';
    const brandText = oilBrand ? ` (${oilBrand})` : '';
    const txNote = `🔧 Servis: ${itemLabels || 'Perawatan Motor'}${brandText}${odoText}`;

    if (syncTransaction && totalCost > 0 && targetMaintAcc) {
      const latestMaintSnap = dataRef.current || CLEAN_DATA;
      const existingTx = nextTxId
        ? (latestMaintSnap.transactions || []).find(t => String(t.id) === String(nextTxId))
        : null;

      if (existingTx) {
        await editTransaction(existingTx.id, {
          amount: totalCost,
          accountId: targetMaintAcc.id,
          accountName: targetMaintAcc.name,
          merchant: workshopName,
          note: txNote,
          date: dateStr
        });
        nextTxId = existingTx.id;
        nextAccountId = targetMaintAcc.id;
        nextAccountName = targetMaintAcc.name;
      } else {
        const newTx = await addTransaction({
          type: 'expense',
          category: 'Transport & Bensin',
          amount: totalCost,
          accountId: targetMaintAcc.id,
          accountName: targetMaintAcc.name,
          merchant: workshopName,
          note: txNote,
          icon: '🔧',
          date: dateStr
        });
        if (newTx?.id) {
          nextTxId = newTx.id;
          nextAccountId = targetMaintAcc.id;
          nextAccountName = targetMaintAcc.name;
        }
      }
    } else if (!syncTransaction && nextTxId) {
      await deleteTransaction(nextTxId, true);
      nextTxId = null;
      nextAccountId = null;
      nextAccountName = null;
    }

    const savedLog = {
      ...oldLog,
      date: dateStr,
      odometer: odometerVal,
      items,
      totalCost,
      workshopName,
      oilBrand,
      note,
      accountId: nextAccountId,
      accountName: nextAccountName,
      transactionId: nextTxId
    };

    const prevFuelState = dataRef.current || CLEAN_DATA;
    const currSettings = prevFuelState.fuelSettings || {};
    const shouldBumpOdo = odometerVal !== null && odometerVal > (Number(currSettings.currentOdometer) || 0);
    const updatedFuelSettings = shouldBumpOdo
      ? { ...currSettings, currentOdometer: odometerVal }
      : currSettings;

    const prev = dataRef.current || CLEAN_DATA;
    const nextLogs = (Array.isArray(prev.maintenanceLogs) ? prev.maintenanceLogs : []).map(l => (l.id === logId ? savedLog : l));

    // Recalculate affected maintenance schedules from updated logs
    const affectedKeys = new Set([
      ...(Array.isArray(oldLog.items) ? oldLog.items.map(it => it?.componentKey).filter(Boolean) : []),
      ...(Array.isArray(items) ? items.map(it => it?.componentKey).filter(Boolean) : [])
    ]);
    const currSchedules = Array.isArray(prev.maintenanceSchedules) ? [...prev.maintenanceSchedules] : [];
    const schedulesToUpsert = [];
    const motorType = currSettings.motorType || 'Matic';
    const effectiveMap = new Map(buildEffectiveSchedules(currSchedules, motorType).map(s => [s.componentKey, s]));

    affectedKeys.forEach(compKey => {
      const matchingLogs = nextLogs
        .filter(l => Array.isArray(l.items) && l.items.some(it => it?.componentKey === compKey))
        .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) || ((Number(b.odometer) || 0) - (Number(a.odometer) || 0)));

      const base = currSchedules.find(s => s.componentKey === compKey) || effectiveMap.get(compKey);
      if (!base) return;

      let updatedSched;
      if (matchingLogs.length > 0) {
        const latest = matchingLogs[0];
        const latestItem = latest.items.find(it => it?.componentKey === compKey);
        const latestKmLog = matchingLogs.find(l => l.odometer !== null && l.odometer !== undefined && Number.isFinite(Number(l.odometer)));
        updatedSched = {
          ...base,
          id: base.id || generateUUID(),
          lastServiceDate: latest.date || null,
          lastServiceKm: latestKmLog ? Number(latestKmLog.odometer) : null,
          lastBrand:
            latestItem?.brand ||
            ((compKey === 'oil_engine' || compKey === 'oil_gear') ? (latest.oilBrand || '') : '') ||
            '',
          isActive: true
        };
      } else {
        updatedSched = {
          ...base,
          id: base.id || generateUUID(),
          lastServiceDate: null,
          lastServiceKm: null,
          lastBrand: ''
        };
      }

      const idx = currSchedules.findIndex(s => s.componentKey === compKey);
      if (idx >= 0) currSchedules[idx] = updatedSched;
      else currSchedules.push(updatedSched);
      schedulesToUpsert.push(updatedSched);
    });

    const nextData = {
      ...prev,
      maintenanceLogs: nextLogs,
      maintenanceSchedules: currSchedules,
      fuelSettings: updatedFuelSettings
    };
    dataRef.current = nextData;
    setData(nextData);
    if (!isAuthLoading) {
      saveLocalData(nextData, user?.id);
    }

    if (user?.id) {
      await cloudService.updateMaintenanceLog(user.id, logId, savedLog);
      for (const s of schedulesToUpsert) {
        await cloudService.upsertMaintenanceSchedule(user.id, s);
      }
      if (shouldBumpOdo) {
        await cloudService.upsertFuelSettings(user.id, updatedFuelSettings);
      }
      setSyncStatus({
        mode: 'online',
        message: 'Tersinkron Aman ke Cloud',
        lastSynced: new Date().toLocaleTimeString('id-ID')
      });
    }

    return savedLog;
  };

  const deleteMaintenanceLog = async (logId, deleteLinkedTx = true) => {
    const prev = dataRef.current || CLEAN_DATA;
    const targetLog = (Array.isArray(prev.maintenanceLogs) ? prev.maintenanceLogs : []).find(l => l.id === logId);
    const linkedTxId = deleteLinkedTx && targetLog?.transactionId ? targetLog.transactionId : null;
    const nextLogs = (Array.isArray(prev.maintenanceLogs) ? prev.maintenanceLogs : []).filter(l => l.id !== logId);

    // Recalculate schedules that referenced the deleted log
    const affectedKeys = new Set(
      Array.isArray(targetLog?.items) ? targetLog.items.map(it => it?.componentKey).filter(Boolean) : []
    );
    const currSchedules = Array.isArray(prev.maintenanceSchedules) ? [...prev.maintenanceSchedules] : [];
    const schedulesToUpsert = [];
    const motorType = prev.fuelSettings?.motorType || 'Matic';
    const effectiveMap = new Map(buildEffectiveSchedules(currSchedules, motorType).map(s => [s.componentKey, s]));

    affectedKeys.forEach(compKey => {
      const matchingLogs = nextLogs
        .filter(l => Array.isArray(l.items) && l.items.some(it => it?.componentKey === compKey))
        .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) || ((Number(b.odometer) || 0) - (Number(a.odometer) || 0)));

      const base = currSchedules.find(s => s.componentKey === compKey) || effectiveMap.get(compKey);
      if (!base) return;

      let updatedSched;
      if (matchingLogs.length > 0) {
        const latest = matchingLogs[0];
        const latestItem = latest.items.find(it => it?.componentKey === compKey);
        const latestKmLog = matchingLogs.find(l => l.odometer !== null && l.odometer !== undefined && Number.isFinite(Number(l.odometer)));
        updatedSched = {
          ...base,
          id: base.id || generateUUID(),
          lastServiceDate: latest.date || null,
          lastServiceKm: latestKmLog ? Number(latestKmLog.odometer) : null,
          lastBrand:
            latestItem?.brand ||
            ((compKey === 'oil_engine' || compKey === 'oil_gear') ? (latest.oilBrand || '') : '') ||
            '',
          isActive: true
        };
      } else {
        updatedSched = {
          ...base,
          id: base.id || generateUUID(),
          lastServiceDate: null,
          lastServiceKm: null,
          lastBrand: ''
        };
      }

      const idx = currSchedules.findIndex(s => s.componentKey === compKey);
      if (idx >= 0) currSchedules[idx] = updatedSched;
      else currSchedules.push(updatedSched);
      schedulesToUpsert.push(updatedSched);
    });

    const nextData = {
      ...prev,
      maintenanceLogs: nextLogs,
      maintenanceSchedules: currSchedules
    };
    dataRef.current = nextData;
    setData(nextData);
    if (!isAuthLoading) {
      saveLocalData(nextData, user?.id);
    }

    if (linkedTxId) {
      await deleteTransaction(linkedTxId, true);
    }

    if (user?.id) {
      await cloudService.deleteMaintenanceLog(user.id, logId);
      for (const s of schedulesToUpsert) {
        await cloudService.upsertMaintenanceSchedule(user.id, s);
      }
      setSyncStatus({
        mode: 'online',
        message: 'Tersinkron Aman ke Cloud',
        lastSynced: new Date().toLocaleTimeString('id-ID')
      });
    }
  };

  // --- SEHATKU (HEALTH) CRUD ---
  const addDoctorVisit = async (visit) => {
    const visitId = visit.id || generateUUID();
    const cost = Number(visit.cost) || 0;
    const prevV = dataRef.current || CLEAN_DATA;
    const resolvedVisitAcc = (cost > 0 && (visit.accountId || visit.accountName))
      ? resolveAccountByIdOrName(prevV.accounts || [], visit.accountId, visit.accountName).account
      : null;
    const newVisit = {
      id: visitId,
      visitDate: visit.visitDate || getLocalDateString(),
      doctorName: (visit.doctorName || '').trim(),
      facilityName: (visit.facilityName || '').trim(),
      specialty: visit.specialty || '',
      diagnosis: visit.diagnosis || '',
      notes: visit.notes || '',
      cost,
      accountId: resolvedVisitAcc?.id || null,
      accountName: resolvedVisitAcc?.name || null,
      transactionId: null,
      nextVisitDate: visit.nextVisitDate || null
    };

    // Optional: catat biaya ke transaksi pengeluaran
    if (cost > 0 && resolvedVisitAcc) {
      const tx = await addTransaction({
        type: 'expense',
        category: 'Kesehatan',
        amount: cost,
        accountId: resolvedVisitAcc.id,
        accountName: resolvedVisitAcc.name,
        merchant: newVisit.facilityName || newVisit.doctorName || 'Fasilitas Kesehatan',
        note: `🩺 Kunjungan dokter${newVisit.doctorName ? ': ' + newVisit.doctorName : ''}${newVisit.diagnosis ? ' — ' + newVisit.diagnosis : ''}`,
        icon: '🩺',
        date: newVisit.visitDate
      });
      if (tx?.id) newVisit.transactionId = tx.id;
    }

    const latestVisit = dataRef.current || CLEAN_DATA;
    const nextVisitData = {
      ...latestVisit,
      doctorVisits: [newVisit, ...(Array.isArray(latestVisit.doctorVisits) ? latestVisit.doctorVisits : [])]
    };
    dataRef.current = nextVisitData;
    setData(nextVisitData);
    persistLocalIfAllowed(nextVisitData);
    if (user?.id) {
      cloudService.insertDoctorVisit(user.id, newVisit).catch(err => console.warn(err));
    }
    return newVisit;
  };

  const editDoctorVisit = (visitId, fields) => {
    const prev = dataRef.current || CLEAN_DATA;
    const nextVisits = (Array.isArray(prev.doctorVisits) ? prev.doctorVisits : []).map(v =>
      String(v.id) === String(visitId) ? { ...v, ...fields } : v
    );
    const nextData = { ...prev, doctorVisits: nextVisits };
    dataRef.current = nextData;
    setData(nextData);
    persistLocalIfAllowed(nextData);
    if (user?.id) {
      cloudService.updateDoctorVisit(visitId, fields, user.id).catch(err => console.warn(err));
    }
  };

  const deleteDoctorVisit = async (visitId) => {
    const target = (Array.isArray(dataRef.current.doctorVisits) ? dataRef.current.doctorVisits : []).find(v => String(v.id) === String(visitId));
    if (target?.transactionId) {
      await deleteTransaction(target.transactionId, true);
    }
    const prev = dataRef.current || CLEAN_DATA;
    const next = {
      ...prev,
      doctorVisits: (Array.isArray(prev.doctorVisits) ? prev.doctorVisits : []).filter(v => String(v.id) !== String(visitId)),
      // Lepaskan tautan obat yang merujuk kunjungan ini
      medications: (Array.isArray(prev.medications) ? prev.medications : []).map(m =>
        String(m.doctorVisitId) === String(visitId) ? { ...m, doctorVisitId: null } : m
      )
    };
    dataRef.current = next;
    setData(next);
    persistLocalIfAllowed(next);
    if (user?.id) {
      cloudService.deleteDoctorVisit(visitId, user.id).catch(err => console.warn(err));
    }
  };

  const addMedication = async (med) => {
    const medId = med.id || generateUUID();
    const cost = Number(med.cost) || 0;
    const prevM = dataRef.current || CLEAN_DATA;
    const resolvedMedAcc = (cost > 0 && (med.accountId || med.accountName))
      ? resolveAccountByIdOrName(prevM.accounts || [], med.accountId, med.accountName).account
      : null;
    const newMed = {
      id: medId,
      name: (med.name || 'Obat Baru').trim(),
      dosage: med.dosage || '',
      form: med.form || 'tablet',
      instructions: med.instructions || '',
      scheduleTimes: Array.isArray(med.scheduleTimes) ? [...med.scheduleTimes].sort() : [],
      startDate: med.startDate || getLocalDateString(),
      endDate: med.endDate || null,
      stockRemaining: med.stockRemaining !== null && med.stockRemaining !== undefined && med.stockRemaining !== '' ? Number(med.stockRemaining) : null,
      status: 'active',
      doseLogs: [],
      doctorVisitId: med.doctorVisitId || null,
      cost,
      accountId: resolvedMedAcc?.id || null,
      accountName: resolvedMedAcc?.name || null,
      transactionId: null
    };

    // Optional: catat biaya obat ke transaksi pengeluaran
    if (cost > 0 && resolvedMedAcc) {
      const tx = await addTransaction({
        type: 'expense',
        category: 'Kesehatan',
        amount: cost,
        accountId: resolvedMedAcc.id,
        accountName: resolvedMedAcc.name,
        merchant: 'Apotek / Pembelian Obat',
        note: `💊 Beli obat: ${newMed.name}${newMed.dosage ? ' ' + newMed.dosage : ''}`,
        icon: '💊',
        date: newMed.startDate
      });
      if (tx?.id) newMed.transactionId = tx.id;
    }

    const latestMed = dataRef.current || CLEAN_DATA;
    const nextMedData = {
      ...latestMed,
      medications: [newMed, ...(Array.isArray(latestMed.medications) ? latestMed.medications : [])]
    };
    dataRef.current = nextMedData;
    setData(nextMedData);
    persistLocalIfAllowed(nextMedData);
    if (user?.id) {
      cloudService.insertMedication(user.id, newMed).catch(err => console.warn(err));
    }
    return newMed;
  };

  const editMedication = (medId, fields) => {
    const prev = dataRef.current || CLEAN_DATA;
    const nextMeds = (Array.isArray(prev.medications) ? prev.medications : []).map(m =>
      String(m.id) === String(medId) ? { ...m, ...fields } : m
    );
    const nextData = { ...prev, medications: nextMeds };
    dataRef.current = nextData;
    setData(nextData);
    persistLocalIfAllowed(nextData);
    if (user?.id) {
      cloudService.updateMedication(medId, fields, user.id).catch(err => console.warn(err));
    }
  };

  const deleteMedication = async (medId) => {
    const target = (Array.isArray(dataRef.current.medications) ? dataRef.current.medications : []).find(m => String(m.id) === String(medId));
    if (target?.transactionId) {
      await deleteTransaction(target.transactionId, true);
    }
    const prev = dataRef.current || CLEAN_DATA;
    const next = {
      ...prev,
      medications: (Array.isArray(prev.medications) ? prev.medications : []).filter(m => String(m.id) !== String(medId))
    };
    dataRef.current = next;
    setData(next);
    persistLocalIfAllowed(next);
    if (user?.id) {
      cloudService.deleteMedication(medId, user.id).catch(err => console.warn(err));
    }
  };

  const logMedicationDose = (medId, { date, time, status = 'taken' }) => {
    const todayStr = date || getLocalDateString();
    const prev = dataRef.current || CLEAN_DATA;
    const prevMeds = Array.isArray(prev.medications) ? prev.medications : [];
    const targetMed = prevMeds.find(m => String(m.id) === String(medId));
    if (!targetMed) return;

    const oldLogs = Array.isArray(targetMed.doseLogs) ? targetMed.doseLogs : [];
    const existingIdx = oldLogs.findIndex(l => l.date === todayStr && l.time === time);
    const prevEntry = existingIdx >= 0 ? oldLogs[existingIdx] : null;
    const prevStatus = prevEntry?.status || null;

    let stock = targetMed.stockRemaining;
    let stockDeducted = false;
    if (stock !== null && stock !== undefined) {
      const numStock = Number(stock);
      if (status === 'taken' && prevStatus !== 'taken') {
        if (numStock > 0) {
          stock = numStock - 1;
          stockDeducted = true;
        } else {
          stock = 0;
        }
      } else if (status !== 'taken' && prevStatus === 'taken') {
        stock = prevEntry?.stockDeducted ? numStock + 1 : numStock;
      } else if (status === 'taken' && prevStatus === 'taken') {
        stockDeducted = Boolean(prevEntry?.stockDeducted);
      }
    }

    let logs = [...oldLogs];
    if (status === 'pending') {
      if (existingIdx >= 0) logs.splice(existingIdx, 1);
    } else {
      const entry = {
        date: todayStr,
        time,
        status,
        takenAt: status === 'taken' ? new Date().toISOString() : null,
        ...(status === 'taken' ? { stockDeducted } : {})
      };
      if (existingIdx >= 0) {
        logs[existingIdx] = entry;
      } else {
        logs.push(entry);
      }
    }

    const updatedMed = { ...targetMed, doseLogs: logs, stockRemaining: stock };
    const next = {
      ...prev,
      medications: prevMeds.map(m => String(m.id) === String(medId) ? updatedMed : m)
    };
    dataRef.current = next;
    setData(next);

    if (user?.id) {
      cloudService.updateMedication(medId, {
        doseLogs: updatedMed.doseLogs,
        stockRemaining: updatedMed.stockRemaining
      }, user.id).catch(err => console.warn(err));
    }
  };

  const refillMedicationStock = (medId, addAmount = 10) => {
    const delta = Math.max(1, Number(addAmount) || 0);
    const prev = dataRef.current || CLEAN_DATA;
    const prevMeds = Array.isArray(prev.medications) ? prev.medications : [];
    const targetMed = prevMeds.find(m => String(m.id) === String(medId));
    if (!targetMed) return;
    const nextStock = (Number(targetMed.stockRemaining) || 0) + delta;

    const next = {
      ...prev,
      medications: prevMeds.map(m => String(m.id) === String(medId) ? { ...m, stockRemaining: nextStock } : m)
    };
    dataRef.current = next;
    setData(next);
    if (user?.id) {
      cloudService.updateMedication(medId, { stockRemaining: nextStock }, user.id).catch(err => console.warn(err));
    }
  };

  // Race-condition-free wellness state mutator + cloud sync helper
  const mutateWellness = useCallback((patchBuilder) => {
    const prev = dataRef.current || CLEAN_DATA;
    const patch = patchBuilder(prev) || {};
    const next = { ...prev, ...patch };
    dataRef.current = next;
    const syncedPayload = {
      waterIntakeTarget: next.waterIntakeTarget || 2000,
      waterIntakeLogs: next.waterIntakeLogs || [],
      sleepLogs: next.sleepLogs || [],
      bmiLogs: next.bmiLogs || [],
      moodLogs: next.moodLogs || [],
      dailyHabits: Array.isArray(next.dailyHabits) && next.dailyHabits.length > 0 ? next.dailyHabits : DEFAULT_DAILY_HABITS,
      habitLogs: next.habitLogs || [],
      symptomLogs: next.symptomLogs || [],
      focusBreathLogs: next.focusBreathLogs || [],
      wellnessPreferences: next.wellnessPreferences || DEFAULT_WELLNESS_PREFERENCES
    };
    setData(next);
    if (user?.id) {
      cloudService.syncUserWellness(user.id, syncedPayload);
    }
  }, [user?.id]);

  // --- SEHATKU (WELLNESS): WATER INTAKE CRUD ---
  const addWaterIntake = (amount, time = null) => {
    const today = getLocalDateString();
    const nowTime = time || new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }).replace('.', ':');
    const newEntry = {
      id: generateUUID(),
      date: today,
      time: nowTime,
      amount: Number(amount) || 250
    };
    mutateWellness(prev => ({
      waterIntakeLogs: [newEntry, ...(Array.isArray(prev.waterIntakeLogs) ? prev.waterIntakeLogs : [])]
    }));
    return newEntry;
  };

  const deleteWaterIntake = (id) => {
    mutateWellness(prev => ({
      waterIntakeLogs: (Array.isArray(prev.waterIntakeLogs) ? prev.waterIntakeLogs : []).filter(l => String(l.id) !== String(id))
    }));
  };

  const updateWaterTarget = (targetMl) => {
    const valid = Math.max(500, Math.min(6000, Number(targetMl) || 2000));
    mutateWellness(() => ({ waterIntakeTarget: valid }));
  };

  // --- SEHATKU (WELLNESS): SLEEP TRACKER CRUD ---
  const addSleepLog = ({ sleepTime, wakeTime, quality = 'cukup', notes = '', date = null }) => {
    const targetDate = date || getLocalDateString();
    let durationHours = 0;
    try {
      const [sh, sm] = (sleepTime || '23:00').split(':').map(Number);
      const [wh, wm] = (wakeTime || '07:00').split(':').map(Number);
      let sMinutes = sh * 60 + sm;
      let wMinutes = wh * 60 + wm;
      if (wMinutes < sMinutes) {
        wMinutes += 24 * 60; // crossed midnight
      }
      durationHours = Math.round(((wMinutes - sMinutes) / 60) * 10) / 10;
    } catch {
      durationHours = 7;
    }

    const newLog = {
      id: generateUUID(),
      date: targetDate,
      sleepTime: sleepTime || '23:00',
      wakeTime: wakeTime || '07:00',
      durationHours,
      quality, // 'kurang' | 'cukup' | 'nyenyak'
      notes: (notes || '').trim()
    };

    mutateWellness(prev => {
      const existing = (Array.isArray(prev.sleepLogs) ? prev.sleepLogs : []).filter(l => l.date !== targetDate);
      return { sleepLogs: [newLog, ...existing] };
    });
    return newLog;
  };

  const deleteSleepLog = (id) => {
    mutateWellness(prev => ({
      sleepLogs: (Array.isArray(prev.sleepLogs) ? prev.sleepLogs : []).filter(l => String(l.id) !== String(id))
    }));
  };

  // --- SEHATKU (WELLNESS): BMI CALCULATOR CRUD ---
  const addBmiLog = ({ height, weight, notes = '' }) => {
    const h = Number(height) || 0;
    const w = Number(weight) || 0;
    if (h <= 0 || w <= 0) return null;

    const heightInMeters = h / 100;
    const bmiVal = Math.round((w / (heightInMeters * heightInMeters)) * 10) / 10;

    let category = 'normal';
    if (bmiVal < 18.5) category = 'underweight';
    else if (bmiVal < 25) category = 'normal';
    else if (bmiVal < 30) category = 'overweight';
    else category = 'obesity';

    const newLog = {
      id: generateUUID(),
      date: getLocalDateString(),
      height: h,
      weight: w,
      bmi: bmiVal,
      category,
      notes: (notes || '').trim()
    };

    mutateWellness(prev => ({
      bmiLogs: [newLog, ...(Array.isArray(prev.bmiLogs) ? prev.bmiLogs : [])]
    }));
    return newLog;
  };

  const deleteBmiLog = (id) => {
    mutateWellness(prev => ({
      bmiLogs: (Array.isArray(prev.bmiLogs) ? prev.bmiLogs : []).filter(l => String(l.id) !== String(id))
    }));
  };

  // --- SEHATKU (WELLNESS): MOOD CHECK-IN CRUD ---
  const setTodayMood = ({ mood, notes = '', tags = [], energy = null, date = null }) => {
    const targetDate = date || getLocalDateString();
    const newEntry = {
      id: generateUUID(),
      date: targetDate,
      mood: Number(mood) || 3, // 1: buruk, 2: kurang, 3: biasa, 4: baik, 5: sangat baik
      notes: (notes || '').trim(),
      tags: Array.isArray(tags) ? tags : [],
      energy: energy !== null && energy !== undefined ? Number(energy) : null
    };

    mutateWellness(prev => {
      const existing = (Array.isArray(prev.moodLogs) ? prev.moodLogs : []).filter(m => m.date !== targetDate);
      return { moodLogs: [newEntry, ...existing] };
    });
    return newEntry;
  };

  const deleteMoodLog = (id) => {
    mutateWellness(prev => ({
      moodLogs: (Array.isArray(prev.moodLogs) ? prev.moodLogs : []).filter(m => String(m.id) !== String(id))
    }));
  };

  // --- SEHATKU v2: DAILY MICRO-HABITS CRUD ---
  const toggleHabitCompletion = (habitId, date = null) => {
    const targetDate = date || getLocalDateString();
    let isNowCompleted = false;
    mutateWellness(prev => {
      const logs = Array.isArray(prev.habitLogs) ? [...prev.habitLogs] : [];
      const idx = logs.findIndex(l => l.date === targetDate);
      const currentIds = idx >= 0 && Array.isArray(logs[idx].completedIds) ? [...logs[idx].completedIds] : [];
      const exists = currentIds.includes(habitId);
      const nextIds = exists ? currentIds.filter(id => id !== habitId) : [...currentIds, habitId];
      isNowCompleted = !exists;

      if (idx >= 0) {
        logs[idx] = { ...logs[idx], completedIds: nextIds };
      } else {
        logs.unshift({ date: targetDate, completedIds: nextIds });
      }
      return { habitLogs: logs };
    });
    return isNowCompleted;
  };

  const addDailyHabit = ({ title, icon = '🌿', category = 'rutin' }) => {
    const cleanTitle = String(title || '').trim();
    if (!cleanTitle) return null;
    const newHabit = {
      id: `hab-${generateUUID().slice(0, 8)}`,
      title: cleanTitle,
      icon: icon || '🌿',
      category
    };
    mutateWellness(prev => {
      const base = Array.isArray(prev.dailyHabits) && prev.dailyHabits.length > 0 ? prev.dailyHabits : DEFAULT_DAILY_HABITS;
      return { dailyHabits: [...base, newHabit] };
    });
    return newHabit;
  };

  const deleteDailyHabit = (habitId) => {
    mutateWellness(prev => {
      const base = Array.isArray(prev.dailyHabits) && prev.dailyHabits.length > 0 ? prev.dailyHabits : DEFAULT_DAILY_HABITS;
      return { dailyHabits: base.filter(h => h.id !== habitId) };
    });
  };

  // --- SEHATKU v2: SYMPTOM LOGS CRUD ---
  const addSymptomLog = ({ symptoms = [], severity = 1, notes = '', date = null }) => {
    const cleanList = Array.isArray(symptoms) ? symptoms.filter(Boolean) : [];
    if (cleanList.length === 0) return null;
    const nowTime = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }).replace('.', ':');
    const newEntry = {
      id: generateUUID(),
      date: date || getLocalDateString(),
      time: nowTime,
      symptoms: cleanList,
      severity: Math.max(1, Math.min(3, Number(severity) || 1)),
      notes: String(notes || '').trim()
    };
    mutateWellness(prev => ({
      symptomLogs: [newEntry, ...(Array.isArray(prev.symptomLogs) ? prev.symptomLogs : [])]
    }));
    return newEntry;
  };

  const deleteSymptomLog = (id) => {
    mutateWellness(prev => ({
      symptomLogs: (Array.isArray(prev.symptomLogs) ? prev.symptomLogs : []).filter(s => String(s.id) !== String(id))
    }));
  };

  // --- SEHATKU v2: BREATHING / FOCUS RESET LOGS ---
  const addFocusBreathLog = ({ mode = 'box', durationSec = 120 }) => {
    const nowTime = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }).replace('.', ':');
    const entry = {
      id: generateUUID(),
      date: getLocalDateString(),
      time: nowTime,
      mode,
      durationSec: Number(durationSec) || 60
    };
    mutateWellness(prev => ({
      focusBreathLogs: [entry, ...(Array.isArray(prev.focusBreathLogs) ? prev.focusBreathLogs : [])].slice(0, 60)
    }));
    return entry;
  };

  // --- SEHATKU v2: WELLNESS PREFERENCES ---
  const updateWellnessPreferences = (partial) => {
    mutateWellness(prev => ({
      wellnessPreferences: {
        ...DEFAULT_WELLNESS_PREFERENCES,
        ...(prev.wellnessPreferences || {}),
        ...(partial || {})
      }
    }));
  };

  // --- SEMESTER & ACADEMIC TRANSITION ---
  const promoteToNextSemester = () => {
    const nextSem = (activeSemester || 1) + 1;
    unlockNewSemester(nextSem);
  };

  // --- COURSES CRUD (Bound to semester & auto-synced) ---
  const addCourse = (course) => {
    const courseId = generateUUID();
    const hasInitialGrade = Boolean(
      course.grade &&
      course.grade.letter &&
      course.grade.letter !== '-' &&
      course.grade.isGraded !== false
    );
    const parsedGradePoint = hasInitialGrade && Number.isFinite(Number(course.grade.point))
      ? Number(course.grade.point)
      : 0.0;
    const newCourse = {
      id: courseId,
      semester: Number(course.semester || viewSemester || activeSemester),
      code: course.code || 'MK',
      name: course.name,
      sks: Number(course.sks) || 3,
      lecturer: course.lecturer || 'Dosen Pengampu',
      room: course.room || 'Ruang Kuliah',
      dayOfWeek: course.dayOfWeek || 'Senin',
      startTime: course.startTime || '08:00',
      endTime: course.endTime || '10:30',
      color: course.color || '#1665D8',
      grade: hasInitialGrade
        ? {
            letter: course.grade.letter,
            point: parsedGradePoint,
            isGraded: true
          }
        : {
            letter: null,
            point: 0.0,
            isGraded: false
          },
      attendance: []
    };
    setData(prev => {
      const next = {
        ...prev,
        courses: [...(Array.isArray(prev.courses) ? prev.courses : []), newCourse]
      };
      dataRef.current = next;
      return next;
    });
    if (user?.id) {
      cloudService.insertCourse(user.id, newCourse);
    }
  };

  const updateCourse = (courseId, updatedFields) => {
    setData(prev => {
      const prevCourses = Array.isArray(prev.courses) ? prev.courses : [];
      const targetCourse = prevCourses.find(c => c.id === courseId);
      if (!targetCourse) return prev;

      const updatedCourse = {
        ...targetCourse,
        ...updatedFields,
        sks: updatedFields.sks !== undefined ? Number(updatedFields.sks) : targetCourse.sks,
        semester: updatedFields.semester !== undefined ? Number(updatedFields.semester) : targetCourse.semester
      };

      const updatedCourses = prevCourses.map(c => c.id === courseId ? updatedCourse : c);

      // Sync name changes to assignments and notes
      const updatedAssignments = (Array.isArray(prev.assignments) ? prev.assignments : []).map(a =>
        a.courseId === courseId ? { ...a, courseName: updatedCourse.name } : a
      );
      const updatedCourseNotes = (Array.isArray(prev.courseNotes) ? prev.courseNotes : []).map(n =>
        n.courseId === courseId ? { ...n, courseName: updatedCourse.name } : n
      );

      // Sync with semester grades if already graded
      const prevSemesters = Array.isArray(prev.semesters) ? prev.semesters : [];
      const updatedSemesters = prevSemesters.map(s => {
        if (s.semesterNumber === updatedCourse.semester) {
          const semCourses = Array.isArray(s.courses) ? s.courses : [];
          const hasCourse = semCourses.some(c => c.courseId === courseId || c.name === targetCourse.name);
          if (hasCourse) {
            const newSemCourses = semCourses.map(c => {
              if (c.courseId === courseId || c.name === targetCourse.name) {
                return { ...c, courseId: updatedCourse.id, name: updatedCourse.name, sks: Number(updatedCourse.sks) || 0 };
              }
              return c;
            });
            const totalSks = newSemCourses.reduce((sum, c) => sum + (Number(c.sks) || 0), 0);
            const totalPoints = newSemCourses.reduce((sum, c) => sum + ((Number(c.sks) || 0) * (Number(c.point) || 0)), 0);
            const ips = totalSks > 0 ? Number((totalPoints / totalSks).toFixed(2)) : 0;
            return { ...s, totalSks, ips, courses: newSemCourses };
          }
        }
        return s;
      });

      const next = {
        ...prev,
        courses: updatedCourses,
        assignments: updatedAssignments,
        courseNotes: updatedCourseNotes,
        semesters: updatedSemesters
      };
      dataRef.current = next;
      return next;
    });

    if (user?.id) {
      cloudService.updateCourse(courseId, updatedFields);
    }
  };

  const deleteCourse = (courseId) => {
    setData(prev => {
      const prevCourses = Array.isArray(prev.courses) ? prev.courses : [];
      const targetCourse = prevCourses.find(c => c.id === courseId);
      const targetName = targetCourse?.name;

      const prevSemesters = Array.isArray(prev.semesters) ? prev.semesters : [];
      const updatedSemesters = prevSemesters.map(s => {
        const semCourses = Array.isArray(s.courses) ? s.courses : [];
        const filteredCourses = semCourses.filter(c => c.courseId !== courseId && c.name !== targetName);
        if (filteredCourses.length !== semCourses.length) {
          const totalSks = filteredCourses.reduce((sum, c) => sum + (Number(c.sks) || 0), 0);
          const totalPoints = filteredCourses.reduce((sum, c) => sum + ((Number(c.sks) || 0) * (Number(c.point) || 0)), 0);
          const ips = totalSks > 0 ? Number((totalPoints / totalSks).toFixed(2)) : 0;
          return { ...s, totalSks, ips, courses: filteredCourses };
        }
        return s;
      });

      const next = {
        ...prev,
        courses: prevCourses.filter(c => c.id !== courseId),
        assignments: (Array.isArray(prev.assignments) ? prev.assignments : []).filter(a => a.courseId !== courseId),
        courseNotes: (Array.isArray(prev.courseNotes) ? prev.courseNotes : []).filter(n => n.courseId !== courseId),
        semesters: updatedSemesters
      };
      dataRef.current = next;
      return next;
    });

    if (user?.id) {
      cloudService.deleteCourse(courseId);
    }
  };

  const setCourseGrade = (courseId, letter, point) => {
    const isRealCourse = (Array.isArray(dataRef.current.courses) ? dataRef.current.courses : []).some(c => c.id === courseId);
    setData(prev => {
      const prevCourses = Array.isArray(prev.courses) ? prev.courses : [];
      const targetCourse = prevCourses.find(c => c.id === courseId);
      const numPoint = Number.isFinite(Number(point)) ? Number(point) : 0;
      const gradeObj = { letter, point: numPoint, isGraded: true };

      const updatedCourses = prevCourses.map(c =>
        c.id === courseId ? { ...c, grade: gradeObj } : c
      );

      const prevSemesters = Array.isArray(prev.semesters) ? prev.semesters : [];
      const targetSemesterNum = targetCourse?.semester || activeSemester;
      const semExists = prevSemesters.some(s => s.semesterNumber === targetSemesterNum);

      let updatedSemesters;
      if (semExists) {
        updatedSemesters = prevSemesters.map(s => {
          if (s.semesterNumber === targetSemesterNum) {
            const existingSemCourses = Array.isArray(s.courses) ? s.courses : [];
            const courseIdx = existingSemCourses.findIndex(c => (courseId && c.courseId === courseId) || (targetCourse && c.name?.toLowerCase() === targetCourse.name?.toLowerCase()));
            let newSemCourses;
            if (courseIdx >= 0) {
              newSemCourses = [...existingSemCourses];
              newSemCourses[courseIdx] = {
                ...newSemCourses[courseIdx],
                courseId: targetCourse?.id || courseId,
                name: targetCourse?.name || newSemCourses[courseIdx].name,
                sks: Number(targetCourse?.sks) || Number(newSemCourses[courseIdx].sks) || 3,
                letter,
                point: numPoint,
                isGraded: true
              };
            } else if (targetCourse) {
              newSemCourses = [
                ...existingSemCourses,
                {
                  courseId: targetCourse.id,
                  name: targetCourse.name,
                  sks: Number(targetCourse.sks) || 3,
                  letter,
                  point: numPoint,
                  isGraded: true
                }
              ];
            } else {
              newSemCourses = existingSemCourses;
            }
            const gradedSemCourses = newSemCourses.filter(c => c.isGraded !== false && c.letter && c.letter !== '-');
            const totalSks = newSemCourses.reduce((sum, c) => sum + (Number(c.sks) || 0), 0);
            const gradedSks = gradedSemCourses.reduce((sum, c) => sum + (Number(c.sks) || 0), 0);
            const totalPoints = gradedSemCourses.reduce((sum, c) => sum + ((Number(c.sks) || 0) * (Number(c.point) || 0)), 0);
            const ips = gradedSks > 0 ? Number((totalPoints / gradedSks).toFixed(2)) : null;
            return { ...s, totalSks, ips, courses: newSemCourses };
          }
          return s;
        });
      } else if (targetCourse) {
        const initialCourse = {
          courseId: targetCourse.id,
          name: targetCourse.name,
          sks: Number(targetCourse.sks) || 3,
          letter,
          point: numPoint,
          isGraded: true
        };
        const newSem = {
          semesterNumber: targetSemesterNum,
          totalSks: initialCourse.sks,
          ips: initialCourse.point,
          courses: [initialCourse]
        };
        updatedSemesters = [...prevSemesters, newSem].sort((a, b) => a.semesterNumber - b.semesterNumber);
      } else {
        updatedSemesters = prevSemesters;
      }

      return {
        ...prev,
        courses: updatedCourses,
        semesters: updatedSemesters
      };
    });

    if (user?.id && isRealCourse) {
      cloudService.setCourseGrade(courseId, letter, point);
    }
  };

  const updateAttendance = (courseId, meetingNumber, status) => {
    setData(prev => {
      const prevCourses = Array.isArray(prev.courses) ? prev.courses : [];
      const targetCourse = prevCourses.find(c => c.id === courseId);
      const existingAtt = Array.isArray(targetCourse?.attendance) ? targetCourse.attendance : [];
      let newAtt;
      if (status === 'unrecorded') {
        newAtt = existingAtt.filter(a => a.meeting !== meetingNumber);
      } else {
        const idx = existingAtt.findIndex(a => a.meeting === meetingNumber);
        if (idx >= 0) {
          newAtt = [...existingAtt];
          newAtt[idx] = { ...newAtt[idx], status, date: getLocalDateString() };
        } else {
          newAtt = [...existingAtt, { meeting: meetingNumber, status, date: getLocalDateString() }];
        }
      }

      const next = {
        ...prev,
        courses: prevCourses.map(crs => crs.id === courseId ? { ...crs, attendance: newAtt } : crs)
      };
      dataRef.current = next;
      return next;
    });

    if (user?.id) {
      if (status === 'unrecorded') {
        cloudService.deleteAttendance(user.id, courseId, meetingNumber);
      } else {
        cloudService.upsertAttendance(user.id, { courseId, meetingNumber, status });
      }
    }
  };

  // --- ASSIGNMENTS CRUD (Bound to semester) ---
  const addAssignment = (asg) => {
    const asgId = generateUUID();
    const newAsg = {
      id: asgId,
      courseId: asg.courseId,
      courseName: asg.courseName,
      semester: Number(asg.semester || viewSemester || activeSemester),
      title: asg.title,
      description: asg.description || '',
      deadline: asg.deadline,
      priority: asg.priority || 'medium',
      status: 'pending'
    };
    setData(prev => ({
      ...prev,
      assignments: [newAsg, ...(Array.isArray(prev.assignments) ? prev.assignments : [])]
    }));
    if (user?.id) {
      cloudService.insertAssignment(user.id, newAsg);
    }
  };

  const editAssignment = (asgId, updatedFields) => {
    setData(prev => ({
      ...prev,
      assignments: (Array.isArray(prev.assignments) ? prev.assignments : []).map(a => a.id === asgId ? { ...a, ...updatedFields } : a)
    }));
    if (user?.id) {
      cloudService.updateAssignment(asgId, updatedFields);
    }
  };

  const toggleAssignmentStatus = (asgId) => {
    const prevAssignments = Array.isArray(dataRef.current.assignments) ? dataRef.current.assignments : [];
    const targetAsg = prevAssignments.find(a => a.id === asgId);
    if (!targetAsg) return;
    const nextStatus = targetAsg.status === 'completed' ? 'pending' : 'completed';

    setData(prev => {
      const next = {
        ...prev,
        assignments: (Array.isArray(prev.assignments) ? prev.assignments : []).map(a =>
          a.id === asgId ? { ...a, status: nextStatus } : a
        )
      };
      dataRef.current = next;
      return next;
    });
    if (user?.id) {
      cloudService.updateAssignment(asgId, { status: nextStatus });
    }
  };

  const deleteAssignment = (asgId) => {
    setData(prev => ({
      ...prev,
      assignments: (Array.isArray(prev.assignments) ? prev.assignments : []).filter(a => a.id !== asgId)
    }));
    if (user?.id) {
      cloudService.deleteAssignment(asgId);
    }
  };

  // --- COURSE NOTES CRUD (Bound to semester) ---
  const addCourseNote = (note) => {
    const noteId = generateUUID();
    const newNote = {
      id: noteId,
      courseId: note.courseId,
      courseName: note.courseName,
      semester: Number(note.semester || viewSemester || activeSemester),
      weekNumber: Number(note.weekNumber) || 1,
      topic: note.topic,
      content: note.content || '',
      materialUrl: note.materialUrl || null
    };
    setData(prev => ({
      ...prev,
      courseNotes: [newNote, ...(Array.isArray(prev.courseNotes) ? prev.courseNotes : [])]
    }));
    if (user?.id) {
      cloudService.insertNote(user.id, newNote);
    }
  };

  const editCourseNote = (noteId, updatedFields) => {
    setData(prev => ({
      ...prev,
      courseNotes: (Array.isArray(prev.courseNotes) ? prev.courseNotes : []).map(n => n.id === noteId ? { ...n, ...updatedFields } : n)
    }));
    if (user?.id) {
      cloudService.updateNote(noteId, updatedFields);
    }
  };

  const deleteCourseNote = (noteId) => {
    setData(prev => ({
      ...prev,
      courseNotes: (Array.isArray(prev.courseNotes) ? prev.courseNotes : []).filter(n => n.id !== noteId)
    }));
    if (user?.id) {
      cloudService.deleteNote(noteId);
    }
  };

  // --- GRADES & IPS/IPK CRUD ---
  const addSemesterCourse = (semesterNum, course) => {
    setData(prev => {
      const prevSemesters = Array.isArray(prev.semesters) ? prev.semesters : [];
      const existingSem = prevSemesters.find(s => s.semesterNumber === semesterNum);
      const newCourseItem = {
        name: course.name,
        sks: Number(course.sks),
        letter: course.letter,
        point: Number(course.point)
      };

      let updatedSemesters;
      if (existingSem) {
        const newCourses = [...existingSem.courses, newCourseItem];
        const totalSks = newCourses.reduce((sum, c) => sum + c.sks, 0);
        const totalPoints = newCourses.reduce((sum, c) => sum + (c.sks * c.point), 0);
        const ips = Number((totalPoints / totalSks).toFixed(2));

        updatedSemesters = prevSemesters.map(s =>
          s.semesterNumber === semesterNum ? { ...s, totalSks, ips, courses: newCourses } : s
        );
      } else {
        const totalSks = newCourseItem.sks;
        const ips = newCourseItem.point;
        updatedSemesters = [
          ...prevSemesters,
          {
            semesterNumber: semesterNum,
            ips,
            totalSks,
            courses: [newCourseItem]
          }
        ].sort((a, b) => a.semesterNumber - b.semesterNumber);
      }

      return { ...prev, semesters: updatedSemesters };
    });
  };

  const deleteSemesterCourse = (semesterNum, courseIndex) => {
    setData(prev => {
      const prevSemesters = Array.isArray(prev.semesters) ? prev.semesters : [];
      const sem = prevSemesters.find(s => s.semesterNumber === semesterNum);
      if (!sem) return prev;

      const newCourses = sem.courses.filter((_, i) => i !== courseIndex);
      let updatedSemesters;

      if (newCourses.length === 0) {
        updatedSemesters = prevSemesters.filter(s => s.semesterNumber !== semesterNum);
      } else {
        const totalSks = newCourses.reduce((sum, c) => sum + c.sks, 0);
        const totalPoints = newCourses.reduce((sum, c) => sum + (c.sks * c.point), 0);
        const ips = totalSks > 0 ? Number((totalPoints / totalSks).toFixed(2)) : 0;

        updatedSemesters = prevSemesters.map(s =>
          s.semesterNumber === semesterNum ? { ...s, totalSks, ips, courses: newCourses } : s
        );
      }

      return { ...prev, semesters: updatedSemesters };
    });
  };

  // Overall Academic Calculations (IPK Kumulatif & Sinkronisasi Matakuliah per Semester)
  const unifiedSemesterData = useMemo(() => {
    const courseSemesters = (data.courses || []).map(c => c.semester || 1);
    const gradeSemesters = (data.semesters || []).map(s => s.semesterNumber || 1);
    const activeSem = data.activeSemester || data.profile?.semester || 1;
    const maxSem = Math.max(activeSem, ...courseSemesters, ...gradeSemesters, 1);
    const semNums = Array.from({ length: maxSem }, (_, i) => i + 1);

    return semNums.map(semNum => {
      const regCourses = (data.courses || []).filter(c => (c.semester || 1) === semNum);
      const semRec = (data.semesters || []).find(s => s.semesterNumber === semNum);
      const recCourses = semRec?.courses || [];

      const merged = [];
      const seen = new Set();

      regCourses.forEach(rc => {
        seen.add(rc.name?.toLowerCase());
        const match = recCourses.find(
          ec => (ec.courseId && ec.courseId === rc.id) || ec.name?.toLowerCase() === rc.name?.toLowerCase()
        );

        // Grade determination:
        // A course is only graded if explicitly marked as isGraded: true or has recorded grade in match
        const hasExplicitGraded = rc.grade?.isGraded === true || rc.is_graded === true;
        const isExplicitlyUngraded = rc.grade?.isGraded === false || rc.is_graded === false;

        let hasGrade = false;
        let letter = '-';
        let point = 0;

        if (hasExplicitGraded) {
          hasGrade = true;
          letter = rc.grade?.letter || match?.letter || 'A';
          point = rc.grade?.point !== undefined ? Number(rc.grade.point) : (match?.point !== undefined ? Number(match.point) : 4.0);
        } else if (isExplicitlyUngraded) {
          if (match && match.letter && match.letter !== '-' && match.isGraded !== false) {
            hasGrade = true;
            letter = match.letter;
            point = match.point !== undefined ? Number(match.point) : 0;
          } else {
            hasGrade = false;
            letter = '-';
            point = 0;
          }
        } else {
          // Fallback / legacy without explicit isGraded flag
          if (match && match.letter && match.letter !== '-') {
            hasGrade = true;
            letter = match.letter;
            point = match.point !== undefined ? Number(match.point) : 0;
          } else if (rc.grade?.letter && rc.grade.letter !== '-' && rc.grade.letter !== 'E') {
            hasGrade = true;
            letter = rc.grade.letter;
            point = rc.grade.point !== undefined ? Number(rc.grade.point) : 0;
          } else {
            // Default placeholder (e.g. unassigned grade 'E' with point 0) is treated as not graded yet
            hasGrade = false;
            letter = '-';
            point = 0;
          }
        }

        merged.push({
          id: rc.id,
          courseId: rc.id,
          name: rc.name,
          code: rc.code || 'MK',
          sks: Number(rc.sks) || 3,
          lecturer: rc.lecturer,
          room: rc.room,
          dayOfWeek: rc.dayOfWeek,
          startTime: rc.startTime,
          endTime: rc.endTime,
          time: `${rc.startTime || ''} - ${rc.endTime || ''}`,
          color: rc.color,
          semester: semNum,
          isFromCourses: true,
          isGraded: hasGrade,
          letter: hasGrade ? letter : '-',
          point: hasGrade ? point : 0
        });
      });

      recCourses.forEach(ec => {
        if (!seen.has(ec.name?.toLowerCase())) {
          seen.add(ec.name?.toLowerCase());
          const hasGrade = ec.isGraded !== false && Boolean(ec.letter && ec.letter !== '-');
          merged.push({
            id: ec.courseId || `ec-${ec.name}`,
            courseId: ec.courseId,
            name: ec.name,
            code: ec.code || 'MK',
            sks: Number(ec.sks) || 3,
            semester: semNum,
            isFromCourses: false,
            isGraded: hasGrade,
            letter: hasGrade ? (ec.letter || 'A') : '-',
            point: hasGrade ? (Number(ec.point) || 0) : 0
          });
        }
      });

      const totalSks = merged.reduce((sum, c) => sum + c.sks, 0);
      const graded = merged.filter(c => c.isGraded);
      const gradedSks = graded.reduce((sum, c) => sum + c.sks, 0);
      const gradedPoints = graded.reduce((sum, c) => sum + (c.sks * c.point), 0);

      let ips = null;
      if (gradedSks > 0) {
        ips = Number((gradedPoints / gradedSks).toFixed(2));
      } else if (semRec && typeof semRec.ips === 'number' && semRec.ips > 0 && semRec.totalSks > 0 && merged.length === 0) {
        ips = semRec.ips;
      }

      return {
        semesterNumber: semNum,
        courses: merged,
        totalSks,
        gradedCourses: graded,
        gradedSks: gradedSks > 0 ? gradedSks : (ips !== null && semRec?.totalSks ? semRec.totalSks : 0),
        gradedPoints: gradedSks > 0 ? gradedPoints : (ips !== null && semRec?.totalSks ? ips * semRec.totalSks : 0),
        ips
      };
    });
  }, [data.courses, data.semesters, data.activeSemester, data.profile?.semester]);

  const totalCumulativeSks = useMemo(() => {
    return unifiedSemesterData.reduce((sum, s) => sum + s.gradedSks, 0);
  }, [unifiedSemesterData]);

  const cumulativeGpa = useMemo(() => {
    const totalPoints = unifiedSemesterData.reduce((sum, s) => sum + s.gradedPoints, 0);
    return totalCumulativeSks > 0
      ? Number((totalPoints / totalCumulativeSks).toFixed(2))
      : 0.0;
  }, [unifiedSemesterData, totalCumulativeSks]);

  return (
    <AppContext.Provider
      value={{
        data,
        activeTab,
        setActiveTab,
        financeSubtab,
        setFinanceSubtab,
        academicTab,
        setAcademicTab,
        navigateTo,
        exitPromptVisible,
        isBalanceVisible,
        setIsBalanceVisible,
        isQuickAddOpen,
        setIsQuickAddOpen,
        quickAddType,
        setQuickAddType,
        quickAddCategory,
        setQuickAddCategory,
        isOnboardingOpen,
        setIsOnboardingOpen,
        isCycleModalOpen,
        setIsCycleModalOpen,
        syncStatus,
        triggerSync,
        // Auth & User Session
        session,
        user,
        isAuthLoading,
        isGuestMode,
        isLocalAccount,
        isDemoMode,
        guestModeType,
        hasSavedGuestAccount,
        login,
        loginWithGoogle,
        register,
        verifySignupOtp,
        resendSignupOtp,
        logout,
        enterGuestMode,
        enterLocalGuestAccount,
        enterDemoMode,
        resetGuestLocalData,
        isLinkAccountModalOpen,
        setIsLinkAccountModalOpen,
        migrationState,
        prepareGuestMigration,
        cancelGuestMigration,
        dismissMigrationModal,
        handleExistingAccountReject,
        handleProceedExistingCloudAccount,
        retryGuestMigration,
        linkGoogle,
        unlinkGoogle,
        getLinkedIdentities,
        resetPassword,
        updatePassword,
        isResetPasswordModalOpen,
        setIsResetPasswordModalOpen,
        // Onboarding & Reset
        resetToDemoData,
        resetToCleanData,
        completeOnboarding,
        updateProfile,
        localAvatar,
        saveLocalAvatar,
        uploadUserAvatar,
        removeUserAvatar,
        // Semester System (Centralized in Profile)
        activeSemester,
        unlockedSemesters,
        viewSemester,
        setViewSemester,
        changeActiveSemester,
        unlockNewSemester,
        // Financial cycle
        financialCycle,
        startDayOfMonth,
        setStartDayOfMonth,
        totalBalance,
        totalBudget,
        cycleExpenses,
        cycleIncome,
        todayIncome,
        todayExpenses,
        todayNet,
        todayTxCount,
        todayDateStr,
        remainingBudget,
        percentUsed,
        dailyAllowance,
        // Finance CRUD
        addAccount,
        editAccount,
        archiveAccount,
        restoreAccount,
        deleteAccount,
        setPrimaryAccount,
        resolveTransactionAccount,
        pendingSyncCount,
        retryPendingSync,
        storageWarning,
        dismissStorageWarning,
        addTransaction,
        editTransaction,
        deleteTransaction,
        updateBudget,
        addBill,
        editBill,
        payBill,
        unpayBill,
        toggleBillPaid,
        deleteBill,
        addSavingsTarget,
        depositToTarget,
        deleteSavingsTarget,
        // Utang & Piutang (Debts)
        debts: data.debts || [],
        totalReceivable,
        totalPayable,
        activeDebtsCount,
        addDebt,
        recordDebtPayment,
        settleDebt,
        editDebt,
        deleteDebt,
        // Academic CRUD
        cumulativeGpa,
        totalCumulativeSks,
        unifiedSemesterData,
        addCourse,
        updateCourse,
        deleteCourse,
        setCourseGrade,
        updateAttendance,
        addAssignment,
        editAssignment,
        toggleAssignmentStatus,
        deleteAssignment,
        addCourseNote,
        editCourseNote,
        deleteCourseNote,
        addSemesterCourse,
        deleteSemesterCourse,
        // Extras & Fuel Tracker
        extrasSubtab,
        setExtrasSubtab,
        fuelLogs: data.fuelLogs || [],
        fuelSettings: data.fuelSettings || {
          motorName: 'Motor Saya',
          motorType: 'Matic',
          tankCapacity: 4.2,
          currentTankLevel: 50,
          currentOdometer: 0,
          provinceSlug: 'jawa-timur',
          provinceName: 'Jawa Timur',
          lastPriceSync: null,
          fuelPrices: DEFAULT_FUEL_PRICES
        },
        addFuelLog,
        updateFuelLog,
        deleteFuelLog,
        findLinkedTransaction,
        updateFuelSettings,
        fetchFuelPrices,
        // Servis & Ganti Oli (Maintenance Tracker)
        maintenanceSchedules: data.maintenanceSchedules || [],
        maintenanceLogs: data.maintenanceLogs || [],
        maintenanceOverview,
        maintenanceAlertCount,
        addMaintenanceLog,
        updateMaintenanceLog,
        deleteMaintenanceLog,
        saveMaintenanceSchedule,
        deleteMaintenanceSchedule,
        quickUpdateOdometer,
        // SehatKu (Health)
        doctorVisits: data.doctorVisits || [],
        medications: data.medications || [],
        activeMedications,
        todayDoseSchedule,
        upcomingVisit,
        addDoctorVisit,
        editDoctorVisit,
        deleteDoctorVisit,
        addMedication,
        editMedication,
        deleteMedication,
        logMedicationDose,
        refillMedicationStock,
        // SehatKu (Wellness v1 & v2)
        waterIntakeLogs: data.waterIntakeLogs || [],
        waterIntakeTarget: data.waterIntakeTarget || 2000,
        todayWaterIntake,
        addWaterIntake,
        deleteWaterIntake,
        updateWaterTarget,
        sleepLogs: data.sleepLogs || [],
        todaySleepLog,
        addSleepLog,
        deleteSleepLog,
        bmiLogs: data.bmiLogs || [],
        latestBmi,
        addBmiLog,
        deleteBmiLog,
        moodLogs: data.moodLogs || [],
        todayMood,
        setTodayMood,
        deleteMoodLog,
        dailyHabits,
        habitLogs: data.habitLogs || [],
        todayHabitIds,
        toggleHabitCompletion,
        addDailyHabit,
        deleteDailyHabit,
        symptomLogs: data.symptomLogs || [],
        addSymptomLog,
        deleteSymptomLog,
        focusBreathLogs: data.focusBreathLogs || [],
        addFocusBreathLog,
        wellnessPreferences,
        updateWellnessPreferences,
        todayVitality,
        wellnessStreak
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => useContext(AppContext);
