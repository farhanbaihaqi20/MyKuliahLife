import React, { useState, useEffect } from 'react';
import {
  X,
  Building2,
  Smartphone,
  Banknote,
  TrendingUp,
  Check,
  Star
} from 'lucide-react';
import { formatRupiahNumber, parseRupiahNumber } from '../../utils/formatters';
import { getAccountBrandInfo, COLOR_SWATCHES } from '../../utils/accountBrand';
import { validateAccountName } from '../../utils/financeLedger';

const WALLET_PRESETS = [
  { name: 'SeaBank', type: 'bank', color: '#F97316' },
  { name: 'BCA', type: 'bank', color: '#1D4ED8' },
  { name: 'Mandiri', type: 'bank', color: '#0369A1' },
  { name: 'BRI', type: 'bank', color: '#2563EB' },
  { name: 'Bank Jago', type: 'bank', color: '#EAB308' },
  { name: 'KromBank', type: 'bank', color: '#7C3AED' },
  { name: 'GoPay', type: 'ewallet', color: '#0EA5E9' },
  { name: 'OVO', type: 'ewallet', color: '#6D28D9' },
  { name: 'DANA', type: 'ewallet', color: '#0284C7' },
  { name: 'ShopeePay', type: 'ewallet', color: '#EA580C' },
  { name: 'Uang Tunai', type: 'cash', color: '#10B981' }
];

const ACCOUNT_TYPES = [
  { id: 'bank', label: 'Bank', icon: Building2 },
  { id: 'ewallet', label: 'E-Wallet', icon: Smartphone },
  { id: 'cash', label: 'Tunai', icon: Banknote },
  { id: 'investment', label: 'Investasi', icon: TrendingUp }
];

export const WalletFormModal = ({
  isOpen,
  mode = 'add', // 'add' | 'edit'
  initialAccount = null,
  defaultType = 'bank',
  existingAccounts = [],
  onClose,
  onSubmit
}) => {
  const [name, setName] = useState('');
  const [type, setType] = useState('bank');
  const [balance, setBalance] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [isPrimary, setIsPrimary] = useState(false);
  const [color, setColor] = useState('');
  const [nameError, setNameError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setNameError('');
    if (mode === 'edit' && initialAccount) {
      setName(initialAccount.name || '');
      setType(initialAccount.type || 'bank');
      setBalance(formatRupiahNumber(initialAccount.balance || 0));
      setAccountNumber(initialAccount.accountNumber || '');
      setNotes(initialAccount.notes || '');
      setIsPrimary(Boolean(initialAccount.isPrimary));
      setColor(initialAccount.color || '');
    } else {
      setName('');
      setType(defaultType || 'bank');
      setBalance('');
      setAccountNumber('');
      setNotes('');
      setIsPrimary(false);
      setColor('');
    }
  }, [isOpen, mode, initialAccount, defaultType]);

  // Escape key closes modal cleanly
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isEdit = mode === 'edit';
  const isCash = type === 'cash';

  // Live preview brand resolution
  const previewBrand = getAccountBrandInfo({
    name: name || 'Nama Dompet',
    type,
    color: color || undefined
  });
  const activeColor = color || previewBrand.color || '#1665D8';
  const previewMono = (previewBrand.shortCode || (name.trim() || 'DM').slice(0, 3))
    .slice(0, 4)
    .toUpperCase();
  const previewTypeLabel =
    type === 'bank'
      ? 'Rekening Bank'
      : type === 'ewallet'
      ? 'E-Wallet'
      : type === 'cash'
      ? 'Dompet Tunai'
      : 'Investasi';
  const numericBalance = parseRupiahNumber(balance) || 0;

  const handlePresetClick = (preset) => {
    setName(preset.name);
    setType(preset.type);
    setColor(preset.color);
    if (preset.type === 'cash') {
      setAccountNumber('');
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const check = validateAccountName(existingAccounts, name, {
      excludeId: isEdit ? initialAccount?.id : null
    });
    if (!check.valid) {
      setNameError(check.error);
      return;
    }

    const res = onSubmit({
      name: check.normalizedName,
      type,
      balance: numericBalance,
      accountNumber: isCash ? '' : accountNumber.trim(),
      notes: notes.trim(),
      isPrimary,
      color: color || undefined
    });
    if (res && res.success === false) {
      setNameError(res.error || 'Gagal menyimpan dompet.');
      return;
    }
    setNameError('');
  };

  return (
    <div className="fn-dialog-overlay" onClick={onClose}>
      <div
        className="fn-dialog-shell"
        role="dialog"
        aria-modal="true"
        aria-label={isEdit ? 'Edit Dompet' : 'Tambah Dompet Baru'}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky Header with Clear Close Button */}
        <div className="fn-modal-header">
          <div>
            <h3 className="fn-modal-title">
              {isEdit ? 'Edit Detail Dompet' : 'Tambah Dompet Baru'}
            </h3>
            <p className="fn-modal-subtitle">
              {isEdit
                ? 'Perbarui nama, saldo, atau identitas kartu dompetmu'
                : 'Pilih preset cepat atau buat dompet kustom sendiri'}
            </p>
          </div>
          <button
            type="button"
            className="fn-modal-close"
            onClick={onClose}
            aria-label="Tutup modal"
            title="Tutup (Esc)"
          >
            <X size={17} />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form id="wallet-form-modal-inner" onSubmit={handleSubmit} style={{ display: 'contents' }}>
          <div className="fn-modal-body">
            {/* Live Sculpted Card Preview */}
            <div className="fn-live-preview-card">
              <div
                className="fn-live-preview-glow"
                style={{ backgroundColor: activeColor }}
              />
              <div className="fn-live-preview-top">
                <div className="fn-live-preview-brand">
                  <div
                    className="fn-live-preview-mono"
                    style={{ backgroundColor: activeColor }}
                  >
                    {previewMono}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div className="fn-live-preview-name">
                      {name.trim() || 'Nama Dompetmu'}
                    </div>
                    <div className="fn-live-preview-type">{previewTypeLabel}</div>
                  </div>
                </div>
                {isPrimary ? (
                  <span
                    className="fn-live-preview-badge"
                    style={{
                      background: 'rgba(254, 243, 199, 0.2)',
                      color: '#FDE68A',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px'
                    }}
                  >
                    <Star size={10} fill="currentColor" /> Utama
                  </span>
                ) : (
                  <span className="fn-live-preview-badge">Pratinjau</span>
                )}
              </div>

              <div className="fn-live-preview-bottom">
                <div className="fn-live-preview-balance">
                  Rp {numericBalance.toLocaleString('id-ID')}
                </div>
                {!isCash && accountNumber.trim() && (
                  <div className="fn-live-preview-num">{accountNumber.trim()}</div>
                )}
              </div>
            </div>

            {/* 1-Tap Popular Indonesian Presets (Add Mode) */}
            {!isEdit && (
              <div className="fn-preset-wrap">
                <span className="fn-field-label">
                  <span>Preset Populer</span>
                  <span className="fn-field-optional">1 klik isi otomatis</span>
                </span>
                <div className="fn-preset-chips">
                  {WALLET_PRESETS.map((preset) => {
                    const isSelected = name.trim().toLowerCase() === preset.name.toLowerCase();
                    return (
                      <button
                        key={preset.name}
                        type="button"
                        className={`fn-preset-chip ${isSelected ? 'active' : ''}`}
                        onClick={() => handlePresetClick(preset)}
                      >
                        <span
                          className="fn-preset-dot"
                          style={{ backgroundColor: preset.color }}
                        />
                        <span>{preset.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Account Type Tactile Segmented Selector (Add Mode) */}
            {!isEdit && (
              <div className="fn-field">
                <label className="fn-field-label">Tipe Akun</label>
                <div className="fn-seg-grid" role="radiogroup" aria-label="Tipe Akun">
                  {ACCOUNT_TYPES.map((t) => {
                    const Icon = t.icon;
                    const active = type === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        className={`fn-seg-btn ${active ? 'active' : ''}`}
                        onClick={() => {
                          setType(t.id);
                          if (t.id === 'cash') setAccountNumber('');
                        }}
                      >
                        <Icon size={16} />
                        <span>{t.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Account Name */}
            <div className="fn-field">
              <label className="fn-field-label" htmlFor="wallet-name-input">
                <span>Nama Dompet / Bank</span>
              </label>
              <input
                id="wallet-name-input"
                type="text"
                className="fn-input"
                placeholder="cth: SeaBank, BCA, GoPay, Uang Tunai"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (nameError) setNameError('');
                }}
                aria-invalid={Boolean(nameError)}
                style={nameError ? { borderColor: '#DC2626' } : undefined}
                required
              />
              {nameError && (
                <p
                  role="alert"
                  style={{
                    margin: '6px 0 0',
                    fontSize: '12px',
                    fontWeight: 600,
                    color: '#DC2626'
                  }}
                >
                  {nameError}
                </p>
              )}
            </div>

            {/* Balance & Conditional Account Number (2-col on wider screens) */}
            <div className={isCash ? '' : 'fn-form-row-2'}>
              <div className="fn-field">
                <label className="fn-field-label" htmlFor="wallet-balance-input">
                  <span>{isEdit ? 'Saldo Saat Ini' : 'Saldo Awal'}</span>
                </label>
                <div className="fn-input-prefix-wrap">
                  <span className="fn-input-prefix">Rp</span>
                  <input
                    id="wallet-balance-input"
                    type="text"
                    inputMode="numeric"
                    className="fn-input has-prefix"
                    placeholder="0"
                    value={balance}
                    onChange={(e) => setBalance(formatRupiahNumber(e.target.value))}
                  />
                </div>
              </div>

              {!isCash && (
                <div className="fn-field">
                  <label className="fn-field-label" htmlFor="wallet-number-input">
                    <span>{type === 'ewallet' ? 'No. HP / ID' : 'No. Rekening'}</span>
                    <span className="fn-field-optional">Opsional</span>
                  </label>
                  <input
                    id="wallet-number-input"
                    type="text"
                    className="fn-input"
                    placeholder={type === 'ewallet' ? '08123456789' : '1234567890'}
                    value={accountNumber}
                    onChange={(e) => setAccountNumber(e.target.value)}
                  />
                </div>
              )}
            </div>

            {/* Purpose / Notes */}
            <div className="fn-field">
              <label className="fn-field-label" htmlFor="wallet-notes-input">
                <span>Catatan Peruntukan</span>
                <span className="fn-field-optional">Opsional</span>
              </label>
              <input
                id="wallet-notes-input"
                type="text"
                className="fn-input"
                placeholder="cth: Tabungan darurat, Jajan harian, Rekening beasiswa"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            {/* Refined Color Swatches */}
            <div className="fn-field">
              <label className="fn-field-label">
                <span>Aksen Warna Kartu</span>
                <span className="fn-field-optional">Otomatis sesuai brand</span>
              </label>
              <div className="fn-swatches-row">
                {COLOR_SWATCHES.map((swatch) => {
                  const isSelected = activeColor.toLowerCase() === swatch.hex.toLowerCase();
                  return (
                    <button
                      key={swatch.hex}
                      type="button"
                      className={`fn-swatch-btn ${isSelected ? 'active' : ''}`}
                      style={{ backgroundColor: swatch.hex }}
                      onClick={() => setColor(swatch.hex)}
                      title={swatch.name || swatch.hex}
                      aria-label={`Pilih warna ${swatch.name || swatch.hex}`}
                    >
                      {isSelected && <Check size={14} strokeWidth={3} />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Clean Primary Wallet Toggle Switch */}
            <div
              className="fn-toggle-card"
              onClick={() => setIsPrimary((prev) => !prev)}
              role="switch"
              aria-checked={isPrimary}
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setIsPrimary((prev) => !prev);
                }
              }}
            >
              <div className="fn-toggle-text">
                <strong>Jadikan Dompet Utama</strong>
                <span>Otomatis terpilih saat mencatat transaksi baru</span>
              </div>
              <div className={`fn-switch ${isPrimary ? 'on' : ''}`}>
                <div className="fn-switch-thumb" />
              </div>
            </div>
          </div>

          {/* Sticky Footer */}
          <div className="fn-modal-footer">
            <button type="button" className="fn-outline-btn" onClick={onClose}>
              Batal
            </button>
            <button type="submit" className="fn-primary-btn">
              {isEdit ? 'Simpan Perubahan' : 'Simpan Dompet'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
