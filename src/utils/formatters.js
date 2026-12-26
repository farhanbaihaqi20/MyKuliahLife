/**
 * Formats a number or numeric string to Indonesian Rupiah thousand separator format with dots
 * Example: 20000 -> "20.000", "2000000" -> "2.000.000"
 */
export const formatRupiahNumber = (val) => {
  if (val === null || val === undefined || val === '') return '';
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return '';
    return Math.round(Math.abs(val)).toLocaleString('id-ID');
  }
  const str = String(val).trim();
  if (/^-?\d+\.\d+$/.test(str)) {
    const parsed = Number(str);
    if (Number.isFinite(parsed)) {
      return Math.round(Math.abs(parsed)).toLocaleString('id-ID');
    }
  }
  const digitsOnly = str.replace(/\D/g, '');
  if (!digitsOnly) return '';
  return Number(digitsOnly).toLocaleString('id-ID');
};

/**
 * Parses an Indonesian Rupiah formatted string into an integer
 * Example: "20.000" -> 20000, "1.500.000" -> 1500000
 */
export const parseRupiahNumber = (str) => {
  if (str === null || str === undefined || str === '') return 0;
  if (typeof str === 'number') {
    return Number.isFinite(str) ? Math.round(Math.abs(str)) : 0;
  }
  const trimmed = String(str).trim();
  if (/^-?\d+\.\d+$/.test(trimmed)) {
    const parsed = Number(trimmed);
    if (Number.isFinite(parsed)) return Math.round(Math.abs(parsed));
  }
  const digitsOnly = trimmed.replace(/\D/g, '');
  return digitsOnly ? parseInt(digitsOnly, 10) : 0;
};

/**
 * Masks money string if balance visibility is hidden
 * Example: maskMoney(20000, true) -> "Rp 20.000", maskMoney(20000, false) -> "Rp ••••••"
 */
export const maskMoney = (amount, isVisible = true, prefix = 'Rp ') => {
  if (!isVisible) return `${prefix}••••••`;
  const num = Number(amount) || 0;
  return `${prefix}${num.toLocaleString('id-ID')}`;
};

/**
 * Formats a number to a compact Indonesian Rupiah format (e.g. 500000 -> "Rp 500rb", 1500000 -> "Rp 1,5jt")
 */
export const formatCompactRupiah = (val, isVisible = true) => {
  if (!isVisible) return 'Rp •••';
  const num = Number(val) || 0;
  if (Math.abs(num) >= 1_000_000_000) {
    return `Rp ${(num / 1_000_000_000).toFixed(1).replace('.0', '')}M`;
  }
  if (Math.abs(num) >= 1_000_000) {
    return `Rp ${(num / 1_000_000).toFixed(1).replace('.0', '')}jt`;
  }
  if (Math.abs(num) >= 1_000) {
    return `Rp ${(num / 1_000).toFixed(0)}rb`;
  }
  return `Rp ${num}`;
};

/**
 * Returns a date formatted as YYYY-MM-DD in the user's LOCAL timezone.
 * Avoids timezone shift bugs caused by new Date().toISOString().split('T')[0]
 * when user is in UTC+ timezones (such as Indonesia WIB/WITA/WIT).
 */
export const getLocalDateString = (date = new Date()) => {
  if (!date) return '';
  if (typeof date === 'string') {
    if (/^\d{4}-\d{2}-\d{2}$/.test(date.trim())) {
      return date.trim();
    }
  }
  const d = date instanceof Date ? date : new Date(date);
  if (isNaN(d.getTime())) return '';
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

/**
 * Returns relative date information for transactions (Hari Ini, Kemarin, Besok, or formatted date)
 * Safely parses YYYY-MM-DD components to avoid timezone shifting issues.
 */
export const getRelativeDateInfo = (dateStr) => {
  if (!dateStr) {
    return {
      isToday: false,
      isYesterday: false,
      isTomorrow: false,
      badgeText: '',
      dateText: '',
      fullLabel: ''
    };
  }

  // Parse YYYY-MM-DD components safely
  let targetYear, targetMonth, targetDay;
  if (typeof dateStr === 'string' && dateStr.includes('-')) {
    const parts = dateStr.split('T')[0].split('-');
    targetYear = parseInt(parts[0], 10);
    targetMonth = parseInt(parts[1], 10) - 1;
    targetDay = parseInt(parts[2], 10);
  } else {
    const d = new Date(dateStr);
    targetYear = d.getFullYear();
    targetMonth = d.getMonth();
    targetDay = d.getDate();
  }

  const targetDate = new Date(targetYear, targetMonth, targetDay);
  const now = new Date();
  const todayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const diffMs = todayDate.getTime() - targetDate.getTime();
  const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));

  const isToday = diffDays === 0;
  const isYesterday = diffDays === 1;
  const isTomorrow = diffDays === -1;

  const dateWithoutWeekday = targetDate.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  const fullDateFormatted = targetDate.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  let badgeText = '';
  let fullLabel = fullDateFormatted;

  if (isToday) {
    badgeText = 'Hari Ini';
    fullLabel = `Hari Ini, ${dateWithoutWeekday}`;
  } else if (isYesterday) {
    badgeText = 'Kemarin';
    fullLabel = `Kemarin, ${dateWithoutWeekday}`;
  } else if (isTomorrow) {
    badgeText = 'Besok';
    fullLabel = `Besok, ${dateWithoutWeekday}`;
  }

  return {
    isToday,
    isYesterday,
    isTomorrow,
    badgeText,
    dateText: dateWithoutWeekday,
    fullLabel
  };
};
