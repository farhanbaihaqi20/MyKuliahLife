import React, { useState, useMemo } from 'react';
import {
  ArrowLeft,
  Plus,
  Search,
  ArrowUpRight,
  ArrowDownLeft,
  Calendar,
  Wallet,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  X
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { maskMoney } from '../../utils/formatters';
import { getAccountDisplayName } from '../../utils/financeLedger';
import { MascotEmptyState } from '../common/MascotEmptyState';
import DebtFormModal from './DebtFormModal';
import DebtPaymentModal from './DebtPaymentModal';
import DebtDetailModal from './DebtDetailModal';

const formatShortDateId = (isoStr) => {
  if (!isoStr) return '-';
  const parts = String(isoStr).split('-');
  if (parts.length !== 3) return isoStr;
  const dateObj = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(dateObj.getTime())) return isoStr;
  return dateObj.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
};

const getMonogram = (name) => {
  const clean = String(name || '').trim();
  if (!clean) return '??';
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
};

const getDueDiffDays = (dueDateStr) => {
  if (!dueDateStr) return null;
  const parts = String(dueDateStr).split('-');
  if (parts.length !== 3) return null;
  const due = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(due.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  due.setHours(0, 0, 0, 0);
  return Math.round((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
};

export const DebtDashboard = ({ onBack }) => {
  const {
    data,
    debts = [],
    totalReceivable = 0,
    totalPayable = 0,
    isBalanceVisible,
    setIsBalanceVisible
  } = useApp();

  const [filterTab, setFilterTab] = useState('all'); // 'all' | 'receivable' | 'payable' | 'settled'
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('newest'); // 'newest' | 'amount_desc' | 'due_soon'
  const [toast, setToast] = useState(null);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingDebt, setEditingDebt] = useState(null);
  const [paymentModalDebtId, setPaymentModalDebtId] = useState(null);
  const [detailModalDebtId, setDetailModalDebtId] = useState(null);

  // Always resolve modals against live debts array so state is never stale
  const detailModalDebt = useMemo(
    () => debts.find((d) => String(d.id) === String(detailModalDebtId)) || null,
    [debts, detailModalDebtId]
  );

  const paymentModalDebt = useMemo(
    () => debts.find((d) => String(d.id) === String(paymentModalDebtId)) || null,
    [debts, paymentModalDebtId]
  );

  const showToast = (text, type = 'success') => {
    setToast({ text, type });
  };

  const activeReceivableCount = useMemo(
    () => debts.filter((d) => d.type === 'receivable' && d.status !== 'settled' && Number(d.remainingAmount) > 0).length,
    [debts]
  );

  const activePayableCount = useMemo(
    () => debts.filter((d) => d.type === 'payable' && d.status !== 'settled' && Number(d.remainingAmount) > 0).length,
    [debts]
  );

  const settledCount = useMemo(
    () => debts.filter((d) => d.status === 'settled' || Number(d.remainingAmount) === 0).length,
    [debts]
  );

  const overdueCount = useMemo(() => {
    return debts.filter((d) => {
      const isSettled = d.status === 'settled' || Number(d.remainingAmount) === 0;
      if (isSettled || !d.dueDate) return false;
      const diff = getDueDiffDays(d.dueDate);
      return diff !== null && diff < 0;
    }).length;
  }, [debts]);

  const netBalance = totalReceivable - totalPayable;
  const totalExposure = totalReceivable + totalPayable;
  const recSharePct = totalExposure > 0 ? Math.round((totalReceivable / totalExposure) * 100) : 0;
  const paySharePct = totalExposure > 0 ? 100 - recSharePct : 0;

  const filteredDebts = useMemo(() => {
    const list = debts.filter((d) => {
      const isSettled = d.status === 'settled' || Number(d.remainingAmount) === 0;

      if (filterTab === 'receivable' && (d.type !== 'receivable' || isSettled)) return false;
      if (filterTab === 'payable' && (d.type !== 'payable' || isSettled)) return false;
      if (filterTab === 'settled' && !isSettled) return false;

      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const nameMatch = d.personName?.toLowerCase().includes(query);
        const descMatch = d.description?.toLowerCase().includes(query);
        const accLabel = getAccountDisplayName(data?.accounts, d.accountId, d.accountName || '', { includeArchivedTag: false });
      const accMatch = accLabel.toLowerCase().includes(query);
        return nameMatch || descMatch || accMatch;
      }

      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'amount_desc') {
        return (Number(b.remainingAmount) || 0) - (Number(a.remainingAmount) || 0);
      }
      if (sortBy === 'due_soon') {
        const aSettled = a.status === 'settled' || Number(a.remainingAmount) === 0;
        const bSettled = b.status === 'settled' || Number(b.remainingAmount) === 0;
        if (aSettled !== bSettled) return aSettled ? 1 : -1;
        const aDue = a.dueDate ? new Date(a.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
        const bDue = b.dueDate ? new Date(b.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
        return aDue - bDue;
      }
      // newest
      return String(b.createdDate || '').localeCompare(String(a.createdDate || ''));
    });
  }, [debts, data?.accounts, filterTab, searchQuery, sortBy]);

  return (
    <div className="dt-root animate-fade-in">
      {/* 1. CLEAN TOPBAR */}
      <header className="dt-topbar">
        <div className="dt-topbar-left">
          <button
            type="button"
            className="dt-back-btn"
            onClick={onBack}
            aria-label="Kembali ke Menu Lainnya"
            title="Kembali"
          >
            <ArrowLeft size={18} />
          </button>

          <div className="dt-title-wrap">
            <h1 className="dt-title">Utang &amp; Piutang</h1>
            <span className="dt-subtitle">
              {debts.length > 0
                ? `${activeReceivableCount + activePayableCount} aktif · ${settledCount} lunas`
                : 'Pinjaman & kasbon'}
            </span>
          </div>
        </div>

        <div className="dt-topbar-actions">
          <button
            type="button"
            className="dt-icon-action"
            onClick={() => setIsBalanceVisible(!isBalanceVisible)}
            title={isBalanceVisible ? 'Sembunyikan nominal' : 'Tampilkan nominal'}
            aria-label={isBalanceVisible ? 'Sembunyikan nominal' : 'Tampilkan nominal'}
          >
            {isBalanceVisible ? <Eye size={16} /> : <EyeOff size={16} />}
          </button>

          <button
            type="button"
            className="dt-primary-btn"
            onClick={() => {
              setEditingDebt(null);
              setIsFormOpen(true);
            }}
          >
            <Plus size={16} />
            <span className="dt-btn-label-full">Catat Baru</span>
            <span className="dt-btn-label-short">Catat</span>
          </button>
        </div>
      </header>

      {/* 2. SCULPTED OBSIDIAN-INK NET POSITION HERO */}
      <section className="dt-hero-card" aria-label="Ringkasan Posisi Bersih">
        <div className="dt-hero-grid">
          <div className="dt-hero-left">
            <div className="dt-hero-kicker-row">
              <span className="dt-hero-kicker">Posisi Bersih</span>
              <span
                className={`dt-position-pill ${
                  netBalance > 0 ? '' : netBalance < 0 ? 'is-negative' : 'is-neutral'
                }`}
              >
                {netBalance > 0 ? 'Surplus Piutang' : netBalance < 0 ? 'Defisit Utang' : 'Seimbang'}
              </span>
            </div>

            <div className="dt-net-figure">
              {netBalance > 0 ? '+' : ''}
              {maskMoney(netBalance, isBalanceVisible)}
            </div>

            <div className="dt-ratio-wrap">
              <div className="dt-ratio-bar">
                {recSharePct > 0 && <div className="dt-ratio-rec" style={{ width: `${recSharePct}%` }} />}
                {paySharePct > 0 && <div className="dt-ratio-pay" style={{ width: `${paySharePct}%` }} />}
              </div>
              <div className="dt-ratio-caption">
                {totalExposure > 0
                  ? `${recSharePct}% piutang aktif · ${paySharePct}% kewajiban utang`
                  : 'Tidak ada saldo utang atau piutang aktif saat ini'}
              </div>
            </div>
          </div>

          <div className="dt-hero-tiles">
            <button
              type="button"
              className="dt-hero-tile"
              onClick={() => setFilterTab('receivable')}
            >
              <div className="dt-tile-head">
                <div className="dt-tile-label-wrap">
                  <span className="dt-tile-icon">
                    <ArrowDownLeft size={14} />
                  </span>
                  <span className="dt-tile-label">Piutang</span>
                </div>
                <span className="dt-tile-count">{activeReceivableCount}</span>
              </div>
              <div className="dt-tile-amount">{maskMoney(totalReceivable, isBalanceVisible)}</div>
              <span className="dt-tile-hint">Akan diterima</span>
            </button>

            <button
              type="button"
              className="dt-hero-tile"
              onClick={() => setFilterTab('payable')}
            >
              <div className="dt-tile-head">
                <div className="dt-tile-label-wrap">
                  <span className="dt-tile-icon is-pay">
                    <ArrowUpRight size={14} />
                  </span>
                  <span className="dt-tile-label">Utang</span>
                </div>
                <span className="dt-tile-count">{activePayableCount}</span>
              </div>
              <div className="dt-tile-amount">{maskMoney(totalPayable, isBalanceVisible)}</div>
              <span className="dt-tile-hint">Perlu dibayar</span>
            </button>
          </div>
        </div>
      </section>

      {/* Overdue Alert Banner */}
      {overdueCount > 0 && (
        <div className="dt-overdue-banner" role="alert">
          <div className="dt-overdue-left">
            <AlertCircle size={16} />
            <span>
              {overdueCount} catatan melewati jatuh tempo. Periksa dan tindak lanjuti segera.
            </span>
          </div>
          <button
            type="button"
            className="dt-overdue-action"
            onClick={() => {
              setFilterTab('all');
              setSortBy('due_soon');
            }}
          >
            Urutkan Jatuh Tempo
          </button>
        </div>
      )}

      {/* Action Feedback Toast */}
      {toast && (
        <div className={`dt-toast ${toast.type === 'error' ? 'is-error' : ''}`} role="status">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {toast.type === 'error' ? <AlertCircle size={15} /> : <CheckCircle2 size={15} />}
            <span>{toast.text}</span>
          </div>
          <button
            type="button"
            className="dt-toast-close"
            onClick={() => setToast(null)}
            aria-label="Tutup notifikasi"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* 3. UNIFIED TOOLBAR (SEGMENTED FILTER + SEARCH + SORT) */}
      <div className="dt-toolbar">
        <nav className="dt-segmented" aria-label="Filter kategori catatan">
          <button
            type="button"
            className={`dt-seg-btn ${filterTab === 'all' ? 'active' : ''}`}
            onClick={() => setFilterTab('all')}
          >
            <span>Semua</span>
            <span className="dt-seg-count">{debts.length}</span>
          </button>
          <button
            type="button"
            className={`dt-seg-btn ${filterTab === 'receivable' ? 'active' : ''}`}
            onClick={() => setFilterTab('receivable')}
          >
            <span>Piutang</span>
            <span className="dt-seg-count">{activeReceivableCount}</span>
          </button>
          <button
            type="button"
            className={`dt-seg-btn ${filterTab === 'payable' ? 'active' : ''}`}
            onClick={() => setFilterTab('payable')}
          >
            <span>Utang</span>
            <span className="dt-seg-count">{activePayableCount}</span>
          </button>
          <button
            type="button"
            className={`dt-seg-btn ${filterTab === 'settled' ? 'active' : ''}`}
            onClick={() => setFilterTab('settled')}
          >
            <span>Lunas</span>
            <span className="dt-seg-count">{settledCount}</span>
          </button>
        </nav>

        <div className="dt-controls-row">
          <div className="dt-search-box">
            <Search size={15} className="dt-search-icon" />
            <input
              type="text"
              className="dt-search-input"
              placeholder="Cari nama, dompet..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                className="dt-search-clear"
                onClick={() => setSearchQuery('')}
                aria-label="Hapus pencarian"
              >
                <X size={13} />
              </button>
            )}
          </div>

          <select
            className="dt-sort-select"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            aria-label="Urutkan catatan"
          >
            <option value="newest">Terbaru</option>
            <option value="amount_desc">Terbesar</option>
            <option value="due_soon">Jatuh Tempo</option>
          </select>
        </div>
      </div>

      {/* 4. LEDGER CARDS GRID */}
      {filteredDebts.length === 0 ? (
        <div className="dt-empty-card">
          <MascotEmptyState
            mascot="wallet"
            mascotSize={84}
            title={searchQuery ? 'Tidak Ada Hasil Ditemukan' : 'Belum Ada Catatan'}
            description={
              searchQuery
                ? `Tidak ditemukan catatan dengan kata kunci "${searchQuery}".`
                : 'Catat utang atau piutang agar arus kas dan pelunasan tetap terpantau rapi.'
            }
            actionText={searchQuery ? 'Reset Pencarian' : 'Buat Catatan Pertama'}
            actionIcon={<Plus size={14} />}
            onAction={() => {
              if (searchQuery) setSearchQuery('');
              else {
                setEditingDebt(null);
                setIsFormOpen(true);
              }
            }}
          />
        </div>
      ) : (
        <div className="dt-card-grid">
          {filteredDebts.map((debt) => {
            const isRec = debt.type === 'receivable';
            const total = Number(debt.totalAmount) || 0;
            const remaining = Number(debt.remainingAmount) || 0;
            const paid = Math.max(0, total - remaining);
            const pct = total > 0 ? Math.min(100, Math.round((paid / total) * 100)) : 100;
            const isSettled = debt.status === 'settled' || remaining === 0;

            const daysLeft = !isSettled && debt.dueDate ? getDueDiffDays(debt.dueDate) : null;
            const isOverdue = daysLeft !== null && daysLeft < 0;
            const isDueToday = daysLeft === 0;

            return (
              <article
                key={debt.id}
                className={`dt-card ${isSettled ? 'is-settled' : ''}`}
                onClick={() => setDetailModalDebtId(debt.id)}
              >
                <div className="dt-card-top">
                  <div className="dt-person-group">
                    <div
                      className={`dt-monogram ${
                        isSettled ? 'is-settled' : isRec ? 'is-rec' : 'is-pay'
                      }`}
                      aria-hidden="true"
                    >
                      {getMonogram(debt.personName)}
                    </div>

                    <div className="dt-person-meta">
                      <div className="dt-name-row">
                        <span className="dt-person-name">{debt.personName}</span>
                        <span className={`dt-tag ${isRec ? 'is-rec' : 'is-pay'}`}>
                          {isRec ? 'Piutang' : 'Utang'}
                        </span>
                        {!isRec && debt.affectsBalance === false && (
                          <span className="dt-tag is-kasbon">Kasbon</span>
                        )}
                        {isSettled && <span className="dt-tag is-settled">Lunas</span>}
                      </div>

                      <div className="dt-meta-line">
                        <span className="dt-meta-wallet">
                          <Wallet size={11} />
                          <span>{getAccountDisplayName(data?.accounts, debt.accountId, debt.accountName || 'Dompet')}</span>
                        </span>
                        {debt.description && (
                          <>
                            <span>&middot;</span>
                            <span className="dt-meta-desc">{debt.description}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="dt-amount-col">
                    <span className={`dt-amount-main ${isSettled ? 'is-settled' : ''}`}>
                      {maskMoney(isSettled ? total : remaining, isBalanceVisible)}
                    </span>
                    {!isSettled && total > remaining && (
                      <span className="dt-amount-sub">
                        dari {maskMoney(total, isBalanceVisible)}
                      </span>
                    )}
                  </div>
                </div>

                {/* Progress bar when partially paid */}
                {total > remaining && !isSettled && (
                  <div className="dt-progress-row">
                    <div className="dt-progress-track">
                      <div
                        className={`dt-progress-fill ${isRec ? '' : 'is-pay'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="dt-progress-pct">{pct}% terbayar</span>
                  </div>
                )}

                <div className="dt-card-footer">
                  <div
                    className={`dt-date-chip ${
                      isOverdue ? 'is-overdue' : isDueToday ? 'is-today' : ''
                    }`}
                  >
                    <Calendar size={12} />
                    {debt.dueDate && !isSettled ? (
                      <span>
                        {isOverdue
                          ? `Lewat ${Math.abs(daysLeft)} hari (${formatShortDateId(debt.dueDate)})`
                          : isDueToday
                          ? 'Jatuh tempo hari ini'
                          : `Tempo ${formatShortDateId(debt.dueDate)}`}
                      </span>
                    ) : (
                      <span>
                        {isSettled && debt.settledDate
                          ? `Lunas ${formatShortDateId(debt.settledDate)}`
                          : `Dicatat ${formatShortDateId(debt.createdDate)}`}
                      </span>
                    )}
                  </div>

                  <div className="dt-card-actions" onClick={(e) => e.stopPropagation()}>
                    {!isSettled ? (
                      <button
                        type="button"
                        className={`dt-pay-btn ${isRec ? 'is-rec' : 'is-pay'}`}
                        onClick={() => setPaymentModalDebtId(debt.id)}
                      >
                        {isRec ? 'Terima' : 'Bayar'}
                      </button>
                    ) : (
                      <span className="dt-settled-badge">
                        <CheckCircle2 size={12} />
                        <span>Selesai</span>
                      </span>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Modals */}
      <DebtFormModal
        isOpen={isFormOpen}
        onClose={() => {
          setIsFormOpen(false);
          setEditingDebt(null);
        }}
        initialData={editingDebt}
        onSuccess={(msg) => showToast(msg, 'success')}
      />

      <DebtPaymentModal
        isOpen={Boolean(paymentModalDebt)}
        onClose={() => setPaymentModalDebtId(null)}
        debt={paymentModalDebt}
        onSuccess={(msg) => showToast(msg, 'success')}
      />

      <DebtDetailModal
        isOpen={Boolean(detailModalDebt)}
        onClose={() => setDetailModalDebtId(null)}
        debt={detailModalDebt}
        onEdit={(debtToEdit) => {
          setEditingDebt(debtToEdit);
          setIsFormOpen(true);
        }}
        onPay={(debtToPay) => {
          setPaymentModalDebtId(debtToPay.id);
        }}
        onDeleted={(personName) =>
          showToast(`Catatan ${personName} berhasil dihapus dan saldo telah disinkronkan.`, 'success')
        }
      />
    </div>
  );
};

export default DebtDashboard;
