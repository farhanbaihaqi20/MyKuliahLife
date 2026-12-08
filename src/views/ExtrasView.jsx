import React, { useState, useMemo, useEffect } from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Fuel,
  Info,
  Sparkles,
  X
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatCompactRupiah } from '../utils/formatters';
import FuelDashboard from '../components/extras/FuelDashboard';
import DebtDashboard from '../components/extras/DebtDashboard';
import HealthDashboard from '../components/health/HealthDashboard';

import iconFuel from '../assets/extras/extra-fuel.png';
import iconDebt from '../assets/extras/extra-debt.png';
import iconHealth from '../assets/extras/extra-health.png';
import iconMaintenance from '../assets/extras/extra-maintenance.png';
import iconSplitBill from '../assets/extras/extra-splitbill.png';
import iconLifestyle from '../assets/extras/extra-lifestyle.png';

const formatShortDate = (dateStr) => {
  if (!dateStr) return 'Belum terjadwal';
  try {
    return new Date(dateStr).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short'
    });
  } catch {
    return dateStr;
  }
};

export const ExtrasView = () => {
  const {
    extrasSubtab,
    setExtrasSubtab,
    debts = [],
    totalReceivable = 0,
    totalPayable = 0,
    fuelLogs = [],
    fuelSettings = {},
    activeMedications = [],
    todayDoseSchedule = [],
    doctorVisits = [],
    upcomingVisit,
    isBalanceVisible = true,
    setQuickAddType,
    setIsQuickAddOpen
  } = useApp();

  const [upcomingModal, setUpcomingModal] = useState(null);

  // Close Preview Modal cleanly via Escape
  useEffect(() => {
    if (!upcomingModal) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setUpcomingModal(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [upcomingModal]);

  // --- Live Telemetry Calculations (consistent with each sub-dashboard) ---
  const debtTelemetry = useMemo(() => {
    const activeItems = debts.filter(
      (d) => d.status !== 'settled' && Number(d.remainingAmount) > 0
    );
    const activeCount = activeItems.length;
    const statusTone =
      activeCount === 0
        ? 'is-emerald'
        : totalPayable > 0
        ? 'is-amber'
        : 'is-blue';

    return {
      activeCount,
      statusLabel: activeCount > 0 ? `${activeCount} Aktif` : 'Semua Lunas',
      statusTone,
      receivableLabel: formatCompactRupiah(totalReceivable, isBalanceVisible),
      payableLabel: formatCompactRupiah(totalPayable, isBalanceVisible)
    };
  }, [debts, totalReceivable, totalPayable, isBalanceVisible]);

  const fuelTelemetry = useMemo(() => {
    const tankLevel = Math.max(
      0,
      Math.min(100, Math.round(Number(fuelSettings?.currentTankLevel ?? 65)))
    );
    const tankCapacity = Number(fuelSettings?.tankCapacity) || 4.2;
    const remainingLiters = ((tankLevel / 100) * tankCapacity).toFixed(1);

    const validOdoLogs = [...fuelLogs]
      .filter((l) => l.odometer !== null && l.odometer !== undefined && Number(l.odometer) > 0)
      .sort((a, b) => new Date(a.date) - new Date(b.date));

    let totalDist = 0;
    let totalEffLiters = 0;
    for (let i = 1; i < validOdoLogs.length; i += 1) {
      const dist = Number(validOdoLogs[i].odometer) - Number(validOdoLogs[i - 1].odometer);
      const liters = Number(validOdoLogs[i].liters) || 0;
      if (dist > 0 && liters > 0) {
        totalDist += dist;
        totalEffLiters += liters;
      }
    }

    const avgEfficiency =
      totalDist > 0 && totalEffLiters > 0
        ? Number((totalDist / totalEffLiters).toFixed(1))
        : 42;
    const estimatedRange = Math.round(Number(remainingLiters) * avgEfficiency);

    const statusTone =
      tankLevel > 50 ? 'is-emerald' : tankLevel >= 25 ? 'is-amber' : 'is-rose';
    const barColor =
      tankLevel > 50 ? '#10B981' : tankLevel >= 25 ? '#F59E0B' : '#EF4444';

    return {
      motorName: fuelSettings?.motorName || 'Motor Saya',
      tankLevel,
      estimatedRange,
      avgEfficiency,
      statusTone,
      barColor
    };
  }, [fuelLogs, fuelSettings]);

  const healthTelemetry = useMemo(() => {
    const totalDoses = todayDoseSchedule.length;
    const takenDoses = todayDoseSchedule.filter((d) => d.status === 'taken').length;
    const pct = totalDoses > 0 ? Math.round((takenDoses / totalDoses) * 100) : 0;

    let statusLabel = `${activeMedications.length} Obat Aktif`;
    let statusTone = 'is-slate';
    if (totalDoses > 0) {
      statusLabel =
        takenDoses >= totalDoses
          ? 'Dosis Tuntas'
          : `${takenDoses}/${totalDoses} Dosis`;
      statusTone = takenDoses >= totalDoses ? 'is-emerald' : 'is-amber';
    }

    return {
      statusLabel,
      statusTone,
      totalDoses,
      takenDoses,
      pct,
      activeMedsLabel: `${activeMedications.length} jadwal`,
      visitLabel: upcomingVisit
        ? formatShortDate(upcomingVisit.visitDate)
        : `${doctorVisits.length} riwayat`
    };
  }, [activeMedications, todayDoseSchedule, doctorVisits, upcomingVisit]);

  if (extrasSubtab === 'fuel') {
    return <FuelDashboard onBack={() => setExtrasSubtab('menu')} />;
  }

  if (extrasSubtab === 'debt') {
    return <DebtDashboard onBack={() => setExtrasSubtab('menu')} />;
  }

  if (extrasSubtab === 'health') {
    return <HealthDashboard onBack={() => setExtrasSubtab('menu')} />;
  }

  const activeModules = [
    {
      id: 'debt',
      title: 'Utang & Piutang',
      desc: 'Catat uang dipinjamkan atau kasbon harian tanpa mengganggu alokasi budget.',
      iconImg: iconDebt,
      plateTone: 'tone-debt',
      statusLabel: debtTelemetry.statusLabel,
      statusTone: debtTelemetry.statusTone,
      metrics: [
        {
          label: 'Piutang',
          value: debtTelemetry.receivableLabel,
          tone: totalReceivable > 0 ? 'is-emerald' : ''
        },
        {
          label: 'Utang',
          value: debtTelemetry.payableLabel,
          tone: totalPayable > 0 ? 'is-rose' : ''
        }
      ],
      bar: null,
      onClick: () => setExtrasSubtab('debt')
    },
    {
      id: 'fuel',
      title: 'BBM & Kendaraan',
      desc: 'Pantau sisa tangki visual, harga Pertamina terbaru, dan efisiensi km/L motor.',
      iconImg: iconFuel,
      plateTone: 'tone-fuel',
      statusLabel: `Tangki ${fuelTelemetry.tankLevel}%`,
      statusTone: fuelTelemetry.statusTone,
      metrics: [
        {
          label: fuelTelemetry.motorName,
          value: `~${fuelTelemetry.estimatedRange} km`,
          tone: 'is-blue'
        },
        {
          label: 'Efisiensi',
          value: `${fuelTelemetry.avgEfficiency} km/L`,
          tone: ''
        }
      ],
      bar: {
        pct: fuelTelemetry.tankLevel,
        color: fuelTelemetry.barColor
      },
      onClick: () => setExtrasSubtab('fuel')
    },
    {
      id: 'health',
      title: 'SehatKu',
      desc: 'Kelola riwayat periksa dokter, jadwal rutin, dan pengingat minum obat harian.',
      iconImg: iconHealth,
      plateTone: 'tone-health',
      statusLabel: healthTelemetry.statusLabel,
      statusTone: healthTelemetry.statusTone,
      metrics: [
        {
          label: 'Obat Aktif',
          value: healthTelemetry.activeMedsLabel,
          tone: ''
        },
        {
          label: upcomingVisit ? 'Kontrol Berikutnya' : 'Riwayat Dokter',
          value: healthTelemetry.visitLabel,
          tone: upcomingVisit ? 'is-blue' : ''
        }
      ],
      bar:
        healthTelemetry.totalDoses > 0
          ? {
              pct: healthTelemetry.pct,
              color: healthTelemetry.pct >= 100 ? '#10B981' : '#1665D8'
            }
          : null,
      onClick: () => setExtrasSubtab('health')
    }
  ];

  const roadmapModules = [
    {
      id: 'maintenance',
      title: 'Servis & Ganti Oli',
      desc: 'Pengingat berkala ganti oli mesin, oli gardan, dan jadwal servis motor.',
      iconImg: iconMaintenance,
      highlights: [
        'Pengingat otomatis berdasarkan jarak kilometer (odometer) dari log BBM.',
        'Riwayat biaya perawatan dan penggantian suku cadang motor.',
        'Estimasi jadwal servis berikutnya agar mesin tetap awet.'
      ]
    },
    {
      id: 'splitbill',
      title: 'Kalkulator Split Bill',
      desc: 'Hitung patungan makan di kafe, sewa lapangan, atau cetak tugas kelompok.',
      iconImg: iconSplitBill,
      highlights: [
        'Bagi tagihan sama rata atau spesifik per item beserta pajak & ongkir.',
        'Langsung buat catatan piutang ke modul Utang & Piutang dalam 1 ketukan.',
        'Ringkasan teks rapi yang siap dibagikan ke grup chat teman.'
      ]
    },
    {
      id: 'insights',
      title: 'Statistik Gaya Hidup',
      desc: 'Ringkasan visual kebiasaan jajan kopi dibanding alokasi kebutuhan kuliah.',
      iconImg: iconLifestyle,
      highlights: [
        'Perbandingan rasio pengeluaran gaya hidup vs kebutuhan primer bulanan.',
        'Deteksi pola belanja akhir pekan dan lonjakan jajan harian.',
        'Rekomendasi penyesuaian anggaran otomatis untuk siklus berikutnya.'
      ]
    }
  ];

  const handleExpressFuel = () => {
    setQuickAddType('fuel');
    setIsQuickAddOpen(true);
  };

  return (
    <div className="ex-hub-root animate-fade-in">
      {/* Clean Contextual Editorial Header (No duplicate card wrapper) */}
      <header className="ex-hub-header">
        <div className="ex-hub-title-group">
          <span className="ex-hub-eyebrow">
            <Sparkles size={12} />
            <span>Utilitas &amp; Gaya Hidup</span>
          </span>
          <h1 className="ex-hub-title is-desktop-title">Menu Lainnya</h1>
          <p className="ex-hub-subtitle">
            Alat bantu mobilitas, catatan utang, dan kesehatan harian mahasiswa.
          </p>
        </div>

        <div className="ex-hub-header-actions">
          <span className="ex-hub-count-pill">
            <span className="ex-hub-count-dot" />
            <span>
              {activeModules.length} Aktif · {roadmapModules.length} Segera
            </span>
          </span>
          <button
            type="button"
            className="ex-hub-quick-btn"
            onClick={handleExpressFuel}
          >
            <Fuel size={14} />
            <span>Isi BBM</span>
          </button>
        </div>
      </header>

      {/* Section 1: Active Operational Modules with Live Telemetry */}
      <section className="ex-section" aria-label="Modul Aktif">
        <div className="ex-section-head">
          <h2 className="ex-section-label">Modul Aktif</h2>
          <span className="ex-section-meta">{activeModules.length} siap digunakan</span>
        </div>

        <div className="ex-active-grid">
          {activeModules.map((mod) => (
            <button
              key={mod.id}
              type="button"
              className="ex-module-card"
              onClick={mod.onClick}
              aria-label={`Buka ${mod.title}`}
            >
              <div>
                <div className="ex-module-top">
                  <div className={`ex-module-icon-plate ${mod.plateTone}`}>
                    <img src={mod.iconImg} alt="" loading="eager" />
                  </div>
                  <div className="ex-module-top-right">
                    <span className={`ex-status-pill ${mod.statusTone}`}>
                      {mod.statusLabel}
                    </span>
                    <span className="ex-module-arrow" aria-hidden="true">
                      <ArrowUpRight size={15} />
                    </span>
                  </div>
                </div>

                <div className="ex-module-body" style={{ marginTop: 14 }}>
                  <h3 className="ex-module-title">{mod.title}</h3>
                  <p className="ex-module-desc">{mod.desc}</p>
                </div>
              </div>

              <div className="ex-module-telemetry">
                {mod.bar && (
                  <div className="ex-mini-bar-track" aria-hidden="true">
                    <div
                      className="ex-mini-bar-fill"
                      style={{
                        width: `${Math.max(4, Math.min(100, mod.bar.pct))}%`,
                        backgroundColor: mod.bar.color
                      }}
                    />
                  </div>
                )}

                <div className="ex-telemetry-pair">
                  {mod.metrics.map((m) => (
                    <div key={m.label} className="ex-metric-cell">
                      <span className="ex-metric-label">{m.label}</span>
                      <span className={`ex-metric-value ${m.tone}`}>{m.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Section 2: Roadmap / Coming Soon (Visually Demoted & Honest) */}
      <section className="ex-section" aria-label="Dalam Pengembangan">
        <div className="ex-section-head">
          <h2 className="ex-section-label">Dalam Pengembangan</h2>
          <span className="ex-section-meta">{roadmapModules.length} fitur berikutnya</span>
        </div>

        <div className="ex-roadmap-list">
          {roadmapModules.map((item) => (
            <button
              key={item.id}
              type="button"
              className="ex-roadmap-item"
              onClick={() => setUpcomingModal(item)}
              aria-label={`Lihat pratinjau ${item.title}`}
            >
              <div className="ex-roadmap-icon">
                <img src={item.iconImg} alt="" loading="lazy" />
              </div>

              <div className="ex-roadmap-content">
                <div className="ex-roadmap-title-row">
                  <span className="ex-roadmap-title">{item.title}</span>
                  <span className="ex-soon-chip">Segera</span>
                </div>
                <p className="ex-roadmap-desc">{item.desc}</p>
              </div>

              <Info size={15} className="ex-roadmap-info-icon" aria-hidden="true" />
            </button>
          ))}
        </div>
      </section>

      {/* Precision Dialog for Upcoming Feature Preview */}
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
            style={{ maxWidth: 420 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="fn-modal-header">
              <div>
                <h3 id="ex-preview-dialog-title" className="fn-modal-title">
                  Pratinjau Fitur
                </h3>
                <p className="fn-modal-subtitle">
                  Direncanakan untuk pembaruan berikutnya
                </p>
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

              <div className="ex-preview-highlights">
                <span className="ex-preview-highlights-title">Rencana Kemampuan</span>
                {upcomingModal.highlights.map((pt, idx) => (
                  <div key={idx} className="ex-preview-bullet">
                    <CheckCircle2 size={14} />
                    <span>{pt}</span>
                  </div>
                ))}
              </div>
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
