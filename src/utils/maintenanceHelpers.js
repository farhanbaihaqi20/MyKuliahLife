import { getLocalDateString } from './formatters.js';

export const MAINTENANCE_CATEGORIES = {
  fluid: { id: 'fluid', label: 'Oli & Cairan', color: '#F59E0B' },
  drivetrain: { id: 'drivetrain', label: 'Penggerak', color: '#1665D8' },
  engine: { id: 'engine', label: 'Mesin & Pengapian', color: '#8B5CF6' },
  safety: { id: 'safety', label: 'Rem & Kaki-Kaki', color: '#EF4444' },
  other: { id: 'other', label: 'Lainnya', color: '#64748B' }
};

export const OIL_BRAND_PRESETS = [
  'AHM MPX2',
  'AHM SPX2',
  'Yamalube Matic',
  'Shell Advance AX7',
  'Motul Scooter LE',
  'Federal Matic',
  'Castrol Power1',
  'Enduro Matic'
];

export const WORKSHOP_PRESETS = [
  'AHASS Resmi',
  'Bengkel Resmi Yamaha',
  'Planet Ban',
  'Shop & Bike',
  'Bengkel Langganan'
];

export const DEFAULT_MAINTENANCE_PRESETS = [
  {
    componentKey: 'oil_engine',
    label: 'Oli Mesin',
    category: 'fluid',
    intervalKm: 2000,
    intervalMonths: 2,
    estimatedCost: 55000,
    motorTypes: ['Matic', 'Bebek', 'Sport'],
    tip: 'Standar bengkel resmi: ganti tiap 2.000 km atau 2 bulan agar mesin tetap halus, dingin, dan irit BBM.'
  },
  {
    componentKey: 'oil_gear',
    label: 'Oli Gardan',
    category: 'fluid',
    intervalKm: 4000,
    intervalMonths: 4,
    estimatedCost: 20000,
    motorTypes: ['Matic'],
    tip: 'Khusus motor matic: idealnya ganti setiap 2x ganti oli mesin (±4.000 km / 4 bulan) agar transmisi belakang tidak berisik.'
  },
  {
    componentKey: 'cvt_service',
    label: 'Servis CVT & V-Belt',
    category: 'drivetrain',
    intervalKm: 8000,
    intervalMonths: 6,
    estimatedCost: 85000,
    motorTypes: ['Matic'],
    tip: 'Bersihkan ruang CVT tiap 8.000 km agar tarikan awal tidak gredek; ganti V-Belt umumnya setiap 24.000 km.'
  },
  {
    componentKey: 'chain_sprocket',
    label: 'Rantai & Gir',
    category: 'drivetrain',
    intervalKm: 4000,
    intervalMonths: 3,
    estimatedCost: 35000,
    motorTypes: ['Bebek', 'Sport'],
    tip: 'Setel kekencangan & lumasi rantai secara rutin, serta cek keausan gir agar perpindahan tenaga tetap aman.'
  },
  {
    componentKey: 'tune_up',
    label: 'Servis Rutin / Injeksi',
    category: 'engine',
    intervalKm: 6000,
    intervalMonths: 6,
    estimatedCost: 95000,
    motorTypes: ['Matic', 'Bebek', 'Sport'],
    tip: 'Pembersihan throttle body/injektor & pengecekan menyeluruh untuk menjaga efisiensi bensin harian.'
  },
  {
    componentKey: 'brake_pad',
    label: 'Kampas Rem',
    category: 'safety',
    intervalKm: 10000,
    intervalMonths: 8,
    estimatedCost: 65000,
    motorTypes: ['Matic', 'Bebek', 'Sport'],
    tip: 'Periksa ketebalan kampas rem depan & belakang berkala demi keselamatan, terutama saat musim hujan.'
  },
  {
    componentKey: 'spark_plug',
    label: 'Busi',
    category: 'engine',
    intervalKm: 8000,
    intervalMonths: 8,
    estimatedCost: 30000,
    motorTypes: ['Matic', 'Bebek', 'Sport'],
    tip: 'Ganti busi berkala agar mesin mudah distarter pagi hari dan pembakaran bahan bakar tetap optimal.'
  },
  {
    componentKey: 'air_filter',
    label: 'Filter Udara',
    category: 'engine',
    intervalKm: 12000,
    intervalMonths: 12,
    estimatedCost: 55000,
    motorTypes: ['Matic', 'Bebek', 'Sport'],
    tip: 'Filter udara yang kotor membuat tarikan motor berat dan boros BBM. Ganti rutin tiap 12.000 km.'
  },
  {
    componentKey: 'tires',
    label: 'Cek & Ganti Ban',
    category: 'safety',
    intervalKm: 20000,
    intervalMonths: 18,
    estimatedCost: 280000,
    motorTypes: ['Matic', 'Bebek', 'Sport'],
    tip: 'Pantau garis keausan ban (TWI) & tekanan angin secara rutin; ganti sebelum botak agar tidak selip.'
  }
];

const parseLocalIsoDate = (isoStr) => {
  if (!isoStr || typeof isoStr !== 'string') return null;
  const parts = isoStr.slice(0, 10).split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  d.setHours(0, 0, 0, 0);
  return Number.isNaN(d.getTime()) ? null : d;
};

const addMonthsToDate = (dateObj, months) => {
  const d = new Date(dateObj.getTime());
  const origDay = d.getDate();
  const targetMonth = d.getMonth() + Number(months || 0);
  d.setDate(1);
  d.setMonth(targetMonth);
  const maxDayInMonth = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(origDay, maxDayInMonth));
  d.setHours(0, 0, 0, 0);
  return d;
};

const diffDaysBetween = (laterDate, earlierDate) => {
  const msPerDay = 1000 * 60 * 60 * 24;
  return Math.round((laterDate.getTime() - earlierDate.getTime()) / msPerDay);
};

export const formatMaintenanceDate = (isoStr) => {
  const d = parseLocalIsoDate(isoStr);
  if (!d) return '—';
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
};

/**
 * Gabungkan preset default (disesuaikan motorType) dengan jadwal tersimpan user.
 */
export const buildEffectiveSchedules = (savedSchedules = [], motorType = 'Matic') => {
  const normalizedType = ['Matic', 'Bebek', 'Sport'].includes(motorType) ? motorType : 'Matic';
  const savedMap = new Map(
    (Array.isArray(savedSchedules) ? savedSchedules : []).map((s) => [s.componentKey, s])
  );

  const result = [];
  const usedKeys = new Set();

  // 1. Default presets applicable to motorType
  for (const preset of DEFAULT_MAINTENANCE_PRESETS) {
    const saved = savedMap.get(preset.componentKey);
    const matchesMotor = preset.motorTypes.includes(normalizedType);

    if (matchesMotor) {
      usedKeys.add(preset.componentKey);
      result.push({
        id: saved?.id || null,
        componentKey: preset.componentKey,
        label: saved?.label || preset.label,
        category: saved?.category || preset.category,
        intervalKm: saved?.intervalKm !== undefined ? Number(saved.intervalKm) : preset.intervalKm,
        intervalMonths:
          saved?.intervalMonths !== undefined ? Number(saved.intervalMonths) : preset.intervalMonths,
        lastServiceKm:
          saved?.lastServiceKm !== undefined && saved?.lastServiceKm !== null
            ? Number(saved.lastServiceKm)
            : null,
        lastServiceDate: saved?.lastServiceDate || null,
        lastBrand: saved?.lastBrand || '',
        estimatedCost:
          saved?.estimatedCost !== undefined && saved?.estimatedCost > 0
            ? Number(saved.estimatedCost)
            : preset.estimatedCost,
        tip: saved?.tip || preset.tip,
        isActive: saved ? saved.isActive !== false : true,
        isCustom: false
      });
    }
  }

  // 2. Append user custom schedules
  for (const saved of Array.isArray(savedSchedules) ? savedSchedules : []) {
    if (!usedKeys.has(saved.componentKey) && saved.isCustom) {
      usedKeys.add(saved.componentKey);
      result.push({
        id: saved.id || null,
        componentKey: saved.componentKey,
        label: saved.label || 'Komponen Custom',
        category: saved.category || 'other',
        intervalKm: Number(saved.intervalKm) || 0,
        intervalMonths: Number(saved.intervalMonths) || 0,
        lastServiceKm:
          saved.lastServiceKm !== undefined && saved.lastServiceKm !== null
            ? Number(saved.lastServiceKm)
            : null,
        lastServiceDate: saved.lastServiceDate || null,
        lastBrand: saved.lastBrand || '',
        estimatedCost: Number(saved.estimatedCost) || 0,
        tip: saved.tip || 'Komponen perawatan tambahan yang diatur manual.',
        isActive: saved.isActive !== false,
        isCustom: true
      });
    }
  }

  return result;
};

/**
 * Mesin Dual-Trigger (KM atau Waktu, mana yang lebih dulu tercapai).
 */
export const evaluateScheduleStatus = (schedule, currentOdometer = 0, todayIso = null) => {
  const odo = Math.max(0, Number(currentOdometer) || 0);
  const today = parseLocalIsoDate(todayIso || getLocalDateString()) || new Date();
  today.setHours(0, 0, 0, 0);

  const hasKmBaseline =
    schedule.lastServiceKm !== null &&
    schedule.lastServiceKm !== undefined &&
    !Number.isNaN(Number(schedule.lastServiceKm));
  const lastDateObj = parseLocalIsoDate(schedule.lastServiceDate);

  const intervalKm = Math.max(0, Number(schedule.intervalKm) || 0);
  const intervalMonths = Math.max(0, Number(schedule.intervalMonths) || 0);

  // Belum pernah dicatat sama sekali
  if (!hasKmBaseline && !lastDateObj) {
    return {
      ...schedule,
      status: 'untracked',
      statusLabel: 'Belum Dicatat',
      sortPriority: 3,
      usagePct: 0,
      barPct: 0,
      kmPct: null,
      timePct: null,
      kmUsed: null,
      kmRemaining: null,
      nextServiceKm: null,
      daysUsed: null,
      daysRemaining: null,
      nextServiceDate: null,
      dominantTrigger: null,
      primaryCountdownText: 'Atur catatan servis terakhir',
      secondaryCountdownText: `Interval: ${
        intervalKm > 0 ? `${intervalKm.toLocaleString('id-ID')} km` : ''
      }${intervalKm > 0 && intervalMonths > 0 ? ' / ' : ''}${
        intervalMonths > 0 ? `${intervalMonths} bln` : ''
      }`
    };
  }

  // Hitung pemicu KM
  let kmPct = null;
  let kmUsed = null;
  let kmRemaining = null;
  let nextServiceKm = null;
  if (intervalKm > 0 && hasKmBaseline) {
    const baseKm = Number(schedule.lastServiceKm);
    nextServiceKm = baseKm + intervalKm;
    if (odo > 0) {
      kmUsed = Math.max(0, odo - baseKm);
      kmRemaining = intervalKm - kmUsed;
      kmPct = Math.round((kmUsed / intervalKm) * 100);
    } else {
      kmUsed = 0;
      kmRemaining = intervalKm;
      kmPct = 0;
    }
  }

  // Hitung pemicu Waktu
  let timePct = null;
  let daysUsed = null;
  let daysRemaining = null;
  let nextServiceDate = null;
  if (intervalMonths > 0 && lastDateObj) {
    const dueObj = addMonthsToDate(lastDateObj, intervalMonths);
    nextServiceDate = getLocalDateString(dueObj);
    const totalSpanDays = Math.max(1, diffDaysBetween(dueObj, lastDateObj));
    daysUsed = Math.max(0, diffDaysBetween(today, lastDateObj));
    daysRemaining = totalSpanDays - daysUsed;
    timePct = Math.round((daysUsed / totalSpanDays) * 100);
  }

  // Pilih pemicu dominan (Dual-Trigger: mana lebih dulu mendekati 100%)
  let usagePct = 0;
  let dominantTrigger = null;

  if (kmPct !== null && timePct !== null) {
    if (kmPct >= timePct) {
      usagePct = kmPct;
      dominantTrigger = 'km';
    } else {
      usagePct = timePct;
      dominantTrigger = 'time';
    }
  } else if (kmPct !== null) {
    usagePct = kmPct;
    dominantTrigger = 'km';
  } else if (timePct !== null) {
    usagePct = timePct;
    dominantTrigger = 'time';
  } else {
    return {
      ...schedule,
      status: 'untracked',
      statusLabel: 'Belum Dicatat',
      sortPriority: 3,
      usagePct: 0,
      barPct: 0,
      kmPct: null,
      timePct: null,
      kmUsed: null,
      kmRemaining: null,
      nextServiceKm: null,
      daysUsed: null,
      daysRemaining: null,
      nextServiceDate: null,
      dominantTrigger: null,
      primaryCountdownText: 'Atur interval servis',
      secondaryCountdownText: 'Belum ada batas interval KM/waktu'
    };
  }

  const barPct = Math.min(100, Math.max(0, usagePct));

  let status = 'safe';
  let statusLabel = 'Aman';
  let sortPriority = 2;

  if (usagePct >= 100) {
    status = 'overdue';
    statusLabel = 'Lewat Jadwal';
    sortPriority = 0;
  } else if (usagePct >= 75) {
    status = 'soon';
    statusLabel = 'Segera Servis';
    sortPriority = 1;
  }

  // Format teks countdown yang natural & mudah dipindai
  const formatKmText = () => {
    if (kmRemaining === null) return null;
    if (kmRemaining < 0) return `Lewat ${Math.abs(kmRemaining).toLocaleString('id-ID')} km`;
    if (kmRemaining === 0) return 'Tepat batas KM';
    return `Sisa ${kmRemaining.toLocaleString('id-ID')} km`;
  };

  const formatTimeText = () => {
    if (daysRemaining === null) return null;
    if (daysRemaining < 0) return `Lewat ${Math.abs(daysRemaining)} hari`;
    if (daysRemaining === 0) return 'Jatuh tempo hari ini';
    if (daysRemaining <= 45) return `Sisa ${daysRemaining} hari`;
    const monthsLeft = Math.round(daysRemaining / 30);
    return `Sisa ±${monthsLeft} bulan`;
  };

  const kmText = formatKmText();
  const timeText = formatTimeText();

  const primaryCountdownText =
    dominantTrigger === 'km'
      ? kmText || timeText || 'Terpantau'
      : timeText || kmText || 'Terpantau';

  const secondaryCountdownText =
    dominantTrigger === 'km'
      ? timeText || (nextServiceKm ? `Target ${nextServiceKm.toLocaleString('id-ID')} km` : '')
      : kmText || (nextServiceDate ? `Target ${formatMaintenanceDate(nextServiceDate)}` : '');

  return {
    ...schedule,
    status,
    statusLabel,
    sortPriority,
    usagePct,
    barPct,
    kmPct,
    timePct,
    kmUsed,
    kmRemaining,
    nextServiceKm,
    daysUsed,
    daysRemaining,
    nextServiceDate,
    dominantTrigger,
    primaryCountdownText,
    secondaryCountdownText
  };
};

/**
 * Evaluasi semua komponen aktif + hitung skor kesehatan kendaraan & ringkasan biaya.
 */
export const computeMaintenanceOverview = (
  savedSchedules = [],
  logs = [],
  fuelSettings = {},
  todayIso = null
) => {
  const motorType = fuelSettings?.motorType || 'Matic';
  const currentOdometer = Number(fuelSettings?.currentOdometer) || 0;

  const allSchedules = buildEffectiveSchedules(savedSchedules, motorType);
  const evaluatedAll = allSchedules.map((s) =>
    evaluateScheduleStatus(s, currentOdometer, todayIso)
  );

  const activeEvaluated = evaluatedAll
    .filter((s) => s.isActive !== false)
    .sort((a, b) => {
      if (a.sortPriority !== b.sortPriority) return a.sortPriority - b.sortPriority;
      return b.usagePct - a.usagePct;
    });

  const overdueItems = activeEvaluated.filter((s) => s.status === 'overdue');
  const soonItems = activeEvaluated.filter((s) => s.status === 'soon');
  const safeItems = activeEvaluated.filter((s) => s.status === 'safe');
  const untrackedItems = activeEvaluated.filter((s) => s.status === 'untracked');
  const trackedItems = activeEvaluated.filter((s) => s.status !== 'untracked');

  const alertCount = overdueItems.length + soonItems.length;

  let healthScore = null;
  let healthLabel = 'Belum Diatur';
  let healthTone = 'neutral';

  if (trackedItems.length > 0) {
    const sumHealth = trackedItems.reduce((acc, item) => {
      const itemHealth = Math.max(0, 100 - Math.min(130, item.usagePct));
      return acc + itemHealth;
    }, 0);
    const avgHealth = sumHealth / trackedItems.length;
    const overduePenalty = overdueItems.length * 14;
    healthScore = Math.max(0, Math.min(100, Math.round(avgHealth - overduePenalty)));

    if (overdueItems.length > 0 || healthScore < 45) {
      healthLabel = 'Wajib Servis';
      healthTone = 'danger';
    } else if (soonItems.length > 0 || healthScore < 75) {
      healthLabel = 'Perlu Perhatian';
      healthTone = 'warning';
    } else {
      healthLabel = 'Kondisi Prima';
      healthTone = 'safe';
    }
  }

  const sortedLogs = [...(Array.isArray(logs) ? logs : [])].sort((a, b) =>
    String(b.date || '').localeCompare(String(a.date || ''))
  );
  const totalSpent = sortedLogs.reduce((sum, l) => sum + (Number(l.totalCost) || 0), 0);
  const currentYear = todayIso ? String(todayIso).slice(0, 4) : String(new Date().getFullYear());
  const thisYearSpent = sortedLogs
    .filter((l) => String(l.date || '').startsWith(currentYear))
    .reduce((sum, l) => sum + (Number(l.totalCost) || 0), 0);

  const latestLog = sortedLogs[0] || null;
  const urgentComponent = overdueItems[0] || soonItems[0] || safeItems[0] || null;

  return {
    allSchedules: evaluatedAll,
    activeSchedules: activeEvaluated,
    overdueItems,
    soonItems,
    safeItems,
    untrackedItems,
    trackedCount: trackedItems.length,
    alertCount,
    healthScore,
    healthLabel,
    healthTone,
    totalSpent,
    thisYearSpent,
    logsCount: sortedLogs.length,
    latestLog,
    urgentComponent
  };
};
