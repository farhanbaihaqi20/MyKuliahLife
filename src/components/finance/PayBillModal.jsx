import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Receipt,
  Wallet,
  Check,
  AlertTriangle,
  ArrowRight,
  Landmark,
  Smartphone,
  Banknote,
  Calendar,
  Tag
} from 'lucide-react';
import { formatRupiahNumber, parseRupiahNumber, getLocalDateString } from '../../utils/formatters';
import { getActiveAccounts } from '../../utils/financeLedger';
import confetti from 'canvas-confetti';

const getAccountIcon = (type) => {
  if (type === 'bank') return <Landmark size={15} />;
  if (type === 'ewallet') return <Smartphone size={15} />;
  if (type === 'cash') return <Banknote size={15} />;
  return <Wallet size={15} />;
};

const getAccountTypeLabel = (type) => {
  if (type === 'bank') return 'Bank';
  if (type === 'ewallet') return 'E-Wallet';
  if (type === 'cash') return 'Tunai';
  return 'Lainnya';
};

export const PayBillModal = ({
  bill,
  isOpen,
  onClose,
  accounts = [],
  isBalanceVisible = true,
  onConfirmPay
}) => {
  const activeAccounts = useMemo(() => getActiveAccounts(accounts), [accounts]);
  const [selectedAccountId, setSelectedAccountId] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [payDate, setPayDate] = useState(getLocalDateString());
  const [note, setNote] = useState('');
  const [recordTransaction, setRecordTransaction] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Initialize form state cleanly when opening for a bill (never wipe draft on accounts ref change)
  const wasOpenRef = React.useRef(false);
  const lastBillIdRef = React.useRef(null);
  useEffect(() => {
    if (!isOpen || !bill) {
      wasOpenRef.current = false;
      lastBillIdRef.current = null;
      return;
    }
    if (wasOpenRef.current && lastBillIdRef.current === bill.id) {
      return;
    }
    wasOpenRef.current = true;
    lastBillIdRef.current = bill.id;

    const billAmt = Number(bill.amount) || 0;
    setAmountStr(formatRupiahNumber(billAmt));
    setPayDate(getLocalDateString());
    setNote('');
    setRecordTransaction(activeAccounts.length > 0);
    setIsSubmitting(false);

    // Smart wallet pre-selection: primary wallet if sufficient, else first sufficient wallet, else primary/first
    const primaryAcc = activeAccounts.find((a) => a.isPrimary);
    if (primaryAcc && (Number(primaryAcc.balance) || 0) >= billAmt) {
      setSelectedAccountId(primaryAcc.id);
    } else {
      const sufficientAcc = activeAccounts.find((a) => (Number(a.balance) || 0) >= billAmt);
      setSelectedAccountId(sufficientAcc?.id || primaryAcc?.id || activeAccounts[0]?.id || '');
    }
  }, [isOpen, bill, activeAccounts]);

  // Escape key closes safely
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const payAmount = useMemo(() => parseRupiahNumber(amountStr) || 0, [amountStr]);

  const selectedAccount = useMemo(
    () => activeAccounts.find((a) => String(a.id) === String(selectedAccountId)) || null,
    [activeAccounts, selectedAccountId]
  );

  const currentBalance = Number(selectedAccount?.balance) || 0;
  const projectedBalance = Math.max(0, currentBalance - payAmount);
  const isInsufficient = recordTransaction && selectedAccount && payAmount > currentBalance;
  const shortage = Math.max(0, payAmount - currentBalance);

  const canSubmit =
    !isSubmitting &&
    payAmount > 0 &&
    (!recordTransaction || Boolean(selectedAccount));

  const formatMoney = (val) =>
    isBalanceVisible ? `Rp ${(Number(val) || 0).toLocaleString('id-ID')}` : 'Rp ••••••';

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canSubmit || !bill) return;

    setIsSubmitting(true);
    try {
      await onConfirmPay(bill.id, {
        accountId: selectedAccount?.id || null,
        accountName: selectedAccount?.name || '',
        amount: payAmount,
        date: payDate || getLocalDateString(),
        category: 'Tagihan & utilitas',
        note,
        recordTransaction
      });
      confetti({ particleCount: 30, spread: 50, origin: { y: 0.78 } });
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen || !bill) return null;

  const billTitle = bill.title || bill.name || 'Tagihan';
  const formattedDue = bill.dueDate
    ? new Date(bill.dueDate).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      })
    : '-';

  return (
    <div
      className="fn-dialog-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="paybill-modal-title"
    >
      <div
        className="fn-dialog-shell fn-paybill-shell"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="fn-modal-header">
          <div className="fn-modal-header-left">
            <div className="fn-paybill-header-icon">
              <Receipt size={18} />
            </div>
            <div>
              <h3 id="paybill-modal-title" className="fn-modal-title">
                Bayar Tagihan
              </h3>
              <p className="fn-modal-subtitle">
                {billTitle} · Jatuh tempo {formattedDue}
              </p>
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

        <form onSubmit={handleSubmit} style={{ display: 'contents' }}>
          <div className="fn-modal-body">
            {/* Destination Mapping Strip (Heuristic #1 & #2) */}
            <div className="fn-paybill-context-strip">
              <div className="fn-paybill-context-left">
                <Tag size={13} />
                <span>Masuk Pengeluaran:</span>
                <strong>Tagihan &amp; utilitas</strong>
              </div>
              {bill.category && (
                <span className="fn-paybill-cat-badge">{bill.category}</span>
              )}
            </div>

            {/* Record to Wallet & History Switch */}
            <div
              className="fn-toggle-card fn-paybill-toggle"
              role="switch"
              aria-checked={recordTransaction}
              tabIndex={0}
              onClick={() => {
                if (accounts.length === 0) return;
                setRecordTransaction((prev) => !prev);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  if (accounts.length === 0) return;
                  setRecordTransaction((prev) => !prev);
                }
              }}
            >
              <div className="fn-toggle-text">
                <strong>Potong Saldo Dompet &amp; Catat di Riwayat</strong>
                <span>
                  {recordTransaction
                    ? 'Otomatis mengurangi saldo dompet dan masuk Budget Tagihan'
                    : 'Hanya menandai status lunas tanpa membuat transaksi pengeluaran'}
                </span>
              </div>
              <div className={`fn-switch ${recordTransaction ? 'on' : ''}`}>
                <div className="fn-switch-thumb" />
              </div>
            </div>

            {/* Wallet Picker */}
            {recordTransaction && (
              <div className="fn-field">
                <label className="fn-field-label">
                  <span>Pilih Sumber Dompet</span>
                  <span className="fn-field-optional">{accounts.length} dompet tersedia</span>
                </label>

                {activeAccounts.length === 0 ? (
                  <div className="fn-paybill-warn-box">
                    <AlertTriangle size={14} />
                    <span>Belum ada dompet aktif. Tambahkan dompet dulu atau matikan opsi potong saldo.</span>
                  </div>
                ) : (
                  <div className="fn-paybill-wallet-grid">
                    {activeAccounts.map((acc) => {
                      const isSelected = String(acc.id) === String(selectedAccountId);
                      const accBal = Number(acc.balance) || 0;
                      const lacksFunds = payAmount > accBal;

                      return (
                        <button
                          key={acc.id}
                          type="button"
                          className={`fn-paybill-wallet-card ${isSelected ? 'active' : ''} ${
                            lacksFunds ? 'low-funds' : ''
                          }`}
                          onClick={() => setSelectedAccountId(acc.id)}
                        >
                          <div className="fn-paybill-wallet-top">
                            <span
                              className="fn-paybill-wallet-ico"
                              style={{
                                backgroundColor: acc.color ? `${acc.color}18` : '#EFF6FF',
                                color: acc.color || '#1665D8'
                              }}
                            >
                              {getAccountIcon(acc.type)}
                            </span>
                            <div className="fn-paybill-wallet-meta">
                              <span className="fn-paybill-wallet-name">{acc.name}</span>
                              <span className="fn-paybill-wallet-type">
                                {getAccountTypeLabel(acc.type)}
                                {acc.isPrimary ? ' · Utama' : ''}
                              </span>
                            </div>
                            {isSelected && (
                              <span className="fn-paybill-wallet-check">
                                <Check size={12} />
                              </span>
                            )}
                          </div>
                          <div className="fn-paybill-wallet-bal-row">
                            <span className="fn-paybill-wallet-bal">
                              {formatMoney(accBal)}
                            </span>
                            {lacksFunds && (
                              <span className="fn-paybill-low-tag">Saldo kurang</span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Live Balance Impact Preview (Heuristic #1 & #5) */}
            {recordTransaction && selectedAccount && (
              <div className={`fn-paybill-impact ${isInsufficient ? 'warn' : ''}`}>
                <div className="fn-paybill-impact-row">
                  <div className="fn-paybill-impact-col">
                    <span className="fn-paybill-impact-label">Saldo {selectedAccount.name}</span>
                    <span className="fn-paybill-impact-val">{formatMoney(currentBalance)}</span>
                  </div>
                  <ArrowRight size={15} className="fn-paybill-impact-arrow" />
                  <div className="fn-paybill-impact-col align-right">
                    <span className="fn-paybill-impact-label">Sisa Setelah Bayar</span>
                    <span className={`fn-paybill-impact-val ${isInsufficient ? 'danger' : 'after'}`}>
                      {formatMoney(projectedBalance)}
                    </span>
                  </div>
                </div>
                {isInsufficient && (
                  <div className="fn-paybill-impact-warn">
                    <AlertTriangle size={13} />
                    <span>
                      Saldo dompet ini kurang {formatMoney(shortage)} dari nominal tagihan. Kamu bisa pilih dompet lain atau tetap melanjutkan (saldo akan menjadi Rp 0).
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Editable Amount & Payment Date */}
            <div className="fn-form-row-2">
              <div className="fn-field">
                <label htmlFor="paybill-amount" className="fn-field-label">
                  Nominal Pembayaran
                </label>
                <div className="fn-input-prefix-wrap">
                  <span className="fn-input-prefix">Rp</span>
                  <input
                    id="paybill-amount"
                    type="text"
                    inputMode="numeric"
                    className="fn-input has-prefix"
                    value={amountStr}
                    onChange={(e) => setAmountStr(formatRupiahNumber(e.target.value))}
                    placeholder="0"
                    required
                  />
                </div>
              </div>

              <div className="fn-field">
                <label htmlFor="paybill-date" className="fn-field-label">
                  <span>Tanggal Bayar</span>
                </label>
                <div className="fn-paybill-date-wrap">
                  <Calendar size={14} className="fn-paybill-date-ico" />
                  <input
                    id="paybill-date"
                    type="date"
                    className="fn-input fn-paybill-date-input"
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    required
                  />
                </div>
              </div>
            </div>

            {/* Optional Note */}
            {recordTransaction && (
              <div className="fn-field">
                <label htmlFor="paybill-note" className="fn-field-label">
                  <span>Catatan Riwayat</span>
                  <span className="fn-field-optional">Opsional</span>
                </label>
                <input
                  id="paybill-note"
                  type="text"
                  className="fn-input"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={`Pembayaran tagihan ${billTitle}`}
                />
              </div>
            )}
          </div>

          {/* Sticky Footer */}
          <div className="fn-modal-footer">
            <button type="button" className="fn-outline-btn" onClick={onClose}>
              Batal
            </button>
            <button
              type="submit"
              className="fn-primary-btn"
              disabled={!canSubmit}
            >
              <Check size={14} />
              <span>
                {recordTransaction
                  ? `Bayar Rp ${payAmount.toLocaleString('id-ID')}`
                  : 'Tandai Lunas'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default PayBillModal;
