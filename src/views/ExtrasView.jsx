import React, { useState, useEffect, useMemo } from 'react';
import { ChevronRight, Clock, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import FuelDashboard from '../components/extras/FuelDashboard';
import MaintenanceDashboard from '../components/extras/MaintenanceDashboard';
import DebtDashboard from '../components/extras/DebtDashboard';
import HealthDashboard from '../components/health/HealthDashboard';
import LifestyleDashboard from '../components/extras/LifestyleDashboard';
import { buildLifestyleReport } from '../utils/lifestyleAnalytics';

import iconFuel from '../assets/extras/extra-fuel.png';
import iconDebt from '../assets/extras/extra-debt.png';
import iconHealth from '../assets/extras/extra-health.png';
import iconMaintenance from '../assets/extras/extra-maintenance.png';
import iconSplitBill from '../assets/extras/extra-splitbill.png';
import iconLifestyle from '../assets/extras/extra-lifestyle.png';

export const ExtrasView = () => {
  const {
    data,
    financialCycle,
    extrasSubtab,
    setExtrasSubtab,
    debts = [],
    fuelSettings = {},
    maintenanceOverview = null,
    activeMedications = []
  } = useApp();

  const [upcomingModal, setUpcomingModal] = useState(null);

  useEffect(() => {
    if (!upcomingModal) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setUpcomingModal(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [upcomingModal]);

  const activeDebtCount = useMemo(
    () => debts.filter((d) => d.status !== 'settled' && Number(d.remainingAmount) > 0).length,
    [debts]
  );

  const lifestyleMicro = useMemo(() => {
    const rep = buildLifestyleReport({
      transactions: data?.transactions || [],
      budget: data?.budget || null,
      cycle: financialCycle || null
    });
    if (rep.totals.txCount === 0) return 'Lihat Pola';
    return `Jajan ${rep.ratios.lifestyleSharePct}%`;
  }, [data?.transactions, data?.budget, financialCycle]);

  const tankLevel = Math.max(
    0,
    Math.min(100, Math.round(Number(fuelSettings?.currentTankLevel ?? 65)))
  );

  if (extrasSubtab === 'fuel') {
    return <FuelDashboard onBack={() => setExtrasSubtab('menu')} />;
  }

  if (extrasSubtab === 'maintenance') {
    return <MaintenanceDashboard onBack={() => setExtrasSubtab('menu')} />;
  }

  if (extrasSubtab === 'debt') {
    return <DebtDashboard onBack={() => setExtrasSubtab('menu')} />;
  }

  if (extrasSubtab === 'health') {
    return <HealthDashboard onBack={() => setExtrasSubtab('menu')} />;
  }

  if (extrasSubtab === 'lifestyle') {
    return <LifestyleDashboard onBack={() => setExtrasSubtab('menu')} />;
  }

  const activeFeatures = [
    {
      id: 'debt',
      title: 'Utang & Piutang',
      shortTitle: 'Utang & Piutang',
      desc: 'Catat uang dipinjamkan atau kasbon harian tanpa merusak budget.',
      micro: activeDebtCount > 0 ? `${activeDebtCount} aktif` : 'Lunas',
      iconImg: iconDebt,
      onClick: () => setExtrasSubtab('debt')
    },
    {
      id: 'fuel',
      title: 'BBM & Kendaraan',
      shortTitle: 'BBM & Motor',
      desc: 'Catat isi bensin, pantau tangki visual & efisiensi km/L motormu.',
      micro: `Tangki ${tankLevel}%`,
      iconImg: iconFuel,
      onClick: () => setExtrasSubtab('fuel')
    },
    {
      id: 'maintenance',
      title: 'Servis & Ganti Oli',
      shortTitle: 'Servis & Oli',
      desc: 'Pengingat berkala ganti oli mesin, oli gardan, dan servis motor berbasis KM & waktu.',
      micro:
        maintenanceOverview?.alertCount > 0
          ? `${maintenanceOverview.alertCount} perlu servis`
          : maintenanceOverview?.healthScore !== null && maintenanceOverview?.healthScore !== undefined
          ? `Prima ${maintenanceOverview.healthScore}%`
          : 'Atur Jadwal',
      iconImg: iconMaintenance,
      onClick: () => setExtrasSubtab('maintenance')
    },
    {
      id: 'health',
      title: 'SehatKu',
      shortTitle: 'SehatKu',
      desc: 'App wellness standalone: hidrasi, tidur REM, mood, kebiasaan, jeda napas & medis.',
      micro: activeMedications.length > 0 ? `${activeMedications.length} obat` : 'Standalone App',
      iconImg: iconHealth,
      onClick: () => setExtrasSubtab('health')
    },
    {
      id: 'lifestyle',
      title: 'Statistik Gaya Hidup',
      shortTitle: 'Gaya Hidup',
      desc: 'Perbandingan belanja gaya hidup dan kebutuhan kuliah.',
      micro: lifestyleMicro,
      iconImg: iconLifestyle,
      onClick: () => setExtrasSubtab('lifestyle')
    }
  ];

  const upcomingFeatures = [
    {
      id: 'splitbill',
      title: 'Kalkulator Split Bill',
      shortTitle: 'Split Bill',
      desc: 'Hitung patungan makan, sewa lapangan, atau tugas kelompok.',
      iconImg: iconSplitBill
    }
  ];

  return (
    <div className="ex-hub-root animate-fade-in">
      {/* Clean Minimal Header */}
      <header className="ex-hub-header">
        <h1 className="ex-hub-title">Menu Lainnya</h1>
        <p className="ex-hub-subtitle">
          Fitur pendukung mobilitas dan aktivitas harian mahasiswa.
        </p>
      </header>

      {/* Active Modules */}
      <section className="ex-section" aria-label="Fitur Aktif">
        <div className="ex-section-head">
          <h2 className="ex-section-label">Fitur Aktif</h2>
          <span className="ex-section-count">{activeFeatures.length} modul</span>
        </div>

        <div className="ex-grid">
          {activeFeatures.map((feat) => (
            <button
              key={feat.id}
              type="button"
              className="ex-item"
              onClick={feat.onClick}
              aria-label={`Buka ${feat.title}`}
            >
              <div className="ex-icon-box">
                <img src={feat.iconImg} alt="" width={38} height={38} loading="eager" />
              </div>

              <div className="ex-item-text">
                <span className="ex-item-title ex-title-desktop">{feat.title}</span>
                <span className="ex-item-title ex-title-mobile">{feat.shortTitle || feat.title}</span>
                <span className="ex-item-micro">{feat.micro}</span>
                <span className="ex-item-desc">{feat.desc}</span>
              </div>

              <ChevronRight size={16} className="ex-item-chevron" aria-hidden="true" />
            </button>
          ))}
        </div>
      </section>

      {/* Upcoming Modules */}
      <section className="ex-section" aria-label="Segera Hadir">
        <div className="ex-section-head">
          <h2 className="ex-section-label">Segera Hadir</h2>
          <span className="ex-section-count">{upcomingFeatures.length} modul</span>
        </div>

        <div className="ex-upcoming-list">
          {upcomingFeatures.map((feat) => (
            <button
              key={feat.id}
              type="button"
              className="ex-item is-upcoming"
              onClick={() => setUpcomingModal(feat)}
              aria-label={`Pratinjau ${feat.title}`}
            >
              <div className="ex-icon-box">
                <img src={feat.iconImg} alt="" width={38} height={38} loading="eager" />
              </div>

              <div className="ex-item-text">
                <span className="ex-item-title">{feat.shortTitle}</span>
                <span className="ex-item-desc">{feat.desc}</span>
              </div>

              <ChevronRight size={15} className="ex-item-chevron" aria-hidden="true" />
            </button>
          ))}
        </div>
      </section>

      {/* Clean Precision Dialog for Upcoming Preview */}
      {upcomingModal && (
        <div
          className="fn-dialog-overlay"
          onClick={() => setUpcomingModal(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="ex-preview-dialog-title"
        >
          <div
            className="fn-dialog-shell"
            style={{ maxWidth: 380 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="fn-modal-header">
              <div>
                <h3 id="ex-preview-dialog-title" className="fn-modal-title">
                  Segera Hadir
                </h3>
                <p className="fn-modal-subtitle">Pembaruan berikutnya</p>
              </div>
              <button
                type="button"
                className="fn-modal-close"
                onClick={() => setUpcomingModal(null)}
                aria-label="Tutup dialog"
              >
                <X size={18} />
              </button>
            </div>

            <div className="fn-modal-body">
              <div className="ex-preview-showcase">
                <div className="ex-preview-icon">
                  <img src={upcomingModal.iconImg} alt={upcomingModal.title} />
                </div>
                <div className="ex-preview-meta">
                  <h4 className="ex-preview-name">{upcomingModal.title}</h4>
                  <span className="ex-preview-badge">
                    <Clock size={12} />
                    <span>Dalam Pengembangan</span>
                  </span>
                </div>
              </div>

              <p className="ex-preview-desc">{upcomingModal.desc}</p>
            </div>

            <div className="fn-modal-footer">
              <button
                type="button"
                className="ex-preview-cta"
                onClick={() => setUpcomingModal(null)}
              >
                Mengerti
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ExtrasView;
