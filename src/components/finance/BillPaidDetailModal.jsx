import React, { useState, useEffect } from 'react';
import {
  X,
  CheckCircle2,
  RotateCcw,
  Wallet,
  Calendar,
  AlertTriangle
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getAccountDisplayName } from '../../utils/financeLedger';

export const BillPaidDetailModal = ({
  bill,
  isOpen,
  onClose,
  hasLinkedTransaction = false,
  isBalanceVisible = true,
  onConfirmUnpay
}) => {
  const { data: appData } = useApp();
  const [rollbackTx, setRollbackTx] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setRollbackTx(hasLinkedTransaction);
      setIsSubmitting(false);
    }
  }, [isOpen, hasLinkedTransaction]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen || !bill) return null;

  const billTitle = bill.title || bill.name || 'Tagihan';
  const paidAmount = Number(bill.paidAmount || bill.amount) || 0;
  const formattedPaidAt = bill.paidAt
    ? new Date(bill.paidAt).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      })
    : null;

  const handleUnpay = async () => {
    setIsSubmitting(true);
    try {
      await onConfirmUnpay(bill.id, { rollbackTransaction: hasLinkedTransaction && rollbackTx });
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fn-dialog-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="billpaid-modal-title"
    >
      <div
        className="fn-dialog-shell"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="fn-modal-header">
          <div className="fn-modal-header-left">
            <div className="fn-paybill-header-icon paid">
              <CheckCircle2 size={18} />
            </div>
            <div>
              <h3 id="billpaid-modal-title" className="fn-modal-title">
                Detail Pelunasan
              </h3>
              <p className="fn-modal-subtitle">{billTitle}</p>
            </div>
          </div>
          <button
            type="button"
            className="fn-modal-close"
            onClick={onClose}
            aria-label="Tutup"
            title="Tutup (Esc)"
          >
            <X size={16} />
          </button>
        </div>

        <div className="fn-modal-body">
          {/* Paid Summary Card */}
          <div className="fn-billpaid-summary">
            <div className="fn-billpaid-row">
              <span>Nominal Lunas</span>
              <strong className="paid">
                {isBalanceVisible ? `Rp ${paidAmount.toLocaleString('id-ID')}` : 'Rp ••••••'}
              </strong>
            </div>
            {(bill.paidAccountId || bill.paidAccountName) && (
              <div className="fn-billpaid-row">
                <span>
                  <Wallet size={12} /> Sumber Dompet
                </span>
                <strong>{getAccountDisplayName(appData?.accounts, bill.paidAccountId, bill.paidAccountName)}</strong>
              </div>
            )}
            {formattedPaidAt && (
              <div className="fn-billpaid-row">
                <span>
                  <Calendar size={12} /> Tanggal Bayar
                </span>
                <strong>{formattedPaidAt}</strong>
              </div>
            )}
            <div className="fn-billpaid-row">
              <span>Status Transaksi</span>
              <strong>
                {hasLinkedTransaction
                  ? 'Tercatat di Riwayat (Tagihan & utilitas)'
                  : 'Ditandai lunas tanpa transaksi dompet'}
              </strong>
            </div>
          </div>

          {/* Rollback option if linked to wallet transaction */}
          {hasLinkedTransaction ? (
            <div
              className="fn-toggle-card fn-paybill-toggle"
              role="switch"
              aria-checked={rollbackTx}
              tabIndex={0}
              onClick={() => setRollbackTx((prev) => !prev)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setRollbackTx((prev) => !prev);
                }
              }}
            >
              <div className="fn-toggle-text">
                <strong>Hapus Transaksi &amp; Kembalikan Saldo</strong>
                <span>
                  {rollbackTx
                    ? `Transaksi dihapus dari Riwayat & saldo dikembalikan ke ${getAccountDisplayName(appData?.accounts, bill.paidAccountId, bill.paidAccountName || 'dompet')}`
                    : 'Hanya ubah status tagihan menjadi Belum Bayar; transaksi tetap ada'}
                </span>
              </div>
              <div className={`fn-switch ${rollbackTx ? 'on' : ''}`}>
                <div className="fn-switch-thumb" />
              </div>
            </div>
          ) : (
            <div className="fn-billpaid-info-note">
              <AlertTriangle size={14} />
              <span>
                Membatalkan status lunas akan mengembalikan tagihan ini ke daftar <strong>Belum Dibayar</strong>.
              </span>
            </div>
          )}
        </div>

        <div className="fn-modal-footer">
          <button type="button" className="fn-outline-btn" onClick={onClose}>
            Tutup
          </button>
          <button
            type="button"
            className="fn-bill-undo-btn"
            onClick={handleUnpay}
            disabled={isSubmitting}
          >
            <RotateCcw size={14} />
            <span>
              {hasLinkedTransaction && rollbackTx
                ? 'Batalkan & Kembalikan Saldo'
                : 'Batalkan Status Lunas'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default BillPaidDetailModal;
