import React, { useState, useMemo } from 'react';
import { Droplets, Plus, Trash2, Settings2, Check, Sparkles } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getLocalDateString } from '../../utils/formatters';
import { build7DayMetrics, recommendWaterTargetFromWeight } from '../../utils/wellnessAnalytics';

export const WaterIntakeView = ({ onShowToast }) => {
  const {
    waterIntakeLogs = [],
    waterIntakeTarget = 2000,
    todayWaterIntake = 0,
    latestBmi,
    addWaterIntake,
    deleteWaterIntake,
    updateWaterTarget
  } = useApp();

  const [isEditingTarget, setIsEditingTarget] = useState(false);
  const [customTarget, setCustomTarget] = useState(waterIntakeTarget);
  const [customAmount, setCustomAmount] = useState('');

  const todayStr = getLocalDateString();
  const todayLogs = useMemo(
    () => waterIntakeLogs.filter((log) => log.date === todayStr),
    [waterIntakeLogs, todayStr]
  );

  const percentage = Math.min(100, Math.round((todayWaterIntake / (waterIntakeTarget || 2000)) * 100));
  const suggestedByWeight = latestBmi?.weight ? recommendWaterTargetFromWeight(latestBmi.weight) : null;

  const weekData = useMemo(
    () => build7DayMetrics({ waterIntakeLogs, waterIntakeTarget }),
    [waterIntakeLogs, waterIntakeTarget]
  );

  const handleQuickAdd = (amount) => {
    const entry = addWaterIntake(amount);
    onShowToast?.({
      message: `+${amount} ml air dicatat`,
      undoLabel: 'Urungkan',
      onUndo: () => deleteWaterIntake(entry.id)
    });
  };

  const handleCustomAdd = (e) => {
    e.preventDefault();
    const amount = Number(customAmount);
    if (amount >= 50 && amount <= 3000) {
      handleQuickAdd(amount);
      setCustomAmount('');
    }
  };

  const handleSaveTarget = () => {
    const target = Number(customTarget);
    if (target >= 500 && target <= 6000) {
      updateWaterTarget(target);
      setIsEditingTarget(false);
      onShowToast?.({ message: `Target harian diperbarui ke ${target} ml` });
    }
  };

  return (
    <div className="sk-2col-grid animate-fade-in">
      {/* Left: Visual Progress & Quick Logging */}
      <section className="sk-card">
        <div className="sk-card-header">
          <div className="sk-card-title-group">
            <div className="sk-cat-icon water">
              <Droplets size={18} />
            </div>
            <div>
              <h3 className="sk-card-title">Hidrasi Harian</h3>
              <span className="sk-card-sub">Catat cepat dengan 1 tap — bisa diurungkan kapan saja</span>
            </div>
          </div>

          {!isEditingTarget ? (
            <button
              type="button"
              className="sk-btn-secondary"
              style={{ padding: '6px 10px', fontSize: 12 }}
              onClick={() => {
                setCustomTarget(waterIntakeTarget);
                setIsEditingTarget(true);
              }}
            >
              <Settings2 size={13} />
              <span>{waterIntakeTarget} ml</span>
            </button>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <input
                type="number"
                min="500"
                max="6000"
                step="100"
                value={customTarget}
                onChange={(e) => setCustomTarget(e.target.value)}
                className="sk-input"
                style={{ width: 96, padding: '6px 8px', fontSize: 12.5 }}
                autoFocus
              />
              <button type="button" className="sk-btn-primary" style={{ padding: '7px 10px' }} onClick={handleSaveTarget}>
                <Check size={14} />
              </button>
            </div>
          )}
        </div>

        <div className="sk-water-visual-row">
          <div className="sk-bottle-shell" aria-label={`Hidrasi ${percentage}%`}>
            <div className="sk-bottle-fill" style={{ height: `${percentage}%` }} />
            <span className="sk-bottle-pct">{percentage}%</span>
          </div>
          <div style={{ flex: 1 }}>
            <div className="sk-metric-big">
              <span className="sk-num">{todayWaterIntake.toLocaleString('id-ID')}</span>
              <span className="sk-metric-unit">/ {waterIntakeTarget.toLocaleString('id-ID')} ml</span>
            </div>
            <p style={{ margin: '6px 0 0', fontSize: 12.5, color: 'var(--sk-ink-muted)', lineHeight: 1.45 }}>
              {percentage >= 100
                ? 'Target cairan harianmu sudah tercapai! Tetap jaga hidrasi hingga malam.'
                : `Sisa ${Math.max(0, waterIntakeTarget - todayWaterIntake).toLocaleString('id-ID')} ml lagi (~${Math.ceil(Math.max(0, waterIntakeTarget - todayWaterIntake) / 250)} gelas).`}
            </p>
            {suggestedByWeight && suggestedByWeight !== waterIntakeTarget && (
              <button
                type="button"
                className="sk-tag-chip"
                style={{ marginTop: 8, display: 'inline-flex', alignItems: 'center', gap: 5 }}
                onClick={() => {
                  updateWaterTarget(suggestedByWeight);
                  onShowToast?.({ message: `Target air disesuaikan ke ${suggestedByWeight} ml (berdasarkan BB ${latestBmi.weight} kg)` });
                }}
              >
                <Sparkles size={12} /> Rekomendasi BB ({latestBmi.weight} kg): {suggestedByWeight} ml · Terapkan
              </button>
            )}
          </div>
        </div>

        <div className="sk-quick-btn-row" style={{ marginBottom: 12 }}>
          <button type="button" className="sk-tap-btn" onClick={() => handleQuickAdd(200)}>
            <span>🥛 +200 ml</span>
            <span className="sub">Gelas Kecil</span>
          </button>
          <button type="button" className="sk-tap-btn" onClick={() => handleQuickAdd(350)}>
            <span>🥤 +350 ml</span>
            <span className="sub">Mug / Gelas Besar</span>
          </button>
          <button type="button" className="sk-tap-btn" onClick={() => handleQuickAdd(600)}>
            <span>🍶 +600 ml</span>
            <span className="sub">Botol Tumbler</span>
          </button>
        </div>

        <form onSubmit={handleCustomAdd} style={{ display: 'flex', gap: 8 }}>
          <input
            type="number"
            min="50"
            max="3000"
            step="50"
            placeholder="Jumlah kustom (ml), mis. 250"
            value={customAmount}
            onChange={(e) => setCustomAmount(e.target.value)}
            className="sk-input"
          />
          <button type="submit" className="sk-btn-primary" disabled={!customAmount || Number(customAmount) < 50}>
            <Plus size={15} /> Tambah
          </button>
        </form>
      </section>

      {/* Right: 7-Day Mini Chart + Today's Log */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <section className="sk-card">
          <div className="sk-card-header" style={{ marginBottom: 4 }}>
            <div>
              <h3 className="sk-card-title">Konsistensi 7 Hari</h3>
              <span className="sk-card-sub">Rata-rata {weekData.averages.waterMl.toLocaleString('id-ID')} ml/hari</span>
            </div>
          </div>
          <div className="sk-chart-bars" style={{ height: 112 }}>
            {weekData.series.map((d) => (
              <div key={d.dateStr} className="sk-chart-col">
                <span className="sk-chart-val sk-num">{d.waterPct > 0 ? `${d.waterPct}%` : '—'}</span>
                <div className="sk-chart-track">
                  <div
                    className="sk-chart-fill"
                    style={{ height: `${d.waterPct}%`, background: 'linear-gradient(180deg, #38BDF8 0%, #0284C7 100%)' }}
                  />
                </div>
                <span className={`sk-chart-day ${d.isToday ? 'today' : ''}`}>{d.dayLabel}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="sk-card">
          <div className="sk-card-header">
            <h3 className="sk-card-title">Catatan Hari Ini ({todayLogs.length})</h3>
          </div>
          {todayLogs.length === 0 ? (
            <p style={{ margin: 0, fontSize: 13, color: 'var(--sk-ink-muted)' }}>
              Belum ada catatan minum hari ini. Tap tombol cepat di samping untuk memulai.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {todayLogs.map((log) => (
                <div
                  key={log.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '9px 12px',
                    borderRadius: 12,
                    background: 'var(--sk-surface-soft)',
                    border: '1px solid var(--sk-border)'
                  }}
                >
                  <div>
                    <span className="sk-num" style={{ fontWeight: 800, fontSize: 14 }}>💧 {log.amount} ml</span>
                    <span style={{ fontSize: 12, color: 'var(--sk-ink-muted)', marginLeft: 8 }}>Pukul {log.time}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteWaterIntake(log.id)}
                    style={{ border: 'none', background: 'transparent', color: '#94A3B8', cursor: 'pointer', padding: 4 }}
                    title="Hapus"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default WaterIntakeView;
