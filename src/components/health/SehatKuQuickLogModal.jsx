import React from 'react';
import { X, Droplets, Moon, Smile, Pill, Stethoscope, Thermometer, Wind } from 'lucide-react';
import { useApp } from '../../context/AppContext';

const MOOD_MINI = [
  { value: 1, emoji: '😢', label: 'Buruk' },
  { value: 2, emoji: '😕', label: 'Lelah' },
  { value: 3, emoji: '😐', label: 'Biasa' },
  { value: 4, emoji: '😊', label: 'Baik' },
  { value: 5, emoji: '🤩', label: 'Prima' }
];

export const SehatKuQuickLogModal = ({
  isOpen,
  onClose,
  onOpenMedForm,
  onOpenVisitForm,
  onNavigateWellness,
  onNavigateMedical,
  onShowToast
}) => {
  const { addWaterIntake, deleteWaterIntake, setTodayMood, todayMood } = useApp();

  if (!isOpen) return null;

  const handleQuickWater = (ml) => {
    const entry = addWaterIntake(ml);
    onShowToast?.({
      message: `+${ml} ml air dicatat`,
      undoLabel: 'Urungkan',
      onUndo: () => deleteWaterIntake(entry.id)
    });
    onClose();
  };

  const handleQuickMood = (val) => {
    setTodayMood({ mood: val, notes: todayMood?.notes || '', tags: todayMood?.tags || [] });
    const info = MOOD_MINI.find((m) => m.value === val);
    onShowToast?.({ message: `Mood hari ini: ${info?.emoji || ''} ${info?.label || ''}` });
    onClose();
  };

  return (
    <div className="sk-modal-backdrop animate-fade-in" onClick={onClose} role="dialog" aria-modal="true" aria-label="Catat Cepat SehatKu">
      <div className="sk-modal-sheet animate-scale-up" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div>
            <h3 style={{ margin: 0, fontFamily: 'var(--sk-font-display)', fontSize: 18, fontWeight: 800 }}>
              Catat Cepat SehatKu
            </h3>
            <span style={{ fontSize: 12, color: 'var(--sk-ink-muted)' }}>
              Pilih aksi instan dalam 1 klik (Shortcut: Ctrl+K)
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              width: 32,
              height: 32,
              borderRadius: 10,
              border: '1px solid var(--sk-border)',
              background: 'var(--sk-surface-soft)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer'
            }}
            aria-label="Tutup"
          >
            <X size={16} />
          </button>
        </div>

        {/* Instant Water Row */}
        <div style={{ marginBottom: 14 }}>
          <div style={{ fontSize: 11.5, fontWeight: 800, color: 'var(--sk-water-deep)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>
            Catat Air Minum Instan
          </div>
          <div className="sk-quick-btn-row">
            <button type="button" className="sk-tap-btn" onClick={() => handleQuickWater(200)}>
              <span>🥛 +200 ml</span>
              <span className="sub">Gelas</span>
            </button>
            <button type="button" className="sk-tap-btn" onClick={() => handleQuickWater(350)}>
              <span>🥤 +350 ml</span>
              <span className="sub">Mug</span>
            </button>
            <button type="button" className="sk-tap-btn" onClick={() => handleQuickWater(600)}>
              <span>🍶 +600 ml</span>
              <span className="sub">Tumbler</span>
            </button>
          </div>
        </div>

        {/* Instant Mood Row */}
        <div style={{ marginBottom: 14 }}>
          <div style={{ fontSize: 11.5, fontWeight: 800, color: 'var(--sk-mood-deep)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>
            Check-in Mood Instan
          </div>
          <div className="sk-mood-row" style={{ marginBottom: 0 }}>
            {MOOD_MINI.map((m) => (
              <button
                key={m.value}
                type="button"
                className={`sk-mood-btn ${Number(todayMood?.mood) === m.value ? 'active' : ''}`}
                style={{ minHeight: 54, padding: '8px 4px' }}
                onClick={() => handleQuickMood(m.value)}
              >
                <span className="emoji" style={{ fontSize: 20 }}>{m.emoji}</span>
                <span className="lbl">{m.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Other Quick Actions */}
        <div style={{ fontSize: 11.5, fontWeight: 800, color: 'var(--sk-ink-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 4 }}>
          Catatan & Alat Lainnya
        </div>
        <div className="sk-quicklog-grid">
          <button
            type="button"
            className="sk-quicklog-tile"
            onClick={() => {
              onClose();
              onOpenMedForm();
            }}
          >
            <div className="sk-cat-icon med"><Pill size={17} /></div>
            <div>
              <div style={{ fontSize: 13, fontWeight: 800 }}>Tambah Obat</div>
              <div style={{ fontSize: 11, color: 'var(--sk-ink-muted)' }}>Jadwal pintar & stok</div>
            </div>
          </button>

          <button
            type="button"
            className="sk-quicklog-tile"
            onClick={() => {
              onClose();
              onOpenVisitForm();
            }}
          >
            <div className="sk-cat-icon med"><Stethoscope size={17} /></div>
            <div>
              <div style={{ fontSize: 13, fontWeight: 800 }}>Kunjungan Dokter</div>
              <div style={{ fontSize: 11, color: 'var(--sk-ink-muted)' }}>Diagnosis & kontrol</div>
            </div>
          </button>

          <button
            type="button"
            className="sk-quicklog-tile"
            onClick={() => {
              onClose();
              onNavigateWellness('sleep');
            }}
          >
            <div className="sk-cat-icon sleep"><Moon size={17} /></div>
            <div>
              <div style={{ fontSize: 13, fontWeight: 800 }}>Catat Tidur</div>
              <div style={{ fontSize: 11, color: 'var(--sk-ink-muted)' }}>Jam tidur & REM</div>
            </div>
          </button>

          <button
            type="button"
            className="sk-quicklog-tile"
            onClick={() => {
              onClose();
              onNavigateWellness('breathe');
            }}
          >
            <div className="sk-cat-icon brand"><Wind size={17} /></div>
            <div>
              <div style={{ fontSize: 13, fontWeight: 800 }}>Jeda Napas</div>
              <div style={{ fontSize: 11, color: 'var(--sk-ink-muted)' }}>Box 4-4-4-4 & 20-20-20</div>
            </div>
          </button>
        </div>

        <button
          type="button"
          className="sk-btn-secondary"
          style={{ width: '100%', marginTop: 10 }}
          onClick={() => {
            onClose();
            onNavigateMedical();
          }}
        >
          <Thermometer size={14} /> Catat Gejala / Keluhan Ringan
        </button>
      </div>
    </div>
  );
};

export default SehatKuQuickLogModal;
