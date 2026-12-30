import React, { useState, useEffect } from 'react';
import {
  X,
  Trash2,
  Edit2,
  Share2,
  Check,
  AlertCircle,
  RefreshCw,
  Wallet
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatRupiahNumber } from '../../utils/formatters';
import { getAccountDisplayName } from '../../utils/financeLedger';

const formatShortDateId = (isoStr) => {
  if (!isoStr) return '-';
  const parts = String(isoStr).split('-');
  if (parts.length !== 3) return isoStr;
  const dateObj = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(dateObj.getTime())) return isoStr;
  return dateObj.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
};

const getMonogram = (name) => {
  const clean = String(name || '').trim();
  if (!clean) return '??';
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  return clean.slice(0, 2).toUpperCase();
};

export const DebtDetailModal = ({ isOpen, onClose, debt, onEdit, onPay, onDeleted }) => {
  const { data, deleteDebt } = useApp();
  const [copiedReminder, setCopiedReminder] = useState(false);
  const [isConfirmDelete, setIsConfirmDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    setIsConfirmDelete(false);
    setIsDeleting(false);
    setDeleteError('');
    setCopiedReminder(false);
  }, [debt?.id, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !isDeleting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isDeleting, onClose]);

  if (!isOpen || !debt) return null;

  const isReceivable = debt.type === 'receivable';
  const total = Number(debt.totalAmount) || 0;
  const remaining = Number(debt.remainingAmount) || 0;
  const paid = Math.max(0, total - remaining);
  const percentPaid = total > 0 ? Math.min(100, Math.round((paid / total) * 100)) : 100;
  const isSettled = debt.status === 'settled' || remaining === 0;

  let isOverdue = false;
  let daysDiff = null;
  if (debt.dueDate && !isSettled) {
    const parts = String(debt.dueDate).split('-');
    if (parts.length === 3) {
      const due = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      due.setHours(0, 0, 0, 0);
      daysDiff = Math.round((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      if (daysDiff < 0) isOverdue = true;
    }
  }

  const handleCopyReminder = async () => {
    const formattedDue = debt.dueDate ? formatShortDateId(debt.dueDate) : '';
    const text = isReceivable
      ? `Halo ${debt.personName}, maaf mengganggu waktunya. Mau sekadar mengingatkan catatan pinjaman sebesar Rp ${formatRupiahNumber(remaining)}${formattedDue ? ` dengan jatuh tempo ${formattedDue}` : ''}. Kalau sudah luang kabari ya, terima kasih banyak.`
      : `Halo ${debt.personName}, ini catatan utang saya sebesar Rp ${formatRupiahNumber(remaining)}${formattedDue ? ` dengan target pelunasan ${formattedDue}` : ''}. Segera saya lunasi ya, terima kasih sudah membantu.`;

    try {
      await navigator.clipboard.writeText(text);
      setCopiedReminder(true);
      setTimeout(() => setCopiedReminder(false), 2500);
    } catch {
      setCopiedReminder(false);
    }
  };

  const handleDelete = async () => {
    if (isDeleting) return;
    setDeleteError('');
    setIsDeleting(true);
    try {
      const res = await deleteDebt(debt.id);
      if (res && res.success === false) {
        setDeleteError(res.error || 'Gagal menghapus catatan di server cloud. Coba lagi.');
        setIsDeleting(false);
        return;
      }
      if (onDeleted) onDeleted(debt.personName);
      onClose();
    } catch (err) {
      setDeleteError(err?.message || 'Terjadi kesalahan saat menghapus catatan.');
      setIsDeleting(false);
    }
  };

  return (
    <div
      className="debt-modal-backdrop animate-fade-in"
      onClick={() => {
        if (!isDeleting) onClose();
      }}
    >
      <div
        className="debt-modal-card animate-scale-up"
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="debt-modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
            <div
              className={`dt-monogram ${
                isSettled ? 'is-settled' : isReceivable ? 'is-rec' : 'is-pay'
              }`}
              aria-hidden="true"
            >
              {getMonogram(debt.personName)}
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                <h3 className="debt-modal-title">{debt.personName}</h3>
                <span className={`dt-tag ${isReceivable ? 'is-rec' : 'is-pay'}`}>
                  {isReceivable ? 'Piutang' : 'Utang'}
                </span>
                {!isReceivable && debt.affectsBalance === false && (
                  <span className="dt-tag is-kasbon">Kasbon</span>
                )}
                {isSettled && <span className="dt-tag is-settled">Lunas</span>}
              </div>
              <span className="debt-modal-sub" style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', marginTop: '3px' }}>
                <span>{formatShortDateId(debt.createdDate)}</span>
                <span>&middot;</span>
                <Wallet size={11} />
                <span>{getAccountDisplayName(data?.accounts, debt.accountId, debt.accountName || 'Dompet')}</span>
              </span>
            </div>
          </div>

          <button
            type="button"
            className="debt-modal-close"
            onClick={() => {
              if (!isDeleting) onClose();
            }}
            disabled={isDeleting}
            aria-label="Tutup"
          >
            <X size={16} />
          </button>
        </div>

        {/* Metrics row */}
        <div className="debt-detail-metrics">
          <div className="debt-detail-metric">
            <span className="debt-detail-metric-lbl">Total</span>
            <span className="debt-detail-metric-val">Rp {formatRupiahNumber(total)}</span>
          </div>
          <div className="debt-detail-metric">
            <span className="debt-detail-metric-lbl">Terbayar</span>
            <span className="debt-detail-metric-val">Rp {formatRupiahNumber(paid)}</span>
          </div>
          <div className="debt-detail-metric">
            <span className="debt-detail-metric-lbl">Sisa</span>
            <span className={`debt-detail-metric-val ${isSettled ? '' : 'highlight'}`}>
              Rp {formatRupiahNumber(remaining)}
            </span>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="debt-detail-progress">
          <div className="debt-progress-track">
            <div
              className={`dt-progress-fill ${isReceivable ? '' : 'is-pay'}`}
              style={{ width: `${percentPaid}%` }}
            />
          </div>
          <div className="debt-detail-progress-info">
            <span>{percentPaid}% selesai</span>
            {debt.dueDate && (
              <span className={isOverdue ? 'debt-due-alert' : ''}>
                {isOverdue
                  ? `Lewat ${Math.abs(daysDiff)} hari`
                  : `Jatuh tempo: ${formatShortDateId(debt.dueDate)}`}
              </span>
            )}
          </div>
        </div>

        {/* Description if present */}
        {debt.description && <div className="debt-detail-desc">{debt.description}</div>}

        {/* Payment History */}
        <div className="debt-history-section">
          <div className="debt-history-header">
            <span className="debt-history-title">
              Riwayat Pembayaran ({debt.payments?.length || 0})
            </span>
            {!isSettled && (
              <button
                type="button"
                className="debt-link-btn"
                disabled={isDeleting}
                onClick={() => {
                  onClose();
                  onPay(debt);
                }}
              >
                + Tambah
              </button>
            )}
          </div>

          {!debt.payments || debt.payments.length === 0 ? (
            <div className="debt-history-empty">Belum ada riwayat cicilan</div>
          ) : (
            <div className="debt-history-list">
              {debt.payments.map((p, idx) => (
                <div key={p.id || idx} className="debt-history-row">
                  <div>
                    <div className="debt-history-note">{p.note || 'Pembayaran'}</div>
                    <div className="debt-history-date">
                      {formatShortDateId(p.date)} &middot; {getAccountDisplayName(data?.accounts, p.accountId, p.accountName || 'Dompet')}
                    </div>
                  </div>
                  <div className="debt-history-amount">+Rp {formatRupiahNumber(p.amount)}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* WhatsApp reminder button */}
        <button
          type="button"
          onClick={handleCopyReminder}
          disabled={isDeleting}
          className="debt-btn-reminder"
        >
          {copiedReminder ? <Check size={14} /> : <Share2 size={14} />}
          <span>{copiedReminder ? 'Teks Pengingat Tersalin' : 'Salin Pesan Pengingat Santun'}</span>
        </button>

        {deleteError && (
          <div className="dt-modal-error" role="alert">
            <AlertCircle size={15} />
            <span>{deleteError}</span>
          </div>
        )}

        {/* Actions */}
        {isConfirmDelete ? (
          <div className="debt-delete-confirm">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', textAlign: 'left' }}>
              <span>Hapus catatan ini secara permanen?</span>
              <span style={{ fontSize: '11px', fontWeight: 500, color: '#B91C1C' }}>
                Riwayat transaksi terkait &amp; saldo dompet akan dikembalikan otomatis.
              </span>
            </div>
            <div className="debt-delete-confirm-btns">
              <button
                type="button"
                className="debt-btn-cancel"
                disabled={isDeleting}
                onClick={() => {
                  setIsConfirmDelete(false);
                  setDeleteError('');
                }}
              >
                Batal
              </button>
              <button
                type="button"
                className="debt-btn-danger"
                disabled={isDeleting}
                onClick={handleDelete}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              >
                {isDeleting && <RefreshCw size={12} className="spin" />}
                <span>{isDeleting ? 'Menghapus...' : 'Ya, Hapus'}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="debt-modal-actions">
            <button
              type="button"
              className="debt-btn-cancel"
              onClick={() => setIsConfirmDelete(true)}
              title="Hapus catatan"
              aria-label="Hapus catatan"
            >
              <Trash2 size={14} />
            </button>
            <button
              type="button"
              className="debt-btn-cancel"
              onClick={() => {
                onClose();
                onEdit(debt);
              }}
              style={{ flex: 1 }}
            >
              <Edit2 size={14} />
              <span>Edit</span>
            </button>
            {!isSettled && (
              <button
                type="button"
                className="debt-btn-submit"
                onClick={() => {
                  onClose();
                  onPay(debt);
                }}
                style={{ flex: 1.5 }}
              >
                {isReceivable ? 'Terima Pembayaran' : 'Catat Pembayaran'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default DebtDetailModal;
