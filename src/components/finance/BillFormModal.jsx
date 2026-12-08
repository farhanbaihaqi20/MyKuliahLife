import React, { useState, useEffect } from 'react';
import { X, Receipt, Calendar, Check } from 'lucide-react';
import { formatRupiahNumber, parseRupiahNumber, getLocalDateString } from '../../utils/formatters';

const BILL_CATEGORY_PRESETS = [
  'Kost & Rumah',
  'Internet / Wi-Fi',
  'Listrik & Air',
  'Pendidikan / UKT',
  'Langganan',
  'Lainnya'
];

const getEndOfMonthStr = () => {
  const now = new Date();
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  const y = lastDay.getFullYear();
  const m = String(lastDay.getMonth() + 1).padStart(2, '0');
  const d = String(lastDay.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const getOffsetDateStr = (daysOffset) => {
  const dt = new Date();
  dt.setDate(dt.getDate() + daysOffset);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const BillFormModal = ({
  isOpen,
  onClose,
  editingBill = null,
  onSubmit
}) => {
  const [title, setTitle] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [dueDate, setDueDate] = useState(getLocalDateString());
  const [category, setCategory] = useState('Kost & Rumah');

  const isEdit = Boolean(editingBill);

  useEffect(() => {
    if (!isOpen) return;
    if (editingBill) {
      setTitle(editingBill.title || editingBill.name || '');
      setAmountStr(formatRupiahNumber(editingBill.amount || 0));
      setDueDate(editingBill.dueDate || getLocalDateString());
      setCategory(editingBill.category || 'Kost & Rumah');
    } else {
      setTitle('');
      setAmountStr('');
      setDueDate(getEndOfMonthStr());
      setCategory('Kost & Rumah');
    }
  }, [isOpen, editingBill]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const parsedAmount = parseRupiahNumber(amountStr) || 0;
  const canSubmit = title.trim().length > 0 && parsedAmount > 0 && Boolean(dueDate);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!canSubmit) return;
    onSubmit({
      title: title.trim(),
      amount: parsedAmount,
      dueDate,
      category
    });
    onClose();
  };

  if (!isOpen) return null;

  const todayStr = getLocalDateString();
  const eomStr = getEndOfMonthStr();
  const next30Str = getOffsetDateStr(30);

  return (
    <div
      className="fn-dialog-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="billform-modal-title"
    >
      <div
        className="fn-dialog-shell"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="fn-modal-header">
          <div className="fn-modal-header-left">
            <div className="fn-paybill-header-icon">
              <Receipt size={18} />
            </div>
            <div>
              <h3 id="billform-modal-title" className="fn-modal-title">
                {isEdit ? 'Edit Tagihan' : 'Catat Tagihan Baru'}
              </h3>
              <p className="fn-modal-subtitle">
                {isEdit
                  ? 'Perbarui nama, nominal, atau tanggal jatuh tempo'
                  : 'Pantau jadwal kost, Wi-Fi, UKT, atau langganan rutin'}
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
            <div className="fn-field">
              <label htmlFor="bill-title-input" className="fn-field-label">
                Nama Tagihan
              </label>
              <input
                id="bill-title-input"
                type="text"
                placeholder="cth: Uang Kost Bulanan, Wi-Fi, Listrik Token"
                className="fn-input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>

            <div className="fn-form-row-2">
              <div className="fn-field">
                <label htmlFor="bill-amount-input" className="fn-field-label">
                  Nominal Tagihan
                </label>
                <div className="fn-input-prefix-wrap">
                  <span className="fn-input-prefix">Rp</span>
                  <input
                    id="bill-amount-input"
                    type="text"
                    inputMode="numeric"
                    placeholder="850.000"
                    className="fn-input has-prefix"
                    value={amountStr}
                    onChange={(e) => setAmountStr(formatRupiahNumber(e.target.value))}
                    required
                  />
                </div>
              </div>

              <div className="fn-field">
                <label htmlFor="bill-date-input" className="fn-field-label">
                  Jatuh Tempo
                </label>
                <div className="fn-paybill-date-wrap">
                  <Calendar size={14} className="fn-paybill-date-ico" />
                  <input
                    id="bill-date-input"
                    type="date"
                    className="fn-input fn-paybill-date-input"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    required
                  />
                </div>
              </div>
            </div>

            {/* Quick Due-Date Chips */}
            <div className="fn-bset-quick-row">
              <button
                type="button"
                className={`fn-bset-quick-chip ${dueDate === todayStr ? 'active' : ''}`}
                onClick={() => setDueDate(todayStr)}
              >
                Hari Ini
              </button>
              <button
                type="button"
                className={`fn-bset-quick-chip ${dueDate === eomStr ? 'active' : ''}`}
                onClick={() => setDueDate(eomStr)}
              >
                Akhir Bulan
              </button>
              <button
                type="button"
                className={`fn-bset-quick-chip ${dueDate === next30Str ? 'active' : ''}`}
                onClick={() => setDueDate(next30Str)}
              >
                +30 Hari
              </button>
            </div>

            {/* Category Label Pills */}
            <div className="fn-field">
              <label className="fn-field-label">
                <span>Jenis Tagihan</span>
                <span className="fn-field-optional">Label pengingat</span>
              </label>
              <div className="fn-preset-chips">
                {BILL_CATEGORY_PRESETS.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    className={`fn-preset-chip ${category === cat ? 'active' : ''}`}
                    onClick={() => setCategory(cat)}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="fn-modal-footer">
            <button type="button" className="fn-outline-btn" onClick={onClose}>
              Batal
            </button>
            <button type="submit" className="fn-primary-btn" disabled={!canSubmit}>
              <Check size={14} />
              <span>{isEdit ? 'Simpan Perubahan' : 'Simpan Tagihan'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default BillFormModal;
