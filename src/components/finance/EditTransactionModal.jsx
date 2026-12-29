import React, { useState, useEffect, useMemo } from 'react';
import { X, Check, ArrowDown, ArrowUp, ArrowRightLeft, Loader2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatRupiahNumber, parseRupiahNumber, getLocalDateString } from '../../utils/formatters';
import { DEFAULT_BUDGET_CATEGORIES } from '../../constants/initialData';
import { CategoryIcon } from '../common/CategoryIcon';
import {
  getSelectableAccounts,
  isAccountArchived,
  isDetachedAccountTx,
  isTransactionAmbiguous
} from '../../utils/financeLedger';

const INCOME_CATEGORIES = [
  { name: 'Kiriman Ortu', icon: '💰' },
  { name: 'Gaji & Freelance', icon: '💼' },
  { name: 'Beasiswa', icon: '🎓' },
  { name: 'Hadiah / Bonus', icon: '🎁' },
  { name: 'Lainnya', icon: '💵' }
];

export default function EditTransactionModal({ transaction, isOpen, onClose }) {
  const { data, editTransaction } = useApp();

  const [type, setType] = useState('expense');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('');
  const [accountId, setAccountId] = useState('');
  const [toAccountId, setToAccountId] = useState('');
  const [merchant, setMerchant] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState('');
  const [icon, setIcon] = useState('💸');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  // Kategori pengeluaran bersumber konsisten dari kategori budget aktif
  const availableExpenseCategories = useMemo(() => {
    let list = (data.budget?.categories || []).map(c => ({
      name: c.name,
      icon: c.icon || '🏷️'
    }));

    if (list.length === 0) {
      list = DEFAULT_BUDGET_CATEGORIES.map(c => ({ name: c.name, icon: c.icon }));
    }

    // Jika transaksi yang diedit punya kategori khusus/lama, tetap pertahankan agar tidak hilang
    if (transaction?.category && transaction.type === 'expense') {
      const exists = list.some(c => c.name.toLowerCase() === transaction.category.toLowerCase());
      if (!exists) {
        list.push({
          name: transaction.category,
          icon: transaction.icon || '🏷️'
        });
      }
    }

    return list;
  }, [data.budget?.categories, transaction]);

  const isAmbiguousLegacy = Boolean(transaction && isTransactionAmbiguous(transaction));
  const isDetachedTx = Boolean(transaction && isDetachedAccountTx(transaction));

  const selectableFromAccounts = useMemo(
    () => getSelectableAccounts(data.accounts || [], transaction?.accountId || null),
    [data.accounts, transaction?.accountId]
  );

  const selectableToAccounts = useMemo(
    () => getSelectableAccounts(data.accounts || [], transaction?.toAccountId || null),
    [data.accounts, transaction?.toAccountId]
  );

  useEffect(() => {
    if (isOpen && transaction) {
      setType(transaction.type || 'expense');
      setAmount(transaction.amount ? formatRupiahNumber(transaction.amount) : '');
      setCategory(transaction.category || 'Makanan & minuman');
      const allAccs = data.accounts || [];
      const fromAcc = allAccs.find((a) => String(a.id) === String(transaction.accountId || '')) || null;
      const fromId = fromAcc?.id || selectableFromAccounts[0]?.id || '';
      setAccountId(fromId);
      const toAcc = allAccs.find((a) => String(a.id) === String(transaction.toAccountId || '')) || null;
      const fallbackToId = selectableToAccounts.find((a) => String(a.id) !== String(fromId))?.id || '';
      setToAccountId(toAcc?.id || fallbackToId);
      setMerchant(transaction.merchant === '-' ? '' : (transaction.merchant || ''));
      setNote(transaction.note || '');
      setDate(transaction.date || getLocalDateString());
      setIcon(transaction.icon || '💸');
      setFormError('');
      setIsSubmitting(false);
    }
  }, [isOpen, transaction?.id]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen || !transaction) return null;

  const handleAmountChange = (e) => {
    const rawDigits = e.target.value.replace(/[^0-9]/g, '');
    if (!rawDigits) {
      setAmount('');
      return;
    }
    setAmount(formatRupiahNumber(parseInt(rawDigits, 10)));
  };

  const handleCategorySelect = (cat) => {
    setCategory(cat.name);
    setIcon(cat.icon);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const rawAmount = parseRupiahNumber(amount);
    setFormError('');
    if (!rawAmount || rawAmount <= 0 || isSubmitting) return;

    if (isAmbiguousLegacy) {
      setFormError('Transaksi lama ini belum memiliki ID dompet yang pasti. Pilih dompetnya terlebih dahulu di daftar peringatan dompet sebelum mengubah transaksi.');
      return;
    }

    if (isDetachedTx) {
      setIsSubmitting(true);
      try {
        await editTransaction(transaction.id, {
          category: type === 'transfer' ? 'Transfer Antar Akun' : category,
          merchant: type === 'transfer' ? (merchant.trim() || transaction.merchant || 'Transfer') : (merchant.trim() || '-'),
          note: note.trim(),
          date,
          icon: type === 'transfer' ? '🔄' : icon
        });
        onClose();
      } catch (err) {
        console.error('Error saving edited detached transaction:', err);
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    const fromAccObj = (data.accounts || []).find((a) => String(a.id) === String(accountId));
    const toAccObj = type === 'transfer' ? (data.accounts || []).find((a) => String(a.id) === String(toAccountId)) : null;

    if (!fromAccObj) {
      setFormError('Pilih akun / dompet sumber.');
      return;
    }

    if (type === 'transfer') {
      if (selectableToAccounts.length < 2) {
        setFormError('Kamu perlu minimal 2 akun/dompet aktif untuk transfer saldo.');
        return;
      }
      if (!toAccObj) {
        setFormError('Pilih akun / dompet tujuan transfer.');
        return;
      }
      if (String(fromAccObj.id) === String(toAccObj.id)) {
        setFormError('Akun sumber (asal) dan akun tujuan tidak boleh sama.');
        return;
      }
    }

    setIsSubmitting(true);
    try {
      await editTransaction(transaction.id, {
        type,
        amount: rawAmount,
        category: type === 'transfer' ? 'Transfer Antar Akun' : category,
        accountId: fromAccObj.id,
        accountName: fromAccObj.name,
        toAccountId: type === 'transfer' ? toAccObj.id : null,
        toAccountName: type === 'transfer' ? toAccObj.name : null,
        merchant: type === 'transfer' ? (merchant.trim() || `Transfer ke ${toAccObj.name}`) : (merchant.trim() || '-'),
        note: note.trim(),
        date,
        icon: type === 'transfer' ? '🔄' : icon
      });

      onClose();
    } catch (err) {
      console.error('Error saving edited transaction:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fn-dialog-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="edit-tx-modal-title">
      <div className="fn-dialog-shell" onClick={(e) => e.stopPropagation()}>
        <div className="fn-modal-header">
          <div>
            <h3 id="edit-tx-modal-title" className="fn-modal-title">Edit Transaksi</h3>
            <p className="fn-modal-sub">Saldo akun otomatis disesuaikan secara akurat</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="fn-modal-close"
            aria-label="Tutup edit transaksi"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="fn-modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {formError && (
            <div className="fn-qa-error-box" role="alert">
              {formError}
            </div>
          )}
          {isDetachedTx && (
            <div
              style={{
                padding: '9px 12px',
                borderRadius: '10px',
                background: '#F8FAFC',
                border: '1px solid #E2E8F0',
                fontSize: '12px',
                color: '#475569',
                lineHeight: 1.4
              }}
            >
              Salah satu dompet sudah dihapus. Kamu tetap bisa memperbarui kategori, nama, tanggal, atau catatan tanpa mengubah saldo.
            </div>
          )}
          {/* Type Selector */}
          <div style={{ display: 'flex', gap: '6px', background: '#F1F5F9', padding: '4px', borderRadius: '12px', opacity: isDetachedTx ? 0.55 : 1, pointerEvents: isDetachedTx ? 'none' : 'auto' }}>
            <button
              type="button"
              onClick={() => {
                setType('expense');
                const defaultCat = availableExpenseCategories[0] || { name: 'Makanan & minuman', icon: '🍜' };
                setCategory(defaultCat.name);
                setIcon(defaultCat.icon);
              }}
              style={{
                flex: 1,
                padding: '8px 6px',
                borderRadius: '8px',
                border: 'none',
                background: type === 'expense' ? '#EF4444' : 'transparent',
                color: type === 'expense' ? '#FFFFFF' : '#475569',
                fontSize: '11px',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '4px'
              }}
            >
              <ArrowDown size={12} /> Pengeluaran
            </button>
            <button
              type="button"
              onClick={() => {
                setType('income');
                setCategory(INCOME_CATEGORIES[0].name);
                setIcon(INCOME_CATEGORIES[0].icon);
              }}
              style={{
                flex: 1,
                padding: '8px 6px',
                borderRadius: '8px',
                border: 'none',
                background: type === 'income' ? '#10B981' : 'transparent',
                color: type === 'income' ? '#FFFFFF' : '#475569',
                fontSize: '11px',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '4px'
              }}
            >
              <ArrowUp size={12} /> Pemasukan
            </button>
            <button
              type="button"
              onClick={() => setType('transfer')}
              style={{
                flex: 1,
                padding: '8px 6px',
                borderRadius: '8px',
                border: 'none',
                background: type === 'transfer' ? '#1665D8' : 'transparent',
                color: type === 'transfer' ? '#FFFFFF' : '#475569',
                fontSize: '11px',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '4px'
              }}
            >
              <ArrowRightLeft size={12} /> Transfer
            </button>
          </div>

          {/* Amount Field */}
          <div className="input-group" style={{ marginBottom: 0 }}>
            <label className="input-label">Nominal (Rp) *</label>
            <div style={{ position: 'relative' }}>
              <span style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', fontWeight: 800, color: '#94A3B8' }}>
                Rp
              </span>
              <input
                type="text"
                inputMode="numeric"
                required
                disabled={isDetachedTx}
                value={amount}
                onChange={handleAmountChange}
                placeholder="0"
                className="input-field"
                style={{ paddingLeft: '42px', fontSize: '18px', fontWeight: 800, opacity: isDetachedTx ? 0.6 : 1 }}
              />
            </div>
          </div>

          {/* Category Selector */}
          {type !== 'transfer' && (
            <div className="input-group" style={{ marginBottom: 0 }}>
              <label className="input-label">Kategori</label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', maxHeight: '140px', overflowY: 'auto' }}>
                {(type === 'expense' ? availableExpenseCategories : INCOME_CATEGORIES).map(cat => {
                  const isSelected = category === cat.name;
                  return (
                    <button
                      key={cat.name}
                      type="button"
                      onClick={() => handleCategorySelect(cat)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '8px 10px',
                        borderRadius: '10px',
                        border: isSelected ? '1.5px solid #1665D8' : '1px solid #E2E8F0',
                        background: isSelected ? '#EFF6FF' : '#FFFFFF',
                        color: isSelected ? '#1665D8' : '#334155',
                        fontWeight: isSelected ? 700 : 500,
                        fontSize: '11px',
                        cursor: 'pointer',
                        textAlign: 'left'
                      }}
                    >
                      <CategoryIcon category={cat.name} icon={cat.icon} size={20} />
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{cat.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Account Selection */}
          <div className="fn-form-row-2">
            {!isDetachedTx && (
            <div className="input-group" style={{ marginBottom: 0 }}>
              <label className="input-label">{type === 'transfer' ? 'Dari Akun' : 'Akun / Dompet'}</label>
              <select
                className="input-field"
                value={accountId}
                onChange={(e) => {
                  const newFrom = e.target.value;
                  setAccountId(newFrom);
                  if (String(toAccountId) === String(newFrom)) {
                    const nextTo = selectableToAccounts.find(a => String(a.id) !== String(newFrom))?.id || '';
                    setToAccountId(nextTo);
                  }
                }}
              >
                {selectableFromAccounts.map(acc => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name}{isAccountArchived(acc) ? ' (Diarsipkan)' : ''}
                  </option>
                ))}
              </select>
            </div>
            )}

            {type === 'transfer' ? (
              !isDetachedTx && (
              <div className="input-group" style={{ marginBottom: 0 }}>
                <label className="input-label">Ke Akun Tujuan</label>
                <select
                  className="input-field"
                  value={toAccountId}
                  onChange={(e) => setToAccountId(e.target.value)}
                >
                  {selectableToAccounts.filter(acc => String(acc.id) !== String(accountId)).map(acc => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name}{isAccountArchived(acc) ? ' (Diarsipkan)' : ''}
                    </option>
                  ))}
                </select>
              </div>
              )
            ) : (
              <div className="input-group" style={{ marginBottom: 0 }}>
                <label className="input-label">
                  {type === 'expense' ? 'Nama Pengeluaran / Transaksi' : 'Sumber / Keterangan'}
                </label>
                <input
                  type="text"
                  className="input-field"
                  value={merchant}
                  onChange={(e) => setMerchant(e.target.value)}
                  placeholder={type === 'expense' ? 'cth: Cilok, Kantin Rektorat, Alfamart...' : 'cth: Gaji, Kiriman, dll...'}
                />
              </div>
            )}
          </div>

          <div className="fn-form-row-2">
            <div className="input-group" style={{ marginBottom: 0 }}>
              <label className="input-label">Tanggal</label>
              <input
                type="date"
                required
                className="input-field"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
            <div className="input-group" style={{ marginBottom: 0 }}>
              <label className="input-label">Catatan</label>
              <input
                type="text"
                className="input-field"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Catatan..."
              />
            </div>
          </div>

          <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="btn-secondary"
              style={{ flex: 1 }}
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="btn-primary"
              style={{ flex: 2, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={16} className="spin" /> Menyimpan...
                </>
              ) : (
                <>
                  <Check size={16} /> Simpan Transaksi
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
