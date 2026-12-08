import React, { useState, useEffect } from 'react';
import {
  X,
  Settings,
  RefreshCw,
  Check,
  Bike,
  Sliders,
  Fuel,
  Info,
  Sparkles,
  Gauge,
  Compass
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

const INDONESIA_PROVINCES = [
  { slug: 'jawa-timur', name: 'Jawa Timur' },
  { slug: 'dki-jakarta', name: 'DKI Jakarta' },
  { slug: 'jawa-barat', name: 'Jawa Barat' },
  { slug: 'jawa-tengah', name: 'Jawa Tengah' },
  { slug: 'di-yogyakarta', name: 'D.I. Yogyakarta' },
  { slug: 'banten', name: 'Banten' },
  { slug: 'bali', name: 'Bali' },
  { slug: 'sumatera-utara', name: 'Sumatera Utara' },
  { slug: 'sumatera-barat', name: 'Sumatera Barat' },
  { slug: 'sumatera-selatan', name: 'Sumatera Selatan' },
  { slug: 'riau', name: 'Riau' },
  { slug: 'lampung', name: 'Lampung' },
  { slug: 'kalimantan-timur', name: 'Kalimantan Timur' },
  { slug: 'kalimantan-barat', name: 'Kalimantan Barat' },
  { slug: 'kalimantan-selatan', name: 'Kalimantan Selatan' },
  { slug: 'sulawesi-selatan', name: 'Sulawesi Selatan' },
  { slug: 'sulawesi-utara', name: 'Sulawesi Utara' },
  { slug: 'nusa-tenggara-barat', name: 'Nusa Tenggara Barat' },
  { slug: 'nusa-tenggara-timur', name: 'Nusa Tenggara Timur' }
];

const MOTOR_PRESETS = [
  { name: 'Beat / Scoopy', capacity: 4.2, type: 'Matic' },
  { name: 'Vario 125 / 160', capacity: 5.5, type: 'Matic' },
  { name: 'NMAX / Aerox', capacity: 7.1, type: 'Matic' },
  { name: 'PCX 160', capacity: 8.1, type: 'Matic' },
  { name: 'CB150R / Vixion', capacity: 12.0, type: 'Sport' },
  { name: 'CBR / R15', capacity: 11.0, type: 'Sport' },
  { name: 'Supra X / Revo', capacity: 4.0, type: 'Bebek' }
];

const MOTOR_TYPES = [
  { id: 'Matic', name: 'Skuter Matic', desc: 'Dek rata', icon: Bike },
  { id: 'Sport', name: 'Motor Sport', desc: 'Tangki depan', icon: Gauge },
  { id: 'Bebek', name: 'Motor Bebek', desc: 'Sayap depan', icon: Compass }
];

export const FuelSettingsModal = ({ isOpen, onClose, fuelSettings, initialTab = 'motor' }) => {
  const { updateFuelSettings, fetchFuelPrices } = useApp();

  const [activeSubtab, setActiveSubtab] = useState(initialTab);
  const [motorName, setMotorName] = useState(fuelSettings?.motorName || 'Motor Saya');
  const [motorType, setMotorType] = useState(fuelSettings?.motorType || 'Matic');
  const [tankCapacity, setTankCapacity] = useState(String(fuelSettings?.tankCapacity || 4.2));
  const [currentTankLevel, setCurrentTankLevel] = useState(Number(fuelSettings?.currentTankLevel) || 50);
  const [currentOdometer, setCurrentOdometer] = useState(String(fuelSettings?.currentOdometer || 0));

  const [provinceSlug, setProvinceSlug] = useState(fuelSettings?.provinceSlug || 'jawa-timur');
  const [manualOverride, setManualOverride] = useState(false);
  const [isFetchingPrices, setIsFetchingPrices] = useState(false);
  const [syncFeedback, setSyncFeedback] = useState(null);

  const [customPrices, setCustomPrices] = useState({
    pertalite: fuelSettings?.fuelPrices?.pertalite || 10000,
    pertamax_90: fuelSettings?.fuelPrices?.pertamax_90 || 15950,
    pertamax_green: fuelSettings?.fuelPrices?.pertamax_green || 19150,
    pertamax_turbo: fuelSettings?.fuelPrices?.pertamax_turbo || 19600
  });

  // Always sync latest settings cleanly when opened
  useEffect(() => {
    if (!isOpen) return;
    setActiveSubtab(initialTab || 'motor');
    setMotorName(fuelSettings?.motorName || 'Motor Saya');
    setMotorType(fuelSettings?.motorType || 'Matic');
    setTankCapacity(String(fuelSettings?.tankCapacity || 4.2));
    setCurrentTankLevel(Number(fuelSettings?.currentTankLevel ?? 50));
    setCurrentOdometer(String(fuelSettings?.currentOdometer || 0));
    setProvinceSlug(fuelSettings?.provinceSlug || 'jawa-timur');
    setCustomPrices({
      pertalite: fuelSettings?.fuelPrices?.pertalite || 10000,
      pertamax_90: fuelSettings?.fuelPrices?.pertamax_90 || 15950,
      pertamax_green: fuelSettings?.fuelPrices?.pertamax_green || 19150,
      pertamax_turbo: fuelSettings?.fuelPrices?.pertamax_turbo || 19600
    });
    setSyncFeedback(null);
  }, [isOpen, fuelSettings, initialTab]);

  // Escape key closes cleanly
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleApplyPreset = (preset) => {
    setTankCapacity(String(preset.capacity));
    setMotorType(preset.type);
    if (motorName === 'Motor Saya' || motorName === '') {
      setMotorName(preset.name.split('/')[0].trim());
    }
  };

  const handlePriceSync = async () => {
    setIsFetchingPrices(true);
    setSyncFeedback(null);
    try {
      const res = await fetchFuelPrices(provinceSlug);
      if (res.success) {
        setCustomPrices(res.prices);
        setSyncFeedback({
          type: 'success',
          message: 'Harga BBM berhasil disinkronkan sesuai wilayah Pertamina.'
        });
      } else {
        setSyncFeedback({
          type: 'error',
          message: res.error || 'Gagal mengambil data harga BBM.'
        });
      }
    } catch {
      setSyncFeedback({
        type: 'error',
        message: 'Koneksi gagal saat memperbarui data harga Pertamina.'
      });
    } finally {
      setIsFetchingPrices(false);
    }
  };

  const handleSave = (e) => {
    e.preventDefault();
    const selProvince = INDONESIA_PROVINCES.find((p) => p.slug === provinceSlug);

    updateFuelSettings({
      motorName: motorName.trim() || 'Motor Saya',
      motorType,
      tankCapacity: Number(tankCapacity) || 4.2,
      currentTankLevel: Number(currentTankLevel),
      currentOdometer: Number(currentOdometer) || 0,
      provinceSlug,
      provinceName: selProvince?.name || 'Jawa Timur',
      fuelPrices: customPrices
    });

    onClose();
  };

  return (
    <div
      className="fn-dialog-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="fuelset-modal-title"
    >
      <div
        className="fn-dialog-shell fn-qa-shell"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Precision Header */}
        <div className="fn-modal-header">
          <div className="fn-modal-header-left">
            <div className="fn-paybill-header-icon">
              <Settings size={18} />
            </div>
            <div>
              <h3 id="fuelset-modal-title" className="fn-modal-title">
                Pengaturan Motor &amp; BBM
              </h3>
              <p className="fn-modal-subtitle">
                Atur profil kendaraan, kalibrasi tangki, dan wilayah harga
              </p>
            </div>
          </div>
          <button
            type="button"
            className="fn-modal-close"
            onClick={onClose}
            aria-label="Tutup modal"
            title="Tutup (Esc)"
          >
            <X size={16} />
          </button>
        </div>

        {/* Pinned Segmented Tab Bar */}
        <div className="fn-qa-nav-wrap">
          <div className="fn-qa-domain-bar" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeSubtab === 'motor'}
              className={`fn-qa-domain-btn ${activeSubtab === 'motor' ? 'active' : ''}`}
              onClick={() => setActiveSubtab('motor')}
            >
              <Bike size={15} />
              <span>Profil &amp; Tangki</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeSubtab === 'prices'}
              className={`fn-qa-domain-btn ${activeSubtab === 'prices' ? 'active' : ''}`}
              onClick={() => setActiveSubtab('prices')}
            >
              <Fuel size={14} />
              <span>Wilayah &amp; Harga</span>
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <form id="fuel-settings-form" onSubmit={handleSave} className="fn-modal-body fn-qa-form">
          {activeSubtab === 'motor' && (
            <>
              <div className="fn-field">
                <label htmlFor="fs-motor-name" className="fn-field-label">
                  Nama Kendaraan
                </label>
                <input
                  id="fs-motor-name"
                  type="text"
                  className="fn-input"
                  placeholder="cth: Honda Beat Deluxe / Vario 160"
                  value={motorName}
                  onChange={(e) => setMotorName(e.target.value)}
                  required
                />
              </div>

              {/* Clean Vector Motor Type Selector (Zero raw emojis) */}
              <div className="fn-field">
                <label className="fn-field-label">
                  <span>Tipe Motor</span>
                  <span className="fn-field-optional">Menyesuaikan visual tangki</span>
                </label>
                <div className="fn-fuel-type-grid">
                  {MOTOR_TYPES.map((mt) => {
                    const IconComp = mt.icon;
                    const isActive = motorType === mt.id;
                    return (
                      <button
                        key={mt.id}
                        type="button"
                        className={`fn-fuel-mtype-btn ${isActive ? 'active' : ''}`}
                        onClick={() => setMotorType(mt.id)}
                      >
                        <span className="fn-fuel-mtype-ico">
                          <IconComp size={17} />
                        </span>
                        <strong>{mt.name}</strong>
                        <span>{mt.desc}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Capacity & Odometer */}
              <div className="fn-form-row-2">
                <div className="fn-field">
                  <label htmlFor="fs-cap-input" className="fn-field-label">
                    Kapasitas Tangki (Liter)
                  </label>
                  <input
                    id="fs-cap-input"
                    type="number"
                    step="0.1"
                    min="1"
                    max="40"
                    className="fn-input"
                    value={tankCapacity}
                    onChange={(e) => setTankCapacity(e.target.value)}
                    required
                  />
                </div>

                <div className="fn-field">
                  <label htmlFor="fs-odo-input" className="fn-field-label">
                    Odometer Saat Ini (km)
                  </label>
                  <input
                    id="fs-odo-input"
                    type="number"
                    min="0"
                    className="fn-input"
                    placeholder="cth: 14640"
                    value={currentOdometer}
                    onChange={(e) => setCurrentOdometer(e.target.value)}
                  />
                </div>
              </div>

              {/* Quick Motor Presets */}
              <div className="fn-field">
                <label className="fn-field-label">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                    <Sparkles size={12} color="#1665D8" />
                    Preset Motor Populer
                  </span>
                </label>
                <div className="fn-preset-chips">
                  {MOTOR_PRESETS.map((mp) => {
                    const isMatch =
                      Number(tankCapacity) === mp.capacity && motorType === mp.type;
                    return (
                      <button
                        key={mp.name}
                        type="button"
                        className={`fn-preset-chip ${isMatch ? 'active' : ''}`}
                        onClick={() => handleApplyPreset(mp)}
                      >
                        {mp.name} ({mp.capacity}L)
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Tank Level Calibration Slider */}
              <div className="fn-fuel-calib-box">
                <div className="fn-qa-field-head">
                  <label className="fn-field-label">Kalibrasi Level Tangki</label>
                  <span className="fn-qa-liter-pill">
                    {currentTankLevel}% (~
                    {((currentTankLevel / 100) * Number(tankCapacity || 4.2)).toFixed(1)} L)
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={currentTankLevel}
                  onChange={(e) => setCurrentTankLevel(Number(e.target.value))}
                  className="fn-bset-range"
                  style={{
                    '--slider-color':
                      currentTankLevel > 50
                        ? '#10B981'
                        : currentTankLevel >= 25
                        ? '#F59E0B'
                        : '#EF4444',
                    '--slider-pct': `${currentTankLevel}%`
                  }}
                />
                <div className="fn-fuel-slider-ticks">
                  <span>E (Kosong)</span>
                  <span>½ (Setengah)</span>
                  <span>F (Penuh)</span>
                </div>
              </div>
            </>
          )}

          {activeSubtab === 'prices' && (
            <>
              <div className="fn-fuel-sync-card">
                <div className="fn-qa-field-head">
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
                    <img
                      src="/assets/icons/pertamina-emblem.svg"
                      alt="Pertamina"
                      style={{ width: '16px', height: '13px', objectFit: 'contain' }}
                    />
                    <strong style={{ fontSize: '13px', color: '#0F172A' }}>
                      Sinkronisasi Resmi Pertamina
                    </strong>
                  </div>
                  <button
                    type="button"
                    onClick={handlePriceSync}
                    disabled={isFetchingPrices}
                    className="fn-fuel-sync-btn"
                  >
                    <RefreshCw size={12} className={isFetchingPrices ? 'animate-spin' : ''} />
                    <span>{isFetchingPrices ? 'Menyinkron...' : 'Perbarui'}</span>
                  </button>
                </div>

                <div className="fn-field">
                  <label htmlFor="fs-province-select" className="fn-field-label">
                    Provinsi Wilayah SPBU
                  </label>
                  <select
                    id="fs-province-select"
                    className="fn-input"
                    value={provinceSlug}
                    onChange={(e) => setProvinceSlug(e.target.value)}
                  >
                    {INDONESIA_PROVINCES.map((p) => (
                      <option key={p.slug} value={p.slug}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                {syncFeedback && (
                  <div
                    className={`fn-fuel-feedback ${
                      syncFeedback.type === 'success' ? 'ok' : 'err'
                    }`}
                  >
                    {syncFeedback.type === 'success' ? <Check size={13} /> : <Info size={13} />}
                    <span>{syncFeedback.message}</span>
                  </div>
                )}
              </div>

              <div className="fn-field">
                <div className="fn-qa-field-head">
                  <label className="fn-field-label">Harga Aktif per Liter (Rp)</label>
                  <button
                    type="button"
                    onClick={() => setManualOverride((p) => !p)}
                    className="fn-bset-equal-btn"
                  >
                    <Sliders size={12} />
                    <span>{manualOverride ? 'Kunci Otomatis' : 'Edit Manual'}</span>
                  </button>
                </div>

                <div className="fn-form-row-2">
                  {[
                    { key: 'pertalite', label: 'Pertalite (RON 90)', color: '#10B981' },
                    { key: 'pertamax_90', label: 'Pertamax (RON 92)', color: '#0284C7' },
                    { key: 'pertamax_green', label: 'Green 95 (RON 95)', color: '#0D9488' },
                    { key: 'pertamax_turbo', label: 'Turbo (RON 98)', color: '#DC2626' }
                  ].map((item) => (
                    <div key={item.key} className="fn-fuel-price-edit-box">
                      <span className="fn-fuel-price-edit-lbl" style={{ color: item.color }}>
                        {item.label}
                      </span>
                      <div className="fn-input-prefix-wrap">
                        <span className="fn-input-prefix">Rp</span>
                        <input
                          type="number"
                          disabled={!manualOverride}
                          value={customPrices[item.key]}
                          onChange={(e) =>
                            setCustomPrices({
                              ...customPrices,
                              [item.key]: Number(e.target.value)
                            })
                          }
                          className="fn-input has-prefix"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </form>

        {/* Precision Sticky Footer */}
        <div className="fn-modal-footer">
          <button type="button" className="fn-outline-btn" onClick={onClose}>
            Batal
          </button>
          <button type="submit" form="fuel-settings-form" className="fn-primary-btn">
            <Check size={15} />
            <span>Simpan Pengaturan</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default FuelSettingsModal;
