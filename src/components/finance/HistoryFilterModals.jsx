import React, { useState, useEffect } from 'react';
import { isAccountArchived } from '../../utils/financeLedger';
import {
  X,
  Check,
  Calendar,
  SlidersHorizontal,
  ArrowUpRight,
  ArrowDownLeft,
  ArrowLeftRight,
  RotateCcw,
  Wallet
} from 'lucide-react';
import { getLocalDateString } from '../../utils/formatters';

export const PERIOD_PRESETS = [
  { id: 'all', label: 'Semua Waktu', shortLabel: 'Semua Waktu', desc: 'Tampilkan seluruh catatan' },
  { id: '7d', label: '7 Hari Terakhir', shortLabel: '7 Hari', desc: 'Seminggu terakhir' },
  { id: '30d', label: '30 Hari Terakhir', shortLabel: '30 Hari', desc: 'Sebulan terakhir' },
  { id: '90d', label: '90 Hari Terakhir', shortLabel: '90 Hari', desc: '3 bulan terakhir' },
  { id: '1y', label: '1 Tahun Terakhir', shortLabel: '1 Tahun', desc: '365 hari terakhir' },
  { id: 'cycle', label: 'Siklus Bulan Ini', shortLabel: 'Siklus Ini', desc: 'Sesuai tanggal siklus' }
];

export const getPeriodDateBounds = (preset, customRange, financialCycle) => {
  const todayStr = getLocalDateString(new Date());
  if (!preset || preset === 'all') {
    return { start: null, end: null };
  }

  if (preset === 'cycle' && financialCycle?.startDate && financialCycle?.endDate) {
    return {
      start: getLocalDateString(financialCycle.startDate),
      end: getLocalDateString(financialCycle.endDate)
    };
  }

  if (preset === 'custom') {
    let start = customRange?.start || null;
    let end = customRange?.end || null;
    if (start && end && start > end) {
      [start, end] = [end, start];
    }
    return { start, end };
  }

  const daysMap = { '7d': 6, '30d': 29, '90d': 89, '1y': 364 };
  const offset = daysMap[preset];
  if (offset !== undefined) {
    const startObj = new Date();
    startObj.setDate(startObj.getDate() - offset);
    return {
      start: getLocalDateString(startObj),
      end: todayStr
    };
  }

  return { start: null, end: null };
};

export const formatPeriodShortLabel = (preset, customRange, financialCycle) => {
  if (!preset || preset === 'all') return 'Periode';
  if (preset === 'cycle') return financialCycle?.label || 'Siklus Ini';
  if (preset === 'custom') {
    const s = customRange?.start;
    const e = customRange?.end;
    const fmt = (d) => {
      if (!d) return '...';
      const [y, m, day] = d.split('-').map(Number);
      return new Date(y, m - 1, day).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
    };
    if (s && e) return `${fmt(s)} - ${fmt(e)}`;
    if (s) return `Dari ${fmt(s)}`;
    if (e) return `s.d. ${fmt(e)}`;
    return 'Custom';
  }
  return PERIOD_PRESETS.find((p) => p.id === preset)?.shortLabel || 'Periode';
};

export const HistoryFilterModal = ({
  isOpen,
  onClose,
  selectedTypes = [],
  selectedAccount = 'all',
  accounts = [],
  onApply,
  getMatchCount
}) => {
  const [draftTypes, setDraftTypes] = useState(selectedTypes);
  const [draftAccount, setDraftAccount] = useState(selectedAccount);

  useEffect(() => {
    if (isOpen) {
      setDraftTypes(selectedTypes);
      setDraftAccount(selectedAccount);
    }
  }, [isOpen, selectedTypes, selectedAccount]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isAllTypes = draftTypes.length === 0;

  const toggleType = (typeId) => {
    setDraftTypes((prev) => {
      const exists = prev.includes(typeId);
      const next = exists ? prev.filter((t) => t !== typeId) : [...prev, typeId];
      // Selecting all 3 individually is equivalent to "Semua"
      if (next.length === 3) return [];
      return next;
    });
  };

  const previewCount = getMatchCount ? getMatchCount(draftTypes, draftAccount) : null;

  const TYPE_OPTIONS = [
    { id: 'expense', label: 'Pengeluaran', desc: 'Belanja, jajan, tagihan', icon: ArrowUpRight, tone: 'expense' },
    { id: 'income', label: 'Pemasukan', desc: 'Gaji, kiriman, bonus', icon: ArrowDownLeft, tone: 'income' },
    { id: 'transfer', label: 'Transfer', desc: 'Pindah saldo antar dompet', icon: ArrowLeftRight, tone: 'transfer' }
  ];

  return (
    <div className="fn-dialog-overlay" onClick={onClose}>
      <div
        className="fn-dialog-shell"
        role="dialog"
        aria-modal="true"
        aria-label="Filter Transaksi"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="fn-modal-header">
          <div className="fn-modal-header-left">
            <div className="fn-modal-icon-badge">
              <SlidersHorizontal size={17} />
            </div>
            <div>
              <h3 className="fn-modal-title">Filter Transaksi</h3>
              <p className="fn-modal-subtitle">Pilih tipe transaksi &amp; dompet yang ingin ditampilkan</p>
            </div>
          </div>
          <button type="button" className="fn-modal-close" onClick={onClose} aria-label="Tutup">
            <X size={17} />
          </button>
        </div>

        <div className="fn-modal-body">
          {/* Section 1: Tipe Transaksi */}
          <div className="fn-field">
            <div className="fn-field-label">
              <span>Tipe Transaksi</span>
              {!isAllTypes && (
                <button
                  type="button"
                  className="fn-inline-reset-link"
                  onClick={() => setDraftTypes([])}
                >
                  Pilih Semua
                </button>
              )}
            </div>

            <div className="fn-filter-check-list">
              <button
                type="button"
                className={`fn-filter-check-row ${isAllTypes ? 'active' : ''}`}
                onClick={() => setDraftTypes([])}
              >
                <div className="fn-filter-check-left">
                  <span className="fn-filter-type-dot all" />
                  <div>
                    <strong>Semua Tipe</strong>
                    <span>Tampilkan seluruh pengeluaran, pemasukan &amp; transfer</span>
                  </div>
                </div>
                <span className={`fn-checkbox-box ${isAllTypes ? 'checked' : ''}`}>
                  {isAllTypes && <Check size={12} strokeWidth={3} />}
                </span>
              </button>

              {TYPE_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const checked = draftTypes.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    className={`fn-filter-check-row ${checked ? 'active' : ''}`}
                    onClick={() => toggleType(opt.id)}
                  >
                    <div className="fn-filter-check-left">
                      <span className={`fn-quick-icon ${opt.tone}`} style={{ width: '32px', height: '32px', borderRadius: '10px' }}>
                        <Icon size={16} />
                      </span>
                      <div>
                        <strong>{opt.label}</strong>
                        <span>{opt.desc}</span>
                      </div>
                    </div>
                    <span className={`fn-checkbox-box ${checked ? 'checked' : ''}`}>
                      {checked && <Check size={12} strokeWidth={3} />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section 2: Dompet / Akun */}
          <div className="fn-field">
            <div className="fn-field-label">
              <span>Dompet / Akun</span>
              {draftAccount !== 'all' && (
                <button
                  type="button"
                  className="fn-inline-reset-link"
                  onClick={() => setDraftAccount('all')}
                >
                  Semua Dompet
                </button>
              )}
            </div>

            <div className="fn-preset-chips">
              <button
                type="button"
                className={`fn-preset-chip ${draftAccount === 'all' ? 'active' : ''}`}
                onClick={() => setDraftAccount('all')}
              >
                <Wallet size={12} />
                <span>Semua Dompet</span>
              </button>
              {accounts.map((acc) => {
                const active = String(draftAccount) === String(acc.id);
                return (
                  <button
                    key={acc.id}
                    type="button"
                    className={`fn-preset-chip ${active ? 'active' : ''}`}
                    onClick={() => setDraftAccount(active ? 'all' : acc.id)}
                  >
                    <span
                      className="fn-preset-dot"
                      style={{ backgroundColor: acc.color || '#1665D8' }}
                    />
                    <span>{acc.name}{isAccountArchived(acc) ? ' (Arsip)' : ''}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="fn-modal-footer" style={{ justifyContent: 'space-between' }}>
          <button
            type="button"
            className="fn-outline-btn"
            onClick={() => {
              setDraftTypes([]);
              setDraftAccount('all');
            }}
            disabled={isAllTypes && draftAccount === 'all'}
          >
            <RotateCcw size={13} />
            <span>Reset</span>
          </button>

          <div style={{ display: 'flex', gap: '8px' }}>
            <button type="button" className="fn-outline-btn" onClick={onClose}>
              Batal
            </button>
            <button
              type="button"
              className="fn-primary-btn"
              onClick={() => {
                onApply(draftTypes, draftAccount);
                onClose();
              }}
            >
              Terapkan{previewCount !== null ? ` (${previewCount})` : ''}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const HistoryPeriodModal = ({
  isOpen,
  onClose,
  periodPreset = 'all',
  customRange = { start: '', end: '' },
  financialCycle,
  onApply,
  getMatchCount
}) => {
  const [draftPreset, setDraftPreset] = useState(periodPreset);
  const [draftStart, setDraftStart] = useState(customRange?.start || '');
  const [draftEnd, setDraftEnd] = useState(customRange?.end || '');

  useEffect(() => {
    if (isOpen) {
      setDraftPreset(periodPreset || 'all');
      setDraftStart(customRange?.start || '');
      setDraftEnd(customRange?.end || '');
    }
  }, [isOpen, periodPreset, customRange]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const todayStr = getLocalDateString(new Date());
  const previewCount = getMatchCount
    ? getMatchCount(draftPreset, { start: draftStart, end: draftEnd })
    : null;

  const isSwapped = draftPreset === 'custom' && draftStart && draftEnd && draftStart > draftEnd;

  return (
    <div className="fn-dialog-overlay" onClick={onClose}>
      <div
        className="fn-dialog-shell"
        role="dialog"
        aria-modal="true"
        aria-label="Pilih Periode Riwayat"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="fn-modal-header">
          <div className="fn-modal-header-left">
            <div className="fn-modal-icon-badge">
              <Calendar size={17} />
            </div>
            <div>
              <h3 className="fn-modal-title">Periode Riwayat</h3>
              <p className="fn-modal-subtitle">Tampilkan transaksi berdasarkan rentang waktu pilihanmu</p>
            </div>
          </div>
          <button type="button" className="fn-modal-close" onClick={onClose} aria-label="Tutup">
            <X size={17} />
          </button>
        </div>

        <div className="fn-modal-body">
          {/* Quick Period Presets */}
          <div className="fn-field">
            <label className="fn-field-label">Rentang Cepat</label>
            <div className="fn-period-grid">
              {PERIOD_PRESETS.map((p) => {
                const active = draftPreset === p.id;
                const descText =
                  p.id === 'cycle' && financialCycle?.label
                    ? financialCycle.label
                    : p.desc;
                return (
                  <button
                    key={p.id}
                    type="button"
                    className={`fn-period-card ${active ? 'active' : ''}`}
                    onClick={() => setDraftPreset(p.id)}
                  >
                    <div className="fn-period-card-top">
                      <strong>{p.label}</strong>
                      {active && <Check size={14} strokeWidth={2.8} />}
                    </div>
                    <span>{descText}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Date Range */}
          <div className="fn-field">
            <div className="fn-field-label">
              <span>Custom Periode Bebas</span>
              {draftPreset === 'custom' && (
                <span className="fn-count-tag" style={{ background: '#EFF6FF', color: '#1665D8' }}>
                  Aktif
                </span>
              )}
            </div>

            <div className={`fn-custom-date-box ${draftPreset === 'custom' ? 'active' : ''}`}>
              <div className="fn-form-row-2">
                <div className="fn-field">
                  <label className="fn-field-label" htmlFor="history-start-date">
                    <span>Dari Tanggal</span>
                  </label>
                  <input
                    id="history-start-date"
                    type="date"
                    className="fn-input"
                    max={todayStr}
                    value={draftStart}
                    onChange={(e) => {
                      setDraftStart(e.target.value);
                      setDraftPreset('custom');
                    }}
                  />
                </div>
                <div className="fn-field">
                  <label className="fn-field-label" htmlFor="history-end-date">
                    <span>Sampai Tanggal</span>
                  </label>
                  <input
                    id="history-end-date"
                    type="date"
                    className="fn-input"
                    max={todayStr}
                    value={draftEnd}
                    onChange={(e) => {
                      setDraftEnd(e.target.value);
                      setDraftPreset('custom');
                    }}
                  />
                </div>
              </div>
              {isSwapped && (
                <p style={{ fontSize: '11.5px', color: '#B45309', margin: '8px 0 0', fontWeight: 600 }}>
                  Tanggal awal lebih besar dari tanggal akhir — rentang akan disesuaikan otomatis.
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="fn-modal-footer" style={{ justifyContent: 'space-between' }}>
          <button
            type="button"
            className="fn-outline-btn"
            onClick={() => {
              setDraftPreset('all');
              setDraftStart('');
              setDraftEnd('');
            }}
            disabled={draftPreset === 'all'}
          >
            <RotateCcw size={13} />
            <span>Semua Waktu</span>
          </button>

          <div style={{ display: 'flex', gap: '8px' }}>
            <button type="button" className="fn-outline-btn" onClick={onClose}>
              Batal
            </button>
            <button
              type="button"
              className="fn-primary-btn"
              onClick={() => {
                let finalStart = draftStart;
                let finalEnd = draftEnd;
                if (draftPreset === 'custom' && finalStart && finalEnd && finalStart > finalEnd) {
                  [finalStart, finalEnd] = [finalEnd, finalStart];
                }
                const nextPreset =
                  draftPreset === 'custom' && !finalStart && !finalEnd ? 'all' : draftPreset;
                onApply(nextPreset, { start: finalStart, end: finalEnd });
                onClose();
              }}
            >
              Terapkan{previewCount !== null ? ` (${previewCount})` : ''}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
