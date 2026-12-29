import React, { useState, useEffect, useMemo } from 'react';
import { X, Archive, Unlink, Trash2, AlertTriangle, Loader2 } from 'lucide-react';
import {
  getLinkedRecordsBreakdown,
  isAccountArchived,
  normalizeAccountName
} from '../../utils/financeLedger';
import { maskMoney } from '../../utils/formatters';

/**
 * Single, calm, proportional wallet deletion dialog (replaces double confirm flow).
 * - 0 linked records  -> simple 1-step permanent delete confirm.
 * - >=1 linked records -> 3 crisp options: Arsipkan | Hapus (simpan riwayat) | Hapus beserta transaksi.
 */
export const DeleteWalletModal = ({
  isOpen,
  account,
  stateSnapshot,
  isBalanceVisible = true,
  onClose,
  onArchive,
  onDelete
}) => {
  const [selectedMode, setSelectedMode] = useState('archive'); // 'archive' | 'unlink' | 'cascade'
  const [confirmName, setConfirmName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const breakdown = useMemo(
    () => (account ? getLinkedRecordsBreakdown(stateSnapshot, account.id) : { total: 0, transactions: 0, transfers: 0, nonTransferTx: 0, other: 0 }),
    [stateSnapshot, account]
  );

  const hasRecords = breakdown.total > 0;
  const archived = Boolean(account && isAccountArchived(account));
  const balanceNum = Number(account?.balance) || 0;

  useEffect(() => {
    if (!isOpen) return;
    setSelectedMode(archived ? 'unlink' : 'archive');
    setConfirmName('');
    setIsSubmitting(false);
    setErrorMsg('');
  }, [isOpen, account?.id, archived]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !isSubmitting) onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen || !account) return null;

  const isCascadeConfirmed =
    normalizeAccountName(confirmName) === normalizeAccountName(account.name);

  const recordSummary = (() => {
    if (!hasRecords) return 'Belum ada catatan';
    const parts = [];
    if (breakdown.transactions > 0) parts.push(`${breakdown.transactions} transaksi`);
    if (breakdown.other > 0) parts.push(`${breakdown.other} catatan lain`);
    return parts.join(' · ') || `${breakdown.total} catatan`;
  })();

  const handleConfirm = async () => {
    if (isSubmitting) return;
    setErrorMsg('');

    if (!hasRecords) {
      setIsSubmitting(true);
      try {
        const res = await onDelete(account.id, { mode: 'strict' });
        if (res && res.success === false) {
          setErrorMsg(res.error || 'Gagal menghapus dompet.');
          setIsSubmitting(false);
          return;
        }
        onClose?.();
      } catch (err) {
        setErrorMsg(err?.message || 'Gagal menghapus dompet.');
        setIsSubmitting(false);
      }
      return;
    }

    if (selectedMode === 'archive') {
      setIsSubmitting(true);
      try {
        const res = await onArchive(account.id);
        if (res && res.success === false) {
          setErrorMsg(res.error || 'Gagal mengarsipkan dompet.');
          setIsSubmitting(false);
          return;
        }
        onClose?.();
      } catch (err) {
        setErrorMsg(err?.message || 'Gagal mengarsipkan dompet.');
        setIsSubmitting(false);
      }
      return;
    }

    if (selectedMode === 'cascade' && !isCascadeConfirmed) {
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await onDelete(account.id, { mode: selectedMode });
      if (res && res.success === false) {
        setErrorMsg(res.error || 'Gagal menghapus dompet.');
        setIsSubmitting(false);
        return;
      }
      onClose?.();
    } catch (err) {
      setErrorMsg(err?.message || 'Gagal menghapus dompet.');
      setIsSubmitting(false);
    }
  };

  const confirmBtnMeta = !hasRecords
    ? { label: 'Hapus Permanen', className: 'dw-btn-danger', disabled: isSubmitting }
    : selectedMode === 'archive'
    ? { label: 'Arsipkan', className: 'dw-btn-primary', disabled: isSubmitting }
    : selectedMode === 'unlink'
    ? { label: 'Hapus Dompet', className: 'dw-btn-warning', disabled: isSubmitting }
    : { label: 'Hapus Semua', className: 'dw-btn-danger', disabled: isSubmitting || !isCascadeConfirmed };

  return (
    <div
      className="fn-dialog-overlay"
      onClick={() => {
        if (!isSubmitting) onClose?.();
      }}
      style={{ zIndex: 1450 }}
    >
      <div
        className="fn-dialog-shell dw-dialog-shell"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="dw-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Clean compact header */}
        <div className="fn-modal-header dw-modal-header">
          <div className="dw-header-meta">
            <h3 id="dw-modal-title" className="dw-title">
              Hapus &ldquo;{account.name}&rdquo;?
            </h3>
            <p className="dw-subtitle">
              {maskMoney(balanceNum, isBalanceVisible)} · {recordSummary}
            </p>
          </div>
          <button
            type="button"
            className="fn-modal-close"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Tutup dialog"
          >
            <X size={16} />
          </button>
        </div>

        {/* Crisp body */}
        <div className="fn-modal-body dw-modal-body">
          {!hasRecords ? (
            <p className="dw-empty-copy">
              Dompet ini belum memiliki catatan. Penghapusan bersifat permanen dan nama dompet bisa dipakai lagi.
            </p>
          ) : (
            <div className="dw-options-list" role="radiogroup" aria-label="Pilih cara menghapus dompet">
              {/* Option 1: Archive (recommended, only if not already archived) */}
              {!archived && (
                <button
                  type="button"
                  role="radio"
                  aria-checked={selectedMode === 'archive'}
                  className={`dw-option-card ${selectedMode === 'archive' ? 'is-active is-primary' : ''}`}
                  onClick={() => {
                    setSelectedMode('archive');
                    setErrorMsg('');
                  }}
                >
                  <span className="dw-option-icon is-primary" aria-hidden="true">
                    <Archive size={16} />
                  </span>
                  <span className="dw-option-content">
                    <span className="dw-option-head">
                      <strong>Arsipkan</strong>
                      <span className="dw-option-badge">Saran</span>
                    </span>
                    <span className="dw-option-desc">
                      Sembunyikan dari transaksi baru. Saldo dan riwayat tetap utuh, bisa dipulihkan.
                    </span>
                  </span>
                  <span className={`dw-radio-dot ${selectedMode === 'archive' ? 'is-checked is-primary' : ''}`} aria-hidden="true" />
                </button>
              )}

              {/* Option 2: Unlink / Delete wallet, keep history */}
              <div className={`dw-option-wrap ${selectedMode === 'unlink' ? 'is-active is-warning' : ''}`}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={selectedMode === 'unlink'}
                  className={`dw-option-card in-wrap ${selectedMode === 'unlink' ? 'is-active is-warning' : ''}`}
                  onClick={() => {
                    setSelectedMode('unlink');
                    setErrorMsg('');
                  }}
                >
                  <span className="dw-option-icon is-warning" aria-hidden="true">
                    <Unlink size={16} />
                  </span>
                  <span className="dw-option-content">
                    <span className="dw-option-head">
                      <strong>Hapus, simpan riwayat</strong>
                    </span>
                    <span className="dw-option-desc">
                      Riwayat tetap ada dengan label (Dihapus) dan tidak mengganggu saldo dompet lain.
                    </span>
                  </span>
                  <span className={`dw-radio-dot ${selectedMode === 'unlink' ? 'is-checked is-warning' : ''}`} aria-hidden="true" />
                </button>

                {selectedMode === 'unlink' && balanceNum !== 0 && (
                  <p className="dw-inline-note">
                    Saldo {maskMoney(balanceNum, isBalanceVisible)} akan keluar dari total aset tanpa transfer.
                  </p>
                )}
              </div>

              {/* Option 3: Cascade / Delete wallet and single transactions */}
              <div className={`dw-option-wrap ${selectedMode === 'cascade' ? 'is-active is-danger' : ''}`}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={selectedMode === 'cascade'}
                  className={`dw-option-card in-wrap ${selectedMode === 'cascade' ? 'is-active is-danger' : ''}`}
                  onClick={() => {
                    setSelectedMode('cascade');
                    setErrorMsg('');
                  }}
                >
                  <span className="dw-option-icon is-danger" aria-hidden="true">
                    <Trash2 size={16} />
                  </span>
                  <span className="dw-option-content">
                    <span className="dw-option-head">
                      <strong>Hapus beserta transaksinya</strong>
                    </span>
                    <span className="dw-option-desc">
                      {breakdown.transfers > 0
                        ? 'Catatan tunggal ikut dihapus. Transfer tetap tersimpan di dompet lawan.'
                        : 'Dompet dan seluruh transaksi terkait dihapus permanen.'}
                    </span>
                  </span>
                  <span className={`dw-radio-dot ${selectedMode === 'cascade' ? 'is-checked is-danger' : ''}`} aria-hidden="true" />
                </button>

                {selectedMode === 'cascade' && (
                  <div className="dw-confirm-input-wrap">
                    <label htmlFor="dw-confirm-name" className="dw-confirm-label">
                      Ketik <strong>{account.name}</strong> untuk konfirmasi
                    </label>
                    <input
                      id="dw-confirm-name"
                      type="text"
                      className="fn-input dw-confirm-input"
                      placeholder={account.name}
                      value={confirmName}
                      onChange={(e) => setConfirmName(e.target.value)}
                      autoComplete="off"
                      disabled={isSubmitting}
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="dw-error-line" role="alert">
              <AlertTriangle size={14} style={{ flexShrink: 0 }} />
              <span>{errorMsg}</span>
            </div>
          )}
        </div>

        {/* Clean single footer */}
        <div className="fn-modal-footer dw-modal-footer">
          <button
            type="button"
            className="fn-outline-btn dw-btn-cancel"
            onClick={onClose}
            disabled={isSubmitting}
          >
            Batal
          </button>
          <button
            type="button"
            className={confirmBtnMeta.className}
            onClick={handleConfirm}
            disabled={confirmBtnMeta.disabled}
          >
            {isSubmitting && <Loader2 size={14} className="spin" />}
            <span>{confirmBtnMeta.label}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default DeleteWalletModal;
