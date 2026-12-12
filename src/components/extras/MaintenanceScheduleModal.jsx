import React, { useState, useEffect } from 'react';
import {
  X,
  Sliders,
  Plus,
  Check,
  Trash2,
  Info,
  Gauge,
  Calendar,
  Droplets
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { MAINTENANCE_CATEGORIES } from '../../utils/maintenanceHelpers';

const CUSTOM_COMPONENT_IDEAS = [
  { label: 'Air Radiator (Coolant)', category: 'fluid', intervalKm: 10000, intervalMonths: 12, estimatedCost: 35000 },
  { label: 'Aki / Baterai Motor', category: 'engine', intervalKm: 24000, intervalMonths: 24, estimatedCost: 220000 },
  { label: 'Minyak Rem', category: 'safety', intervalKm: 16000, intervalMonths: 18, estimatedCost: 30000 },
  { label: 'Oli Shock Depan', category: 'safety', intervalKm: 15000, intervalMonths: 15, estimatedCost: 75000 }
];

export const MaintenanceScheduleModal = ({
  isOpen,
  onClose,
  schedule = null,
  mode = 'edit', // 'edit' | 'create'
  onSaved
}) => {
  const {
    fuelSettings,
    saveMaintenanceSchedule,
    deleteMaintenanceSchedule
  } = useApp();

  const isCreate = mode === 'create' || !schedule;
  const currentOdo = Number(fuelSettings?.currentOdometer) || 0;

  const [label, setLabel] = useState('');
  const [category, setCategory] = useState('other');
  const [intervalKm, setIntervalKm] = useState('2000');
  const [intervalMonths, setIntervalMonths] = useState('2');
  const [lastServiceKm, setLastServiceKm] = useState('');
  const [lastServiceDate, setLastServiceDate] = useState('');
  const [lastBrand, setLastBrand] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setIsSaving(false);

    if (!isCreate && schedule) {
      setLabel(schedule.label || '');
      setCategory(schedule.category || 'other');
      setIntervalKm(String(schedule.intervalKm ?? 2000));
      setIntervalMonths(String(schedule.intervalMonths ?? 2));
      setLastServiceKm(
        schedule.lastServiceKm !== null && schedule.lastServiceKm !== undefined
          ? String(schedule.lastServiceKm)
          : ''
      );
      setLastServiceDate(schedule.lastServiceDate || '');
      setLastBrand(schedule.lastBrand || '');
      setIsActive(schedule.isActive !== false);
    } else {
      setLabel('');
      setCategory('other');
      setIntervalKm('5000');
      setIntervalMonths('6');
      setLastServiceKm('');
      setLastServiceDate('');
      setLastBrand('');
      setIsActive(true);
    }
  }, [isOpen, isCreate, schedule]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleApplyIdea = (idea) => {
    setLabel(idea.label);
    setCategory(idea.category);
    setIntervalKm(String(idea.intervalKm));
    setIntervalMonths(String(idea.intervalMonths));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSaving || !label.trim()) return;

    setIsSaving(true);
    try {
      await saveMaintenanceSchedule({
        ...(schedule || {}),
        componentKey: isCreate ? undefined : schedule.componentKey,
        label: label.trim(),
        category,
        intervalKm: Math.max(0, Number(intervalKm) || 0),
        intervalMonths: Math.max(0, Number(intervalMonths) || 0),
        lastServiceKm: lastServiceKm !== '' ? Math.max(0, Number(lastServiceKm)) : null,
        lastServiceDate: lastServiceDate || null,
        lastBrand: lastBrand.trim(),
        isActive,
        isCustom: isCreate ? true : Boolean(schedule?.isCustom)
      });
      onSaved?.(
        isCreate
          ? `Komponen "${label.trim()}" ditambahkan`
          : `Pengaturan ${label.trim()} diperbarui`
      );
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteCustom = async () => {
    if (!schedule?.isCustom || !schedule?.componentKey) return;
    await deleteMaintenanceSchedule(schedule.componentKey);
    onSaved?.(`Komponen "${schedule.label}" dihapus`);
    onClose();
  };

  return (
    <div
      className="fn-dialog-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="mt-sched-modal-title"
    >
      <div
        className="fn-dialog-shell mt-modal-shell"
        style={{ maxWidth: 460 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="fn-modal-header">
          <div className="fn-modal-header-left">
            <div className="mt-modal-icon-badge">
              {isCreate ? <Plus size={18} /> : <Sliders size={18} />}
            </div>
            <div>
              <h3 id="mt-sched-modal-title" className="fn-modal-title">
                {isCreate ? 'Tambah Komponen Custom' : `Atur ${schedule?.label}`}
              </h3>
              <p className="fn-modal-subtitle">
                {isCreate
                  ? 'Pantau komponen tambahan sesuai kebutuhan motormu'
                  : 'Sesuaikan interval pengingat & posisi servis terakhir'}
              </p>
            </div>
          </div>
          <button
            type="button"
            className="fn-modal-close"
            onClick={onClose}
            aria-label="Tutup modal"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-modal-form">
          <div className="fn-modal-body mt-modal-body">
            {/* Manufacturer Tip (Heuristic #10 Help & Documentation) */}
            {!isCreate && schedule?.tip && (
              <div className="mt-tip-banner">
                <Info size={15} />
                <p>{schedule.tip}</p>
              </div>
            )}

            {/* Quick Idea Presets when creating custom component */}
            {isCreate && (
              <div className="mt-field-group">
                <label className="mt-field-label">Saran Komponen Populer</label>
                <div className="mt-preset-scroll">
                  {CUSTOM_COMPONENT_IDEAS.map((idea) => (
                    <button
                      key={idea.label}
                      type="button"
                      className={`mt-mini-pill ${label === idea.label ? 'is-active' : ''}`}
                      onClick={() => handleApplyIdea(idea)}
                    >
                      + {idea.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Component Name & Category */}
            {(isCreate || schedule?.isCustom) && (
              <div className="mt-two-col">
                <div className="mt-field-group">
                  <label htmlFor="mt-sched-name" className="mt-field-label">
                    Nama Komponen <span className="mt-req">*</span>
                  </label>
                  <input
                    id="mt-sched-name"
                    type="text"
                    className="mt-input"
                    placeholder="Contoh: Air Radiator"
                    value={label}
                    onChange={(e) => setLabel(e.target.value)}
                    required
                  />
                </div>

                <div className="mt-field-group">
                  <label htmlFor="mt-sched-cat" className="mt-field-label">
                    Kategori
                  </label>
                  <select
                    id="mt-sched-cat"
                    className="mt-input"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                  >
                    {Object.values(MAINTENANCE_CATEGORIES).map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {/* Dual-Trigger Interval Inputs */}
            <div className="mt-section-divider">
              <span>Batas Interval Pengingat (Mana Lebih Dulu)</span>
            </div>

            <div className="mt-two-col">
              <div className="mt-field-group">
                <label htmlFor="mt-sched-km" className="mt-field-label">
                  <Gauge size={13} />
                  <span>Setiap Jarak (km)</span>
                </label>
                <input
                  id="mt-sched-km"
                  type="number"
                  min="0"
                  step="100"
                  className="mt-input"
                  value={intervalKm}
                  onChange={(e) => setIntervalKm(e.target.value)}
                />
              </div>

              <div className="mt-field-group">
                <label htmlFor="mt-sched-months" className="mt-field-label">
                  <Calendar size={13} />
                  <span>Setiap Waktu (bulan)</span>
                </label>
                <input
                  id="mt-sched-months"
                  type="number"
                  min="0"
                  max="60"
                  className="mt-input"
                  value={intervalMonths}
                  onChange={(e) => setIntervalMonths(e.target.value)}
                />
              </div>
            </div>

            {/* Baseline Last Service (Allows initial setup without fake transaction) */}
            <div className="mt-section-divider">
              <span>Posisi Servis Terakhir (Atur Awal Tanpa Transaksi)</span>
            </div>

            <div className="mt-two-col">
              <div className="mt-field-group">
                <label htmlFor="mt-sched-last-km" className="mt-field-label">
                  KM Terakhir Diservis
                </label>
                <input
                  id="mt-sched-last-km"
                  type="number"
                  min="0"
                  className="mt-input"
                  placeholder={currentOdo > 0 ? `Saat ini: ${currentOdo}` : 'Contoh: 12000'}
                  value={lastServiceKm}
                  onChange={(e) => setLastServiceKm(e.target.value)}
                />
              </div>

              <div className="mt-field-group">
                <label htmlFor="mt-sched-last-date" className="mt-field-label">
                  Tanggal Terakhir Diservis
                </label>
                <input
                  id="mt-sched-last-date"
                  type="date"
                  className="mt-input"
                  value={lastServiceDate}
                  onChange={(e) => setLastServiceDate(e.target.value)}
                />
              </div>
            </div>

            <div className="mt-field-group">
              <label htmlFor="mt-sched-brand" className="mt-field-label">
                <Droplets size={13} />
                <span>Merek Oli / Part Terakhir (Opsional)</span>
              </label>
              <input
                id="mt-sched-brand"
                type="text"
                className="mt-input"
                placeholder="Contoh: AHM MPX2, IRC Fasti"
                value={lastBrand}
                onChange={(e) => setLastBrand(e.target.value)}
              />
            </div>

            {!isCreate && (
              <div className="mt-toggle-row">
                <div>
                  <span className="mt-sync-title">Aktifkan Pengingat Komponen Ini</span>
                  <span className="mt-sync-desc">
                    Nonaktifkan jika kamu tidak ingin memantau komponen ini di dashboard
                  </span>
                </div>
                <label className="mt-switch">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                  />
                  <span className="mt-switch-slider" />
                </label>
              </div>
            )}
          </div>

          <div className="fn-modal-footer mt-modal-footer">
            {!isCreate && schedule?.isCustom ? (
              <button
                type="button"
                className="mt-btn-danger-ghost"
                onClick={handleDeleteCustom}
              >
                <Trash2 size={14} />
                <span>Hapus</span>
              </button>
            ) : (
              <button type="button" className="mt-btn-ghost" onClick={onClose}>
                Batal
              </button>
            )}

            <button
              type="submit"
              className="mt-btn-primary"
              disabled={isSaving || !label.trim()}
            >
              <Check size={15} />
              <span>{isSaving ? 'Menyimpan...' : isCreate ? 'Tambah Komponen' : 'Simpan Pengaturan'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default MaintenanceScheduleModal;
