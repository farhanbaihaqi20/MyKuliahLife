import React, { useState, useEffect } from 'react';
import { X, RefreshCw, AlertCircle } from 'lucide-react';
import confetti from 'canvas-confetti';
import { useApp } from '../../context/AppContext';
import { formatRupiahNumber, parseRupiahNumber, getLocalDateString } from '../../utils/formatters';
import { getActiveAccounts } from '../../utils/financeLedger';

export const DebtPaymentModal = ({ isOpen, onClose, debt, onSuccess }) => {
  const { data, recordDebtPayment } = useApp();
  const activeAccounts = getActiveAccounts(data.accounts || []);

  const [amountStr, setAmountStr] = useState('');
  const [accountId, setAccountId] = useState('');
  const [paymentDate, setPaymentDate] = useState('');
  const [note, setNote] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (debt) {
      const active = getActiveAccounts(data.accounts || []);
      setAmountStr(formatRupiahNumber(debt.remainingAmount || 0));
      const matched = active.find((a) => String(a.id) === String(debt.accountId || ''));
      setAccountId(
        matched?.id ||
          active.find((a) => a.isPrimary)?.id ||
          active[0]?.id ||
          ''
      );
      setPaymentDate(getLocalDateString());
      setNote('');
      setErrorMsg('');
      setIsSubmitting(false);
    }
  }, [debt, isOpen, data.accounts]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !isSubmitting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen || !debt) return null;

  const isReceivable = debt.type === 'receivable';
  const remaining = Number(debt.remainingAmount) || 0;

  const handleQuickPercent = (pct) => {
    const val = Math.round((remaining * pct) / 100);
    setAmountStr(formatRupiahNumber(val));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    const numericAmount = parseRupiahNumber(amountStr);
    if (numericAmount <= 0) {
      setErrorMsg('Nominal pembayaran harus lebih dari Rp 0.');
      return;
    }

    if (numericAmount > remaining) {
      setErrorMsg(`Maksimal pembayaran Rp ${formatRupiahNumber(remaining)}.`);
      return;
    }

    const selectedAcc = activeAccounts.find((a) => String(a.id) === String(accountId)) || null;
    if (!selectedAcc) {
      setErrorMsg('Pilih akun dompet atau rekening aktif.');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg('');

    try {
      await recordDebtPayment(debt.id, {
        amount: numericAmount,
        date: paymentDate || getLocalDateString(),
        accountId: selectedAcc.id,
        accountName: selectedAcc.name,
        note: note.trim()
      });

      const isFull = numericAmount >= remaining;
      if (isFull) {
        confetti({
          particleCount: 55,
          spread: 60,
          origin: { y: 0.6 }
        });
      }

      if (onSuccess) {
        onSuccess(
          isFull
            ? `Catatan ${debt.personName} telah lunas dan saldo ${selectedAcc.name} diperbarui.`
            : `Pembayaran Rp ${formatRupiahNumber(numericAmount)} untuk ${debt.personName} berhasil dicatat.`
        );
      }
      onClose();
    } catch (err) {
      setErrorMsg(err?.message || 'Gagal mencatat pembayaran. Silakan coba lagi.');
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="debt-modal-backdrop animate-fade-in"
      onClick={() => {
        if (!isSubmitting) onClose();
      }}
    >
      <div
        className="debt-modal-card animate-scale-up"
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="debt-modal-header">
          <div>
            <h3 className="debt-modal-title">
              {isReceivable ? 'Terima Pembayaran' : 'Catat Pembayaran Utang'}
            </h3>
            <span className="debt-modal-sub">
              {debt.personName} &middot; {isReceivable ? 'Piutang' : 'Utang'}
            </span>
          </div>

          <button
            type="button"
            className="debt-modal-close"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="Tutup"
          >
            <X size={16} />
          </button>
        </div>

        {/* Remaining Hero Box */}
        <div className="debt-payment-hero">
          <span className="debt-payment-hero-lbl">Sisa Tagihan Saat Ini</span>
          <span className="debt-payment-hero-val">Rp {formatRupiahNumber(remaining)}</span>
        </div>

        <form onSubmit={handleSubmit} className="debt-form-body">
          <div className="debt-form-group">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px', gap: '8px' }}>
              <label className="debt-form-label" style={{ margin: 0 }}>
                Nominal {isReceivable ? 'Diterima' : 'Dibayar'}
              </label>
              <div style={{ display: 'flex', gap: '6px' }}>
                <button
                  type="button"
                  className="debt-quick-chip"
                  disabled={isSubmitting}
                  onClick={() => handleQuickPercent(100)}
                >
                  100% Lunas
                </button>
                <button
                  type="button"
                  className="debt-quick-chip"
                  disabled={isSubmitting}
                  onClick={() => handleQuickPercent(50)}
                >
                  50%
                </button>
                <button
                  type="button"
                  className="debt-quick-chip"
                  disabled={isSubmitting}
                  onClick={() => handleQuickPercent(25)}
                >
                  25%
                </button>
              </div>
            </div>

            <div className="debt-amount-wrapper">
              <span className="debt-currency-prefix">Rp</span>
              <input
                type="text"
                inputMode="numeric"
                className="debt-input debt-amount-input"
                placeholder="0"
                value={amountStr}
                onChange={(e) => setAmountStr(formatRupiahNumber(e.target.value))}
                disabled={isSubmitting}
                autoFocus
                required
              />
            </div>
          </div>

          <div className="debt-form-group">
            <label className="debt-form-label">
              {isReceivable ? 'Masuk ke Akun Dompet' : 'Dibayar dari Akun Dompet'}
            </label>
            <select
              className="debt-select"
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              disabled={isSubmitting}
            >
              {activeAccounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name} (Rp {formatRupiahNumber(acc.balance)})
                </option>
              ))}
            </select>
          </div>

          <div className="debt-form-group">
            <label className="debt-form-label">Tanggal Transaksi</label>
            <input
              type="date"
              className="debt-input"
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              disabled={isSubmitting}
            />
          </div>

          <div className="debt-form-group">
            <label className="debt-form-label">Keterangan (Opsional)</label>
            <input
              type="text"
              className="debt-input"
              placeholder="Contoh: Transfer BCA, cicilan pertama..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
              disabled={isSubmitting}
            />
          </div>

          {errorMsg && (
            <div className="dt-modal-error" role="alert">
              <AlertCircle size={15} />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="debt-modal-actions">
            <button
              type="button"
              className="debt-btn-cancel"
              disabled={isSubmitting}
              onClick={onClose}
            >
              Batal
            </button>
            <button
              type="submit"
              className="debt-btn-submit"
              disabled={isSubmitting}
              style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
            >
              {isSubmitting && <RefreshCw size={14} className="spin" />}
              <span>{isSubmitting ? 'Menyimpan...' : 'Simpan Pembayaran'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default DebtPaymentModal;
