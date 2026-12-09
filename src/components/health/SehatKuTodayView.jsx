import React, { useMemo } from 'react';
import {
  Droplets,
  Moon,
  Smile,
  Check,
  ChevronRight,
  Flame,
  Sparkles,
  Pill,
  CalendarClock,
  CheckCircle2,
  SkipForward,
  RotateCcw,
  Wind,
  Stethoscope
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { useApp } from '../../context/AppContext';
import { getLocalDateString } from '../../utils/formatters';
import { generateSmartInsights } from '../../utils/wellnessAnalytics';

const MOOD_CHIPS = [
  { value: 1, emoji: '😢', label: 'Buruk' },
  { value: 2, emoji: '😕', label: 'Lelah' },
  { value: 3, emoji: '😐', label: 'Biasa' },
  { value: 4, emoji: '😊', label: 'Baik' },
  { value: 5, emoji: '🤩', label: 'Prima' }
];

const MOOD_TAGS = ['Tugas/Kuliah', 'Kurang Tidur', 'Produktif', 'Olahraga', 'Kafein', 'Sosial', 'Me-time'];

const SLEEP_PRESETS = [
  { label: '5.5j', sub: 'Begadang', sleepTime: '01:00', wakeTime: '06:30', quality: 'kurang' },
  { label: '6.5j', sub: 'Cukup', sleepTime: '00:00', wakeTime: '06:30', quality: 'cukup' },
  { label: '7.5j', sub: 'Optimal', sleepTime: '23:00', wakeTime: '06:30', quality: 'nyenyak' },
  { label: '8.5j', sub: 'Pulas', sleepTime: '22:00', wakeTime: '06:30', quality: 'nyenyak' }
];

const getTimeGreeting = () => {
  const h = new Date().getHours();
  if (h < 11) return 'Selamat Pagi';
  if (h < 15) return 'Selamat Siang';
  if (h < 18) return 'Selamat Sore';
  return 'Selamat Malam';
};

export const SehatKuTodayView = ({
  onNavigateTab,
  onOpenWellnessModule,
  onOpenQuickLog,
  onShowToast
}) => {
  const {
    data,
    todayWaterIntake = 0,
    waterIntakeTarget = 2000,
    addWaterIntake,
    deleteWaterIntake,
    todaySleepLog,
    addSleepLog,
    todayMood,
    setTodayMood,
    dailyHabits = [],
    todayHabitIds = [],
    toggleHabitCompletion,
    todayDoseSchedule = [],
    activeMedications = [],
    upcomingVisit,
    logMedicationDose,
    todayVitality,
    wellnessStreak,
    sleepLogs = [],
    moodLogs = [],
    waterIntakeLogs = []
  } = useApp();

  const todayStr = useMemo(() => getLocalDateString(), []);
  const firstName = data.profile?.fullName ? data.profile.fullName.split(' ')[0] : 'Teman';

  const waterPct = Math.min(100, Math.round((todayWaterIntake / (waterIntakeTarget || 2000)) * 100));
  const completedHabitsCount = todayHabitIds.filter((id) => dailyHabits.some((h) => h.id === id)).length;

  const smartInsights = useMemo(
    () =>
      generateSmartInsights({
        todayWaterIntake,
        waterIntakeTarget,
        todaySleepLog,
        todayMood,
        todayDoseSchedule,
        activeMedications,
        upcomingVisit,
        sleepLogs,
        moodLogs,
        waterIntakeLogs,
        streak: wellnessStreak
      }),
    [
      todayWaterIntake,
      waterIntakeTarget,
      todaySleepLog,
      todayMood,
      todayDoseSchedule,
      activeMedications,
      upcomingVisit,
      sleepLogs,
      moodLogs,
      waterIntakeLogs,
      wellnessStreak
    ]
  );

  const primaryInsight = smartInsights[0] || null;
  const nextPendingDose = useMemo(
    () => todayDoseSchedule.find((d) => d.status === 'pending') || null,
    [todayDoseSchedule]
  );

  // 1-Tap Water Handler with Undo Toast
  const handleQuickWater = (amount) => {
    const entry = addWaterIntake(amount);
    const willHitGoal = todayWaterIntake < waterIntakeTarget && todayWaterIntake + amount >= waterIntakeTarget;
    if (willHitGoal) {
      try {
        confetti({ particleCount: 45, spread: 58, origin: { y: 0.72 } });
      } catch {
        // ignore confetti error
      }
    }
    onShowToast?.({
      message: willHitGoal
        ? `Target cairan ${waterIntakeTarget} ml tercapai hari ini!`
        : `+${amount} ml air dicatat`,
      undoLabel: 'Urungkan',
      onUndo: () => deleteWaterIntake(entry.id)
    });
  };

  // 1-Tap Mood Handler
  const handleQuickMood = (moodVal) => {
    setTodayMood({
      mood: moodVal,
      notes: todayMood?.notes || '',
      tags: todayMood?.tags || [],
      energy: todayMood?.energy ?? null
    });
    const info = MOOD_CHIPS.find((m) => m.value === moodVal);
    onShowToast?.({
      message: `Mood hari ini: ${info?.emoji || ''} ${info?.label || ''}`
    });
  };

  // 1-Tap Mood Tag Toggle
  const handleToggleMoodTag = (tag) => {
    const currentTags = Array.isArray(todayMood?.tags) ? todayMood.tags : [];
    const nextTags = currentTags.includes(tag)
      ? currentTags.filter((t) => t !== tag)
      : [...currentTags, tag];
    setTodayMood({
      mood: todayMood?.mood || 4,
      notes: todayMood?.notes || '',
      tags: nextTags,
      energy: todayMood?.energy ?? null
    });
  };

  // 1-Tap Sleep Preset Handler
  const handleQuickSleep = (preset) => {
    addSleepLog({
      sleepTime: preset.sleepTime,
      wakeTime: preset.wakeTime,
      quality: preset.quality,
      notes: ''
    });
    onShowToast?.({
      message: `Tidur ${preset.label} (${preset.sleepTime}–${preset.wakeTime}) tersimpan`
    });
  };

  // 1-Tap Habit Toggle
  const handleHabitToggle = (habit) => {
    const nowDone = toggleHabitCompletion(habit.id);
    if (nowDone && completedHabitsCount + 1 === dailyHabits.length && dailyHabits.length > 0) {
      try {
        confetti({ particleCount: 55, spread: 64, origin: { y: 0.7 } });
      } catch {
        // ignore
      }
      onShowToast?.({ message: 'Semua kebiasaan sehat hari ini tuntas!' });
    }
  };

  // 1-Tap Dose Handler with Undo
  const handleDoseAction = (dose, status) => {
    const prevStatus = dose.status || 'pending';
    logMedicationDose(dose.medId, { date: todayStr, time: dose.time, status });
    onShowToast?.({
      message:
        status === 'taken'
          ? `${dose.medName} (${dose.time}) ditandai diminum`
          : `${dose.medName} (${dose.time}) dilewati`,
      undoLabel: 'Urungkan',
      onUndo: () => logMedicationDose(dose.medId, { date: todayStr, time: dose.time, status: prevStatus })
    });
  };

  const ringRadius = 52;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const scoreOffset = ringCircumference * (1 - (todayVitality?.score || 0) / 100);

  return (
    <div className="sk-today-stack animate-fade-in">
      {/* 1. EDITORIAL VITALITY HERO CARD */}
      <section className="sk-hero">
        <div>
          <div className="sk-hero-eyebrow">
            <Sparkles size={13} />
            <span>Ringkasan Vitalitas Harian</span>
            {wellnessStreak?.current > 0 && (
              <span className="sk-streak-pill" style={{ padding: '2px 9px', fontSize: 11 }}>
                <Flame size={12} />
                {wellnessStreak.current} hari
              </span>
            )}
          </div>

          <h2 className="sk-hero-greeting">
            {getTimeGreeting()}, {firstName}
          </h2>

          <p className="sk-hero-coach">
            {primaryInsight ? (
              <>
                <strong>{primaryInsight.title}.</strong> {primaryInsight.body}
              </>
            ) : (
              'Jaga hidrasi, pola tidur, dan kebiasaan sehat kecil setiap hari agar kuliah tetap fokus.'
            )}
          </p>

          <div className="sk-pillar-bars">
            <div className="sk-pillar-chip">
              <div className="sk-pillar-top">
                <span>Hidrasi</span>
                <span className="sk-num">{todayVitality?.pillars?.water ?? 0}%</span>
              </div>
              <div className="sk-pillar-track">
                <div className="sk-pillar-fill water" style={{ width: `${todayVitality?.pillars?.water ?? 0}%` }} />
              </div>
            </div>

            <div className="sk-pillar-chip">
              <div className="sk-pillar-top">
                <span>Tidur</span>
                <span className="sk-num">{todayVitality?.pillars?.sleep ?? 0}%</span>
              </div>
              <div className="sk-pillar-track">
                <div className="sk-pillar-fill sleep" style={{ width: `${todayVitality?.pillars?.sleep ?? 0}%` }} />
              </div>
            </div>

            <div className="sk-pillar-chip">
              <div className="sk-pillar-top">
                <span>Mood</span>
                <span className="sk-num">{todayVitality?.pillars?.mood ?? 0}%</span>
              </div>
              <div className="sk-pillar-track">
                <div className="sk-pillar-fill mood" style={{ width: `${todayVitality?.pillars?.mood ?? 0}%` }} />
              </div>
            </div>

            <div className="sk-pillar-chip">
              <div className="sk-pillar-top">
                <span>Kebiasaan</span>
                <span className="sk-num">{todayVitality?.pillars?.habits ?? 0}%</span>
              </div>
              <div className="sk-pillar-track">
                <div className="sk-pillar-fill habit" style={{ width: `${todayVitality?.pillars?.habits ?? 0}%` }} />
              </div>
            </div>

            {todayVitality?.pillars?.meds !== null && todayVitality?.pillars?.meds !== undefined && (
              <div className="sk-pillar-chip">
                <div className="sk-pillar-top">
                  <span>Obat</span>
                  <span className="sk-num">{todayVitality.pillars.meds}%</span>
                </div>
                <div className="sk-pillar-track">
                  <div className="sk-pillar-fill med" style={{ width: `${todayVitality.pillars.meds}%` }} />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Vitality Ring */}
        <div className="sk-vital-ring-wrap" aria-label={`Skor Vitalitas ${todayVitality?.score || 0} dari 100`}>
          <svg className="sk-vital-ring" viewBox="0 0 126 126">
            <circle className="sk-vital-track" cx="63" cy="63" r={ringRadius} />
            <circle
              className="sk-vital-fill"
              cx="63"
              cy="63"
              r={ringRadius}
              strokeDasharray={ringCircumference}
              strokeDashoffset={scoreOffset}
            />
          </svg>
          <div className="sk-vital-center">
            <span className="sk-vital-score sk-num">{todayVitality?.score ?? 0}</span>
            <span className="sk-vital-label">{todayVitality?.statusLabel || 'Mulai'}</span>
          </div>
        </div>
      </section>

      {/* 2. CONDITIONAL CLINICAL STRIP (Hanya muncul bila ada dosis obat / kontrol dekat) */}
      {(nextPendingDose || upcomingVisit) && (
        <section className="sk-clinical-strip">
          {nextPendingDose ? (
            <>
              <div className="sk-clinical-strip-left">
                <div className="sk-cat-icon med">
                  <Pill size={18} />
                </div>
                <div>
                  <div className="sk-clinical-strip-title">
                    Jadwal Obat Berikutnya · {nextPendingDose.time}
                  </div>
                  <div className="sk-clinical-strip-sub">
                    {nextPendingDose.medName}
                    {nextPendingDose.dosage ? ` (${nextPendingDose.dosage})` : ''}
                    {nextPendingDose.instructions ? ` · ${nextPendingDose.instructions}` : ''}
                  </div>
                </div>
              </div>
              <div className="sk-clinical-strip-actions">
                <button
                  type="button"
                  className="sk-btn-primary"
                  style={{ padding: '8px 13px', fontSize: 12.5 }}
                  onClick={() => handleDoseAction(nextPendingDose, 'taken')}
                >
                  <CheckCircle2 size={15} />
                  <span>Sudah Minum</span>
                </button>
                <button
                  type="button"
                  className="sk-btn-secondary"
                  style={{ padding: '8px 10px' }}
                  onClick={() => handleDoseAction(nextPendingDose, 'skipped')}
                  title="Lewati dosis ini"
                >
                  <SkipForward size={14} />
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="sk-clinical-strip-left">
                <div className="sk-cat-icon med">
                  <CalendarClock size={18} />
                </div>
                <div>
                  <div className="sk-clinical-strip-title">Jadwal Kontrol Dokter Mendatang</div>
                  <div className="sk-clinical-strip-sub">
                    {new Date(upcomingVisit.nextVisitDate).toLocaleDateString('id-ID', {
                      weekday: 'long',
                      day: 'numeric',
                      month: 'long'
                    })}
                    {upcomingVisit.doctorName ? ` · ${upcomingVisit.doctorName}` : ''}
                    {upcomingVisit.facilityName ? ` · ${upcomingVisit.facilityName}` : ''}
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="sk-btn-secondary"
                onClick={() => onNavigateTab('medical')}
              >
                Lihat Medis <ChevronRight size={14} />
              </button>
            </>
          )}
        </section>
      )}

      {/* 3. INLINE 1-TAP BENTO GRID (Zero Navigation Friction) */}
      <div className="sk-bento-grid">
        {/* Card A: Hidrasi 1-Tap */}
        <article className="sk-card">
          <div className="sk-card-header">
            <div className="sk-card-title-group">
              <div className="sk-cat-icon water">
                <Droplets size={18} />
              </div>
              <div>
                <h3 className="sk-card-title">Hidrasi Hari Ini</h3>
                <span className="sk-card-sub">
                  {waterPct >= 100 ? 'Target tercapai!' : `Kurang ${Math.max(0, waterIntakeTarget - todayWaterIntake)} ml lagi`}
                </span>
              </div>
            </div>
            <button
              type="button"
              className="sk-link-btn"
              onClick={() => onOpenWellnessModule('water')}
            >
              Detail <ChevronRight size={14} />
            </button>
          </div>

          <div className="sk-metric-big">
            <span className="sk-num">{todayWaterIntake.toLocaleString('id-ID')}</span>
            <span className="sk-metric-unit">/ {waterIntakeTarget.toLocaleString('id-ID')} ml ({waterPct}%)</span>
          </div>

          <div className="sk-water-bar" role="progressbar" aria-valuenow={waterPct} aria-valuemin={0} aria-valuemax={100}>
            <div className="sk-water-bar-fill" style={{ width: `${waterPct}%` }} />
          </div>

          <div className="sk-quick-btn-row">
            <button type="button" className="sk-tap-btn" onClick={() => handleQuickWater(200)}>
              <span>+200 ml</span>
              <span className="sub">Gelas</span>
            </button>
            <button type="button" className="sk-tap-btn" onClick={() => handleQuickWater(350)}>
              <span>+350 ml</span>
              <span className="sub">Mug / Botol</span>
            </button>
            <button type="button" className="sk-tap-btn" onClick={() => handleQuickWater(600)}>
              <span>+600 ml</span>
              <span className="sub">Tumbler</span>
            </button>
          </div>
        </article>

        {/* Card B: Mood & Pemicu 1-Tap */}
        <article className="sk-card">
          <div className="sk-card-header">
            <div className="sk-card-title-group">
              <div className="sk-cat-icon mood">
                <Smile size={18} />
              </div>
              <div>
                <h3 className="sk-card-title">Mood & Energi</h3>
                <span className="sk-card-sub">
                  {todayMood ? 'Tap untuk ubah atau tambah konteks' : 'Bagaimana perasaanmu hari ini?'}
                </span>
              </div>
            </div>
            <button
              type="button"
              className="sk-link-btn"
              onClick={() => onOpenWellnessModule('mood')}
            >
              Jurnal <ChevronRight size={14} />
            </button>
          </div>

          <div className="sk-mood-row">
            {MOOD_CHIPS.map((m) => (
              <button
                key={m.value}
                type="button"
                className={`sk-mood-btn ${Number(todayMood?.mood) === m.value ? 'active' : ''}`}
                onClick={() => handleQuickMood(m.value)}
                aria-pressed={Number(todayMood?.mood) === m.value}
              >
                <span className="emoji">{m.emoji}</span>
                <span className="lbl">{m.label}</span>
              </button>
            ))}
          </div>

          <div className="sk-tag-wrap">
            {MOOD_TAGS.slice(0, 5).map((tag) => {
              const isSelected = (todayMood?.tags || []).includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  className={`sk-tag-chip ${isSelected ? 'active' : ''}`}
                  onClick={() => handleToggleMoodTag(tag)}
                >
                  {isSelected ? '✓ ' : '+ '}
                  {tag}
                </button>
              );
            })}
          </div>
        </article>

        {/* Card C: Pola Tidur 1-Tap */}
        <article className="sk-card">
          <div className="sk-card-header">
            <div className="sk-card-title-group">
              <div className="sk-cat-icon sleep">
                <Moon size={18} />
              </div>
              <div>
                <h3 className="sk-card-title">Pola Tidur</h3>
                <span className="sk-card-sub">
                  {todaySleepLog ? `${todaySleepLog.sleepTime} – ${todaySleepLog.wakeTime}` : 'Catat istirahat semalam dalam 1 tap'}
                </span>
              </div>
            </div>
            <button
              type="button"
              className="sk-link-btn"
              onClick={() => onOpenWellnessModule('sleep')}
            >
              Kalkulator REM <ChevronRight size={14} />
            </button>
          </div>

          {todaySleepLog ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <div>
                <div className="sk-metric-big">
                  <span className="sk-num">{todaySleepLog.durationHours}</span>
                  <span className="sk-metric-unit">jam · kualitas {todaySleepLog.quality}</span>
                </div>
                <p style={{ margin: '6px 0 0', fontSize: 12.5, color: 'var(--sk-ink-muted)' }}>
                  {todaySleepLog.durationHours >= 7
                    ? 'Durasi istirahat sangat ideal untuk memori & fokus kuliah.'
                    : 'Sedikit kurang dari 7 jam — pertimbangkan tidur lebih awal malam ini.'}
                </p>
              </div>
              <button
                type="button"
                className="sk-btn-secondary"
                onClick={() => onOpenWellnessModule('sleep')}
              >
                <RotateCcw size={13} /> Ubah
              </button>
            </div>
          ) : (
            <>
              <p style={{ margin: 0, fontSize: 12.5, color: 'var(--sk-ink-muted)' }}>
                Pilih estimasi durasi tidurmu semalam:
              </p>
              <div className="sk-sleep-presets">
                {SLEEP_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    className="sk-sleep-preset-btn"
                    onClick={() => handleQuickSleep(p)}
                  >
                    <span className="sk-num">{p.label}</span>
                    <span className="sub">{p.sub}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </article>

        {/* Card D: Kebiasaan Harian (Micro-Habits) */}
        <article className="sk-card">
          <div className="sk-card-header">
            <div className="sk-card-title-group">
              <div className="sk-cat-icon habit">
                <CheckCircle2 size={18} />
              </div>
              <div>
                <h3 className="sk-card-title">Kebiasaan Sehat</h3>
                <span className="sk-card-sub">
                  {completedHabitsCount} dari {dailyHabits.length} selesai hari ini
                </span>
              </div>
            </div>
            <button
              type="button"
              className="sk-link-btn"
              onClick={() => onOpenWellnessModule('habits')}
            >
              Kelola <ChevronRight size={14} />
            </button>
          </div>

          <div className="sk-habit-list">
            {dailyHabits.slice(0, 4).map((habit) => {
              const done = todayHabitIds.includes(habit.id);
              return (
                <button
                  key={habit.id}
                  type="button"
                  className={`sk-habit-row ${done ? 'is-done' : ''}`}
                  onClick={() => handleHabitToggle(habit)}
                  aria-pressed={done}
                >
                  <span className="sk-habit-check">{done && <Check size={14} strokeWidth={3} />}</span>
                  <span style={{ fontSize: 16 }}>{habit.icon}</span>
                  <span className="sk-habit-title">{habit.title}</span>
                </button>
              );
            })}
          </div>
        </article>
      </div>

      {/* 4. QUICK STUDENT WELLNESS TOOLS BAR (Jeda Napas + Medis Ringkas) */}
      <div className="sk-bento-grid">
        <div className="sk-soft-med-banner" style={{ borderStyle: 'solid', background: 'linear-gradient(135deg, #FFFFFF 0%, #F0FDFA 100%)', borderColor: '#CBECE6' }}>
          <div className="sk-clinical-strip-left">
            <div className="sk-cat-icon brand">
              <Wind size={18} />
            </div>
            <div>
              <div className="sk-clinical-strip-title">Jeda Napas & Istirahat Mata</div>
              <div className="sk-clinical-strip-sub">Box Breathing 4-4-4-4 & 20-20-20 saat lelah nugas</div>
            </div>
          </div>
          <button
            type="button"
            className="sk-btn-primary"
            style={{ padding: '8px 14px', fontSize: 12.5 }}
            onClick={() => onOpenWellnessModule('breathe')}
          >
            Mulai 2 Menit
          </button>
        </div>

        <div className="sk-soft-med-banner">
          <div className="sk-clinical-strip-left">
            <div className="sk-cat-icon med">
              <Stethoscope size={18} />
            </div>
            <div>
              <div className="sk-clinical-strip-title">
                {activeMedications.length > 0
                  ? `${activeMedications.length} Obat Aktif Terpantau`
                  : 'Mode Sehat — Tanpa Obat Rutin'}
              </div>
              <div className="sk-clinical-strip-sub">
                {activeMedications.length > 0
                  ? 'Kelola jadwal dosis, stok, atau catat gejala'
                  : 'Catat obat, kunjungan dokter, atau gejala kapan saja'}
              </div>
            </div>
          </div>
          <button
            type="button"
            className="sk-btn-secondary"
            onClick={() => (activeMedications.length > 0 ? onNavigateTab('medical') : onOpenQuickLog('medical'))}
          >
            {activeMedications.length > 0 ? 'Buka Medis' : '+ Catat Medis'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default SehatKuTodayView;
