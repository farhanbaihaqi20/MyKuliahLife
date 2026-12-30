import React, { useState, useMemo, useEffect } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Plus,
  Wrench,
  Droplets,
  Cog,
  Shield,
  Flame,
  Wind,
  CircleDot,
  Fuel,
  Sliders,
  CheckCircle2,
  Search,
  Edit3,
  Trash2,
  Wallet,
  Check,
  X,
  ChevronRight
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { maskMoney } from '../../utils/formatters';
import { getAccountDisplayName } from '../../utils/financeLedger';
import { formatMaintenanceDate } from '../../utils/maintenanceHelpers';
import { MascotEmptyState } from '../common/MascotEmptyState';
import MaintenanceLogModal from './MaintenanceLogModal';
import MaintenanceScheduleModal from './MaintenanceScheduleModal';

const getComponentIcon = (componentKey, category) => {
  switch (componentKey) {
    case 'oil_engine':
    case 'oil_gear':
      return Droplets;
    case 'cvt_service':
    case 'chain_sprocket':
      return Cog;
    case 'brake_pad':
      return Shield;
    case 'spark_plug':
      return Flame;
    case 'air_filter':
      return Wind;
    case 'tires':
      return CircleDot;
    case 'tune_up':
      return Wrench;
    default:
      if (category === 'fluid') return Droplets;
      if (category === 'drivetrain') return Cog;
      if (category === 'safety') return Shield;
      return Wrench;
  }
};

export const MaintenanceDashboard = ({ onBack }) => {
  const {
    data,
    fuelSettings = {},
    maintenanceLogs = [],
    maintenanceOverview,
    deleteMaintenanceLog,
    quickUpdateOdometer,
    setExtrasSubtab,
    isBalanceVisible
  } = useApp();

  const [activeTab, setActiveTab] = useState('schedules'); // 'schedules' | 'history'
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'urgent' | 'safe'
  const [showInactive, setShowInactive] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Quick inline odometer editor
  const [isEditingOdo, setIsEditingOdo] = useState(false);
  const [odoDraft, setOdoDraft] = useState('');

  // Modals
  const [isLogModalOpen, setIsLogModalOpen] = useState(false);
  const [preselectedKeys, setPreselectedKeys] = useState([]);
  const [editingLog, setEditingLog] = useState(null);

  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
  const [scheduleModalMode, setScheduleModalMode] = useState('edit');
  const [editingSchedule, setEditingSchedule] = useState(null);

  // Delete confirmation modal
  const [deletingLog, setDeletingLog] = useState(null);
  const [deleteWithTx, setDeleteWithTx] = useState(true);

  // Toast feedback
  const [toast, setToast] = useState(null);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(timer);
  }, [toast]);

  const showToast = (text) => setToast({ text });

  const overview = maintenanceOverview || {
    allSchedules: [],
    activeSchedules: [],
    overdueItems: [],
    soonItems: [],
    safeItems: [],
    untrackedItems: [],
    trackedCount: 0,
    alertCount: 0,
    healthScore: null,
    healthLabel: 'Belum Diatur',
    healthTone: 'neutral',
    totalSpent: 0,
    logsCount: 0,
    latestLog: null
  };

  const currentOdo = Number(fuelSettings?.currentOdometer) || 0;
  const motorName = fuelSettings?.motorName || 'Motor Saya';
  const motorType = fuelSettings?.motorType || 'Matic';

  const inactiveSchedules = useMemo(
    () => (overview.allSchedules || []).filter((s) => s.isActive === false),
    [overview.allSchedules]
  );

  const displayedSchedules = useMemo(() => {
    const base = showInactive ? overview.allSchedules : overview.activeSchedules;
    return (base || []).filter((s) => {
      if (statusFilter === 'urgent') return s.status === 'overdue' || s.status === 'soon';
      if (statusFilter === 'safe') return s.status === 'safe';
      return true;
    });
  }, [overview.allSchedules, overview.activeSchedules, statusFilter, showInactive]);

  const filteredLogs = useMemo(() => {
    const sorted = [...(maintenanceLogs || [])].sort((a, b) =>
      String(b.date || '').localeCompare(String(a.date || ''))
    );

    if (!searchQuery.trim()) return sorted;
    const q = searchQuery.toLowerCase();
    return sorted.filter((log) => {
      const wsMatch = (log.workshopName || '').toLowerCase().includes(q);
      const brandMatch = (log.oilBrand || '').toLowerCase().includes(q);
      const noteMatch = (log.note || '').toLowerCase().includes(q);
      const itemsMatch = (log.items || []).some((i) =>
        (i.label || '').toLowerCase().includes(q)
      );
      return wsMatch || brandMatch || noteMatch || itemsMatch;
    });
  }, [maintenanceLogs, searchQuery]);

  const urgentKeys = useMemo(
    () => [...overview.overdueItems, ...overview.soonItems].map((s) => s.componentKey),
    [overview.overdueItems, overview.soonItems]
  );

  const openLogModal = (keys = []) => {
    setEditingLog(null);
    setPreselectedKeys(Array.isArray(keys) && keys.length > 0 ? keys : ['oil_engine']);
    setIsLogModalOpen(true);
  };

  const openEditLog = (log) => {
    setEditingLog(log);
    setPreselectedKeys([]);
    setIsLogModalOpen(true);
  };

  const openEditSchedule = (sched) => {
    setEditingSchedule(sched);
    setScheduleModalMode('edit');
    setIsScheduleModalOpen(true);
  };

  const openCreateSchedule = () => {
    setEditingSchedule(null);
    setScheduleModalMode('create');
    setIsScheduleModalOpen(true);
  };

  const handleStartOdoEdit = () => {
    setOdoDraft(currentOdo > 0 ? String(currentOdo) : '');
    setIsEditingOdo(true);
  };

  const handleSaveOdo = (e) => {
    e.preventDefault();
    const val = Number(odoDraft);
    if (Number.isNaN(val) || val < 0) return;
    quickUpdateOdometer(val);
    setIsEditingOdo(false);
    showToast(`Odometer diperbarui ke ${Math.round(val).toLocaleString('id-ID')} km`);
  };

  const handleConfirmDeleteLog = async () => {
    if (!deletingLog) return;
    await deleteMaintenanceLog(deletingLog.id, deleteWithTx);
    setDeletingLog(null);
    showToast('Riwayat servis dihapus');
  };

  // Concise status copy (zero bloat)
  const summaryHeadline = useMemo(() => {
    if (overview.overdueItems.length > 0) {
      return `${overview.overdueItems.length} komponen lewat jadwal`;
    }
    if (overview.soonItems.length > 0) {
      return `${overview.soonItems.length} komponen segera diservis`;
    }
    if (overview.trackedCount === 0) {
      return `Siap memantau ${motorName}`;
    }
    return `Kondisi prima (${overview.healthScore}%)`;
  }, [overview, motorName]);

  const summaryCaption = useMemo(() => {
    if (overview.overdueItems.length > 0) {
      return overview.overdueItems.map((i) => i.label).slice(0, 3).join(', ');
    }
    if (overview.soonItems.length > 0) {
      const first = overview.soonItems[0];
      return `${first.label} · ${first.primaryCountdownText}`;
    }
    if (overview.trackedCount === 0) {
      return 'Pilih komponen di bawah untuk mulai mencatat servis terakhir.';
    }
    return `${overview.trackedCount} komponen aktif terpantau aman`;
  }, [overview]);

  const formatIntervalShort = (sched) => {
    const parts = [];
    if (sched.intervalKm > 0) parts.push(`${sched.intervalKm.toLocaleString('id-ID')} km`);
    if (sched.intervalMonths > 0) parts.push(`${sched.intervalMonths} bln`);
    return parts.length > 0 ? `Tiap ${parts.join(' / ')}` : 'Manual';
  };

  return (
    <div className="mt-root animate-fade-in">
      {/* 1. CLEAN SINGLE-ROW HEADER (Zero wrapping crush on mobile) */}
      <header className="mt-header">
        <div className="mt-header-left">
          <button
            type="button"
            className="mt-back-btn"
            onClick={onBack}
            aria-label="Kembali ke Menu Lainnya"
          >
            <ArrowLeft size={18} />
          </button>

          <div className="mt-header-text">
            <h1 className="mt-title">Servis &amp; Oli</h1>
            <div className="mt-header-meta">
              <span>{motorName} ({motorType})</span>
              <span className="mt-meta-dot">·</span>
              <button
                type="button"
                className="mt-meta-link"
                onClick={() => setExtrasSubtab('fuel')}
              >
                <Fuel size={11} />
                <span>BBM</span>
                <ArrowUpRight size={11} />
              </button>
            </div>
          </div>
        </div>

        <div className="mt-header-actions">
          <button
            type="button"
            className="mt-btn-primary"
            onClick={() => openLogModal(urgentKeys.length > 0 ? urgentKeys : ['oil_engine'])}
          >
            <Plus size={15} />
            <span className="mt-btn-label-full">Catat Servis</span>
            <span className="mt-btn-label-short">Catat</span>
          </button>
        </div>
      </header>

      {/* 2. SINGLE UNIFIED SUMMARY CARD (Zero card-in-card clutter) */}
      <section className={`mt-summary-card tone-${overview.healthTone}`} aria-label="Ringkasan Motor">
        <div className="mt-summary-top">
          <div className="mt-summary-status">
            <span className={`mt-status-dot tone-${overview.healthTone}`} />
            <div>
              <h2 className="mt-summary-headline">{summaryHeadline}</h2>
              <p className="mt-summary-caption">{summaryCaption}</p>
            </div>
          </div>

          {overview.alertCount > 0 && (
            <button
              type="button"
              className="mt-summary-cta"
              onClick={() => openLogModal(urgentKeys)}
            >
              <Wrench size={13} />
              <span>Servis Sekarang</span>
            </button>
          )}
        </div>

        <div className="mt-summary-divider" />

        {/* Clean 3-column inline metrics (no nested boxes!) */}
        <div className="mt-summary-metrics">
          {/* Odometer with inline quick-edit */}
          <div className="mt-metric">
            <span className="mt-metric-label">Odometer</span>
            {isEditingOdo ? (
              <form className="mt-odo-inline-form" onSubmit={handleSaveOdo}>
                <input
                  type="number"
                  min="0"
                  inputMode="numeric"
                  className="mt-odo-inline-input"
                  value={odoDraft}
                  onChange={(e) => setOdoDraft(e.target.value)}
                  aria-label="Odometer baru dalam km"
                  autoFocus
                />
                <button type="submit" className="mt-odo-inline-btn is-save" aria-label="Simpan KM">
                  <Check size={13} />
                </button>
                <button
                  type="button"
                  className="mt-odo-inline-btn"
                  onClick={() => setIsEditingOdo(false)}
                  aria-label="Batal"
                >
                  <X size={13} />
                </button>
              </form>
            ) : (
              <button
                type="button"
                className="mt-metric-odo-btn"
                onClick={handleStartOdoEdit}
                title="Klik untuk update odometer"
              >
                <strong>{currentOdo > 0 ? `${currentOdo.toLocaleString('id-ID')} km` : 'Atur KM'}</strong>
                <Edit3 size={12} className="mt-odo-pencil" />
              </button>
            )}
          </div>

          <div className="mt-metric">
            <span className="mt-metric-label">Terpantau</span>
            <strong className="mt-metric-value">
              {overview.trackedCount}
              <span>/{overview.activeSchedules.length}</span>
            </strong>
          </div>

          <div className="mt-metric">
            <span className="mt-metric-label">Total Biaya</span>
            <strong className="mt-metric-value">
              {maskMoney(overview.totalSpent, isBalanceVisible)}
            </strong>
          </div>
        </div>
      </section>

      {/* 3. MINIMAL TAB BAR + PROGRESSIVE DISCLOSURE CONTROLS */}
      <div className="mt-nav-bar">
        <div className="mt-tabs" role="tablist" aria-label="Navigasi Servis & Oli">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'schedules'}
            className={`mt-tab ${activeTab === 'schedules' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('schedules')}
          >
            <span>Jadwal</span>
            <span className="mt-tab-count">{overview.activeSchedules.length}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'history'}
            className={`mt-tab ${activeTab === 'history' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('history')}
          >
            <span>Riwayat</span>
            <span className="mt-tab-count">{overview.logsCount}</span>
          </button>
        </div>

        {activeTab === 'schedules' && (
          <div className="mt-nav-right">
            {/* Show status filters ONLY once user has tracked items (Progressive Disclosure) */}
            {overview.trackedCount > 0 && (
              <div className="mt-filter-group">
                {[
                  { id: 'all', label: 'Semua' },
                  { id: 'urgent', label: `Perlu (${overview.alertCount})` },
                  { id: 'safe', label: `Aman (${overview.safeItems.length})` }
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    className={`mt-pill ${statusFilter === f.id ? 'is-active' : ''}`}
                    onClick={() => setStatusFilter(f.id)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              className="mt-add-link"
              onClick={openCreateSchedule}
            >
              <Plus size={14} />
              <span>Komponen</span>
            </button>
          </div>
        )}

        {activeTab === 'history' && maintenanceLogs.length >= 2 && (
          <div className="mt-search-box">
            <Search size={14} />
            <input
              type="text"
              placeholder="Cari bengkel atau oli..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                className="mt-search-clear"
                onClick={() => setSearchQuery('')}
                aria-label="Hapus pencarian"
              >
                <X size={12} />
              </button>
            )}
          </div>
        )}
      </div>

      {/* 4. TAB 1: CLEAN COMPONENT LIST (Scannable, zero repetitive labels) */}
      {activeTab === 'schedules' && (
        <section className="mt-list-surface" aria-label="Daftar Komponen Motor">
          {displayedSchedules.length === 0 ? (
            <div className="mt-empty-inline">
              <CheckCircle2 size={24} className="mt-empty-check" />
              <p>Tidak ada komponen pada filter ini.</p>
              <button
                type="button"
                className="mt-inline-btn"
                onClick={() => setStatusFilter('all')}
              >
                Lihat Semua
              </button>
            </div>
          ) : (
            <div className="mt-comp-list">
              {displayedSchedules.map((sched) => {
                const IconComp = getComponentIcon(sched.componentKey, sched.category);
                const isUntracked = sched.status === 'untracked';
                const isUrgent = sched.status === 'overdue' || sched.status === 'soon';
                const isInactive = sched.isActive === false;

                return (
                  <div
                    key={sched.componentKey}
                    className={`mt-comp-row status-${sched.status} ${isInactive ? 'is-inactive' : ''}`}
                  >
                    {/* Main clickable area opens interval/baseline settings & manufacturer tip */}
                    <button
                      type="button"
                      className="mt-comp-main"
                      onClick={() => openEditSchedule(sched)}
                      aria-label={`Atur ${sched.label}`}
                    >
                      <div className={`mt-row-icon status-${sched.status}`}>
                        <IconComp size={17} />
                      </div>

                      <div className="mt-row-body">
                        <div className="mt-row-top">
                          <span className="mt-row-name">{sched.label}</span>
                          {!isUntracked && !isInactive && (
                            <span className={`mt-row-badge status-${sched.status}`}>
                              {sched.statusLabel}
                            </span>
                          )}
                          {isInactive && <span className="mt-row-badge">Nonaktif</span>}
                        </div>

                        {isUntracked ? (
                          <span className="mt-row-sub">
                            {formatIntervalShort(sched)}
                          </span>
                        ) : (
                          <>
                            <div className="mt-row-sub-track">
                              <span className={`mt-row-countdown status-${sched.status}`}>
                                {sched.primaryCountdownText}
                              </span>
                              {sched.secondaryCountdownText && (
                                <span className="mt-row-sub-sep">
                                  · {sched.secondaryCountdownText}
                                </span>
                              )}
                            </div>

                            <div
                              className="mt-row-progress"
                              role="progressbar"
                              aria-valuenow={sched.barPct}
                              aria-valuemin={0}
                              aria-valuemax={100}
                            >
                              <div
                                className={`mt-row-progress-fill status-${sched.status}`}
                                style={{ width: `${sched.barPct}%` }}
                              />
                            </div>

                            {(sched.lastServiceDate || sched.lastBrand) && (
                              <span className="mt-row-meta">
                                Terakhir {formatMaintenanceDate(sched.lastServiceDate)}
                                {sched.lastServiceKm !== null && sched.lastServiceKm !== undefined
                                  ? ` · ${Number(sched.lastServiceKm).toLocaleString('id-ID')} km`
                                  : ''}
                                {sched.lastBrand ? ` · ${sched.lastBrand}` : ''}
                              </span>
                            )}
                          </>
                        )}
                      </div>
                    </button>

                    {/* Clean single action on the right */}
                    <div className="mt-row-actions">
                      {isUntracked ? (
                        <button
                          type="button"
                          className="mt-row-cta"
                          onClick={() => openEditSchedule(sched)}
                        >
                          <span>Atur</span>
                          <ChevronRight size={14} />
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            className={`mt-row-cta ${isUrgent ? 'is-urgent' : 'is-service'}`}
                            onClick={() => openLogModal([sched.componentKey])}
                          >
                            Servis
                          </button>
                          <button
                            type="button"
                            className="mt-row-icon-btn"
                            onClick={() => openEditSchedule(sched)}
                            aria-label={`Ubah interval ${sched.label}`}
                            title="Atur interval & panduan"
                          >
                            <Sliders size={14} />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {inactiveSchedules.length > 0 && (
            <div className="mt-list-footer">
              <button
                type="button"
                className="mt-footer-toggle"
                onClick={() => setShowInactive((prev) => !prev)}
              >
                {showInactive
                  ? 'Sembunyikan komponen nonaktif'
                  : `Tampilkan ${inactiveSchedules.length} komponen nonaktif`}
              </button>
            </div>
          )}
        </section>
      )}

      {/* 5. TAB 2: CLEAN HISTORY LIST */}
      {activeTab === 'history' && (
        <section className="mt-history-wrap" aria-label="Riwayat Kunjungan Bengkel">
          {filteredLogs.length === 0 ? (
            <MascotEmptyState
              mascot="relax"
              title={
                maintenanceLogs.length === 0
                  ? 'Belum Ada Riwayat Servis'
                  : 'Riwayat Tidak Ditemukan'
              }
              description={
                maintenanceLogs.length === 0
                  ? 'Catat ganti oli atau servis motormu sekali klik. Jadwal otomatis terupdate dan bisa langsung tercatat di dompet.'
                  : 'Coba ubah kata kunci pencarian.'
              }
              actionText={maintenanceLogs.length === 0 ? 'Catat Servis Pertama' : 'Reset Pencarian'}
              onAction={() => {
                if (maintenanceLogs.length === 0) {
                  openLogModal(['oil_engine']);
                } else {
                  setSearchQuery('');
                }
              }}
            />
          ) : (
            <div className="mt-list-surface">
              <div className="mt-history-list">
                {filteredLogs.map((log) => (
                  <article key={log.id} className="mt-history-row">
                    <div className="mt-history-main">
                      <div className="mt-history-head">
                        <strong className="mt-history-title">
                          {log.workshopName || 'Bengkel Motor'}
                        </strong>
                        <strong className="mt-history-cost">
                          {maskMoney(log.totalCost || 0, isBalanceVisible)}
                        </strong>
                      </div>

                      <div className="mt-history-meta">
                        <span>{formatMaintenanceDate(log.date)}</span>
                        {log.odometer !== null && log.odometer !== undefined && (
                          <>
                            <span>·</span>
                            <span>{Number(log.odometer).toLocaleString('id-ID')} km</span>
                          </>
                        )}
                        {log.transactionId && (
                          <>
                            <span>·</span>
                            <span className="mt-history-wallet">
                              <Wallet size={11} />
                              {getAccountDisplayName(data?.accounts, log.accountId, log.accountName || 'Dompet')}
                            </span>
                          </>
                        )}
                      </div>

                      <div className="mt-history-tags">
                        {(log.items || []).map((it, idx) => (
                          <span key={`${it.componentKey}-${idx}`} className="mt-tag-chip">
                            {it.label}
                          </span>
                        ))}
                        {log.oilBrand && (
                          <span className="mt-tag-chip is-brand">{log.oilBrand}</span>
                        )}
                      </div>

                      {log.note && <p className="mt-history-note">{log.note}</p>}
                    </div>

                    <div className="mt-history-actions">
                      <button
                        type="button"
                        className="mt-row-icon-btn"
                        onClick={() => openEditLog(log)}
                        aria-label="Edit riwayat servis"
                        title="Edit"
                      >
                        <Edit3 size={14} />
                      </button>
                      <button
                        type="button"
                        className="mt-row-icon-btn is-danger"
                        onClick={() => {
                          setDeletingLog(log);
                          setDeleteWithTx(Boolean(log.transactionId));
                        }}
                        aria-label="Hapus riwayat servis"
                        title="Hapus"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* MODALS */}
      <MaintenanceLogModal
        isOpen={isLogModalOpen}
        onClose={() => {
          setIsLogModalOpen(false);
          setEditingLog(null);
        }}
        schedules={overview.allSchedules}
        preselectedKeys={preselectedKeys}
        editingLog={editingLog}
        onSaved={(msg) => showToast(msg)}
      />

      <MaintenanceScheduleModal
        isOpen={isScheduleModalOpen}
        onClose={() => {
          setIsScheduleModalOpen(false);
          setEditingSchedule(null);
        }}
        schedule={editingSchedule}
        mode={scheduleModalMode}
        onSaved={(msg) => showToast(msg)}
      />

      {/* DELETE CONFIRMATION MODAL */}
      {deletingLog && (
        <div
          className="fn-dialog-overlay"
          onClick={() => setDeletingLog(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="mt-del-title"
        >
          <div
            className="fn-dialog-shell"
            style={{ maxWidth: 380 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="fn-modal-header">
              <div>
                <h3 id="mt-del-title" className="fn-modal-title">
                  Hapus Riwayat Servis?
                </h3>
                <p className="fn-modal-subtitle">
                  {deletingLog.workshopName} · {formatMaintenanceDate(deletingLog.date)}
                </p>
              </div>
              <button
                type="button"
                className="fn-modal-close"
                onClick={() => setDeletingLog(null)}
                aria-label="Tutup dialog"
              >
                <X size={18} />
              </button>
            </div>

            <div className="fn-modal-body">
              <p className="mt-del-desc">
                Riwayat servis senilai{' '}
                <strong>{maskMoney(deletingLog.totalCost || 0, isBalanceVisible)}</strong> akan
                dihapus permanen.
              </p>

              {deletingLog.transactionId && (
                <label className="mt-checkbox-row mt-del-checkbox">
                  <input
                    type="checkbox"
                    checked={deleteWithTx}
                    onChange={(e) => setDeleteWithTx(e.target.checked)}
                  />
                  <span>
                    Ikut hapus transaksi di Keuangan &amp; kembalikan saldo{' '}
                    <strong>{getAccountDisplayName(data?.accounts, deletingLog.accountId, deletingLog.accountName || 'Dompet')}</strong>
                  </span>
                </label>
              )}
            </div>

            <div className="fn-modal-footer mt-modal-footer">
              <button
                type="button"
                className="mt-btn-ghost"
                onClick={() => setDeletingLog(null)}
              >
                Batal
              </button>
              <button
                type="button"
                className="mt-btn-danger"
                onClick={handleConfirmDeleteLog}
              >
                <Trash2 size={14} />
                <span>Hapus</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TOAST FEEDBACK */}
      {toast && (
        <div className="mt-toast" role="status" aria-live="polite">
          <CheckCircle2 size={15} />
          <span>{toast.text}</span>
        </div>
      )}
    </div>
  );
};

export default MaintenanceDashboard;
