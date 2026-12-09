import React, { useMemo, useState } from 'react';
import {
  TrendingUp,
  Droplets,
  Moon,
  Smile,
  CheckSquare,
  Sparkles,
  Copy,
  Check,
  Flame,
  Receipt
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { maskMoney } from '../../utils/formatters';
import {
  build7DayMetrics,
  generateSmartInsights,
  buildMedicalWellnessSummary
} from '../../utils/wellnessAnalytics';

const MiniBarChart = ({ series, valueKey, maxVal, color, unitFormatter }) => (
  <div className="sk-chart-bars">
    {series.map((d) => {
      const val = Number(d[valueKey]) || 0;
      const pct = maxVal > 0 ? Math.min(100, Math.round((val / maxVal) * 100)) : 0;
      return (
        <div key={d.dateStr} className="sk-chart-col" title={`${d.dayLabel} ${d.dayNum}: ${unitFormatter(val)}`}>
          <span className="sk-chart-val sk-num">{val > 0 ? unitFormatter(val) : '—'}</span>
          <div className="sk-chart-track">
            <div
              className="sk-chart-fill"
              style={{
                height: `${pct}%`,
                background: color
              }}
            />
          </div>
          <span className={`sk-chart-day ${d.isToday ? 'today' : ''}`}>{d.dayLabel}</span>
        </div>
      );
    })}
  </div>
);

export const SehatKuInsightsView = ({ onShowToast }) => {
  const {
    data,
    waterIntakeLogs = [],
    waterIntakeTarget = 2000,
    todayWaterIntake = 0,
    sleepLogs = [],
    todaySleepLog,
    moodLogs = [],
    todayMood,
    dailyHabits = [],
    habitLogs = [],
    medications = [],
    activeMedications = [],
    todayDoseSchedule = [],
    doctorVisits = [],
    upcomingVisit,
    symptomLogs = [],
    focusBreathLogs = [],
    latestBmi,
    wellnessPreferences,
    wellnessStreak,
    isBalanceVisible
  } = useApp();

  const [copied, setCopied] = useState(false);

  const metrics7d = useMemo(
    () =>
      build7DayMetrics({
        waterIntakeLogs,
        waterIntakeTarget,
        sleepLogs,
        sleepTargetHours: wellnessPreferences?.sleepTargetHours || 7.5,
        moodLogs,
        dailyHabits,
        habitLogs,
        medications
      }),
    [waterIntakeLogs, waterIntakeTarget, sleepLogs, wellnessPreferences, moodLogs, dailyHabits, habitLogs, medications]
  );

  const insights = useMemo(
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

  const medicalSpending = useMemo(() => {
    const vCost = doctorVisits.reduce((s, v) => s + (Number(v.cost) || 0), 0);
    const mCost = medications.reduce((s, m) => s + (Number(m.cost) || 0), 0);
    return vCost + mCost;
  }, [doctorVisits, medications]);

  const handleCopySummary = async () => {
    const text = buildMedicalWellnessSummary({
      profileName: data.profile?.fullName,
      activeMedications,
      symptomLogs,
      sleepLogs,
      latestBmi,
      averages: metrics7d.averages
    });
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      onShowToast?.({ message: 'Ringkasan kesehatan disalin ke clipboard!' });
      setTimeout(() => setCopied(false), 2500);
    } catch {
      onShowToast?.({ message: 'Gagal menyalin otomatis — izinkan akses clipboard browser.' });
    }
  };

  return (
    <div className="sk-today-stack animate-fade-in">
      {/* Top KPI Summary Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 14 }}>
        <article className="sk-card" style={{ padding: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--sk-brand-deep)', fontSize: 12, fontWeight: 800 }}>
            <TrendingUp size={15} /> Rata-rata Vitalitas (7h)
          </div>
          <div className="sk-metric-big" style={{ marginTop: 8 }}>
            <span className="sk-num">{metrics7d.averages.vitalityScore}</span>
            <span className="sk-metric-unit">/ 100</span>
          </div>
        </article>

        <article className="sk-card" style={{ padding: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#B45309', fontSize: 12, fontWeight: 800 }}>
            <Flame size={15} /> Konsistensi Streak
          </div>
          <div className="sk-metric-big" style={{ marginTop: 8 }}>
            <span className="sk-num">{wellnessStreak?.current || 0}</span>
            <span className="sk-metric-unit">hari · terbaik {wellnessStreak?.best || 0}h</span>
          </div>
        </article>

        <article className="sk-card" style={{ padding: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--sk-med)', fontSize: 12, fontWeight: 800 }}>
            <Receipt size={15} /> Total Biaya Medis
          </div>
          <div className="sk-metric-big" style={{ marginTop: 8, fontSize: 22 }}>
            <span className="sk-num">{maskMoney(medicalSpending, isBalanceVisible)}</span>
          </div>
          <span style={{ fontSize: 11.5, color: 'var(--sk-ink-muted)' }}>
            {focusBreathLogs.length} sesi jeda napas tercatat
          </span>
        </article>
      </div>

      {/* Main 7-Day Vitality Chart + Consultation Export */}
      <section className="sk-card">
        <div className="sk-card-header" style={{ flexWrap: 'wrap' }}>
          <div className="sk-card-title-group">
            <div className="sk-cat-icon brand">
              <TrendingUp size={18} />
            </div>
            <div>
              <h3 className="sk-card-title">Tren Skor Vitalitas 7 Hari</h3>
              <span className="sk-card-sub">Gabungan hidrasi, tidur, mood, kebiasaan & kepatuhan obat</span>
            </div>
          </div>
          <button type="button" className="sk-btn-secondary" onClick={handleCopySummary}>
            {copied ? <Check size={14} /> : <Copy size={14} />}
            <span>{copied ? 'Tersalin!' : 'Salin Ringkasan Konsultasi'}</span>
          </button>
        </div>

        <MiniBarChart
          series={metrics7d.series}
          valueKey="vitalityScore"
          maxVal={100}
          color="linear-gradient(180deg, #14B8A6 0%, #0F766E 100%)"
          unitFormatter={(v) => `${v}`}
        />
      </section>

      {/* 4 Category 7-Day Charts */}
      <div className="sk-bento-grid">
        <article className="sk-card">
          <div className="sk-card-header">
            <div className="sk-card-title-group">
              <div className="sk-cat-icon water"><Droplets size={17} /></div>
              <div>
                <h3 className="sk-card-title">Hidrasi 7 Hari</h3>
                <span className="sk-card-sub">Rata-rata {metrics7d.averages.waterMl.toLocaleString('id-ID')} ml/hari</span>
              </div>
            </div>
          </div>
          <MiniBarChart
            series={metrics7d.series}
            valueKey="waterPct"
            maxVal={100}
            color="linear-gradient(180deg, #38BDF8 0%, #0284C7 100%)"
            unitFormatter={(v) => `${v}%`}
          />
        </article>

        <article className="sk-card">
          <div className="sk-card-header">
            <div className="sk-card-title-group">
              <div className="sk-cat-icon sleep"><Moon size={17} /></div>
              <div>
                <h3 className="sk-card-title">Durasi Tidur 7 Hari</h3>
                <span className="sk-card-sub">
                  {metrics7d.averages.sleepHours > 0 ? `Rata-rata ${metrics7d.averages.sleepHours} jam/malam` : 'Belum cukup data tidur'}
                </span>
              </div>
            </div>
          </div>
          <MiniBarChart
            series={metrics7d.series}
            valueKey="sleepHours"
            maxVal={10}
            color="linear-gradient(180deg, #818CF8 0%, #4F46E5 100%)"
            unitFormatter={(v) => `${v}j`}
          />
        </article>

        <article className="sk-card">
          <div className="sk-card-header">
            <div className="sk-card-title-group">
              <div className="sk-cat-icon mood"><Smile size={17} /></div>
              <div>
                <h3 className="sk-card-title">Ritme Mood 7 Hari</h3>
                <span className="sk-card-sub">
                  {metrics7d.averages.moodVal > 0 ? `Rata-rata ${metrics7d.averages.moodVal} / 5` : 'Check-in mood harianmu'}
                </span>
              </div>
            </div>
          </div>
          <MiniBarChart
            series={metrics7d.series}
            valueKey="moodVal"
            maxVal={5}
            color="linear-gradient(180deg, #FB923C 0%, #EA580C 100%)"
            unitFormatter={(v) => `${v}`}
          />
        </article>

        <article className="sk-card">
          <div className="sk-card-header">
            <div className="sk-card-title-group">
              <div className="sk-cat-icon habit"><CheckSquare size={17} /></div>
              <div>
                <h3 className="sk-card-title">Kebiasaan Harian</h3>
                <span className="sk-card-sub">Persentase penyelesaian 7 hari</span>
              </div>
            </div>
          </div>
          <MiniBarChart
            series={metrics7d.series}
            valueKey="habitPct"
            maxVal={100}
            color="linear-gradient(180deg, #34D399 0%, #059669 100%)"
            unitFormatter={(v) => `${v}%`}
          />
        </article>
      </div>

      {/* Smart Cross-Metric Insights */}
      <section className="sk-card">
        <div className="sk-card-header">
          <div className="sk-card-title-group">
            <div className="sk-cat-icon brand"><Sparkles size={18} /></div>
            <div>
              <h3 className="sk-card-title">Analisis & Korelasi Cerdas</h3>
              <span className="sk-card-sub">Pola otomatis yang ditemukan dari aktivitas sehatmu</span>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {insights.map((ins) => (
            <div key={ins.id} className={`sk-insight-item tone-${ins.tone}`}>
              <Sparkles size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 800, color: 'var(--sk-ink)' }}>{ins.title}</div>
                <div style={{ fontSize: 12.5, color: 'var(--sk-ink-2)', marginTop: 2, lineHeight: 1.45 }}>{ins.body}</div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

export default SehatKuInsightsView;
