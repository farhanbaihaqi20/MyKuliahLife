import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { X, Sparkles, Wallet, ChevronRight, Layers } from 'lucide-react';
import { AccountDetailModal } from './AccountDetailModal';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { getActiveAccounts, isAccountArchived } from '../../utils/financeLedger';

export const AccumulativeBalanceModal = ({ isOpen, onClose }) => {
  const {
    data,
    totalBalance,
    isBalanceVisible,
    navigateTo,
    archiveAccount,
    deleteAccount,
    setQuickAddType,
    setIsQuickAddOpen
  } = useApp();

  const [selectedAccountForDetail, setSelectedAccountForDetail] = useState(null);
  const [confirmState, setConfirmState] = useState(null);

  useEffect(() => {
    if (!isOpen || selectedAccountForDetail) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, selectedAccountForDetail, onClose]);

  if (!isOpen && !selectedAccountForDetail) return null;

  return (
    <>
      {isOpen && (
        <div
          className="modal-overlay"
          onClick={onClose}
          style={{ zIndex: 1100 }}
        >
          <div
            className="accumulative-balance-modal"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="accumulative-modal-header">
              <div className="accumulative-modal-title-box">
                <div className="accumulative-icon-badge">
                  <Wallet size={20} />
                </div>
                <div>
                  <h3 className="accumulative-modal-title">Total Saldo Akumulatif</h3>
                  <p className="accumulative-modal-subtitle">
                    Total gabungan dari seluruh rekening & dompet aktif
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="accumulative-modal-close"
                onClick={onClose}
                title="Tutup Modal"
              >
                <X size={18} />
              </button>
            </div>

            {/* Hero Card Total Saldo */}
            <div className="accumulative-hero-box">
              <div className="accumulative-hero-tag">
                <Sparkles size={13} style={{ color: '#FCD34D' }} />
                <span>TOTAL DANA GABUNGAN</span>
                <span className="accumulative-pill-live">Realtime</span>
              </div>
              <div className="accumulative-hero-balance">
                {isBalanceVisible
                  ? `Rp ${totalBalance.toLocaleString('id-ID')}`
                  : 'Rp ••••••••••'}
              </div>
              <div className="accumulative-hero-desc">
                <span>Dihitung dari {data.accounts.length} dompet/rekening terdaftar</span>
              </div>
            </div>

            {/* List Breakdown Per Akun */}
            <div className="accumulative-breakdown-section">
              <div className="accumulative-section-title">
                <span>RINCIAN SALDO PER AKUN</span>
                <span style={{ fontSize: '11px', color: '#2563EB', fontWeight: 700 }}>
                  Ketuk untuk buka kartu ➔
                </span>
              </div>

              <div className="accumulative-account-list">
                {data.accounts.length === 0 ? (
                  <div className="empty-account-notice">
                    <p>Belum ada dompet terdaftar.</p>
                  </div>
                ) : (
                  data.accounts.map((acc) => {
                    const percentage =
                      totalBalance > 0
                        ? Math.max(0, Math.round((acc.balance / totalBalance) * 100))
                        : 0;
                    return (
                      <div
                        key={acc.id}
                        className="accumulative-account-item"
                        onClick={() => setSelectedAccountForDetail(acc)}
                        role="button"
                        tabIndex={0}
                        title={`Buka rincian & kartu dompet ${acc.name}`}
                      >
                        <div className="accumulative-item-left">
                          <div
                            className="accumulative-item-icon"
                            style={{
                              backgroundColor: `${acc.color || '#1665D8'}18`,
                              color: acc.color || '#1665D8',
                              border: `1px solid ${acc.color || '#1665D8'}30`
                            }}
                          >
                            {acc.icon || '💳'}
                          </div>
                          <div>
                            <div className="accumulative-item-name">
                              {acc.name}
                              {acc.isPrimary && <span className="primary-pill">Utama</span>}
                            </div>
                            <div className="accumulative-item-type">
                              {acc.type === 'bank'
                                ? 'Rekening Bank'
                                : acc.type === 'ewallet'
                                ? 'E-Wallet'
                                : acc.type === 'cash'
                                ? 'Dompet Tunai'
                                : 'Investasi'}
                            </div>
                          </div>
                        </div>

                        <div
                          className="accumulative-item-right"
                          style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
                        >
                          <div style={{ textAlign: 'right' }}>
                            <div className="accumulative-item-balance">
                              {isBalanceVisible
                                ? `Rp ${acc.balance.toLocaleString('id-ID')}`
                                : 'Rp ••••••'}
                            </div>
                            <div className="accumulative-item-pct">
                              <span>{percentage}%</span>
                              <div className="accumulative-pct-bar-bg">
                                <div
                                  className="accumulative-pct-bar-fill"
                                  style={{
                                    width: `${percentage}%`,
                                    backgroundColor: acc.color || '#1665D8'
                                  }}
                                />
                              </div>
                            </div>
                          </div>
                          <ChevronRight size={16} className="accumulative-item-arrow" />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Footer Notice & Close Button */}
            <div className="accumulative-footer">
              <div className="accumulative-notice-card">
                <Layers size={15} style={{ color: '#0284C7', flexShrink: 0 }} />
                <span>
                  Ini adalah total akumulatif murni dari semua dompet. Anda tetap berada di halaman Beranda.
                </span>
              </div>
              <button
                type="button"
                className="btn-primary w-full"
                style={{ padding: '12px', borderRadius: '12px', fontWeight: 700 }}
                onClick={onClose}
              >
                Kembali ke Beranda
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Account Detail Modal Hub when opened from Accumulative Modal */}
      <AccountDetailModal
        account={
          selectedAccountForDetail
            ? data.accounts.find((a) => a.id === selectedAccountForDetail.id) ||
              selectedAccountForDetail
            : null
        }
        isOpen={Boolean(selectedAccountForDetail)}
        onClose={() => setSelectedAccountForDetail(null)}
        transactions={data.transactions}
        totalBalance={totalBalance}
        isBalanceVisible={isBalanceVisible}
        onEdit={() => {
          setSelectedAccountForDetail(null);
          onClose();
          navigateTo('finance', 'accounts');
        }}
        onDelete={(accId, accName) => {
          const targetAcc = (data.accounts || []).find((a) => String(a.id) === String(accId));
          const activeCount = getActiveAccounts(data.accounts || []).length;
          if (targetAcc && !isAccountArchived(targetAcc) && activeCount <= 1) {
            alert('Kamu harus memiliki minimal satu dompet aktif!');
            return;
          }
          setConfirmState({
            title: 'Hapus Dompet?',
            description: `Dompet "${accName}" akan dihapus jika tidak memiliki riwayat transaksi. Jika masih ada transaksi, Anda akan ditawarkan opsi Arsipkan.`,
            onConfirm: () => {
              const res = deleteAccount(accId);
              if (res && res.success === false && res.reason === 'has_transactions') {
                setConfirmState({
                  title: 'Tidak Bisa Dihapus Permanen',
                  description: `${res.error} Apakah Anda ingin mengarsipkan "${accName}" sekarang?`,
                  confirmText: 'Arsipkan',
                  variant: 'primary',
                  onConfirm: () => {
                    archiveAccount(accId);
                    setSelectedAccountForDetail(null);
                    setConfirmState(null);
                  }
                });
                return;
              }
              setSelectedAccountForDetail(null);
              setConfirmState(null);
            }
          });
        }}
        onQuickAdd={() => {
          setSelectedAccountForDetail(null);
          onClose();
          setQuickAddType('expense');
          setIsQuickAddOpen(true);
        }}
      />

      <ConfirmDialog
        isOpen={Boolean(confirmState)}
        title={confirmState?.title}
        description={confirmState?.description}
        confirmText={confirmState?.confirmText}
        cancelText={confirmState?.cancelText}
        variant={confirmState?.variant}
        onConfirm={confirmState?.onConfirm}
        onCancel={() => setConfirmState(null)}
      />
    </>
  );
};
