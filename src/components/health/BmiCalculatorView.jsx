import React, { useState, useMemo } from 'react';
import { Scale, Trash2, CheckCircle2, Droplets } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { recommendWaterTargetFromWeight } from '../../utils/wellnessAnalytics';

const BMI_CATEGORIES = {
  underweight: { label: 'Berat Kurang', color: '#0284C7', bg: '#E0F2FE' },
  normal: { label: 'Ideal (Normal)', color: '#059669', bg: '#ECFDF5' },
  overweight: { label: 'Berat Berlebih', color: '#D97706', bg: '#FEF3C7' },
  obesity: { label: 'Obesitas', color: '#E11D48', bg: '#FFF1F2' }
};

export const BmiCalculatorView = ({ onShowToast }) => {
  const {
    bmiLogs = [],
    latestBmi,
    addBmiLog,
    deleteBmiLog,
    updateWaterTarget
  } = useApp();

  const [height, setHeight] = useState(latestBmi?.height || '');
  const [weight, setWeight] = useState(latestBmi?.weight || '');
  const [notes, setNotes] = useState('');

  const calculation = useMemo(() => {
    const h = Number(height);
    const w = Number(weight);
    if (!h || !w || h < 80 || h > 240 || w < 25 || w > 220) return null;

    const heightM = h / 100;
    const bmiVal = Math.round((w / (heightM * heightM)) * 10) / 10;

    let catKey = 'normal';
    if (bmiVal < 18.5) catKey = 'underweight';
    else if (bmiVal < 25) catKey = 'normal';
    else if (bmiVal < 30) catKey = 'overweight';
    else catKey = 'obesity';

    const minIdeal = Math.round(18.5 * heightM * heightM * 10) / 10;
    const maxIdeal = Math.round(24.9 * heightM * heightM * 10) / 10;
    const gaugePct = Math.max(0, Math.min(100, Math.round(((bmiVal - 15) / 20) * 100)));
    const recWater = recommendWaterTargetFromWeight(w);

    return { bmi: bmiVal, category: BMI_CATEGORIES[catKey], minIdeal, maxIdeal, gaugePct, recWater };
  }, [height, weight]);

  const handleSave = (e) => {
    e.preventDefault();
    if (!height || !weight) return;
    addBmiLog({ height, weight, notes });
    setNotes('');
    onShowToast?.({ message: `Pengukuran BMI (${calculation?.bmi}) tersimpan` });
  };

  return (
    <div className="sk-2col-grid animate-fade-in">
      <section className="sk-card">
        <div className="sk-card-header">
          <div className="sk-card-title-group">
            <div className="sk-cat-icon bmi"><Scale size={18} /></div>
            <div>
              <h3 className="sk-card-title">Tubuh & Kalkulator BMI</h3>
              <span className="sk-card-sub">Indeks massa tubuh, rentang berat ideal & kebutuhan cairan</span>
            </div>
          </div>
        </div>

        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--sk-ink-2)', display: 'block', marginBottom: 6 }}>
                Tinggi Badan (cm)
              </label>
              <input
                type="number"
                min="80"
                max="240"
                step="0.5"
                placeholder="170"
                value={height}
                onChange={(e) => setHeight(e.target.value)}
                className="sk-input"
                required
              />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--sk-ink-2)', display: 'block', marginBottom: 6 }}>
                Berat Badan (kg)
              </label>
              <input
                type="number"
                min="25"
                max="220"
                step="0.5"
                placeholder="62"
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                className="sk-input"
                required
              />
            </div>
          </div>

          {calculation && (
            <div style={{ padding: 16, borderRadius: 16, background: 'var(--sk-surface-soft)', border: '1px solid var(--sk-border)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <div>
                  <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--sk-ink-muted)' }}>SKOR BMI</div>
                  <div className="sk-num" style={{ fontSize: 34, fontWeight: 800, lineHeight: 1.05 }}>{calculation.bmi}</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <span style={{ fontSize: 12, fontWeight: 800, padding: '4px 10px', borderRadius: 999, background: calculation.category.bg, color: calculation.category.color }}>
                    {calculation.category.label}
                  </span>
                  <div style={{ fontSize: 11.5, color: 'var(--sk-ink-muted)', marginTop: 5 }}>
                    Ideal: <strong>{calculation.minIdeal}–{calculation.maxIdeal} kg</strong>
                  </div>
                </div>
              </div>

              {/* Clean 4-zone editorial gauge */}
              <div style={{ position: 'relative', height: 10, borderRadius: 999, overflow: 'visible', display: 'grid', gridTemplateColumns: '18% 32% 25% 25%', gap: 2, marginBottom: 12 }}>
                <div style={{ background: '#38BDF8', borderRadius: '999px 0 0 999px' }} />
                <div style={{ background: '#10B981' }} />
                <div style={{ background: '#F59E0B' }} />
                <div style={{ background: '#F43F5E', borderRadius: '0 999px 999px 0' }} />
                <div
                  style={{
                    position: 'absolute',
                    top: -4,
                    left: `${calculation.gaugePct}%`,
                    transform: 'translateX(-50%)',
                    width: 18,
                    height: 18,
                    borderRadius: '50%',
                    background: '#0F172A',
                    border: '3px solid #FFFFFF',
                    boxShadow: '0 2px 6px rgba(15,23,42,0.35)'
                  }}
                />
              </div>

              <button
                type="button"
                className="sk-btn-secondary"
                style={{ width: '100%', fontSize: 12 }}
                onClick={() => {
                  updateWaterTarget(calculation.recWater);
                  onShowToast?.({ message: `Target air harian diset ke ${calculation.recWater} ml` });
                }}
              >
                <Droplets size={14} color="#0284C7" />
                <span>Terapkan Rekomendasi Air: {calculation.recWater} ml/hari</span>
              </button>
            </div>
          )}

          <input
            type="text"
            className="sk-input"
            placeholder="Catatan opsional (misal: cek rutin awal bulan)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={60}
          />

          <button type="submit" className="sk-btn-primary" disabled={!calculation}>
            <CheckCircle2 size={15} /> Simpan Pengukuran
          </button>
        </form>
      </section>

      <section className="sk-card">
        <div className="sk-card-header">
          <div>
            <h3 className="sk-card-title">Riwayat Berat & BMI ({bmiLogs.length})</h3>
            <span className="sk-card-sub">Pantau perubahan berat badan dari waktu ke waktu</span>
          </div>
        </div>

        {bmiLogs.length === 0 ? (
          <p style={{ margin: 0, fontSize: 13, color: 'var(--sk-ink-muted)' }}>
            Belum ada pengukuran tersimpan. Masukkan tinggi dan berat badanmu di samping.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {bmiLogs.slice(0, 10).map((log) => {
              const cat = BMI_CATEGORIES[log.category] || BMI_CATEGORIES.normal;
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
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span className="sk-num" style={{ fontSize: 15, fontWeight: 800 }}>{log.bmi} BMI</span>
                      <span style={{ fontSize: 10.5, fontWeight: 800, padding: '2px 7px', borderRadius: 999, background: cat.bg, color: cat.color }}>
                        {cat.label}
                      </span>
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--sk-ink-muted)', marginTop: 2 }}>
                      {new Date(log.date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })} · {log.weight} kg · {log.height} cm
                      {log.notes ? ` · ${log.notes}` : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteBmiLog(log.id)}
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
  );
};

export default BmiCalculatorView;
