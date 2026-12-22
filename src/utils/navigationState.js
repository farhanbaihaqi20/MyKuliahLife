const NAV_STORAGE_KEY = 'mkl_nav_state_v1';

export const VALID_TABS = new Set(['home', 'academic', 'finance', 'grades', 'profile', 'extras']);
export const VALID_FINANCE_SUBTABS = new Set(['accounts', 'budget', 'history', 'report', 'bills', 'targets']);
export const VALID_ACADEMIC_TABS = new Set(['schedule', 'assignments', 'attendance', 'notes']);
export const VALID_EXTRAS_SUBTABS = new Set(['menu', 'fuel', 'maintenance', 'debt', 'health', 'lifestyle']);

export const DEFAULT_NAV_STATE = {
  activeTab: 'home',
  financeSubtab: 'accounts',
  academicTab: 'schedule',
  extrasSubtab: 'menu'
};

export const sanitizeNavState = (raw) => {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_NAV_STATE };
  }
  return {
    activeTab: VALID_TABS.has(raw.activeTab) ? raw.activeTab : DEFAULT_NAV_STATE.activeTab,
    financeSubtab: VALID_FINANCE_SUBTABS.has(raw.financeSubtab)
      ? raw.financeSubtab
      : DEFAULT_NAV_STATE.financeSubtab,
    academicTab: VALID_ACADEMIC_TABS.has(raw.academicTab)
      ? raw.academicTab
      : DEFAULT_NAV_STATE.academicTab,
    extrasSubtab: VALID_EXTRAS_SUBTABS.has(raw.extrasSubtab)
      ? raw.extrasSubtab
      : DEFAULT_NAV_STATE.extrasSubtab
  };
};

export const isSameNavState = (a, b) => {
  if (!a || !b) return false;
  return (
    a.activeTab === b.activeTab &&
    a.financeSubtab === b.financeSubtab &&
    a.academicTab === b.academicTab &&
    a.extrasSubtab === b.extrasSubtab
  );
};

export const hasAuthCallbackParams = (loc = typeof window !== 'undefined' ? window.location : null) => {
  if (!loc) return false;
  const search = String(loc.search || '');
  const hash = String(loc.hash || '');
  return (
    search.includes('code=') ||
    search.includes('token_hash=') ||
    search.includes('error=') ||
    hash.includes('access_token=') ||
    hash.includes('refresh_token=') ||
    hash.includes('type=recovery') ||
    hash.includes('error=')
  );
};

export const loadInitialNavState = () => {
  if (typeof window === 'undefined') {
    return { ...DEFAULT_NAV_STATE };
  }

  try {
    const histState = window.history?.state;
    if (histState && histState.__mklNav) {
      return sanitizeNavState(histState);
    }
  } catch {
    // ignore
  }

  try {
    const raw = window.sessionStorage?.getItem(NAV_STORAGE_KEY);
    if (raw) {
      return sanitizeNavState(JSON.parse(raw));
    }
  } catch {
    // ignore
  }

  return { ...DEFAULT_NAV_STATE };
};

export const saveNavState = (navState) => {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage?.setItem(NAV_STORAGE_KEY, JSON.stringify(sanitizeNavState(navState)));
  } catch {
    // ignore storage quota errors
  }
};

export const clearNavState = () => {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage?.removeItem(NAV_STORAGE_KEY);
  } catch {
    // ignore
  }
};
