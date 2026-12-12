import React, { useState, useEffect, useMemo } from 'react';
import {
  ArrowLeft,
  Plus,
  Settings,
  Activity,
  Clock,
  MapPin,
  RefreshCw,
  Fuel,
  Wrench,
  Zap,
  ArrowUpRight
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { maskMoney } from '../../utils/formatters';
import MotorTankVisual from './MotorTankVisual';
import FuelLogModal from './FuelLogModal';
import FuelHistoryList from './FuelHistoryList';
import FuelEfficiencyCard from './FuelEfficiencyCard';
import FuelSettingsModal from './FuelSettingsModal';

const FUEL_META = {
  pertalite: { name: 'Pertalite', ron: 'RON 90', color: '#10B981' },
  pertamax_90: { name: 'Pertamax', ron: 'RON 92', color: '#0284C7' },
  pertamax_green: { name: 'Green 95', ron: 'RON 95', color: '#0D9488' },
  pertamax_turbo: { name: 'Turbo', ron: 'RON 98', color: '#DC2626' }
};

export const FuelDashboard = ({ onBack }) => {
  const {
    fuelLogs = [],
    fuelSettings = {},
    fetchFuelPrices,
    isBalanceVisible = true,
    setExtrasSubtab,
    maintenanceAlertCount = 0
  } = useApp();

  const [mobileTab, setMobileTab] = useState('efficiency'); // 'efficiency' | 'history'
  const [isLogModalOpen, setIsLogModalOpen] = useState(false);
  const [selectedFuelTypeForModal, setSelectedFuelTypeForModal] = useState('pertalite');
  const [editingLog, setEditingLog] = useState(null);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [settingsInitialTab, setSettingsInitialTab] = useState('motor');
  const [isRefreshingPrice, setIsRefreshingPrice] = useState(false);

  // Auto-fetch fuel prices on mount if lastPriceSync is null
  useEffect(() => {
    if (!fuelSettings?.lastPriceSync) {
      fetchFuelPrices(fuelSettings?.provinceSlug || 'jawa-timur').catch(() => {});
    }
  }, []);

  const prices = fuelSettings?.fuelPrices || {
    pertalite: 10000,
    pertamax_90: 15950,
    pertamax_green: 19150,
    pertamax_turbo: 19600
  };

  const livePrices = [
    { id: 'pertalite', name: 'Pertalite', ron: 'RON 90', price: prices.pertalite, color: '#10B981' },
    { id: 'pertamax_90', name: 'Pertamax', ron: 'RON 92', price: prices.pertamax_90, color: '#0284C7' },
    { id: 'pertamax_green', name: 'Green 95', ron: 'RON 95', price: prices.pertamax_green, color: '#0D9488' },
    { id: 'pertamax_turbo', name: 'Turbo', ron: 'RON 98', price: prices.pertamax_turbo, color: '#DC2626' }
  ];

  // Unified real-time telemetry (eliminates hardcoded 42 km/L contradiction)
  const telemetry = useMemo(() => {
    const totalSpent = fuelLogs.reduce((s, l) => s + (Number(l.amount) || 0), 0);
    const totalLiters = fuelLogs.reduce((s, l) => s + (Number(l.liters) || 0), 0);

    const sortedByDateDesc = [...fuelLogs].sort(
      (a, b) => new Date(b.date || 0) - new Date(a.date || 0)
    );
    const latestLog = sortedByDateDesc[0] || null;

    const validOdoLogs = [...fuelLogs]
      .filter((l) => l.odometer !== null && l.odometer !== undefined && Number(l.odometer) > 0)
      .sort((a, b) => new Date(a.date) - new Date(b.date));

    let totalDist = 0;
    let totalEffLiters = 0;
    for (let i = 1; i < validOdoLogs.length; i++) {
      const dist = Number(validOdoLogs[i].odometer) - Number(validOdoLogs[i - 1].odometer);
      const liters = Number(validOdoLogs[i].liters) || 0;
      if (dist > 0 && liters > 0) {
        totalDist += dist;
        totalEffLiters += liters;
      }
    }

    const isRealEfficiency = totalDist > 0 && totalEffLiters > 0;
    const avgEfficiency = isRealEfficiency
      ? Number((totalDist / totalEffLiters).toFixed(1))
      : 42;

    const latestFuelPrice = latestLog?.pricePerLiter
      ? Number(latestLog.pricePerLiter)
      : prices[latestLog?.fuelType || 'pertalite'] || 10000;

    const costPerKm =
      isRealEfficiency && avgEfficiency > 0
        ? Math.round(latestFuelPrice / avgEfficiency)
        : null;

    const effRatingLabel = !isRealEfficiency
      ? 'Estimasi standar'
      : avgEfficiency >= 42
      ? 'Sangat Irit'
      : avgEfficiency >= 32
      ? 'Normal'
      : 'Agak Boros';

    return {
      totalSpent,
      totalLiters,
      latestLog,
      avgEfficiency,
      isRealEfficiency,
      costPerKm,
      effRatingLabel
    };
  }, [fuelLogs, prices]);

  const handleOpenLogModal = (fuelTypeId = null) => {
    setEditingLog(null);
    setSelectedFuelTypeForModal(fuelTypeId || telemetry.latestLog?.fuelType || 'pertalite');
    setIsLogModalOpen(true);
  };

  const handleEditLog = (log) => {
    setEditingLog(log);
    setIsLogModalOpen(true);
  };

  const handleOpenSettings = (tab = 'motor') => {
    setSettingsInitialTab(tab);
    setIsSettingsModalOpen(true);
  };

  const handleRefreshPrices = async () => {
    if (isRefreshingPrice) return;
    setIsRefreshingPrice(true);
    try {
      await fetchFuelPrices(fuelSettings?.provinceSlug || 'jawa-timur');
    } catch {
      // silent fallback
    } finally {
      setIsRefreshingPrice(false);
    }
  };

  const latestMeta = telemetry.latestLog
    ? FUEL_META[telemetry.latestLog.fuelType] || FUEL_META.pertalite
    : FUEL_META.pertalite;

  const latestDateFormatted = telemetry.latestLog?.date
    ? new Date(telemetry.latestLog.date).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      })
    : '';

  return (
    <div className="fn-fuel-root animate-fade-in">
      {/* Mobile-Only Compact Topbar (< 1024px) */}
      <div className="fn-fuel-mobile-topbar">
        <button
          type="button"
          className="btn-fuel-back"
          onClick={onBack}
          aria-label="Kembali ke menu lainnya"
          title="Kembali"
        >
          <ArrowLeft size={18} />
        </button>

        <div className="fn-fuel-mobile-title-wrap">
          <h2>BBM &amp; Kendaraan</h2>
          <button
            type="button"
            className="fn-fuel-loc-pill"
            onClick={() => handleOpenSettings('prices')}
          >
            <MapPin size={11} />
            <span>{fuelSettings?.provinceName || 'Jawa Timur'}</span>
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            type="button"
            className="btn-fuel-icon-action"
            onClick={() => setExtrasSubtab('maintenance')}
            aria-label="Buka Servis & Ganti Oli"
            title="Servis & Ganti Oli"
            style={{ position: 'relative' }}
          >
            <Wrench size={16} />
            {maintenanceAlertCount > 0 && (
              <span
                style={{
                  position: 'absolute',
                  top: 5,
                  right: 5,
                  width: 8,
                  height: 8,
                  borderRadius: 999,
                  background: '#EF4444'
                }}
              />
            )}
          </button>
          <button
            type="button"
            className="btn-fuel-icon-action"
            onClick={() => handleOpenSettings('motor')}
            aria-label="Pengaturan motor dan bensin"
            title="Pengaturan Motor & Harga"
          >
            <Settings size={17} />
          </button>
        </div>
      </div>

      {/* Desktop Contextual Header (>= 1024px) */}
      <div className="fn-desktop-header fn-fuel-desktop-head">
        <div className="fn-desktop-header-text">
          <h2>BBM &amp; Kendaraan</h2>
          <p>
            {fuelSettings?.motorName || 'Motor Saya'} ({fuelSettings?.motorType || 'Matic'}) · Wilayah{' '}
            {fuelSettings?.provinceName || 'Jawa Timur'}
          </p>
        </div>
        <div className="fn-desktop-header-actions">
          <button
            type="button"
            className="fn-outline-btn"
            onClick={() => setExtrasSubtab('maintenance')}
            title="Cek jadwal servis & ganti oli motor"
          >
            <Wrench size={14} />
            <span>Servis &amp; Oli</span>
            {maintenanceAlertCount > 0 && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  minWidth: 18,
                  height: 18,
                  padding: '0 5px',
                  borderRadius: 999,
                  background: '#EF4444',
                  color: '#FFFFFF',
                  fontSize: 11,
                  fontWeight: 800
                }}
              >
                {maintenanceAlertCount}
              </span>
            )}
          </button>
          <button
            type="button"
            className="fn-outline-btn"
            onClick={() => handleOpenSettings('motor')}
          >
            <Settings size={14} />
            <span>Pengaturan Motor</span>
          </button>
          <button
            type="button"
            className="fn-primary-btn"
            onClick={() => handleOpenLogModal()}
          >
            <Plus size={15} />
            <span>Catat Isi Bensin</span>
          </button>
        </div>
      </div>

      {/* ROW 1: EXECUTIVE VEHICLE STAGE (Motor Showcase + Obsidian-Ink Pulse & Latest Refill) */}
      <div className="fn-fuel-hero-grid">
        {/* Left: Sculpted Motorcycle & Liquid Tank Visual */}
        <MotorTankVisual
          tankLevel={fuelSettings?.currentTankLevel ?? 65}
          tankCapacity={fuelSettings?.tankCapacity || 4.2}
          motorName={fuelSettings?.motorName || 'Motor Saya'}
          motorType={fuelSettings?.motorType || 'Matic'}
          avgEfficiency={telemetry.avgEfficiency}
          isRealEfficiency={telemetry.isRealEfficiency}
          currentOdometer={fuelSettings?.currentOdometer || 0}
          onEditCapacity={() => handleOpenSettings('motor')}
        />

        {/* Mobile Quick Primary CTA right below Motor Visual */}
        <div className="fn-fuel-mobile-cta-wrap">
          <button
            type="button"
            className="fn-primary-btn fn-fuel-mobile-cta"
            onClick={() => handleOpenLogModal()}
          >
            <Plus size={16} />
            <span>Catat Isi Bensin</span>
          </button>
        </div>

        {/* Right: Obsidian-Ink Fuel Pulse + Latest Refill Card */}
        <div className="fn-fuel-kpi-stack">
          <div className="fn-fuel-pulse-card">
            <div className="fn-fuel-pulse-top">
              <div className="fn-fuel-pulse-tag">
                <span className="fn-fuel-pulse-dot" />
                <span>Total Pengeluaran BBM</span>
              </div>
              <span className="fn-fuel-pulse-pill">
                {fuelLogs.length} pengisian · {telemetry.totalLiters.toFixed(1)} L
              </span>
            </div>

            <div className="fn-fuel-pulse-amount">
              {maskMoney(telemetry.totalSpent, isBalanceVisible)}
            </div>

            <div className="fn-fuel-pulse-metrics">
              <div className="fn-fuel-pulse-col">
                <span className="fn-fuel-pulse-lbl">Efisiensi Motor</span>
                <div className="fn-fuel-pulse-val-row">
                  <strong>
                    {telemetry.isRealEfficiency ? `${telemetry.avgEfficiency} km/L` : '—'}
                  </strong>
                  <span className="fn-fuel-pulse-badge">{telemetry.effRatingLabel}</span>
                </div>
              </div>
              <div className="fn-fuel-pulse-div" />
              <div className="fn-fuel-pulse-col align-right">
                <span className="fn-fuel-pulse-lbl">Estimasi Biaya / km</span>
                <div className="fn-fuel-pulse-val-row align-right">
                  <strong>
                    {telemetry.costPerKm
                      ? isBalanceVisible
                        ? `Rp ${telemetry.costPerKm.toLocaleString('id-ID')}/km`
                        : 'Rp •••/km'
                      : '—'}
                  </strong>
                </div>
              </div>
            </div>
          </div>

          {/* Latest Refill Quick-Action Card (Recognition over Recall) */}
          <div className="fn-fuel-latest-card">
            {telemetry.latestLog ? (
              <>
                <div className="fn-fuel-latest-top">
                  <span className="fn-fuel-latest-eyebrow">Pengisian Terakhir</span>
                  <span
                    className="fn-fuel-latest-chip"
                    style={{
                      color: latestMeta.color,
                      backgroundColor: `${latestMeta.color}16`
                    }}
                  >
                    {latestMeta.name} · {latestMeta.ron}
                  </span>
                </div>

                <div className="fn-fuel-latest-body">
                  <div className="fn-fuel-latest-main">
                    <strong>{maskMoney(telemetry.latestLog.amount, isBalanceVisible)}</strong>
                    <span>+{Number(telemetry.latestLog.liters || 0).toFixed(2)} Liter</span>
                  </div>
                  <div className="fn-fuel-latest-meta">
                    {latestDateFormatted}
                    {telemetry.latestLog.station ? ` · ${telemetry.latestLog.station}` : ''}
                  </div>
                </div>

                <button
                  type="button"
                  className="fn-outline-btn fn-fuel-repeat-btn"
                  onClick={() => handleOpenLogModal(telemetry.latestLog.fuelType)}
                >
                  <Zap size={13} />
                  <span>Isi {latestMeta.name} Lagi</span>
                </button>
              </>
            ) : (
              <div className="fn-fuel-latest-empty">
                <div className="fn-fuel-latest-empty-ico">
                  <Fuel size={18} />
                </div>
                <div>
                  <strong>Belum Ada Pengisian Tercatat</strong>
                  <p>Catat isi bensin pertamamu untuk mulai melacak efisiensi km/L.</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ROW 2: MODERN UNIFIED LIVE HARGA PERTAMINA BOARD (ZERO LEFT-BORDER SLOP) */}
      <section className="fn-fuel-prices-card">
        <div className="fn-fuel-prices-head">
          <div className="fn-fuel-prices-title-wrap">
            <img
              src="/assets/icons/pertamina-emblem.svg"
              alt="Pertamina"
              className="fuel-pertamina-card-logo"
            />
            <div>
              <div className="fn-fuel-prices-title-line">
                <h3>Harga BBM Pertamina</h3>
                <span className="fn-fuel-live-badge">
                  <span className="live-pulse-dot" />
                  Live
                </span>
              </div>
              <p>Pilih jenis BBM untuk langsung mencatat pengisian</p>
            </div>
          </div>

          <div className="fn-fuel-prices-actions">
            <button
              type="button"
              className="fn-fuel-prov-btn"
              onClick={() => handleOpenSettings('prices')}
              title="Ubah provinsi wilayah harga"
            >
              <MapPin size={12} />
              <span>{fuelSettings?.provinceName || 'Jawa Timur'}</span>
            </button>
            <button
              type="button"
              className="fn-fuel-refresh-btn"
              onClick={handleRefreshPrices}
              disabled={isRefreshingPrice}
              title="Perbarui harga resmi Pertamina"
              aria-label="Perbarui harga BBM"
            >
              <RefreshCw size={13} className={isRefreshingPrice ? 'animate-spin' : ''} />
              <span>{isRefreshingPrice ? 'Sinkron...' : 'Perbarui'}</span>
            </button>
          </div>
        </div>

        <div className="fn-fuel-price-board">
          {livePrices.map((item) => {
            const isRecentFuel = telemetry.latestLog?.fuelType === item.id;
            const tankCap = Number(fuelSettings?.tankCapacity) || 4.2;
            const fullTankEst = Math.round((tankCap * Number(item.price || 0)) / 1000);

            return (
              <button
                key={item.id}
                type="button"
                className={`fn-fuel-price-cell ${isRecentFuel ? 'is-recent' : ''}`}
                style={{ '--fuel-accent': item.color }}
                onClick={() => handleOpenLogModal(item.id)}
                title={`Catat pengisian ${item.name}`}
              >
                <div className="fn-fuel-cell-top">
                  <div className="fn-fuel-cell-name-group">
                    <span className="fn-fuel-cell-dot" style={{ backgroundColor: item.color }} />
                    <span className="fn-fuel-cell-name">{item.name}</span>
                  </div>
                  <span className="fn-fuel-cell-ron">{item.ron}</span>
                </div>

                <div className="fn-fuel-cell-price-row">
                  <span className="fn-fuel-cell-rp">Rp</span>
                  <strong className="fn-fuel-cell-num">
                    {Number(item.price).toLocaleString('id-ID')}
                  </strong>
                  <span className="fn-fuel-cell-unit">/L</span>
                </div>

                <div className="fn-fuel-cell-foot">
                  <span className="fn-fuel-cell-est">
                    {isRecentFuel ? (
                      <span className="fn-fuel-used-tag">Terakhir dipakai</span>
                    ) : (
                      <>Full {tankCap}L ≈ {fullTankEst}rb</>
                    )}
                  </span>
                  <span className="fn-fuel-cell-go" aria-hidden="true">
                    <ArrowUpRight size={14} />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* ROW 3: ANALYTICS & HISTORY (Tabbed on Mobile, Side-by-Side 2-Col on Desktop) */}
      <div className="fn-fuel-mobile-tabs">
        <button
          type="button"
          className={`fn-fuel-mtab-btn ${mobileTab === 'efficiency' ? 'active' : ''}`}
          onClick={() => setMobileTab('efficiency')}
        >
          <Activity size={14} />
          <span>Analisis Efisiensi</span>
        </button>
        <button
          type="button"
          className={`fn-fuel-mtab-btn ${mobileTab === 'history' ? 'active' : ''}`}
          onClick={() => setMobileTab('history')}
        >
          <Clock size={14} />
          <span>Riwayat ({fuelLogs.length})</span>
        </button>
      </div>

      <div className="fn-fuel-workspace">
        <div className={`fn-fuel-ws-col ${mobileTab === 'efficiency' ? 'mobile-show' : 'mobile-hide'}`}>
          <FuelEfficiencyCard fuelLogs={fuelLogs} fuelSettings={fuelSettings} />
        </div>
        <div className={`fn-fuel-ws-col ${mobileTab === 'history' ? 'mobile-show' : 'mobile-hide'}`}>
          <FuelHistoryList fuelLogs={fuelLogs} onEditLog={handleEditLog} />
        </div>
      </div>

      {/* Precision Modals */}
      <FuelLogModal
        key={editingLog ? `edit-${editingLog.id}` : `new-${selectedFuelTypeForModal}`}
        isOpen={isLogModalOpen}
        onClose={() => {
          setIsLogModalOpen(false);
          setEditingLog(null);
        }}
        fuelSettings={fuelSettings}
        initialFuelType={selectedFuelTypeForModal}
        editingLog={editingLog}
      />
      <FuelSettingsModal
        isOpen={isSettingsModalOpen}
        onClose={() => setIsSettingsModalOpen(false)}
        fuelSettings={fuelSettings}
        initialTab={settingsInitialTab}
      />
    </div>
  );
};

export default FuelDashboard;
