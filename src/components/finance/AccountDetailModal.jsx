import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { maskMoney } from '../../utils/formatters';
import { getAccountBrandInfo } from '../../utils/accountBrand';
import {
  txInvolvesAccount,
  isTransferFromAccount,
  isTransferToAccount,
  getAccountDisplayName
} from '../../utils/financeLedger';
import {
  X,
  Copy,
  Check,
  Plus,
  Edit3,
  Trash2,
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  FileText,
  Star,
  Wallet
} from 'lucide-react';

export const AccountDetailModal = ({
  account,
  isOpen,
  onClose,
  onEdit,
  onDelete,
  onQuickAdd
}) => {
  const { data, isBalanceVisible, totalBalance, setPrimaryAccount } = useApp();
  const [copied, setCopied] = useState(false);
  const [txFilter, setTxFilter] = useState('all'); // 'all' | 'expense' | 'income'
  const scrollRef = useRef(null);

  useEffect(() => {
    if (isOpen && scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
  }, [isOpen, account?.id]);

  // Close cleanly with Escape key
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const accountTransactions = useMemo(() => {
    if (!account) return [];
    const txs = (data?.transactions || []).filter((t) => txInvolvesAccount(t, account.id));
    if (txFilter === 'all') return txs;
    if (txFilter === 'expense') {
      return txs.filter(
        (t) =>
          t.type === 'expense' ||
          t.type === 'debt_out' ||
          isTransferFromAccount(t, account.id)
      );
    }
    return txs.filter(
      (t) =>
        t.type === 'income' ||
        t.type === 'debt_in' ||
        isTransferToAccount(t, account.id)
    );
  }, [data?.transactions, account?.id, txFilter]);

  const stats = useMemo(() => {
    if (!account) return { totalIncome: 0, totalExpense: 0, netFlow: 0, portfolioPct: 0 };
    const allAccountTxs = (data?.transactions || []).filter((t) => txInvolvesAccount(t, account.id));
    const totalIncome = allAccountTxs
      .filter(
        (t) =>
          t.type === 'income' ||
          t.type === 'debt_in' ||
          isTransferToAccount(t, account.id)
      )
      .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);

    const totalExpense = allAccountTxs
      .filter(
        (t) =>
          t.type === 'expense' ||
          t.type === 'debt_out' ||
          isTransferFromAccount(t, account.id)
      )
      .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);

    const netFlow = totalIncome - totalExpense;
    const portfolioPct =
      totalBalance > 0
        ? Math.max(0, Math.round(((Number(account.balance) || 0) / totalBalance) * 100))
        : 0;

    return { totalIncome, totalExpense, netFlow, portfolioPct };
  }, [data?.transactions, account?.id, account?.balance, totalBalance]);

  if (!isOpen || !account) return null;

  const handleCopyNumber = (e) => {
    e.stopPropagation();
    if (!account.accountNumber) return;
    navigator.clipboard.writeText(account.accountNumber);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const isBank = account.type === 'bank';
  const isEwallet = account.type === 'ewallet';
  const isCash = account.type === 'cash';

  const typeLabel = isBank
    ? 'Rekening Bank'
    : isEwallet
    ? 'E-Wallet'
    : isCash
    ? 'Dompet Tunai'
    : 'Portofolio Investasi';

  const brand = getAccountBrandInfo(account);
  const accentColor = brand.color || '#1665D8';
  const monogram = (brand.shortCode || account.name.slice(0, 3)).slice(0, 4).toUpperCase();

  // Properly formatted signed net flow (-Rp 40.000, not Rp -40.000)
  const formattedNetFlow = !isBalanceVisible
    ? 'Rp ••••••'
    : stats.netFlow > 0
    ? `+${maskMoney(stats.netFlow, true)}`
    : stats.netFlow < 0
    ? `-${maskMoney(Math.abs(stats.netFlow), true)}`
    : 'Rp 0';

  return (
    <div className="fn-dialog-overlay" onClick={onClose}>
      <div
        className="fn-dialog-shell"
        role="dialog"
        aria-modal="true"
        aria-label={`Detail Dompet ${account.name}`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Clean Minimal Sticky Header (No Triple Badges!) */}
        <div className="fn-modal-header">
          <div className="fn-modal-header-left">
            <div
              className="fn-wallet-monogram"
              style={{ background: accentColor, width: '38px', height: '38px' }}
            >
              {monogram}
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                <h3 className="fn-modal-title" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {account.name}
                </h3>
                {account.isPrimary && (
                  <span className="fn-wallet-primary-badge">
                    <Star size={9} fill="currentColor" /> Utama
                  </span>
                )}
              </div>
              <p className="fn-modal-subtitle">
                {typeLabel} · {stats.portfolioPct}% dari total aset
              </p>
            </div>
          </div>

          <button
            type="button"
            className="fn-modal-close"
            onClick={onClose}
            aria-label="Tutup Detail Dompet"
            title="Tutup (Esc)"
          >
            <X size={17} />
          </button>
        </div>

        {/* Smooth Scrollable Body */}
        <div className="fn-modal-body" ref={scrollRef}>
          {/* 1. Sculpted Obsidian-Ink Account Card */}
          <div className="fn-detail-hero">
            <div
              className="fn-detail-hero-glow"
              style={{ backgroundColor: accentColor }}
            />

            <div className="fn-detail-hero-top">
              <span className="fn-detail-type-tag">{typeLabel}</span>
              <span className="fn-detail-share-pill">{stats.portfolioPct}% Portofolio</span>
            </div>

            <div className="fn-detail-balance">
              {maskMoney(account.balance, isBalanceVisible)}
            </div>

            {/* Smart Conditional Account / Phone Number (Never shown on Cash unless already set) */}
            {account.accountNumber ? (
              <div className="fn-detail-number-row">
                <span className="fn-detail-number-code">{account.accountNumber}</span>
                <button
                  type="button"
                  className={`fn-detail-copy-btn ${copied ? 'copied' : ''}`}
                  onClick={handleCopyNumber}
                >
                  {copied ? (
                    <>
                      <Check size={12} strokeWidth={2.5} />
                      <span>Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy size={12} />
                      <span>Salin</span>
                    </>
                  )}
                </button>
              </div>
            ) : !isCash ? (
              <button
                type="button"
                className="fn-detail-add-num-btn"
                onClick={() => {
                  onClose();
                  onEdit(account);
                }}
              >
                <Plus size={12} />
                <span>{isEwallet ? 'Tambah No. HP / ID' : 'Tambah No. Rekening'}</span>
              </button>
            ) : null}

            <div className="fn-detail-holder-row">
              <span>Pemilik</span>
              <strong>{data?.profile?.fullName || 'Mahasiswa'}</strong>
            </div>
          </div>

          {/* 2. Crisp Single-Row Action Bar (No wrapping, no redundant Primary button) */}
          <div className="fn-detail-actions">
            <button
              type="button"
              className="fn-detail-act-btn primary"
              onClick={() => {
                onClose();
                if (onQuickAdd) onQuickAdd('expense', account.name);
              }}
            >
              <Plus size={15} strokeWidth={2.5} />
              <span>Catat</span>
            </button>

            <button
              type="button"
              className="fn-detail-act-btn secondary"
              onClick={() => {
                onClose();
                if (onQuickAdd) onQuickAdd('transfer', account.name);
              }}
              title="Transfer saldo antar dompet"
            >
              <ArrowLeftRight size={14} />
              <span>Transfer</span>
            </button>

            {!account.isPrimary && (
              <button
                type="button"
                className="fn-detail-act-btn star"
                onClick={() => setPrimaryAccount(account.id)}
                title="Jadikan dompet utama transaksi"
              >
                <Star size={14} />
                <span>Utama</span>
              </button>
            )}

            <button
              type="button"
              className="fn-detail-act-btn secondary"
              onClick={() => {
                onClose();
                onEdit(account);
              }}
              title="Edit detail & saldo dompet"
            >
              <Edit3 size={14} />
              <span>Edit</span>
            </button>

            <button
              type="button"
              className="fn-detail-act-btn danger"
              onClick={() => {
                onClose();
                onDelete(account.id, account.name);
              }}
              title="Hapus dompet ini"
              aria-label="Hapus Dompet"
            >
              <Trash2 size={15} />
            </button>
          </div>

          {/* 3. Optional Notes / Purpose */}
          {account.notes && (
            <div className="fn-detail-note">
              <FileText size={14} style={{ flexShrink: 0, marginTop: '2px', color: '#1665D8' }} />
              <span>{account.notes}</span>
            </div>
          )}

          {/* 4. Clean 3-Metric Cashflow Strip */}
          <div className="fn-detail-stats">
            <div className="fn-detail-stat-col">
              <span className="fn-detail-stat-label">Masuk</span>
              <span className="fn-detail-stat-val income">
                +{maskMoney(stats.totalIncome, isBalanceVisible)}
              </span>
            </div>
            <div className="fn-detail-stat-col">
              <span className="fn-detail-stat-label">Keluar</span>
              <span className="fn-detail-stat-val expense">
                -{maskMoney(stats.totalExpense, isBalanceVisible)}
              </span>
            </div>
            <div className="fn-detail-stat-col">
              <span className="fn-detail-stat-label">Arus Bersih</span>
              <span
                className={`fn-detail-stat-val ${
                  stats.netFlow > 0 ? 'income' : stats.netFlow < 0 ? 'expense' : ''
                }`}
              >
                {formattedNetFlow}
              </span>
            </div>
          </div>

          {/* 5. Mutation History */}
          <div className="account-history-container" style={{ marginTop: 0 }}>
            <div className="history-header-row">
              <h4 className="history-section-title">
                Riwayat Mutasi ({accountTransactions.length})
              </h4>
              <div className="history-segmented-tabs">
                <button
                  type="button"
                  className={`history-tab ${txFilter === 'all' ? 'active' : ''}`}
                  onClick={() => setTxFilter('all')}
                >
                  Semua
                </button>
                <button
                  type="button"
                  className={`history-tab ${txFilter === 'expense' ? 'active' : ''}`}
                  onClick={() => setTxFilter('expense')}
                >
                  Keluar
                </button>
                <button
                  type="button"
                  className={`history-tab ${txFilter === 'income' ? 'active' : ''}`}
                  onClick={() => setTxFilter('income')}
                >
                  Masuk
                </button>
              </div>
            </div>

            <div className="account-tx-scroll-list">
              {accountTransactions.length === 0 ? (
                <div className="empty-account-tx">
                  <div
                    style={{
                      width: '42px',
                      height: '42px',
                      borderRadius: '12px',
                      background: '#F1F5F9',
                      color: '#64748B',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      margin: '0 auto 10px'
                    }}
                  >
                    <Wallet size={20} />
                  </div>
                  <div className="empty-tx-text">
                    Belum ada mutasi pada filter ini.
                  </div>
                  <button
                    type="button"
                    className="fn-outline-btn"
                    style={{ marginTop: '10px', height: '34px', fontSize: '12px' }}
                    onClick={() => {
                      onClose();
                      if (onQuickAdd) onQuickAdd('expense', account.name);
                    }}
                  >
                    <Plus size={13} /> Catat Transaksi
                  </button>
                </div>
              ) : (
                accountTransactions.map((tx) => {
                  const isOutgoing =
                    tx.type === 'expense' ||
                    tx.type === 'debt_out' ||
                    isTransferFromAccount(tx, account.id);
                  const isIncoming =
                    tx.type === 'income' ||
                    tx.type === 'debt_in' ||
                    isTransferToAccount(tx, account.id);

                  let txTitle = tx.merchant && tx.merchant !== '-' ? tx.merchant : tx.category || 'Transaksi';
                  let txSub = `${tx.date} · ${tx.category || (isOutgoing ? 'Pengeluaran' : 'Pemasukan')}`;

                  if (tx.type === 'transfer') {
                    const srcLabel = getAccountDisplayName(data?.accounts, tx.accountId, tx.accountName || 'Dompet Lain');
                    const dstLabel = getAccountDisplayName(data?.accounts, tx.toAccountId, tx.toAccountName || 'Dompet Lain');
                    if (isTransferFromAccount(tx, account.id)) {
                      txTitle = `Transfer ke ${dstLabel}`;
                      txSub = `${tx.date}${tx.note ? ` · ${tx.note}` : ''}`;
                    } else {
                      txTitle = `Transfer dari ${srcLabel}`;
                      txSub = `${tx.date}${tx.note ? ` · ${tx.note}` : ''}`;
                    }
                  }

                  return (
                    <div key={tx.id} className="modern-tx-row">
                      <div className="modern-tx-left">
                        <div
                          className={`modern-tx-circle ${
                            isOutgoing ? 'expense' : isIncoming ? 'income' : 'transfer'
                          }`}
                        >
                          {tx.type === 'transfer' ? (
                            <ArrowLeftRight size={14} />
                          ) : isOutgoing ? (
                            <ArrowUpRight size={14} />
                          ) : (
                            <ArrowDownLeft size={14} />
                          )}
                        </div>
                        <div className="modern-tx-meta">
                          <span className="modern-tx-merchant">{txTitle}</span>
                          <span className="modern-tx-subtitle">{txSub}</span>
                        </div>
                      </div>

                      <div className={`modern-tx-amount ${isOutgoing ? 'expense' : 'income'}`}>
                        {isOutgoing ? '-' : '+'}
                        {maskMoney(tx.amount, isBalanceVisible)}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
