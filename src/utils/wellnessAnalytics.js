import { getLocalDateString } from './formatters.js';

/**
 * SehatKu Analytics & Coaching Engine
 * Pure, deterministic functions for Vitality Score, Streaks, 7-Day Series,
 * Cross-Metric Insights, REM Sleep Cycle Bedtimes, and Medical Consultation Summary.
 */

const SHORT_DAY_LABELS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

export const getPastDateStrings = (days = 7, baseDate = new Date()) => {
  const result = [];
  const anchor = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(anchor);
    d.setDate(anchor.getDate() - i);
    result.push({
      dateStr: getLocalDateString(d),
      dayLabel: SHORT_DAY_LABELS[d.getDay()],
      dayNum: d.getDate(),
      isToday: i === 0
    });
  }
  return result;
};

/**
 * Daily Vitality Score (0–100)
 * Adapts weights seamlessly whether user has active medications or not.
 */
export const calculateVitalityScore = ({
  waterMl = 0,
  waterTarget = 2000,
  sleepLog = null,
  sleepTargetHours = 7.5,
  moodLog = null,
  habitCompleted = 0,
  habitTotal = 0,
  doseTaken = 0,
  doseTotal = 0
} = {}) => {
  const safeTarget = Math.max(500, Number(waterTarget) || 2000);
  const waterRatio = Math.min(1, Math.max(0, (Number(waterMl) || 0) / safeTarget));

  let sleepRatio = 0;
  if (sleepLog && Number(sleepLog.durationHours) > 0) {
    const dur = Number(sleepLog.durationHours);
    const target = Number(sleepTargetHours) || 7.5;
    if (dur >= target - 0.5 && dur <= 9.5) {
      sleepRatio = 1;
    } else if (dur < target - 0.5) {
      sleepRatio = Math.max(0.2, Math.min(1, dur / target));
    } else {
      // Oversleeping > 9.5h gets a gentle dip rather than zero
      sleepRatio = Math.max(0.65, 1 - (dur - 9.5) * 0.1);
    }
    if (sleepLog.quality === 'nyenyak') sleepRatio = Math.min(1, sleepRatio + 0.08);
    if (sleepLog.quality === 'kurang') sleepRatio = Math.max(0.2, sleepRatio - 0.12);
  }

  let moodRatio = 0;
  if (moodLog && Number(moodLog.mood) > 0) {
    // Checking in itself counts strongly (at least 0.5), scaled up by mood level
    const m = Math.max(1, Math.min(5, Number(moodLog.mood)));
    moodRatio = 0.45 + ((m - 1) / 4) * 0.55;
  }

  const habitRatio = habitTotal > 0 ? Math.min(1, habitCompleted / habitTotal) : 0;
  const medRatio = doseTotal > 0 ? Math.min(1, doseTaken / doseTotal) : 0;

  // Adaptive weighting
  const weights = doseTotal > 0
    ? { water: 24, sleep: 22, mood: 16, habits: 18, meds: 20 }
    : { water: 30, sleep: 26, mood: 18, habits: 26, meds: 0 };

  const rawScore =
    waterRatio * weights.water +
    sleepRatio * weights.sleep +
    moodRatio * weights.mood +
    habitRatio * weights.habits +
    medRatio * weights.meds;

  const score = Math.round(Math.max(0, Math.min(100, rawScore)));

  let statusLabel = 'Mulai Hari Ini';
  let tone = 'neutral';
  if (score >= 82) {
    statusLabel = 'Prima';
    tone = 'excellent';
  } else if (score >= 60) {
    statusLabel = 'Seimbang';
    tone = 'good';
  } else if (score >= 30) {
    statusLabel = 'Cukup Aktif';
    tone = 'moderate';
  } else if (score > 0) {
    statusLabel = 'Baru Dimulai';
    tone = 'low';
  }

  return {
    score,
    statusLabel,
    tone,
    pillars: {
      water: Math.round(waterRatio * 100),
      sleep: Math.round(sleepRatio * 100),
      mood: Math.round(moodRatio * 100),
      habits: Math.round(habitRatio * 100),
      meds: doseTotal > 0 ? Math.round(medRatio * 100) : null
    }
  };
};

/**
 * Checks whether a given YYYY-MM-DD has meaningful wellness engagement.
 */
const isActiveWellnessDay = (dateStr, {
  waterByDate,
  waterTarget,
  sleepByDate,
  moodByDate,
  habitByDate,
  medTakenDates
}) => {
  const water = waterByDate.get(dateStr) || 0;
  if (water >= Math.min(600, waterTarget * 0.35)) return true;
  if (sleepByDate.has(dateStr)) return true;
  if (moodByDate.has(dateStr)) return true;
  if ((habitByDate.get(dateStr) || []).length > 0) return true;
  if (medTakenDates.has(dateStr)) return true;
  return false;
};

/**
 * Calculates current streak (ending today or yesterday) and best streak over 60 days.
 */
export const calculateWellnessStreak = ({
  waterIntakeLogs = [],
  waterIntakeTarget = 2000,
  sleepLogs = [],
  moodLogs = [],
  habitLogs = [],
  medications = []
} = {}, baseDate = new Date()) => {
  const waterByDate = new Map();
  (waterIntakeLogs || []).forEach((l) => {
    if (!l?.date) return;
    waterByDate.set(l.date, (waterByDate.get(l.date) || 0) + (Number(l.amount) || 0));
  });

  const sleepByDate = new Map();
  (sleepLogs || []).forEach((l) => {
    if (l?.date) sleepByDate.set(l.date, l);
  });

  const moodByDate = new Map();
  (moodLogs || []).forEach((l) => {
    if (l?.date) moodByDate.set(l.date, l);
  });

  const habitByDate = new Map();
  (habitLogs || []).forEach((l) => {
    if (l?.date && Array.isArray(l.completedIds)) {
      habitByDate.set(l.date, l.completedIds);
    }
  });

  const medTakenDates = new Set();
  (medications || []).forEach((m) => {
    (m?.doseLogs || []).forEach((dl) => {
      if (dl?.date && dl.status === 'taken') medTakenDates.add(dl.date);
    });
  });

  const lookup = {
    waterByDate,
    waterTarget: Number(waterIntakeTarget) || 2000,
    sleepByDate,
    moodByDate,
    habitByDate,
    medTakenDates
  };

  const days60 = getPastDateStrings(60, baseDate);
  const activeFlags = days60.map((d) => isActiveWellnessDay(d.dateStr, lookup));

  // Best streak
  let best = 0;
  let running = 0;
  for (let i = 0; i < activeFlags.length; i++) {
    if (activeFlags[i]) {
      running++;
      if (running > best) best = running;
    } else {
      running = 0;
    }
  }

  // Current streak: start from today; if today has no activity yet, allow streak continuing from yesterday
  let current = 0;
  let idx = activeFlags.length - 1;
  if (!activeFlags[idx] && idx > 0 && activeFlags[idx - 1]) {
    idx = idx - 1;
  }
  while (idx >= 0 && activeFlags[idx]) {
    current++;
    idx--;
  }

  return {
    current,
    best: Math.max(best, current),
    checkedInToday: Boolean(activeFlags[activeFlags.length - 1])
  };
};

/**
 * Builds structured 7-day metrics for SVG charts and trend summaries.
 */
export const build7DayMetrics = ({
  waterIntakeLogs = [],
  waterIntakeTarget = 2000,
  sleepLogs = [],
  sleepTargetHours = 7.5,
  moodLogs = [],
  dailyHabits = [],
  habitLogs = [],
  medications = []
} = {}, baseDate = new Date()) => {
  const days = getPastDateStrings(7, baseDate);
  const safeTarget = Math.max(500, Number(waterIntakeTarget) || 2000);
  const totalHabits = (dailyHabits || []).length;

  const series = days.map(({ dateStr, dayLabel, dayNum, isToday }) => {
    const waterMl = (waterIntakeLogs || [])
      .filter((l) => l.date === dateStr)
      .reduce((sum, l) => sum + (Number(l.amount) || 0), 0);
    const waterPct = Math.min(100, Math.round((waterMl / safeTarget) * 100));

    const sleepLog = (sleepLogs || []).find((l) => l.date === dateStr) || null;
    const sleepHours = sleepLog ? Number(sleepLog.durationHours) || 0 : 0;

    const moodLog = (moodLogs || []).find((l) => l.date === dateStr) || null;
    const moodVal = moodLog ? Number(moodLog.mood) || 0 : 0;

    const validHabitIds = new Set((dailyHabits || []).map((h) => h.id));
    const hLog = (habitLogs || []).find((l) => l.date === dateStr);
    const habitCompleted = Array.isArray(hLog?.completedIds)
      ? hLog.completedIds.filter((id) => validHabitIds.has(id)).length
      : 0;
    const habitPct = totalHabits > 0 ? Math.min(100, Math.round((habitCompleted / totalHabits) * 100)) : 0;

    // Approximate meds for that day
    let doseTaken = 0;
    let doseTotal = 0;
    (medications || []).forEach((m) => {
      if (!m || m.status !== 'active') return;
      if (m.startDate && m.startDate > dateStr) return;
      if (m.endDate && m.endDate < dateStr) return;
      const times = Array.isArray(m.scheduleTimes) ? m.scheduleTimes : [];
      doseTotal += times.length;
      times.forEach((t) => {
        const hit = (m.doseLogs || []).find((dl) => dl.date === dateStr && dl.time === t && dl.status === 'taken');
        if (hit) doseTaken++;
      });
    });

    const vitality = calculateVitalityScore({
      waterMl,
      waterTarget: safeTarget,
      sleepLog,
      sleepTargetHours,
      moodLog,
      habitCompleted,
      habitTotal: totalHabits,
      doseTaken,
      doseTotal
    });

    return {
      dateStr,
      dayLabel,
      dayNum,
      isToday,
      waterMl,
      waterPct,
      sleepHours,
      sleepQuality: sleepLog?.quality || null,
      moodVal,
      habitCompleted,
      habitTotal: totalHabits,
      habitPct,
      vitalityScore: vitality.score
    };
  });

  const avgWater = Math.round(series.reduce((s, d) => s + d.waterMl, 0) / series.length);
  const sleepLoggedDays = series.filter((d) => d.sleepHours > 0);
  const avgSleep = sleepLoggedDays.length > 0
    ? Math.round((sleepLoggedDays.reduce((s, d) => s + d.sleepHours, 0) / sleepLoggedDays.length) * 10) / 10
    : 0;
  const moodLoggedDays = series.filter((d) => d.moodVal > 0);
  const avgMood = moodLoggedDays.length > 0
    ? Math.round((moodLoggedDays.reduce((s, d) => s + d.moodVal, 0) / moodLoggedDays.length) * 10) / 10
    : 0;
  const avgVitality = Math.round(series.reduce((s, d) => s + d.vitalityScore, 0) / series.length);

  return {
    series,
    averages: {
      waterMl: avgWater,
      sleepHours: avgSleep,
      moodVal: avgMood,
      vitalityScore: avgVitality
    }
  };
};

/**
 * Generates contextual, empathetic Indonesian coaching insights and cross-metric correlations.
 */
export const generateSmartInsights = ({
  todayWaterIntake = 0,
  waterIntakeTarget = 2000,
  todaySleepLog = null,
  todayMood = null,
  todayDoseSchedule = [],
  activeMedications = [],
  upcomingVisit = null,
  sleepLogs = [],
  moodLogs = [],
  waterIntakeLogs = [],
  streak = { current: 0 },
  now = new Date()
} = {}) => {
  const insights = [];
  const hour = now.getHours();
  const safeTarget = Math.max(500, Number(waterIntakeTarget) || 2000);
  const waterPct = Math.round((todayWaterIntake / safeTarget) * 100);

  // 1. Urgent medication reminder
  const nowMinutes = hour * 60 + now.getMinutes();
  const overdueDose = (todayDoseSchedule || []).find((d) => {
    if (d.status !== 'pending') return false;
    const [h, m] = String(d.time || '00:00').split(':').map(Number);
    return (h || 0) * 60 + (m || 0) <= nowMinutes;
  });
  if (overdueDose) {
    insights.push({
      id: 'overdue-dose',
      category: 'medical',
      tone: 'alert',
      title: `Waktunya minum ${overdueDose.medName}`,
      body: `Jadwal pukul ${overdueDose.time}${overdueDose.instructions ? ` (${overdueDose.instructions})` : ''}. Tandai segera setelah diminum.`
    });
  }

  // 2. Low stock medication alert
  const lowStockMed = (activeMedications || []).find(
    (m) => m.stockRemaining !== null && m.stockRemaining !== undefined && Number(m.stockRemaining) <= 5
  );
  if (lowStockMed) {
    insights.push({
      id: 'low-stock',
      category: 'medical',
      tone: 'warning',
      title: `Stok ${lowStockMed.name} menipis (${lowStockMed.stockRemaining} tersisa)`,
      body: 'Siapkan isi ulang lebih awal agar jadwal minum obatmu tidak terputus.'
    });
  }

  // 3. Time-aware hydration pacing (matches device clock: siang / sore / malam)
  if (hour >= 13 && waterPct < 40) {
    const timeLabel = hour >= 18 ? 'malam' : hour >= 15 ? 'sore' : 'siang';
    insights.push({
      id: 'hydration-pace',
      category: 'water',
      tone: 'info',
      title: `Hidrasi masih ${waterPct}% padahal sudah ${timeLabel}`,
      body: 'Dehidrasi ringan bisa menurunkan fokus kuliah hingga 20%. Minum 1 gelas besar (+350 ml) sekarang.'
    });
  } else if (waterPct >= 100) {
    insights.push({
      id: 'hydration-goal',
      category: 'water',
      tone: 'success',
      title: 'Target cairan harian tercapai!',
      body: `Sudah ${todayWaterIntake.toLocaleString('id-ID')} ml hari ini. Pertahankan ritme minummu tetap merata.`
    });
  }

  // 4. Sleep recovery insight
  if (todaySleepLog && Number(todaySleepLog.durationHours) < 6) {
    insights.push({
      id: 'sleep-debt',
      category: 'sleep',
      tone: 'warning',
      title: `Tidur semalam baru ${todaySleepLog.durationHours} jam`,
      body: 'Hindari kafein setelah pukul 15:00 dan jadwalkan tidur lebih awal malam ini atau coba 2 menit Jeda Napas.'
    });
  }

  // 5. Cross-metric correlation: Sleep vs Mood (needs >= 3 overlapping days)
  const moodByDate = new Map((moodLogs || []).map((m) => [m.date, Number(m.mood) || 0]));
  const goodSleepMoods = [];
  const shortSleepMoods = [];
  (sleepLogs || []).forEach((s) => {
    const mv = moodByDate.get(s.date);
    if (!mv) return;
    if (Number(s.durationHours) >= 7) goodSleepMoods.push(mv);
    else if (Number(s.durationHours) > 0 && Number(s.durationHours) < 6.5) shortSleepMoods.push(mv);
  });
  if (goodSleepMoods.length >= 2 && shortSleepMoods.length >= 1) {
    const avgGood = (goodSleepMoods.reduce((a, b) => a + b, 0) / goodSleepMoods.length).toFixed(1);
    const avgShort = (shortSleepMoods.reduce((a, b) => a + b, 0) / shortSleepMoods.length).toFixed(1);
    if (Number(avgGood) > Number(avgShort)) {
      insights.push({
        id: 'corr-sleep-mood',
        category: 'insight',
        tone: 'info',
        title: 'Tidur cukup mendongkrak mood-mu',
        body: `Rata-rata mood saat tidur ≥ 7 jam adalah ${avgGood}/5, dibanding ${avgShort}/5 saat kurang tidur.`
      });
    }
  }

  // 6. Cross-metric correlation: Water vs Mood
  const waterByDate = new Map();
  (waterIntakeLogs || []).forEach((w) => {
    if (!w?.date) return;
    waterByDate.set(w.date, (waterByDate.get(w.date) || 0) + (Number(w.amount) || 0));
  });
  const hydratedMoods = [];
  const dryMoods = [];
  moodByDate.forEach((mv, dateStr) => {
    if (!mv) return;
    const totalW = waterByDate.get(dateStr) || 0;
    if (totalW >= safeTarget * 0.8) hydratedMoods.push(mv);
    else if (totalW > 0 && totalW < safeTarget * 0.5) dryMoods.push(mv);
  });
  if (hydratedMoods.length >= 2 && dryMoods.length >= 1) {
    const avgHyd = (hydratedMoods.reduce((a, b) => a + b, 0) / hydratedMoods.length).toFixed(1);
    const avgDry = (dryMoods.reduce((a, b) => a + b, 0) / dryMoods.length).toFixed(1);
    if (Number(avgHyd) > Number(avgDry)) {
      insights.push({
        id: 'corr-water-mood',
        category: 'water',
        tone: 'success',
        title: 'Hidrasi optimal selaras dengan mood positif',
        body: `Saat cairan ≥ 80% target, skor mood rata-ratamu ${avgHyd}/5 (vs ${avgDry}/5 saat kurang minum).`
      });
    }
  }

  // 7. Upcoming doctor visit countdown
  if (upcomingVisit?.nextVisitDate) {
    const todayStr = getLocalDateString(now);
    const [ty, tm, td] = todayStr.split('-').map(Number);
    const [ny, nm, nd] = String(upcomingVisit.nextVisitDate).split('T')[0].split('-').map(Number);
    const diffDays = Math.round((new Date(ny, nm - 1, nd) - new Date(ty, tm - 1, td)) / 86400000);
    if (diffDays >= 0 && diffDays <= 7) {
      insights.push({
        id: 'upcoming-control',
        category: 'medical',
        tone: 'info',
        title: diffDays === 0 ? 'Jadwal kontrol dokter hari ini' : `Kontrol dokter ${diffDays} hari lagi`,
        body: `${upcomingVisit.doctorName || upcomingVisit.facilityName || 'Fasilitas kesehatan'}. Siapkan ringkasan gejala di tab Tren.`
      });
    }
  }

  // 8. Streak encouragement / starter nudge
  if (insights.length === 0) {
    if (streak?.current >= 3) {
      insights.push({
        id: 'streak-praise',
        category: 'habit',
        tone: 'success',
        title: `Konsistensi luar biasa — ${streak.current} hari beruntun!`,
        body: 'Kebiasaan sehat kecil yang rutin jauh lebih berdampak daripada perubahan drastis sesaat.'
      });
    } else if (!todayMood && todayWaterIntake === 0) {
      insights.push({
        id: 'gentle-start',
        category: 'water',
        tone: 'info',
        title: 'Mulai dengan 1 langkah kecil hari ini',
        body: 'Tap +200 ml setelah minum air atau pilih emoji mood-mu — cukup 2 detik untuk menjaga ritme sehatmu.'
      });
    } else {
      insights.push({
        id: 'steady-pace',
        category: 'habit',
        tone: 'success',
        title: 'Ritme sehatmu berjalan baik hari ini',
        body: 'Lanjutkan hidrasi berkala dan luangkan 2 menit Jeda Napas saat mulai penat menatap layar.'
      });
    }
  }

  return insights;
};

/**
 * Science-backed REM 90-minute Sleep Cycle Bedtime Calculator
 * Assumes ~15 minutes sleep onset latency.
 */
export const calculateRemBedtimes = (wakeTimeHHMM = '06:30') => {
  const [wh, wm] = String(wakeTimeHHMM || '06:30').split(':').map(Number);
  const safeH = Number.isFinite(wh) ? wh : 6;
  const safeM = Number.isFinite(wm) ? wm : 30;
  const wakeTotalMins = (safeH * 60 + safeM) % 1440;
  const onsetMins = 15;

  const plans = [
    { cycles: 6, hours: 9, tag: 'Pemulihan Penuh', recommended: false },
    { cycles: 5, hours: 7.5, tag: 'Optimal Mahasiswa', recommended: true },
    { cycles: 4, hours: 6, tag: 'Minimal Aman', recommended: false }
  ];

  return plans.map((p) => {
    const sleepDurationMins = p.cycles * 90 + onsetMins;
    let bedMins = (wakeTotalMins - sleepDurationMins) % 1440;
    if (bedMins < 0) bedMins += 1440;
    const bh = Math.floor(bedMins / 60);
    const bm = bedMins % 60;
    return {
      ...p,
      bedtime: `${String(bh).padStart(2, '0')}:${String(bm).padStart(2, '0')}`
    };
  });
};

/**
 * Calculates recommended daily water intake from weight (kg) -> 33 ml/kg clamped 1500-4000ml.
 */
export const recommendWaterTargetFromWeight = (weightKg) => {
  const w = Number(weightKg);
  if (!w || w < 25 || w > 220) return 2000;
  const raw = Math.round((w * 33) / 100) * 100;
  return Math.max(1500, Math.min(4000, raw));
};

/**
 * Formats a concise 14-day medical & wellness summary ready to copy for clinic/doctor consultations.
 */
export const buildMedicalWellnessSummary = ({
  profileName = 'Pengguna SehatKu',
  activeMedications = [],
  symptomLogs = [],
  sleepLogs = [],
  latestBmi = null,
  averages = {}
} = {}) => {
  const todayStr = getLocalDateString();
  const lines = [
    `RINGKASAN KESEHATAN SEHATKU (${todayStr})`,
    `Nama: ${profileName || 'Mahasiswa'}`,
    ''
  ];

  if (latestBmi) {
    lines.push(`• Tubuh & BMI: ${latestBmi.weight} kg / ${latestBmi.height} cm (BMI ${latestBmi.bmi} — ${latestBmi.category})`);
  }
  if (averages.sleepHours > 0) {
    lines.push(`• Rata-rata Tidur (7 hari): ${averages.sleepHours} jam/malam`);
  }
  if (averages.waterMl > 0) {
    lines.push(`• Rata-rata Cairan (7 hari): ${averages.waterMl} ml/hari`);
  }

  lines.push('');
  lines.push(`Obat Aktif (${activeMedications.length}):`);
  if (activeMedications.length === 0) {
    lines.push('- Tidak ada obat rutin aktif');
  } else {
    activeMedications.forEach((m) => {
      lines.push(`- ${m.name}${m.dosage ? ` ${m.dosage}` : ''} (${(m.scheduleTimes || []).join(', ')})${m.instructions ? ` — ${m.instructions}` : ''}`);
    });
  }

  const recentSymptoms = (symptomLogs || []).slice(0, 7);
  lines.push('');
  lines.push(`Catatan Gejala Terakhir (${recentSymptoms.length}):`);
  if (recentSymptoms.length === 0) {
    lines.push('- Tidak ada keluhan gejala tercatat');
  } else {
    recentSymptoms.forEach((s) => {
      const sevLabel = s.severity === 3 ? 'Berat' : s.severity === 2 ? 'Sedang' : 'Ringan';
      lines.push(`- [${s.date}] ${(s.symptoms || []).join(', ')} (${sevLabel})${s.notes ? ` — ${s.notes}` : ''}`);
    });
  }

  return lines.join('\n');
};
