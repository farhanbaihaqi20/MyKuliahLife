import React, { useState, useEffect } from 'react';
import {
  Fuel,
  Gauge,
  Trash2,
  Tag,
  Pencil,
  Wallet,
  CheckCircle2,
  X,
  AlertTriangle
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getAccountDisplayName } from '../../utils/financeLedger';

export const FuelHistoryList = ({ fuelLogs = [], onEditLog }) => {
  const { deleteFuelLog, data, findLinkedTransaction } = useApp();

  const [deletingTarget, setDeletingTarget] = useState(null); // { log, linkedTx }
  const [alsoDeleteTx, setAlsoDeleteTx] = useState(true);

  useEffect(() => {
    if (!deletingTarget) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setDeletingTarget(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [deletingTarget]);

  const getFuelConfig = (type) => {
    switch (type) {
      case 'pertamax_turbo':
        return {
          name: 'Turbo',
          ron: 'RON 98',
          color: '#DC2626',
          bg: 'rgba(239, 68, 68, 0.1)'
        };
      case 'pertamax_green':
        return {
          name: 'Green 95',
          ron: 'RON 95',
          color: '#0D9488',
          bg: 'rgba(13, 148, 136, 0.1)'
        };
      case 'pertamax_90':
        return {
          name: 'Pertamax',
          ron: 'RON 92',
          color: '#0284C7',
          bg: 'rgba(2, 132, 199, 0.1)'
        };
      case 'pertalite':
      default:
        return {
          name: 'Pertalite',
          ron: 'RON 90',
          color: '#10B981',
          bg: 'rgba(16, 185, 129, 0.1)'
        };
    }
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '';
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      });
    } catch {
      return dateStr;
    }
  };

  const totalSpent = fuelLogs.reduce((sum, log) => sum + (Number(log.amount) || 0), 0);
  const totalLiters = fuelLogs.reduce((sum, log) => sum + (Number(log.liters) || 0), 0);

  const openDeleteModal = (log) => {
    const linkedTx = findLinkedTransaction(data.transactions, log);
    setAlsoDeleteTx(Boolean(linkedTx));
    setDeletingTarget({ log, linkedTx });
  };

  const handleConfirmDelete = () => {
    if (!deletingTarget) return;
    deleteFuelLog(deletingTarget.log.id, Boolean(deletingTarget.linkedTx && alsoDeleteTx));
    setDeletingTarget(null);
  };

  return (
    <div className="fn-fuel-panel fn-fuel-history-panel">
      <div className="fn-fuel-panel-head">
        <div>
          <h4 className="fn-fuel-panel-title">
            Riwayat Pengisian
            <span className="fn-count-tag" style={{ marginLeft: '8px' }}>
              {fuelLogs.length}
            </span>
          </h4>
          <p className="fn-fuel-panel-sub">Catatan SPBU &amp; sinkronisasi dompet</p>
        </div>
        {fuelLogs.length > 0 && (
          <span className="fn-fuel-liters-chip">{totalLiters.toFixed(2)} L</span>
        )}
      </div>

      {fuelLogs.length === 0 ? (
        <div className="fuel-history-empty fn-fuel-empty-inner">
          <div className="empty-icon-fuel">
            <Fuel size={28} />
          </div>
          <h4>Belum Ada Catatan Bensin</h4>
          <p>Mulai catat saat pertama kali isi bensin untuk memantau riwayat dan efisiensi motor.</p>
        </div>
      ) : (
        <div className="fuel-history-section">
          {/* Minimalist Summary Strip */}
          <div className="fuel-summary-minimal fn-fuel-hist-summary">
            <div className="fuel-summary-col">
              <span className="fuel-summary-label">Total Pengeluaran</span>
              <span className="fuel-summary-val-main">
                Rp {totalSpent.toLocaleString('id-ID')}
              </span>
            </div>
            <div className="fuel-summary-divider" />
            <div className="fuel-summary-col">
              <span className="fuel-summary-label">Total Konsumsi</span>
              <span className="fuel-summary-val-sub">{totalLiters.toFixed(2)} Liter</span>
            </div>
          </div>

          {/* History Cards */}
          <div className="fuel-history-list">
            {fuelLogs.map((log) => {
              const config = getFuelConfig(log.fuelType);
              const linkedTx = findLinkedTransaction(data?.transactions, log);
              const accountUsed = (log.accountId || linkedTx?.accountId || log.accountName || linkedTx?.accountName)
            ? getAccountDisplayName(
                data.accounts,
                log.accountId || linkedTx?.accountId || null,
                log.accountName || linkedTx?.accountName || ''
              )
            : '';

              return (
                <div key={log.id} className="fuel-minimal-card fn-fuel-log-card">
                  {/* Row 1: Brand & Volume / Price */}
                  <div className="fuel-card-top-row">
                    <div className="fuel-card-brand-group">
                      <div
                        className="fuel-brand-icon-box"
                        style={{ backgroundColor: config.bg, color: config.color }}
                      >
                        <Fuel size={16} strokeWidth={2.4} />
                      </div>
                      <div className="fuel-brand-meta">
                        <div className="fuel-brand-title-wrap">
                          <span className="fuel-brand-title">{config.name}</span>
                          <span
                            className="fuel-ron-chip"
                            style={{ color: config.color, backgroundColor: config.bg }}
                          >
                            {config.ron}
                          </span>
                        </div>
                        <span className="fuel-brand-subtitle">
                          {formatDate(log.date)}
                          {log.station ? ` · ${log.station}` : ''}
                        </span>
                      </div>
                    </div>

                    <div className="fuel-card-price-group">
                      <div className="fuel-card-price">
                        <small>Rp</small> {Number(log.amount).toLocaleString('id-ID')}
                      </div>
                      <div className="fuel-card-volume">
                        +{Number(log.liters).toFixed(2)} L
                        {log.pricePerLiter ? (
                          <span className="fuel-card-rate">
                            {' '}@{' '}
                            {Number(log.pricePerLiter / 1000).toFixed(
                              log.pricePerLiter % 1000 === 0 ? 0 : 1
                            )}
                            rb
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  {/* Row 2: Note (if any) */}
                  {log.note && (
                    <div className="fuel-card-note-box">
                      <Tag size={10} className="fuel-note-icon eff-shrink-0" />
                      <span className="fuel-note-text">{log.note}</span>
                    </div>
                  )}

                  {/* Row 3: Metadata Tags & Ghost Actions */}
                  <div className="fuel-card-bottom-row">
                    <div className="fuel-card-pills-row">
                      {accountUsed && (
                        <span className="fuel-meta-pill" title={`Dibayar pakai ${accountUsed}`}>
                          <Wallet size={11} className="eff-shrink-0" />
                          <span className="pill-text-truncate">{accountUsed}</span>
                        </span>
                      )}
                      {log.odometer !== null && log.odometer !== undefined && (
                        <span className="fuel-meta-pill">
                          <Gauge size={11} className="eff-shrink-0" />
                          <span>{Number(log.odometer).toLocaleString('id-ID')} km</span>
                        </span>
                      )}
                      {linkedTx && (
                        <span
                          className="fuel-meta-pill pill-synced"
                          title="Tersinkron dengan transaksi keuangan"
                        >
                          <CheckCircle2 size={11} className="eff-shrink-0 eff-icon-emerald" />
                          <span>Tersinkron</span>
                        </span>
                      )}
                    </div>

                    <div className="fuel-card-ghost-actions">
                      <button
                        type="button"
                        className="btn-ghost-fuel edit"
                        onClick={() => onEditLog && onEditLog(log)}
                        title="Edit riwayat"
                        aria-label="Edit riwayat bensin"
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        type="button"
                        className="btn-ghost-fuel delete"
                        onClick={() => openDeleteModal(log)}
                        title="Hapus riwayat"
                        aria-label="Hapus riwayat bensin"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Precision Delete & Rollback Confirmation Dialog (Replaces double window.confirm) */}
      {deletingTarget && (
        <div
          className="fn-dialog-overlay"
          onClick={() => setDeletingTarget(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="fuel-del-title"
        >
          <div className="fn-dialog-shell" onClick={(e) => e.stopPropagation()}>
            <div className="fn-modal-header">
              <div className="fn-modal-header-left">
                <div className="fn-fuel-del-icon">
                  <AlertTriangle size={18} />
                </div>
                <div>
                  <h3 id="fuel-del-title" className="fn-modal-title">
                    Hapus Catatan Bensin?
                  </h3>
                  <p className="fn-modal-subtitle">
                    {formatDate(deletingTarget.log.date)} ·{' '}
                    {getFuelConfig(deletingTarget.log.fuelType).name}
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="fn-modal-close"
                onClick={() => setDeletingTarget(null)}
                aria-label="Tutup"
              >
                <X size={16} />
              </button>
            </div>

            <div className="fn-modal-body">
              <div className="fn-billpaid-summary">
                <div className="fn-billpaid-row">
                  <span>Nominal Pengisian</span>
                  <strong>
                    Rp {Number(deletingTarget.log.amount).toLocaleString('id-ID')}
                  </strong>
                </div>
                <div className="fn-billpaid-row">
                  <span>Volume</span>
                  <strong>{Number(deletingTarget.log.liters || 0).toFixed(2)} Liter</strong>
                </div>
                {deletingTarget.log.station && (
                  <div className="fn-billpaid-row">
                    <span>Lokasi SPBU</span>
                    <strong>{deletingTarget.log.station}</strong>
                  </div>
                )}
              </div>

              {deletingTarget.linkedTx && (
                <div
                  className="fn-toggle-card fn-paybill-toggle"
                  role="switch"
                  aria-checked={alsoDeleteTx}
                  tabIndex={0}
                  onClick={() => setAlsoDeleteTx((prev) => !prev)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setAlsoDeleteTx((prev) => !prev);
                    }
                  }}
                >
                  <div className="fn-toggle-text">
                    <strong>Hapus Transaksi &amp; Kembalikan Saldo</strong>
                    <span>
                      {alsoDeleteTx
                        ? `Hapus pengeluaran terkait & kembalikan saldo ke ${getAccountDisplayName(data.accounts, deletingTarget.linkedTx.accountId, deletingTarget.linkedTx.accountName)}`
                        : 'Hanya hapus catatan BBM; transaksi di Riwayat tetap disimpan'}
                    </span>
                  </div>
                  <div className={`fn-switch ${alsoDeleteTx ? 'on' : ''}`}>
                    <div className="fn-switch-thumb" />
                  </div>
                </div>
              )}
            </div>

            <div className="fn-modal-footer">
              <button
                type="button"
                className="fn-outline-btn"
                onClick={() => setDeletingTarget(null)}
              >
                Batal
              </button>
              <button
                type="button"
                className="fn-bill-undo-btn"
                onClick={handleConfirmDelete}
              >
                <Trash2 size={14} />
                <span>
                  {deletingTarget.linkedTx && alsoDeleteTx
                    ? 'Hapus & Kembalikan Saldo'
                    : 'Hapus Catatan'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FuelHistoryList;
