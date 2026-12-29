import React, { useState, useMemo, useEffect } from 'react';
import {
  X,
  Printer,
  FileSpreadsheet,
  Calendar,
  FileText,
  CheckCircle2,
  ShieldCheck,
  CreditCard,
  Filter,
  Loader2
} from 'lucide-react';
import { getLocalDateString } from '../../utils/formatters';
import { exportStatementExcel } from '../../utils/statementExcel';
import {
  txInvolvesAccount,
  isTransferFromAccount,
  isTransferToAccount,
  getAccountDisplayName
} from '../../utils/financeLedger';
import { CategoryIcon } from '../common/CategoryIcon';
import { getAccountTypeIcon } from '../../utils/accountBrand';

const INDONESIAN_MONTHS = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

const ACCOUNT_TYPE_LABELS = {
  bank: 'Bank',
  ewallet: 'E-Wallet',
  cash: 'Tunai',
  other: 'Lainnya'
};

const getAccountTypeLabel = (type) => {
  const key = String(type || 'bank').toLowerCase();
  return ACCOUNT_TYPE_LABELS[key] || 'Lainnya';
};

const formatIdr = (val) => (Number(val) || 0).toLocaleString('id-ID');

const formatStatementDate = (dateStr) => {
  const norm = getLocalDateString(dateStr);
  if (!norm) return '-';
  const [y, m, d] = norm.split('-').map(Number);
  if (!y || !m || !d) return norm;
  const shortMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return `${d} ${shortMonths[m - 1]} ${y}`;
};

export const FinancialStatementModal = ({
  isOpen,
  onClose,
  data,
  totalBalance = 0,
  activeCycle = null
}) => {
  // Period filter: 'cycle' | 'this_month' | 'last_month' | 'all' | 'custom'
  const [periodOption, setPeriodOption] = useState('cycle');
  const [customStart, setCustomStart] = useState(() => {
    const d = new Date();
    d.setDate(1);
    return getLocalDateString(d);
  });
  const [customEnd, setCustomEnd] = useState(() => getLocalDateString(new Date()));
  const [selectedAccountId, setSelectedAccountId] = useState('all');
  const [transactionType, setTransactionType] = useState('all'); // 'all' | 'income' | 'expense' | 'transfer'
  const [isExportingExcel, setIsExportingExcel] = useState(false);

  // Escape key closes modal cleanly
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  // Deterministic Document Statement Reference per open session
  const statementId = useMemo(() => {
    const now = new Date();
    const yr = now.getFullYear();
    const mo = String(now.getMonth() + 1).padStart(2, '0');
    const rnd = Math.floor(100000 + Math.random() * 900000);
    return `MKL/STM/${yr}/${mo}/${rnd}`;
  }, [isOpen]);

  const printTimestamp = useMemo(() => {
    const now = new Date();
    const dateStr = now.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
    const timeStr = now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    return `${dateStr}, ${timeStr} WIB`;
  }, [isOpen]);

  // Compute exact YYYY-MM-DD bounds for selected period
  const { dateRange, periodLabel } = useMemo(() => {
    const now = new Date();
    if (periodOption === 'cycle' && activeCycle?.startDate && activeCycle?.endDate) {
      const start = getLocalDateString(activeCycle.startDate);
      const end = getLocalDateString(activeCycle.endDate);
      return {
        dateRange: { start, end },
        periodLabel: activeCycle.label || `${formatStatementDate(start)} – ${formatStatementDate(end)}`
      };
    }

    if (periodOption === 'this_month') {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      return {
        dateRange: { start: getLocalDateString(start), end: getLocalDateString(end) },
        periodLabel: `${INDONESIAN_MONTHS[now.getMonth()]} ${now.getFullYear()}`
      };
    }

    if (periodOption === 'last_month') {
      const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const end = new Date(now.getFullYear(), now.getMonth(), 0);
      return {
        dateRange: { start: getLocalDateString(start), end: getLocalDateString(end) },
        periodLabel: `${INDONESIAN_MONTHS[start.getMonth()]} ${start.getFullYear()}`
      };
    }

    if (periodOption === 'custom') {
      const start = customStart <= customEnd ? customStart : customEnd;
      const end = customStart <= customEnd ? customEnd : customStart;
      return {
        dateRange: { start, end },
        periodLabel: `${formatStatementDate(start)} – ${formatStatementDate(end)}`
      };
    }

    return {
      dateRange: null,
      periodLabel: 'Semua Riwayat Transaksi'
    };
  }, [periodOption, activeCycle, customStart, customEnd]);

  // Selected Account details
  const selectedAccount = useMemo(() => {
    if (selectedAccountId === 'all') return null;
    return (data.accounts || []).find((a) => a.id === selectedAccountId) || null;
  }, [selectedAccountId, data.accounts]);

  // Core accounting calculation: running balance is computed on FULL period scope FIRST
  // so filtering by type (Masuk / Keluar / Transfer) NEVER corrupts per-row running balances.
  const { transactionsChronological, summary, isTypeFiltered } = useMemo(() => {
    const matchAccountScope = (t) => {
      if (!selectedAccount) return true;
      return txInvolvesAccount(t, selectedAccount.id);
    };

    const getTxDelta = (tx) => {
      const amt = Number(tx.amount) || 0;
      if (tx.type === 'income' || tx.type === 'debt_in') return amt;
      if (tx.type === 'expense' || tx.type === 'debt_out') return -amt;
      if (tx.type === 'transfer' && selectedAccount) {
        if (isTransferToAccount(tx, selectedAccount.id)) return amt;
        if (isTransferFromAccount(tx, selectedAccount.id)) return -amt;
      }
      return 0;
    };

    const scopeAllTxs = (data.transactions || []).filter(matchAccountScope);

    const periodTxs = scopeAllTxs
      .filter((t) => {
        if (!dateRange) return true;
        const d = getLocalDateString(t.date);
        return d && d >= dateRange.start && d <= dateRange.end;
      })
      .sort((a, b) => {
        const da = getLocalDateString(a.date);
        const db = getLocalDateString(b.date);
        if (da !== db) return da.localeCompare(db);
        const ca = String(a.createdAt || a.id || '');
        const cb = String(b.createdAt || b.id || '');
        return ca.localeCompare(cb);
      });

    const currentScopeBalance = selectedAccount
      ? Number(selectedAccount.balance) || 0
      : Number(totalBalance) || 0;

    const postPeriodDelta = dateRange?.end
      ? scopeAllTxs
          .filter((t) => {
            const d = getLocalDateString(t.date);
            return d && d > dateRange.end;
          })
          .reduce((sum, t) => sum + getTxDelta(t), 0)
      : 0;

    const endingBalance = currentScopeBalance - postPeriodDelta;
    const fullPeriodDelta = periodTxs.reduce((sum, t) => sum + getTxDelta(t), 0);
    const beginningBalance = endingBalance - fullPeriodDelta;

    // Step 1: Compute accurate running balance across ALL mutations in the period
    let running = beginningBalance;
    const withRunning = periodTxs.map((tx) => {
      const delta = getTxDelta(tx);
      running += delta;
      return {
        ...tx,
        accountDisplayName: getAccountDisplayName(data.accounts, tx.accountId, tx.accountName || '-'),
        toAccountDisplayName: tx.type === 'transfer' ? getAccountDisplayName(data.accounts, tx.toAccountId, tx.toAccountName || 'Akun Lain') : null,
        delta,
        runningBalance: running
      };
    });

    // Step 2: Apply optional type filter AFTER running balances are anchored
    const filtered = withRunning.filter((t) => {
      if (transactionType === 'all') return true;
      if (transactionType === 'income') return t.type === 'income' || t.type === 'debt_in';
      if (transactionType === 'expense') return t.type === 'expense' || t.type === 'debt_out';
      return t.type === transactionType;
    });

    const numbered = filtered.map((tx, idx) => ({
      ...tx,
      rowNumber: idx + 1
    }));

    // Summary totals reflect the FULL period scope (consistent with Saldo Awal & Akhir)
    const totalInflow = periodTxs
      .filter((t) => getTxDelta(t) > 0)
      .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);

    const totalOutflow = periodTxs
      .filter((t) => getTxDelta(t) < 0)
      .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);

    const netCashflow = totalInflow - totalOutflow;

    return {
      transactionsChronological: numbered,
      isTypeFiltered: transactionType !== 'all',
      summary: {
        beginningBalance,
        totalInflow,
        totalOutflow,
        netCashflow,
        endingBalance,
        transactionCount: numbered.length,
        fullPeriodCount: periodTxs.length
      }
    };
  }, [data.transactions, dateRange, selectedAccount, transactionType, totalBalance]);

  // Isolated A4 Print PDF via clean iframe (fixes nested .statement-paper-sheet bug)
  const handlePrintPDF = () => {
    const printContent = document.getElementById('printable-financial-statement');
    if (!printContent) {
      window.print();
      return;
    }

    const existingFrame = document.getElementById('statement-print-frame');
    if (existingFrame) existingFrame.remove();

    const iframe = document.createElement('iframe');
    iframe.id = 'statement-print-frame';
    iframe.style.position = 'fixed';
    iframe.style.top = '-9999px';
    iframe.style.left = '-9999px';
    iframe.style.width = '210mm';
    iframe.style.height = '297mm';
    iframe.style.border = 'none';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow.document;
    doc.open();
    doc.write(
      '<!DOCTYPE html><html lang="id"><head><meta charset="utf-8" /><title>Rekening Koran MyKuliahLife</title></head><body><div id="print-sheet-root"></div></body></html>'
    );
    doc.close();

    document.querySelectorAll('style, link[rel="stylesheet"]').forEach((el) => {
      doc.head.appendChild(el.cloneNode(true));
    });

    const printStyle = doc.createElement('style');
    printStyle.textContent = `
      @page {
        size: A4 portrait;
        margin: 12mm;
      }
      *, *::before, *::after {
        box-sizing: border-box;
      }
      html, body {
        margin: 0 !important;
        padding: 0 !important;
        background: #FFFFFF !important;
        color: #0F172A !important;
        font-family: 'Geist', 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      .es-sheet {
        box-shadow: none !important;
        border: none !important;
        border-radius: 0 !important;
        padding: 0 !important;
        margin: 0 !important;
        max-width: 100% !important;
        width: 100% !important;
        min-width: 0 !important;
      }
      .es-table-scroll {
        overflow: visible !important;
      }
      .es-table {
        min-width: 0 !important;
        width: 100% !important;
      }
      .es-kpi-strip {
        grid-template-columns: repeat(5, minmax(0, 1fr)) !important;
      }
      .es-meta-grid {
        grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
      }
      .es-accounts-grid {
        grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
      }
      .no-print {
        display: none !important;
      }
      tr, .es-summary-block, .es-accounts-block, .es-footer {
        page-break-inside: avoid !important;
        break-inside: avoid !important;
      }
      thead { display: table-header-group !important; }
      tfoot { display: table-footer-group !important; }
    `;
    doc.head.appendChild(printStyle);

    const sheetRoot = doc.getElementById('print-sheet-root');
    if (sheetRoot) {
      sheetRoot.appendChild(printContent.cloneNode(true));
    }

    setTimeout(() => {
      try {
        iframe.contentWindow.focus();
        iframe.contentWindow.print();
      } catch {
        window.print();
      } finally {
        setTimeout(() => {
          if (document.body.contains(iframe)) {
            document.body.removeChild(iframe);
          }
        }, 2000);
      }
    }, 250);
  };

  // Styled Multi-Sheet Excel (.xlsx) Export (Dynamic ExcelJS import)
  const handleExportExcel = async () => {
    if (isExportingExcel) return;
    setIsExportingExcel(true);
    try {
      await exportStatementExcel({
        statementId,
        printTimestamp,
        periodLabel,
        profile: data.profile || {},
        accounts: data.accounts || [],
        selectedAccount,
        summary,
        transactions: transactionsChronological,
        isTypeFiltered
      });
    } catch (err) {
      console.error('Excel export failed:', err);
    } finally {
      setIsExportingExcel(false);
    }
  };

  if (!isOpen) return null;

  const profile = data.profile || {};
  const accountsList = data.accounts || [];
  const docRefCode = `${statementId}-${periodOption}-${selectedAccount?.id || 'ALL'}`
    .replace(/[^A-Za-z0-9-]/g, '')
    .toUpperCase();

  return (
    <div
      className="es-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="es-modal-title"
    >
      <div className="es-shell" onClick={(e) => e.stopPropagation()}>
        {/* 1. CLEAN STUDIO TOOLBAR */}
        <header className="es-toolbar no-print">
          <div className="es-toolbar-left">
            <div className="es-toolbar-icon" aria-hidden="true">
              <FileText size={17} />
            </div>
            <div className="es-toolbar-text">
              <h3 id="es-modal-title">Rekening Koran</h3>
              <p>Ringkasan arus kas &amp; mutasi siap cetak A4</p>
            </div>
          </div>

          <div className="es-toolbar-actions">
            <button
              type="button"
              className="es-btn-secondary"
              onClick={handleExportExcel}
              disabled={isExportingExcel}
              title="Unduh laporan Excel rapi (.xlsx)"
            >
              {isExportingExcel ? (
                <Loader2 size={14} className="spin es-icon-emerald" />
              ) : (
                <FileSpreadsheet size={14} className="es-icon-emerald" />
              )}
              <span>{isExportingExcel ? 'Membuat...' : 'Excel (.xlsx)'}</span>
            </button>
            <button
              type="button"
              className="es-btn-primary"
              onClick={handlePrintPDF}
              title="Cetak atau simpan sebagai PDF A4"
            >
              <Printer size={14} />
              <span>Cetak / PDF</span>
            </button>
            <button
              type="button"
              className="es-close-btn"
              onClick={onClose}
              aria-label="Tutup rekening koran"
            >
              <X size={17} />
            </button>
          </div>
        </header>

        {/* 2. COMPACT SCROLLABLE FILTER BAR */}
        <div className="es-filters no-print">
          <div className="es-filter-row">
            <span className="es-filter-label">
              <Calendar size={12} />
              <span>Periode</span>
            </span>
            <div className="es-pill-scroll" role="tablist" aria-label="Pilih periode laporan">
              {[
                { key: 'cycle', label: 'Siklus Berjalan' },
                { key: 'this_month', label: 'Bulan Ini' },
                { key: 'last_month', label: 'Bulan Lalu' },
                { key: 'all', label: 'Semua' },
                { key: 'custom', label: 'Kustom' }
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  role="tab"
                  aria-selected={periodOption === opt.key}
                  className={`es-pill ${periodOption === opt.key ? 'active' : ''}`}
                  onClick={() => setPeriodOption(opt.key)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {periodOption === 'custom' && (
            <div className="es-custom-dates">
              <input
                type="date"
                aria-label="Tanggal mulai"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="es-date-input"
              />
              <span className="es-date-sep">s.d.</span>
              <input
                type="date"
                aria-label="Tanggal selesai"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="es-date-input"
              />
            </div>
          )}

          <div className="es-filter-row">
            <span className="es-filter-label">
              <CreditCard size={12} />
              <span>Rekening</span>
            </span>
            <div className="es-pill-scroll" role="tablist" aria-label="Pilih rekening">
              <button
                type="button"
                role="tab"
                aria-selected={selectedAccountId === 'all'}
                className={`es-pill ${selectedAccountId === 'all' ? 'active' : ''}`}
                onClick={() => setSelectedAccountId('all')}
              >
                Semua ({accountsList.length})
              </button>
              {accountsList.map((acc) => (
                <button
                  key={acc.id}
                  type="button"
                  role="tab"
                  aria-selected={selectedAccountId === acc.id}
                  className={`es-pill ${selectedAccountId === acc.id ? 'active' : ''}`}
                  onClick={() => setSelectedAccountId(acc.id)}
                >
                  {acc.name}
                </button>
              ))}
            </div>
          </div>

          <div className="es-filter-row">
            <span className="es-filter-label">
              <Filter size={12} />
              <span>Jenis</span>
            </span>
            <div className="es-pill-scroll" role="tablist" aria-label="Filter jenis mutasi">
              {[
                { key: 'all', label: 'Semua' },
                { key: 'income', label: 'Masuk' },
                { key: 'expense', label: 'Keluar' },
                { key: 'transfer', label: 'Transfer' }
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  role="tab"
                  aria-selected={transactionType === opt.key}
                  className={`es-pill ${transactionType === opt.key ? 'active' : ''}`}
                  onClick={() => setTransactionType(opt.key)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 3. LIGHT EDITORIAL PREVIEW CANVAS */}
        <div className="es-canvas">
          <div id="printable-financial-statement" className="es-sheet">
            <div className="es-sheet-accent" aria-hidden="true" />

            {/* A. Modern Swiss Letterhead */}
            <div className="es-doc-head">
              <div className="es-brand-group">
                <img src="/logo.png" alt="MyKuliahLife" className="es-brand-logo" />
                <div>
                  <div className="es-brand-name">MyKuliahLife</div>
                  <div className="es-brand-sub">Laporan Keuangan Mahasiswa</div>
                </div>
              </div>

              <div className="es-doc-meta">
                <div className="es-doc-kicker">E-Statement</div>
                <div className="es-doc-id">{statementId}</div>
                <div className="es-doc-period">{periodLabel}</div>
                <div className="es-doc-printed">Dicetak {printTimestamp}</div>
              </div>
            </div>

            {/* B. Clean Stacked Owner Metadata Grid (Zero colon collision) */}
            <div className="es-meta-grid">
              <div className="es-meta-cell">
                <span className="es-meta-k">Pemilik Akun</span>
                <span className="es-meta-v is-strong">{profile.fullName || 'Mahasiswa'}</span>
              </div>
              <div className="es-meta-cell">
                <span className="es-meta-k">Institusi</span>
                <span className="es-meta-v">{profile.university || '–'}</span>
              </div>
              <div className="es-meta-cell">
                <span className="es-meta-k">Program Studi</span>
                <span className="es-meta-v">
                  {profile.major || 'Mahasiswa'}
                  {profile.semester ? ` · Sem. ${profile.semester}` : ''}
                </span>
              </div>
              <div className="es-meta-cell">
                <span className="es-meta-k">Cakupan Rekening</span>
                <span className="es-meta-v is-strong">
                  {selectedAccount
                    ? `${selectedAccount.name}${selectedAccount.accountNumber ? ` (${selectedAccount.accountNumber})` : ''}`
                    : `Semua Rekening (${accountsList.length} akun)`}
                </span>
              </div>
              <div className="es-meta-cell">
                <span className="es-meta-k">Kontak / Penyimpanan</span>
                <span className="es-meta-v">{profile.email || 'Penyimpanan Lokal'}</span>
              </div>
              <div className="es-meta-cell">
                <span className="es-meta-k">Mata Uang &amp; Mutasi</span>
                <span className="es-meta-v">
                  IDR · {summary.fullPeriodCount} transaksi
                </span>
              </div>
            </div>

            {/* C. Restrained Monochrome Cash Flow Strip (Replaces rainbow boxes) */}
            <section className="es-summary-block" aria-label="Ringkasan Arus Kas">
              <div className="es-sec-head">
                <h4>Ringkasan Arus Kas</h4>
                <span>{periodLabel}</span>
              </div>
              <div className="es-kpi-strip">
                <div className="es-kpi-cell">
                  <span className="es-kpi-k">Saldo Awal</span>
                  <span className="es-kpi-v">Rp {formatIdr(summary.beginningBalance)}</span>
                  <span className="es-kpi-sub">Posisi pembukaan</span>
                </div>
                <div className="es-kpi-cell">
                  <span className="es-kpi-k">Pemasukan</span>
                  <span className="es-kpi-v is-in">+Rp {formatIdr(summary.totalInflow)}</span>
                  <span className="es-kpi-sub">Total kredit</span>
                </div>
                <div className="es-kpi-cell">
                  <span className="es-kpi-k">Pengeluaran</span>
                  <span className="es-kpi-v is-out">-Rp {formatIdr(summary.totalOutflow)}</span>
                  <span className="es-kpi-sub">Total debit</span>
                </div>
                <div className="es-kpi-cell">
                  <span className="es-kpi-k">Arus Bersih</span>
                  <span className={`es-kpi-v ${summary.netCashflow > 0 ? 'is-in' : summary.netCashflow < 0 ? 'is-out' : ''}`}>
                    {summary.netCashflow > 0 ? '+' : summary.netCashflow < 0 ? '-' : ''}Rp {formatIdr(Math.abs(summary.netCashflow))}
                  </span>
                  <span className="es-kpi-sub">
                    {summary.netCashflow > 0 ? 'Surplus' : summary.netCashflow < 0 ? 'Defisit' : 'Seimbang'}
                  </span>
                </div>
                <div className="es-kpi-cell is-ending">
                  <span className="es-kpi-k">Saldo Akhir</span>
                  <span className="es-kpi-v is-primary">Rp {formatIdr(summary.endingBalance)}</span>
                  <span className="es-kpi-sub">Posisi penutupan</span>
                </div>
              </div>
            </section>

            {/* D. Balanced Accounts Breakdown */}
            {selectedAccountId === 'all' && accountsList.length > 0 && (
              <section className="es-accounts-block" aria-label="Posisi Saldo per Rekening">
                <div className="es-sec-head">
                  <h4>Posisi Saldo per Rekening</h4>
                  <span>{accountsList.length} akun aktif</span>
                </div>
                <div className="es-accounts-grid">
                  {accountsList.map((acc) => (
                    <div key={acc.id} className="es-acc-item">
                      <div className="es-acc-left">
                        <img
                          src={getAccountTypeIcon(acc.type)}
                          alt=""
                          className="es-acc-icon"
                        />
                        <div className="es-acc-meta">
                          <div className="es-acc-name">
                            <span>{acc.name}</span>
                            {acc.isPrimary && <span className="es-acc-primary">Utama</span>}
                          </div>
                          <div className="es-acc-type">
                            {getAccountTypeLabel(acc.type)}
                            {acc.accountNumber ? ` · ${acc.accountNumber}` : ''}
                          </div>
                        </div>
                      </div>
                      <span className="es-acc-bal">Rp {formatIdr(acc.balance)}</span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* E. Clean Financial Ledger Table */}
            <section className="es-ledger-block" aria-label="Rincian Mutasi Transaksi">
              <div className="es-sec-head">
                <h4>Rincian Mutasi Transaksi</h4>
                <span>
                  {isTypeFiltered
                    ? `Menampilkan ${summary.transactionCount} dari ${summary.fullPeriodCount} mutasi`
                    : `${summary.transactionCount} mutasi`}
                </span>
              </div>

              {transactionsChronological.length === 0 ? (
                <div className="es-empty">
                  Tidak ada mutasi transaksi yang cocok dengan filter periode ini.
                </div>
              ) : (
                <div className="es-table-scroll">
                  <table className="es-table">
                    <thead>
                      <tr>
                        <th className="col-no">#</th>
                        <th className="col-date">Tanggal</th>
                        <th>Uraian</th>
                        <th>Kategori</th>
                        <th>Rekening</th>
                        <th className="col-kind">Jenis</th>
                        <th className="col-num">Nominal</th>
                        <th className="col-num">Saldo</th>
                      </tr>
                    </thead>
                    <tbody>
                      {transactionsChronological.map((tx) => {
                        const isTransfer = tx.type === 'transfer';
                        const isIncoming = tx.delta > 0;
                        const isOutgoing = tx.delta < 0;
                        const srcLabel = getAccountDisplayName(data.accounts, tx.accountId, tx.accountName || '-');
                        const dstLabel = getAccountDisplayName(data.accounts, tx.toAccountId, tx.toAccountName || 'Akun Lain');
                        const title = isTransfer
                          ? selectedAccount
                            ? isTransferFromAccount(tx, selectedAccount.id)
                              ? `Transfer ke ${dstLabel}`
                              : `Transfer dari ${srcLabel}`
                            : `${srcLabel} → ${dstLabel}`
                          : tx.merchant || tx.category || 'Transaksi';
                        const showSubNote = tx.note && tx.note.trim() !== title.trim();

                        return (
                          <tr key={tx.id}>
                            <td className="col-no">{tx.rowNumber}</td>
                            <td className="col-date">{formatStatementDate(tx.date)}</td>
                            <td>
                              <div className="es-tx-title">{title}</div>
                              {showSubNote && <div className="es-tx-note">{tx.note}</div>}
                            </td>
                            <td>
                              <span className="es-cat-chip">
                                <CategoryIcon category={tx.category} icon={tx.icon} size={13} />
                                <span>{tx.category || (isTransfer ? 'Transfer' : 'Lainnya')}</span>
                              </span>
                            </td>
                            <td className="es-col-acc">
                              {isTransfer && (tx.toAccountId || tx.toAccountName)
                                ? `${srcLabel} → ${dstLabel}`
                                : srcLabel}
                            </td>
                            <td className="col-kind">
                              <span className={`es-kind-pill ${isIncoming ? 'in' : isOutgoing ? 'out' : 'tr'}`}>
                                {isIncoming ? 'Kredit' : isOutgoing ? 'Debit' : 'Transfer'}
                              </span>
                            </td>
                            <td className={`col-num es-amt ${isIncoming ? 'in' : isOutgoing ? 'out' : 'tr'}`}>
                              {isIncoming ? '+' : isOutgoing ? '-' : ''}Rp {formatIdr(tx.amount)}
                            </td>
                            <td className="col-num es-bal">
                              Rp {formatIdr(tx.runningBalance)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr>
                        <td colSpan={6} className="es-tfoot-label">
                          Ringkasan Periode ({summary.fullPeriodCount} mutasi)
                        </td>
                        <td className="col-num es-tfoot-net">
                          <span className="es-tfoot-in">+Rp {formatIdr(summary.totalInflow)}</span>
                          <span className="es-tfoot-out">-Rp {formatIdr(summary.totalOutflow)}</span>
                        </td>
                        <td className="col-num es-tfoot-end">
                          Rp {formatIdr(summary.endingBalance)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </section>

            {/* F. Restrained Modern Footer (Replaces fake rubber stamp seal) */}
            <footer className="es-footer">
              <div className="es-footer-note">
                <div className="es-footer-title">
                  <ShieldCheck size={13} />
                  <span>Catatan Dokumen</span>
                </div>
                <p>
                  Laporan ini disusun otomatis oleh MyKuliahLife berdasarkan catatan transaksi yang tercatat pada akun pengguna untuk periode {periodLabel}.
                </p>
                <div className="es-footer-ref">
                  Ref: {docRefCode} · {summary.fullPeriodCount} mutasi tercatat
                </div>
              </div>

              <div className="es-footer-badge">
                <span className="es-verified-pill">
                  <CheckCircle2 size={12} />
                  <span>Sistem Terverifikasi</span>
                </span>
                <span className="es-footer-ts">{printTimestamp}</span>
              </div>
            </footer>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FinancialStatementModal;
