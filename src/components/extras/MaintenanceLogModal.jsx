import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Wrench,
  Check,
  Calendar,
  Gauge,
  Store,
  Droplets,
  Wallet,
  AlertTriangle,
  FileText,
  Sparkles
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getLocalDateString, formatRupiahNumber, parseRupiahNumber } from '../../utils/formatters';
import { getActiveAccounts, getSelectableAccounts, isAccountArchived } from '../../utils/financeLedger';
import { OIL_BRAND_PRESETS, WORKSHOP_PRESETS } from '../../utils/maintenanceHelpers';

export const MaintenanceLogModal = ({
  isOpen,
  onClose,
  schedules = [],
  preselectedKeys = [],
  editingLog = null,
  onSaved
}) => {
  const {
    data,
    fuelSettings,
    addMaintenanceLog,
    updateMaintenanceLog
  } = useApp();

  const isEditMode = Boolean(editingLog);
  const currentOdo = Number(fuelSettings?.currentOdometer) || 0;

  const [selectedKeys, setSelectedKeys] = useState([]);
  const [date, setDate] = useState(() => getLocalDateString());
  const [odometer, setOdometer] = useState('');
  const [isBackdateConfirmed, setIsBackdateConfirmed] = useState(false);
  const [costStr, setCostStr] = useState('');
  const [workshopName, setWorkshopName] = useState('');
  const [oilBrand, setOilBrand] = useState('');
  const [note, setNote] = useState('');
  const [syncTransaction, setSyncTransaction] = useState(true);
  const [selectedAccount, setSelectedAccount] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Find last used oil brand for Recognition over Recall
  const lastUsedOilBrand = useMemo(() => {
    const oilSched = schedules.find(
      (s) => s.componentKey === 'oil_engine' && s.lastBrand
    );
    return oilSched?.lastBrand || '';
  }, [schedules]);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    setIsSubmitting(false);
    setIsBackdateConfirmed(false);

    const accounts = editingLog
      ? getSelectableAccounts(data.accounts || [], editingLog.accountId || null)
      : getActiveAccounts(data.accounts || []);
    const primaryAcc = accounts.find((a) => a.isPrimary) || accounts[0];

    if (editingLog) {
      const keys = (editingLog.items || []).map((i) => i.componentKey).filter(Boolean);
      setSelectedKeys(keys.length > 0 ? keys : ['oil_engine']);
      setDate(editingLog.date || getLocalDateString());
      setOdometer(
        editingLog.odometer !== null && editingLog.odometer !== undefined
          ? String(editingLog.odometer)
          : ''
      );
      setCostStr(editingLog.totalCost ? formatRupiahNumber(editingLog.totalCost) : '');
      setWorkshopName(editingLog.workshopName || '');
      setOilBrand(editingLog.oilBrand || '');
      setNote(editingLog.note || '');
      setSyncTransaction(Boolean(editingLog.transactionId));
      const matched = accounts.find((a) => String(a.id) === String(editingLog.accountId || ''));
      setSelectedAccount(matched?.id || primaryAcc?.id || '');
    } else {
      const initKeys =
        Array.isArray(preselectedKeys) && preselectedKeys.length > 0
          ? preselectedKeys
          : ['oil_engine'];
      setSelectedKeys(initKeys);
      setDate(getLocalDateString());
      setOdometer(currentOdo > 0 ? String(currentOdo) : '');
      setCostStr('');
      setWorkshopName('');
      setOilBrand(initKeys.includes('oil_engine') ? lastUsedOilBrand : '');
      setNote('');
      setSyncTransaction(accounts.length > 0);
      setSelectedAccount(primaryAcc?.id || '');
    }
  }, [isOpen, editingLog, preselectedKeys, currentOdo, lastUsedOilBrand]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const activeScheduleChoices = useMemo(
    () => schedules.filter((s) => s.isActive !== false),
    [schedules]
  );

  const estimatedTotal = useMemo(() => {
    return selectedKeys.reduce((sum, key) => {
      const found = schedules.find((s) => s.componentKey === key);
      return sum + (Number(found?.estimatedCost) || 0);
    }, 0);
  }, [selectedKeys, schedules]);

  const includesOilItem = useMemo(
    () => selectedKeys.includes('oil_engine') || selectedKeys.includes('oil_gear'),
    [selectedKeys]
  );

  if (!isOpen) return null;

  const odoNum = odometer !== '' && !Number.isNaN(Number(odometer)) ? Number(odometer) : null;
  const isOdoLowerThanCurrent =
    !isEditMode && currentOdo > 0 && odoNum !== null && odoNum < currentOdo;
  const costNum = parseRupiahNumber(costStr) || 0;

  const toggleKey = (key) => {
    setErrorMsg('');
    setSelectedKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (selectedKeys.length === 0) {
      setErrorMsg('Pilih minimal 1 item servis atau ganti oli.');
      return;
    }

    if (isOdoLowerThanCurrent && !isBackdateConfirmed) {
      setErrorMsg(
        `Odometer (${odoNum.toLocaleString('id-ID')} km) lebih kecil dari odometer saat ini (${currentOdo.toLocaleString('id-ID')} km). Centang konfirmasi riwayat lama jika memang disengaja.`
      );
      return;
    }

    setIsSubmitting(true);
    setErrorMsg('');

    try {
      const itemsPayload = selectedKeys.map((key) => {
        const match = schedules.find((s) => s.componentKey === key);
        return {
          componentKey: key,
          label: match?.label || key,
          category: match?.category || 'other',
          brand:
            key === 'oil_engine' || key === 'oil_gear' ? oilBrand.trim() : ''
        };
      });

      const chosenAcc = (data.accounts || []).find((a) => String(a.id) === String(selectedAccount)) || null;
      const payload = {
        date,
        odometer: odoNum,
        items: itemsPayload,
        totalCost: costNum,
        workshopName: workshopName.trim() || 'Bengkel Motor',
        oilBrand: oilBrand.trim(),
        note: note.trim(),
        accountId: chosenAcc?.id || null,
        accountName: chosenAcc?.name || ''
      };

      if (isEditMode) {
        await updateMaintenanceLog(editingLog.id, payload, syncTransaction);
        onSaved?.('Catatan servis berhasil diperbarui');
      } else {
        await addMaintenanceLog(payload, syncTransaction);
        onSaved?.(
          syncTransaction && costNum > 0
            ? 'Servis & transaksi dompet berhasil dicatat'
            : 'Catatan servis berhasil disimpan'
        );
      }
      onClose();
    } catch (err) {
      console.error('Failed saving maintenance log:', err);
      setErrorMsg('Gagal menyimpan catatan servis. Silakan coba lagi.');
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
      aria-labelledby="mt-log-modal-title"
    >
      <div
        className="fn-dialog-shell mt-modal-shell"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="fn-modal-header">
          <div className="fn-modal-header-left">
            <div className="mt-modal-icon-badge">
              <Wrench size={18} />
            </div>
            <div>
              <h3 id="mt-log-modal-title" className="fn-modal-title">
                {isEditMode ? 'Edit Catatan Servis' : 'Catat Servis & Ganti Oli'}
              </h3>
              <p className="fn-modal-subtitle">
                {fuelSettings?.motorName || 'Motor Saya'} ({fuelSettings?.motorType || 'Matic'}) · Bisa pilih banyak item sekaligus
              </p>
            </div>
          </div>
          <button
            type="button"
            className="fn-modal-close"
            onClick={onClose}
            aria-label="Tutup modal"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-modal-form">
          <div className="fn-modal-body mt-modal-body">
            {errorMsg && (
              <div className="mt-inline-alert is-danger" role="alert">
                <AlertTriangle size={15} />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* 1. Multi-Item Service Checklist */}
            <div className="mt-field-group">
              <div className="mt-field-head">
                <label className="mt-field-label">
                  Item yang Diservis / Diganti <span className="mt-req">*</span>
                </label>
                <span className="mt-field-hint">
                  {selectedKeys.length} dipilih
                </span>
              </div>

              <div className="mt-item-chips">
                {activeScheduleChoices.map((sched) => {
                  const isSelected = selectedKeys.includes(sched.componentKey);
                  const isUrgent = sched.status === 'overdue' || sched.status === 'soon';
                  return (
                    <button
                      key={sched.componentKey}
                      type="button"
                      className={`mt-item-chip ${isSelected ? 'is-selected' : ''} ${
                        isUrgent && !isSelected ? `is-hint-${sched.status}` : ''
                      }`}
                      onClick={() => toggleKey(sched.componentKey)}
                      aria-pressed={isSelected}
                    >
                      <span className="mt-chip-check">
                        {isSelected ? <Check size={12} strokeWidth={3} /> : null}
                      </span>
                      <span>{sched.label}</span>
                      {isUrgent && (
                        <span className={`mt-chip-dot is-${sched.status}`} title={sched.statusLabel} />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Date & Odometer Row */}
            <div className="mt-two-col">
              <div className="mt-field-group">
                <label htmlFor="mt-log-date" className="mt-field-label">
                  <Calendar size={13} />
                  <span>Tanggal Servis</span>
                </label>
                <input
                  id="mt-log-date"
                  type="date"
                  className="mt-input"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </div>

              <div className="mt-field-group">
                <label htmlFor="mt-log-odo" className="mt-field-label">
                  <Gauge size={13} />
                  <span>Odometer (km)</span>
                </label>
                <input
                  id="mt-log-odo"
                  type="number"
                  inputMode="numeric"
                  min="0"
                  className="mt-input"
                  placeholder={currentOdo > 0 ? String(currentOdo) : 'Contoh: 14500'}
                  value={odometer}
                  onChange={(e) => {
                    setOdometer(e.target.value);
                    setErrorMsg('');
                  }}
                />
              </div>
            </div>

            {/* Soft Error Prevention for Backdated Odometer */}
            {isOdoLowerThanCurrent && (
              <div className="mt-inline-alert is-warning">
                <AlertTriangle size={15} />
                <div className="mt-alert-body">
                  <p>
                    Odometer ini lebih kecil dari odometer motor saat ini (
                    <strong>{currentOdo.toLocaleString('id-ID')} km</strong>).
                  </p>
                  <label className="mt-checkbox-row">
                    <input
                      type="checkbox"
                      checked={isBackdateConfirmed}
                      onChange={(e) => {
                        setIsBackdateConfirmed(e.target.checked);
                        setErrorMsg('');
                      }}
                    />
                    <span>Ya, ini catatan servis lama (riwayat terdahulu)</span>
                  </label>
                </div>
              </div>
            )}

            {/* 3. Total Cost + Smart Estimate Quick Fill */}
            <div className="mt-field-group">
              <div className="mt-field-head">
                <label htmlFor="mt-log-cost" className="mt-field-label">
                  Total Biaya Bengkel (Rp)
                </label>
                {estimatedTotal > 0 && !isEditMode && (
                  <button
                    type="button"
                    className="mt-quick-fill-pill"
                    onClick={() => setCostStr(formatRupiahNumber(estimatedTotal))}
                  >
                    <Sparkles size={11} />
                    <span>Estimasi Rp {estimatedTotal.toLocaleString('id-ID')}</span>
                  </button>
                )}
              </div>
              <div className="mt-currency-wrap">
                <span className="mt-currency-prefix">Rp</span>
                <input
                  id="mt-log-cost"
                  type="text"
                  inputMode="numeric"
                  className="mt-input mt-input-currency"
                  placeholder="0 (kosongkan jika gratis/garansi)"
                  value={costStr}
                  onChange={(e) => setCostStr(formatRupiahNumber(parseRupiahNumber(e.target.value)))}
                />
              </div>
            </div>

            {/* 4. Oil Brand (shown prominently if oil item selected, or editable anytime) */}
            {includesOilItem && (
              <div className="mt-field-group">
                <label htmlFor="mt-log-brand" className="mt-field-label">
                  <Droplets size={13} />
                  <span>Merek / Spesifikasi Oli</span>
                </label>
                <input
                  id="mt-log-brand"
                  type="text"
                  className="mt-input"
                  placeholder="Contoh: AHM MPX2 0.8L, Shell Advance AX7"
                  value={oilBrand}
                  onChange={(e) => setOilBrand(e.target.value)}
                />
                <div className="mt-preset-scroll">
                  {OIL_BRAND_PRESETS.map((brand) => (
                    <button
                      key={brand}
                      type="button"
                      className={`mt-mini-pill ${oilBrand === brand ? 'is-active' : ''}`}
                      onClick={() => setOilBrand(brand)}
                    >
                      {brand}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* 5. Workshop Name */}
            <div className="mt-field-group">
              <label htmlFor="mt-log-workshop" className="mt-field-label">
                <Store size={13} />
                <span>Nama Bengkel</span>
              </label>
              <input
                id="mt-log-workshop"
                type="text"
                className="mt-input"
                placeholder="Contoh: AHASS Sukolilo, Bengkel Pak Budi"
                value={workshopName}
                onChange={(e) => setWorkshopName(e.target.value)}
              />
              <div className="mt-preset-scroll">
                {WORKSHOP_PRESETS.map((ws) => (
                  <button
                    key={ws}
                    type="button"
                    className={`mt-mini-pill ${workshopName === ws ? 'is-active' : ''}`}
                    onClick={() => setWorkshopName(ws)}
                  >
                    {ws}
                  </button>
                ))}
              </div>
            </div>

            {/* 6. Notes */}
            <div className="mt-field-group">
              <label htmlFor="mt-log-note" className="mt-field-label">
                <FileText size={13} />
                <span>Catatan Mekanik / Tambahan (Opsional)</span>
              </label>
              <textarea
                id="mt-log-note"
                rows={2}
                className="mt-textarea"
                placeholder="Misal: Kampas rem belakang tinggal 30%, servis berikutnya ganti ban depan..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>

            {/* 7. Finance Wallet Sync Toggle (Heuristic #3 User Control) */}
            {(() => {
              const walletChoices = editingLog
                ? getSelectableAccounts(data.accounts || [], editingLog.accountId || null)
                : getActiveAccounts(data.accounts || []);
              if (walletChoices.length === 0) return null;
              return (
              <div className="mt-sync-box">
                <div className="mt-sync-top">
                  <div className="mt-sync-info">
                    <Wallet size={15} />
                    <div>
                      <span className="mt-sync-title">Catat ke Keuangan & Dompet</span>
                      <span className="mt-sync-desc">
                        {syncTransaction
                          ? 'Otomatis masuk pengeluaran kategori Transport & Bensin'
                          : 'Hanya simpan riwayat servis tanpa memotong saldo dompet'}
                      </span>
                    </div>
                  </div>
                  <label className="mt-switch">
                    <input
                      type="checkbox"
                      checked={syncTransaction}
                      onChange={(e) => setSyncTransaction(e.target.checked)}
                    />
                    <span className="mt-switch-slider" />
                  </label>
                </div>

                {syncTransaction && (
                  <div className="mt-sync-accounts">
                    {walletChoices.map((acc) => (
                      <button
                        key={acc.id}
                        type="button"
                        className={`mt-acc-pill ${String(selectedAccount) === String(acc.id) ? 'is-active' : ''}`}
                        onClick={() => setSelectedAccount(acc.id)}
                      >
                        <span>{acc.name}{isAccountArchived(acc) ? ' (Arsip)' : ''}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              );
            })()}
          </div>

          <div className="fn-modal-footer mt-modal-footer">
            <button type="button" className="mt-btn-ghost" onClick={onClose}>
              Batal
            </button>
            <button
              type="submit"
              className="mt-btn-primary"
              disabled={isSubmitting || selectedKeys.length === 0}
            >
              <Check size={15} />
              <span>
                {isSubmitting
                  ? 'Menyimpan...'
                  : isEditMode
                  ? 'Simpan Perubahan'
                  : 'Simpan Catatan Servis'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default MaintenanceLogModal;
