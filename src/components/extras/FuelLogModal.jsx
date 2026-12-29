import React, { useState, useEffect } from 'react';
import {
  X,
  Fuel,
  Check,
  Sparkles,
  Calendar,
  Gauge,
  Edit3,
  MapPin
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getLocalDateString, formatRupiahNumber, parseRupiahNumber } from '../../utils/formatters';
import { getActiveAccounts, getSelectableAccounts, isAccountArchived } from '../../utils/financeLedger';

export const FuelLogModal = ({
  isOpen,
  onClose,
  fuelSettings,
  initialFuelType = 'pertalite',
  editingLog = null
}) => {
  const { data, addFuelLog, updateFuelLog, findLinkedTransaction } = useApp();

  const isEditMode = Boolean(editingLog);

  const prices = fuelSettings?.fuelPrices || {
    pertalite: 10000,
    pertamax_90: 15950,
    pertamax_green: 19150,
    pertamax_turbo: 19600
  };

  const [fuelType, setFuelType] = useState(initialFuelType || 'pertalite');
  const [nominalStr, setNominalStr] = useState('');
  const [date, setDate] = useState(() => getLocalDateString());
  const [selectedAccount, setSelectedAccount] = useState('');
  const [station, setStation] = useState('SPBU Pertamina');
  const [odometer, setOdometer] = useState('');
  const [note, setNote] = useState('');
  const [customPrice, setCustomPrice] = useState(null);
  const [syncTransaction, setSyncTransaction] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Sync state whenever modal opens or editingLog changes
  useEffect(() => {
    if (!isOpen) return;

    if (editingLog) {
      const logFuelType = editingLog.fuelType || 'pertalite';
      setFuelType(logFuelType);
      setNominalStr(editingLog.amount ? formatRupiahNumber(editingLog.amount) : '');
      setDate(editingLog.date || getLocalDateString());
      setStation(editingLog.station || 'SPBU Pertamina');
      setOdometer(
        editingLog.odometer !== null && editingLog.odometer !== undefined
          ? String(editingLog.odometer)
          : ''
      );
      setNote(editingLog.note || '');
      setCustomPrice(editingLog.pricePerLiter ? Number(editingLog.pricePerLiter) : null);
      setSyncTransaction(true);

      const selectable = getSelectableAccounts(data.accounts || [], editingLog.accountId || null);
      const linkedTx = findLinkedTransaction(data.transactions, editingLog);
      const preferredId = editingLog.accountId || linkedTx?.accountId || null;
      const matched = preferredId ? selectable.find((a) => String(a.id) === String(preferredId)) : null;
      if (matched) {
        setSelectedAccount(matched.id);
      } else if (selectable.length > 0) {
        const primary = selectable.find((a) => a.isPrimary) || selectable[0];
        setSelectedAccount(primary.id);
      }
    } else {
      const active = getActiveAccounts(data.accounts || []);
      setFuelType(initialFuelType || 'pertalite');
      setNominalStr('');
      setDate(getLocalDateString());
      setStation('SPBU Pertamina');
      setOdometer('');
      setNote('');
      setCustomPrice(null);
      setSyncTransaction(active.length > 0);

      if (active.length > 0) {
        const primary = active.find((a) => a.isPrimary) || active[0];
        setSelectedAccount(primary.id);
      }
    }
    setIsSubmitting(false);
  }, [isOpen, editingLog, initialFuelType]);

  // Escape key closes cleanly
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const currentPrice = customPrice || prices[fuelType] || 10000;
  const nominalNum = parseRupiahNumber(nominalStr) || 0;
  const calculatedLiters =
    currentPrice > 0 ? Number((nominalNum / currentPrice).toFixed(3)) : 0;

  const handleFullTank = () => {
    const cap = Number(fuelSettings?.tankCapacity) || 4.2;
    const currentLiters = ((Number(fuelSettings?.currentTankLevel) || 50) / 100) * cap;
    const neededLiters = Math.max(0.5, cap - currentLiters);
    const approxNominal = Math.ceil((neededLiters * currentPrice) / 1000) * 1000;
    setNominalStr(formatRupiahNumber(approxNominal));
  };

  const handleSelectFuelType = (typeId) => {
    setFuelType(typeId);
    if (!isEditMode || typeId !== editingLog?.fuelType) {
      setCustomPrice(null);
    } else if (editingLog?.pricePerLiter) {
      setCustomPrice(Number(editingLog.pricePerLiter));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (nominalNum <= 0 || isSubmitting) return;

    setIsSubmitting(true);
    try {
      const chosenAcc = (data.accounts || []).find((a) => String(a.id) === String(selectedAccount)) || null;
      const payload = {
        date,
        fuelType,
        amount: nominalNum,
        liters: Number(calculatedLiters),
        pricePerLiter: currentPrice,
        station: station.trim() || 'SPBU Pertamina',
        odometer: odometer !== '' && !isNaN(Number(odometer)) ? Number(odometer) : null,
        accountId: chosenAcc?.id || null,
        accountName: chosenAcc?.name || '',
        note: note.trim()
      };

      if (isEditMode) {
        await updateFuelLog(editingLog.id, payload, syncTransaction);
      } else {
        await addFuelLog(payload, syncTransaction);
      }

      onClose();
    } catch (err) {
      console.error('Failed to save fuel log:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const fuelOptions = [
    { id: 'pertalite', name: 'Pertalite', oktan: 'RON 90', color: '#10B981', price: prices.pertalite },
    { id: 'pertamax_90', name: 'Pertamax', oktan: 'RON 92', color: '#0284C7', price: prices.pertamax_90 },
    { id: 'pertamax_green', name: 'Green 95', oktan: 'RON 95', color: '#059669', price: prices.pertamax_green },
    { id: 'pertamax_turbo', name: 'Turbo', oktan: 'RON 98', color: '#DC2626', price: prices.pertamax_turbo }
  ];

  return (
    <div
      className="fn-dialog-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="fuellog-modal-title"
    >
      <div
        className="fn-dialog-shell fn-qa-shell"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Precision Sticky Header */}
        <div className="fn-modal-header">
          <div className="fn-modal-header-left">
            <div className="fn-paybill-header-icon">
              {isEditMode ? <Edit3 size={18} /> : <Fuel size={18} />}
            </div>
            <div>
              <h3 id="fuellog-modal-title" className="fn-modal-title">
                {isEditMode ? 'Edit Riwayat Bensin' : 'Catat Isi Bensin'}
              </h3>
              <p className="fn-modal-subtitle">
                {isEditMode
                  ? 'Perbarui rincian pengisian & sinkronkan transaksi'
                  : 'Otomatis catat pengeluaran & perbarui estimasi tangki'}
              </p>
            </div>
          </div>
          <button
            type="button"
            className="fn-modal-close"
            onClick={onClose}
            aria-label="Tutup modal"
            title="Tutup (Esc)"
          >
            <X size={16} />
          </button>
        </div>

        <form id="fuel-log-form" onSubmit={handleSubmit} className="fn-modal-body fn-qa-form">
          {/* 1. Nominal & Quick Chips + Live Liter Pill */}
          <div className="fn-field">
            <div className="fn-qa-field-head">
              <label htmlFor="fl-nominal-input" className="fn-field-label">
                Nominal Pengisian
              </label>
              <span className="fn-qa-liter-pill">
                <Fuel size={11} />
                <span>
                  {nominalNum > 0
                    ? `≈ ${calculatedLiters.toFixed(2)} L · @ Rp ${currentPrice.toLocaleString('id-ID')}`
                    : `@ Rp ${currentPrice.toLocaleString('id-ID')}/L`}
                </span>
              </span>
            </div>
            <div className="fn-input-prefix-wrap">
              <span className="fn-input-prefix fn-qa-rp-lg">Rp</span>
              <input
                id="fl-nominal-input"
                type="text"
                inputMode="numeric"
                className="fn-input has-prefix fn-qa-amount-input"
                placeholder="0"
                value={nominalStr}
                onChange={(e) => setNominalStr(formatRupiahNumber(e.target.value))}
                required
              />
            </div>

            <div className="fn-qa-fuel-chips">
              {[20000, 30000, 50000].map((val) => (
                <button
                  key={val}
                  type="button"
                  className={`fn-bset-quick-chip ${nominalNum === val ? 'active' : ''}`}
                  onClick={() => setNominalStr(formatRupiahNumber(val))}
                >
                  {val / 1000}rb
                </button>
              ))}
              <button
                type="button"
                className="fn-qa-fulltank-chip"
                onClick={handleFullTank}
              >
                <Sparkles size={12} />
                <span>Full Tank</span>
              </button>
            </div>
          </div>

          {/* 2. Jenis Bahan Bakar */}
          <div className="fn-field">
            <label className="fn-field-label">Jenis Bahan Bakar</label>
            <div className="fn-qa-fuel-grid">
              {fuelOptions.map((opt) => {
                const isSelected = fuelType === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    className={`fn-qa-fuel-pill ${isSelected ? 'active' : ''}`}
                    style={isSelected ? { '--fuel-accent': opt.color } : undefined}
                    onClick={() => handleSelectFuelType(opt.id)}
                  >
                    <span className="fn-qa-fuel-dot" style={{ backgroundColor: opt.color }} />
                    <div className="fn-qa-fuel-pill-text">
                      <strong>{opt.name}</strong>
                      <span>{opt.oktan}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Dompet & Tanggal */}
          <div className="fn-form-row-2">
            <div className="fn-field">
              <label htmlFor="fl-wallet-select" className="fn-field-label">
                Dompet Pembayaran
              </label>
              {(() => {
                const walletChoices = isEditMode
                  ? getSelectableAccounts(data.accounts || [], editingLog?.accountId || null)
                  : getActiveAccounts(data.accounts || []);
                return (
                  <select
                    id="fl-wallet-select"
                    className="fn-input"
                    value={selectedAccount}
                    onChange={(e) => setSelectedAccount(e.target.value)}
                    disabled={!syncTransaction || walletChoices.length === 0}
                  >
                    {walletChoices.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.name}{isAccountArchived(acc) ? ' (Diarsipkan)' : ''} (Rp {Number(acc.balance || 0).toLocaleString('id-ID')})
                      </option>
                    ))}
                  </select>
                );
              })()}
            </div>

            <div className="fn-field">
              <label htmlFor="fl-date-input" className="fn-field-label">
                Tanggal Isi
              </label>
              <div className="fn-paybill-date-wrap">
                <Calendar size={14} className="fn-paybill-date-ico" />
                <input
                  id="fl-date-input"
                  type="date"
                  className="fn-input fn-paybill-date-input"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </div>
            </div>
          </div>

          {/* 4. Lokasi SPBU & Odometer */}
          <div className="fn-form-row-2">
            <div className="fn-field">
              <label htmlFor="fl-station-input" className="fn-field-label">
                Lokasi SPBU
              </label>
              <div className="fn-paybill-date-wrap">
                <MapPin size={14} className="fn-paybill-date-ico" />
                <input
                  id="fl-station-input"
                  type="text"
                  className="fn-input fn-paybill-date-input"
                  placeholder="SPBU Pertamina..."
                  value={station}
                  onChange={(e) => setStation(e.target.value)}
                />
              </div>
            </div>

            <div className="fn-field">
              <label htmlFor="fl-odo-input" className="fn-field-label">
                <span>Odometer (km)</span>
                <span className="fn-field-optional">
                  {fuelSettings?.currentOdometer > 0
                    ? `Lalu: ${Number(fuelSettings.currentOdometer).toLocaleString('id-ID')}`
                    : 'Opsional'}
                </span>
              </label>
              <div className="fn-paybill-date-wrap">
                <Gauge size={14} className="fn-paybill-date-ico" />
                <input
                  id="fl-odo-input"
                  type="number"
                  inputMode="numeric"
                  className="fn-input fn-paybill-date-input"
                  placeholder={
                    fuelSettings?.currentOdometer
                      ? String(fuelSettings.currentOdometer)
                      : 'cth: 14640'
                  }
                  value={odometer}
                  onChange={(e) => setOdometer(e.target.value)}
                />
              </div>
            </div>
          </div>

          {/* 5. Catatan */}
          <div className="fn-field">
            <label htmlFor="fl-note-input" className="fn-field-label">
              <span>Catatan</span>
              <span className="fn-field-optional">Opsional</span>
            </label>
            <input
              id="fl-note-input"
              type="text"
              className="fn-input"
              placeholder="cth: Isi sebelum kuliah pagi / perjalanan luar kota"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          {/* 6. Sync Switch */}
          <div
            className="fn-toggle-card fn-paybill-toggle"
            role="switch"
            aria-checked={syncTransaction}
            tabIndex={0}
            onClick={() => setSyncTransaction((prev) => !prev)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setSyncTransaction((prev) => !prev);
              }
            }}
          >
            <div className="fn-toggle-text">
              <strong>
                {isEditMode
                  ? 'Sinkronkan dengan Transaksi Keuangan'
                  : 'Potong Saldo & Catat ke Riwayat'}
              </strong>
              <span>
                Tercatat otomatis di kategori Transport &amp; Bensin ({selectedAccount || 'Tunai'})
              </span>
            </div>
            <div className={`fn-switch ${syncTransaction ? 'on' : ''}`}>
              <div className="fn-switch-thumb" />
            </div>
          </div>
        </form>

        {/* Precision Sticky Footer */}
        <div className="fn-modal-footer">
          <button
            type="button"
            className="fn-outline-btn"
            onClick={onClose}
            disabled={isSubmitting}
          >
            Batal
          </button>
          <button
            type="submit"
            form="fuel-log-form"
            className="fn-primary-btn"
            disabled={nominalNum <= 0 || isSubmitting}
          >
            <Check size={15} />
            <span>
              {isSubmitting
                ? 'Menyimpan...'
                : isEditMode
                ? 'Simpan Perubahan'
                : nominalNum > 0
                ? `Simpan Rp ${nominalNum.toLocaleString('id-ID')}`
                : 'Simpan Pengisian'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default FuelLogModal;
