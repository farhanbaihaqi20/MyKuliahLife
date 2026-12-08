import React, { useState, useEffect } from 'react';
import { X, Info, RefreshCw, AlertCircle } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatRupiahNumber, parseRupiahNumber } from '../../utils/formatters';

export const DebtFormModal = ({ isOpen, onClose, initialData = null, onSuccess }) => {
  const { data, addDebt, editDebt } = useApp();

  const [type, setType] = useState('receivable'); // 'receivable' | 'payable'
  const [personName, setPersonName] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [accountName, setAccountName] = useState('');
  const [affectsBalance, setAffectsBalance] = useState(false); // Default to Kasbon (non-cash) when payable
  const [dueDate, setDueDate] = useState('');
  const [description, setDescription] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (initialData) {
      setType(initialData.type || 'receivable');
      setPersonName(initialData.personName || '');
      setAmountStr(initialData.totalAmount ? formatRupiahNumber(initialData.totalAmount) : '');
      setAccountName(initialData.accountName || data.accounts?.[0]?.name || '');
      setAffectsBalance(initialData.affectsBalance !== undefined ? Boolean(initialData.affectsBalance) : false);
      setDueDate(initialData.dueDate || '');
      setDescription(initialData.description || '');
    } else {
      setType('receivable');
      setPersonName('');
      setAmountStr('');
      setAccountName(data.accounts?.find((a) => a.isPrimary)?.name || data.accounts?.[0]?.name || '');
      setAffectsBalance(false);
      setDueDate('');
      setDescription('');
    }
    setErrorMsg('');
    setIsSubmitting(false);
  }, [initialData, isOpen, data.accounts]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !isSubmitting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) return null;

  const numericAmount = parseRupiahNumber(amountStr);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    const cleanName = personName.trim();
    if (!cleanName) {
      setErrorMsg('Nama pihak atau orang wajib diisi.');
      return;
    }

    if (!initialData && numericAmount <= 0) {
      setErrorMsg('Nominal harus lebih dari Rp 0.');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg('');

    try {
      if (initialData) {
        await editDebt(initialData.id, {
          personName: cleanName,
          description: description.trim(),
          dueDate: dueDate || null
        });
        if (onSuccess) onSuccess(`Catatan ${cleanName} berhasil diperbarui.`);
      } else {
        await addDebt({
          type,
          personName: cleanName,
          totalAmount: numericAmount,
          accountName,
          affectsBalance: type === 'payable' ? affectsBalance : true,
          dueDate: dueDate || null,
          description: description.trim()
        });
        if (onSuccess) {
          onSuccess(
            `${type === 'receivable' ? 'Piutang' : 'Utang'} untuk ${cleanName} berhasil dicatat & disinkronkan.`
          );
        }
      }
      onClose();
    } catch (err) {
      setErrorMsg(err?.message || 'Gagal menyimpan catatan. Silakan coba lagi.');
      setIsSubmitting(false);
    }
  };

  const willAffectWallet = !initialData && (type === 'receivable' || affectsBalance);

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
        {/* Header */}
        <div className="debt-modal-header">
          <div>
            <h3 className="debt-modal-title">
              {initialData ? 'Edit Catatan' : 'Catat Utang / Piutang'}
            </h3>
            <span className="debt-modal-sub">
              {initialData
                ? 'Perbarui nama, jatuh tempo, atau keterangan catatan'
                : 'Tercatat otomatis di ledger dan tersinkron ke Cloud'}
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

        <form onSubmit={handleSubmit} className="debt-form-body">
          {/* Segmented Type Switcher */}
          {!initialData && (
            <div className="debt-segmented-control">
              <button
                type="button"
                className={`debt-segment-btn ${type === 'receivable' ? 'active' : ''}`}
                onClick={() => setType('receivable')}
              >
                Piutang (Orang Utang)
              </button>
              <button
                type="button"
                className={`debt-segment-btn ${type === 'payable' ? 'active' : ''}`}
                onClick={() => setType('payable')}
              >
                Utang (Saya Utang)
              </button>
            </div>
          )}

          {/* If Payable: Clean Sub-Type Segmented Control (Kasbon vs Tunai) */}
          {!initialData && type === 'payable' && (
            <div className="debt-form-group">
              <label className="debt-form-label">Sifat Utang</label>
              <div className="debt-segmented-sub">
                <button
                  type="button"
                  className={`debt-sub-btn ${!affectsBalance ? 'active' : ''}`}
                  onClick={() => setAffectsBalance(false)}
                >
                  Kasbon / Belanja (Non-Tunai)
                </button>
                <button
                  type="button"
                  className={`debt-sub-btn ${affectsBalance ? 'active' : ''}`}
                  onClick={() => setAffectsBalance(true)}
                >
                  Pinjaman Uang Tunai
                </button>
              </div>
            </div>
          )}

          {/* Name */}
          <div className="debt-form-group">
            <label className="debt-form-label">Nama Orang / Pihak</label>
            <input
              type="text"
              className="debt-input"
              placeholder="Contoh: Dimas, Warung Nasi, Andi..."
              value={personName}
              onChange={(e) => setPersonName(e.target.value)}
              disabled={isSubmitting}
              autoFocus
              required
            />
          </div>

          {/* Amount */}
          {!initialData ? (
            <div className="debt-form-group">
              <label className="debt-form-label">Nominal (Rp)</label>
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
                  required
                />
              </div>
            </div>
          ) : (
            <div className="debt-form-row-summary">
              <span className="debt-row-label">Total Pinjaman</span>
              <span className="debt-row-val">Rp {formatRupiahNumber(initialData.totalAmount)}</span>
            </div>
          )}

          {/* Account Selector (Only when balance is affected) */}
          {willAffectWallet && (
            <div className="debt-form-group">
              <label className="debt-form-label">
                {type === 'receivable' ? 'Sumber Akun Dompet' : 'Tujuan Akun Dompet'}
              </label>
              <select
                className="debt-select"
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
                disabled={isSubmitting}
              >
                {data.accounts?.map((acc) => (
                  <option key={acc.id} value={acc.name}>
                    {acc.name} (Rp {formatRupiahNumber(acc.balance)})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Balance Impact Preview (Heuristic #5: Error Prevention & Visibility) */}
          {!initialData && numericAmount > 0 && (
            <div className="dt-impact-note">
              <Info size={14} />
              <span>
                {type === 'receivable'
                  ? `Saldo ${accountName || 'dompet'} akan otomatis berkurang Rp ${formatRupiahNumber(numericAmount)} saat piutang dicatat.`
                  : affectsBalance
                  ? `Saldo ${accountName || 'dompet'} akan otomatis bertambah Rp ${formatRupiahNumber(numericAmount)} sebagai dana pinjaman masuk.`
                  : 'Mode Kasbon tidak mengubah saldo dompet sekarang. Saldo baru terpotong saat Anda mencatat pembayaran.'}
              </span>
            </div>
          )}

          <div className="debt-form-group">
            <label className="debt-form-label">Jatuh Tempo (Opsional)</label>
            <input
              type="date"
              className="debt-input"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              disabled={isSubmitting}
            />
          </div>

          <div className="debt-form-group">
            <label className="debt-form-label">Catatan Tambahan (Opsional)</label>
            <input
              type="text"
              className="debt-input"
              placeholder="Contoh: Modul kuliah, patungan makan, kasbon..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={isSubmitting}
            />
          </div>

          {errorMsg && (
            <div className="dt-modal-error" role="alert">
              <AlertCircle size={15} />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Action buttons */}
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
              <span>{isSubmitting ? 'Menyimpan...' : initialData ? 'Perbarui' : 'Simpan'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default DebtFormModal;
