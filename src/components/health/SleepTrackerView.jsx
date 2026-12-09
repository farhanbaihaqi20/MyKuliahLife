import React, { useState, useMemo } from 'react';
import { Moon, Sun, Clock, Trash2, CheckCircle2, Sparkles } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { calculateRemBedtimes, build7DayMetrics } from '../../utils/wellnessAnalytics';

const QUALITY_OPTIONS = [
  { id: 'kurang', label: 'Kurang', emoji: '🥱' },
  { id: 'cukup', label: 'Cukup', emoji: '😊' },
  { id: 'nyenyak', label: 'Nyenyak', emoji: '🌟' }
];

export const SleepTrackerView = ({ onShowToast }) => {
  const {
    sleepLogs = [],
    todaySleepLog,
    addSleepLog,
    deleteSleepLog,
    wellnessPreferences,
    updateWellnessPreferences
  } = useApp();

  const [sleepTime, setSleepTime] = useState(todaySleepLog?.sleepTime || '23:15');
  const [wakeTime, setWakeTime] = useState(todaySleepLog?.wakeTime || '06:30');
  const [quality, setQuality] = useState(todaySleepLog?.quality || 'cukup');
  const [notes, setNotes] = useState(todaySleepLog?.notes || '');
  const [remWakeTarget, setRemWakeTarget] = useState(wellnessPreferences?.wakeTarget || '06:30');

  const durationPreview = useMemo(() => {
    try {
      const [sh, sm] = (sleepTime || '23:00').split(':').map(Number);
      const [wh, wm] = (wakeTime || '07:00').split(':').map(Number);
      let sMinutes = sh * 60 + sm;
      let wMinutes = wh * 60 + wm;
      if (wMinutes < sMinutes) wMinutes += 24 * 60;
      const diff = wMinutes - sMinutes;
      return { hours: Math.floor(diff / 60), mins: diff % 60 };
    } catch {
      return { hours: 7, mins: 0 };
    }
  }, [sleepTime, wakeTime]);

  const remBedtimes = useMemo(() => calculateRemBedtimes(remWakeTarget), [remWakeTarget]);
  const weekData = useMemo(() => build7DayMetrics({ sleepLogs }), [sleepLogs]);

  const handleSubmit = (e) => {
    e.preventDefault();
    addSleepLog({ sleepTime, wakeTime, quality, notes });
    onShowToast?.({ message: `Catatan tidur ${durationPreview.hours}j ${durationPreview.mins}m tersimpan` });
  };

  const handleRemWakeChange = (val) => {
    setRemWakeTarget(val);
    updateWellnessPreferences({ wakeTarget: val });
  };

  return (
    <div className="sk-2col-grid animate-fade-in">
      {/* Left: Sleep Logger + Smart REM Calculator */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <section className="sk-card">
          <div className="sk-card-header">
            <div className="sk-card-title-group">
              <div className="sk-cat-icon sleep"><Moon size={18} /></div>
              <div>
                <h3 className="sk-card-title">Catat Pola Tidur</h3>
                <span className="sk-card-sub">Evaluasi durasi & kesegaran bangun tidur</span>
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', gap: 10, alignItems: 'end' }}>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--sk-ink-2)', display: 'flex', alignItems: 'center', gap: 5, marginBottom: 6 }}>
                  <Moon size={13} /> Mulai Tidur
                </label>
                <input type="time" value={sleepTime} onChange={(e) => setSleepTime(e.target.value)} className="sk-input" required />
              </div>
              <span style={{ paddingBottom: 10, color: 'var(--sk-ink-subtle)', fontWeight: 800 }}>→</span>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--sk-ink-2)', display: 'flex', alignItems: 'center', gap: 5, marginBottom: 6 }}>
                  <Sun size={13} /> Bangun
                </label>
                <input type="time" value={wakeTime} onChange={(e) => setWakeTime(e.target.value)} className="sk-input" required />
              </div>
            </div>

            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7, padding: '9px 12px', borderRadius: 12, background: 'var(--sk-sleep-soft)', color: 'var(--sk-sleep-deep)', fontSize: 13, fontWeight: 700 }}>
              <Clock size={15} />
              <span>
                Durasi: <strong className="sk-num">{durationPreview.hours} jam {durationPreview.mins > 0 ? `${durationPreview.mins} menit` : ''}</strong>
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
              {QUALITY_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setQuality(opt.id)}
                  style={{
                    border: quality === opt.id ? '1.5px solid var(--sk-sleep)' : '1px solid var(--sk-border)',
                    background: quality === opt.id ? 'var(--sk-sleep-soft)' : 'var(--sk-surface-soft)',
                    color: quality === opt.id ? 'var(--sk-sleep-deep)' : 'var(--sk-ink-2)',
                    borderRadius: 12,
                    padding: '10px 6px',
                    fontWeight: 800,
                    fontSize: 12.5,
                    cursor: 'pointer'
                  }}
                >
                  {opt.emoji} {opt.label}
                </button>
              ))}
            </div>

            <input
              type="text"
              className="sk-input"
              placeholder="Catatan (opsional, misal: begadang kerjain laporan)"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={70}
            />

            <button type="submit" className="sk-btn-primary">
              <CheckCircle2 size={15} /> Simpan Catatan Tidur
            </button>
          </form>
        </section>

        {/* Smart REM 90-Minute Bedtime Calculator */}
        <section className="sk-card">
          <div className="sk-card-header">
            <div className="sk-card-title-group">
              <div className="sk-cat-icon brand"><Sparkles size={17} /></div>
              <div>
                <h3 className="sk-card-title">Kalkulator Jam Tidur Siklus REM</h3>
                <span className="sk-card-sub">Bangun di akhir siklus 90 menit agar tidak pusing saat kuliah pagi</span>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <label style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--sk-ink-2)' }}>Besok ingin bangun jam:</label>
            <input
              type="time"
              value={remWakeTarget}
              onChange={(e) => handleRemWakeChange(e.target.value)}
              className="sk-input"
              style={{ width: 120, padding: '7px 10px' }}
            />
          </div>

          <div className="sk-rem-grid">
            {remBedtimes.map((plan) => (
              <div key={plan.cycles} className={`sk-rem-card ${plan.recommended ? 'is-rec' : ''}`}>
                <div className="sk-rem-time sk-num">{plan.bedtime}</div>
                <div className="sk-rem-meta">{plan.hours} jam ({plan.cycles} siklus)</div>
                <div style={{ fontSize: 10.5, color: 'var(--sk-ink-muted)', marginTop: 2 }}>{plan.tag}</div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Right: 7-Day Chart + History */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <section className="sk-card">
          <div className="sk-card-header" style={{ marginBottom: 4 }}>
            <div>
              <h3 className="sk-card-title">Durasi Tidur 7 Hari</h3>
              <span className="sk-card-sub">
                {weekData.averages.sleepHours > 0 ? `Rata-rata ${weekData.averages.sleepHours} jam/malam` : 'Target ideal mahasiswa 7–8 jam'}
              </span>
            </div>
          </div>
          <div className="sk-chart-bars" style={{ height: 112 }}>
            {weekData.series.map((d) => (
              <div key={d.dateStr} className="sk-chart-col">
                <span className="sk-chart-val sk-num">{d.sleepHours > 0 ? `${d.sleepHours}j` : '—'}</span>
                <div className="sk-chart-track">
                  <div
                    className="sk-chart-fill"
                    style={{
                      height: `${Math.min(100, Math.round((d.sleepHours / 10) * 100))}%`,
                      background: 'linear-gradient(180deg, #818CF8 0%, #4F46E5 100%)'
                    }}
                  />
                </div>
                <span className={`sk-chart-day ${d.isToday ? 'today' : ''}`}>{d.dayLabel}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="sk-card">
          <div className="sk-card-header">
            <h3 className="sk-card-title">Riwayat Tidur ({sleepLogs.length})</h3>
          </div>
          {sleepLogs.length === 0 ? (
            <p style={{ margin: 0, fontSize: 13, color: 'var(--sk-ink-muted)' }}>Belum ada riwayat tidur tercatat.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {sleepLogs.slice(0, 10).map((log) => {
                const q = QUALITY_OPTIONS.find((opt) => opt.id === log.quality);
                return (
                  <div
                    key={log.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '10px 12px',
                      borderRadius: 13,
                      background: 'var(--sk-surface-soft)',
                      border: '1px solid var(--sk-border)'
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 13.5, fontWeight: 800 }}>
                        {q?.emoji || '💤'} <span className="sk-num">{log.durationHours} Jam</span> · {q?.label || log.quality}
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--sk-ink-muted)', marginTop: 2 }}>
                        {new Date(log.date).toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' })} · {log.sleepTime}–{log.wakeTime}
                        {log.notes ? ` · ${log.notes}` : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteSleepLog(log.id)}
                      style={{ border: 'none', background: 'transparent', color: '#94A3B8', cursor: 'pointer', padding: 4 }}
                      title="Hapus"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default SleepTrackerView;
