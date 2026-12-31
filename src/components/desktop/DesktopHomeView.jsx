import React, { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { getAccountDisplayName, getActiveAccounts } from '../../utils/financeLedger';
import { getFinancialCycleForMonthOffset } from '../../utils/dateCycle';
import { getBudgetMascotState } from '../../utils/budgetMascot';
import { maskMoney, formatCompactRupiah, getRelativeDateInfo, getLocalDateString } from '../../utils/formatters';
import { AccumulativeBalanceModal } from '../finance/AccumulativeBalanceModal';
import { CategoryIcon } from '../common/CategoryIcon';
import { LocalAccountBanner } from '../common/LocalAccountBanner';
import mascotRelax from '../../assets/mascot/mascot-relax.png';
import mascotTask from '../../assets/mascot/mascot-task.png';
import mascotWallet from '../../assets/mascot/mascot-empty-wallet.png';
import iconWallet from '../../assets/accounts/account-bank.png';
import iconDebt from '../../assets/extras/extra-debt.png';
import iconFuel from '../../assets/extras/extra-fuel.png';
import iconHealth from '../../assets/extras/extra-health.png';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronRight,
  Clock,
  MapPin,
  Plus,
  BarChart3,
  SlidersHorizontal
} from 'lucide-react';

const MONTHS_SHORT_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const MONTHS_LONG_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

const handleActivateKey = (e, fn) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    fn();
  }
};

export const DesktopHomeView = () => {
  const {
    data,
    navigateTo,
    setIsQuickAddOpen,
    setQuickAddType,
    totalBalance,
    totalBudget,
    remainingBudget,
    cycleExpenses,
    todayIncome,
    todayExpenses,
    todayNet,
    todayTxCount,
    percentUsed,
    dailyAllowance,
    financialCycle,
    activeSemester,
    isBalanceVisible,
    cumulativeGpa,
    totalCumulativeSks,
    totalReceivable,
    totalPayable,
    activeDebtsCount,
    fuelSettings,
    todayWaterIntake,
    waterIntakeTarget,
    todayVitality,
    addWaterIntake,
    todayDoseSchedule,
    syncStatus,
    isLocalAccount,
    isDemoMode,
    pendingSyncCount
  } = useApp();

  const [isAccumulativeModalOpen, setIsAccumulativeModalOpen] = useState(false);
  const [hoveredMonthIdx, setHoveredMonthIdx] = useState(5); // Default to latest (current) month

  const now = new Date();
  const hour = now.getHours();
  const greetingText =
    hour < 11 ? 'Selamat pagi' : hour < 15 ? 'Selamat siang' : hour < 18 ? 'Selamat sore' : 'Selamat malam';
  const firstName = data.profile?.fullName ? data.profile.fullName.split(' ')[0] : 'Mahasiswa';

  const currentSemesterNum = activeSemester || data.activeSemester || data.profile?.semester || 1;
  const activeAccounts = useMemo(() => getActiveAccounts(data.accounts || []), [data.accounts]);

  const currentCourses = useMemo(
    () => (data.courses || []).filter((c) => !c.semester || c.semester === currentSemesterNum),
    [data.courses, currentSemesterNum]
  );

  const totalSemesterSks = useMemo(
    () => currentCourses.reduce((sum, c) => sum + (Number(c.sks) || 0), 0),
    [currentCourses]
  );

  const indonesianDays = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const todayDayName = indonesianDays[now.getDay()];
  const formattedTodayDate = now.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  const todayClasses = useMemo(() => {
    return currentCourses
      .filter((c) => c.dayOfWeek?.trim().toLowerCase() === todayDayName.toLowerCase())
      .sort((a, b) => (a.startTime || '00:00').localeCompare(b.startTime || '00:00'));
  }, [currentCourses, todayDayName]);

  const pendingAssignments = useMemo(
    () =>
      (data.assignments || [])
        .filter((a) => (!a.semester || a.semester === currentSemesterNum) && a.status !== 'completed')
        .slice(0, 4),
    [data.assignments, currentSemesterNum]
  );

  const totalPendingAssignments = useMemo(
    () =>
      (data.assignments || []).filter(
        (a) => (!a.semester || a.semester === currentSemesterNum) && a.status !== 'completed'
      ).length,
    [data.assignments, currentSemesterNum]
  );

  // Recent Transactions: prefer today's; otherwise gracefully show 5 latest across dates
  const { recentTransactions, showingTodayOnly } = useMemo(() => {
    const allTx = [...(data.transactions || [])].sort((a, b) => {
      const da = String(b.date || '');
      const db = String(a.date || '');
      if (da !== db) return da.localeCompare(db);
      return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
    });

    const todayLocal = getLocalDateString();
    const todayOnes = allTx.filter((tx) => {
      if (!tx.date) return false;
      const rel = getRelativeDateInfo(tx.date);
      return rel.isToday || tx.date === todayLocal || String(tx.date).startsWith(todayLocal);
    });

    if (todayOnes.length > 0) {
      return { recentTransactions: todayOnes.slice(0, 5), showingTodayOnly: true };
    }
    return { recentTransactions: allTx.slice(0, 5), showingTodayOnly: false };
  }, [data.transactions]);

  // 6-Month Cashflow Chart Data (uses real financial cycle cut-off!)
  const startDayOfMonth = data.budget?.startDayOfMonth || 1;
  const cashflowSeries = useMemo(() => {
    const buckets = [];
    for (let offset = 5; offset >= 0; offset--) {
      const cycle = getFinancialCycleForMonthOffset(startDayOfMonth, new Date(), offset);
      const refIso = startDayOfMonth === 1 ? cycle.startDate : cycle.endDate;
      const [ry, rm] = refIso.split('-').map(Number);

      let income = 0;
      let expense = 0;
      for (const tx of data.transactions || []) {
        if (!cycle.isDateInCycle(tx.date)) continue;
        const amt = Number(tx.amount) || 0;
        if (tx.type === 'income') income += amt;
        else if (tx.type === 'expense') expense += amt;
      }

      buckets.push({
        offset,
        shortLabel: MONTHS_SHORT_ID[(rm - 1 + 12) % 12],
        fullLabel: `${MONTHS_LONG_ID[(rm - 1 + 12) % 12]} ${ry}`,
        income,
        expense
      });
    }
    return buckets;
  }, [data.transactions, startDayOfMonth]);

  const maxCashflowVal = useMemo(() => {
    const m = Math.max(
      1,
      ...cashflowSeries.map((b) => Math.max(b.income, b.expense))
    );
    return m;
  }, [cashflowSeries]);

  const activeBucket = cashflowSeries[hoveredMonthIdx] || cashflowSeries[cashflowSeries.length - 1];

  const mascotState = useMemo(
    () =>
      getBudgetMascotState({
        totalBudget,
        remainingBudget,
        cycleExpenses,
        percentUsed,
        dailyAllowance,
        financialCycle
      }),
    [totalBudget, remainingBudget, cycleExpenses, percentUsed, dailyAllowance, financialCycle]
  );

  const gpaPredicate =
    cumulativeGpa >= 3.51
      ? { label: 'Cum Laude', cls: 'is-safe' }
      : cumulativeGpa >= 3.0
      ? { label: 'Sangat Baik', cls: '' }
      : cumulativeGpa >= 2.75
      ? { label: 'Memuaskan', cls: 'is-warning' }
      : cumulativeGpa > 0
      ? { label: 'Evaluasi', cls: 'is-danger' }
      : { label: 'Belum diisi', cls: '' };

  const syncChipMeta = isDemoMode
    ? { cls: 'is-demo', label: 'Mode Demo' }
    : isLocalAccount
    ? { cls: 'is-local', label: 'Tersimpan Lokal' }
    : syncStatus.mode === 'pending'
    ? { cls: 'is-pending', label: `${pendingSyncCount} Pending Sync` }
    : syncStatus.mode === 'online'
    ? { cls: '', label: 'Tersinkron Cloud' }
    : { cls: 'is-offline', label: 'Offline' };

  const netDebt = (totalReceivable || 0) - (totalPayable || 0);
  const tankLevel = Math.max(0, Math.min(100, Math.round(Number(fuelSettings?.currentTankLevel ?? 50))));
  const waterPct = Math.min(100, Math.round(((todayWaterIntake || 0) / (waterIntakeTarget || 2000)) * 100));
  const takenDoses = (todayDoseSchedule || []).filter((d) => d.status === 'taken').length;
  const totalDoses = (todayDoseSchedule || []).length;

  const formattedTotalBalance = isBalanceVisible
    ? totalBalance < 0
      ? `-Rp ${Math.abs(totalBalance).toLocaleString('id-ID')}`
      : `Rp ${totalBalance.toLocaleString('id-ID')}`
    : 'Rp ••••••';

  const formattedTodayNet = isBalanceVisible
    ? todayNet >= 0
      ? `+Rp ${todayNet.toLocaleString('id-ID')}`
      : `-Rp ${Math.abs(todayNet).toLocaleString('id-ID')}`
    : 'Rp ••••••';

  const formatTxShortDate = (dateStr) => {
    if (!dateStr) return '-';
    const rel = getRelativeDateInfo(dateStr);
    if (rel.isToday) return 'Hari ini';
    if (rel.isYesterday) return 'Kemarin';
    return rel.dateText || dateStr;
  };

  const budgetToneClass = percentUsed > 85 ? 'is-danger' : percentUsed > 65 ? 'is-warning' : 'is-safe';

  return (
    <div className="dhome-root animate-fade-in">
      <LocalAccountBanner />

      {/* INLINE PAGE HEADER */}
      <header className="dhome-header">
        <div>
          <h2 className="dhome-greeting">{greetingText}, {firstName}</h2>
          <p className="dhome-subtitle">
            <span>{formattedTodayDate}</span>
            <span aria-hidden="true">·</span>
            <span className="dhome-subtitle-mono">Siklus {financialCycle.label}</span>
          </p>
        </div>

        <div className="dhome-header-actions">
          <span className={`dhome-sync-chip ${syncChipMeta.cls}`}>
            <span className="dhome-dot" aria-hidden="true" />
            <span>{syncChipMeta.label}</span>
          </span>
          <button
            type="button"
            className="dhome-header-link"
            onClick={() => navigateTo('finance', 'report')}
          >
            <BarChart3 size={13} />
            <span>Laporan</span>
          </button>
          <button
            type="button"
            className="dhome-header-link"
            onClick={() => navigateTo('finance', 'budget')}
          >
            <SlidersHorizontal size={13} />
            <span>Budget</span>
          </button>
        </div>
      </header>

      {/* ROW 1: 4-COLUMN EQUAL-HEIGHT EXECUTIVE KPI STRIP */}
      <section className="dhome-kpi-grid" aria-label="Ringkasan Metrik Utama">
        {/* Card 1: Total Saldo Akumulatif */}
        <button
          type="button"
          className="dhome-kpi-card is-cobalt"
          onClick={() => setIsAccumulativeModalOpen(true)}
          title="Lihat rincian saldo seluruh dompet"
        >
          <div className="dhome-kpi-top">
            <span className="dhome-kpi-label">Total Saldo</span>
            <span className="dhome-kpi-pill is-cobalt-pill">{activeAccounts.length} Dompet</span>
          </div>

          <div className="dhome-kpi-val">{formattedTotalBalance}</div>

          <div className="dhome-kpi-foot">
            <span>Lihat rincian per rekening</span>
            <ChevronRight size={14} />
          </div>
        </button>

        {/* Card 2: Arus Kas Hari Ini */}
        <button
          type="button"
          className="dhome-kpi-card"
          onClick={() => navigateTo('finance', 'history')}
          title="Buka Riwayat Transaksi"
        >
          <div className="dhome-kpi-top">
            <span className="dhome-kpi-label">Arus Kas Hari Ini</span>
            <span className="dhome-kpi-pill">{todayTxCount} Tx</span>
          </div>

          <div className="dhome-kpi-val">{formattedTodayNet}</div>

          <div className="dhome-kpi-foot">
            <div className="dhome-kpi-inline-split">
              <span className="dhome-flow-pair is-in">
                <ArrowDownLeft size={13} />
                {formatCompactRupiah(todayIncome, isBalanceVisible)}
              </span>
              <span className="dhome-flow-pair is-out">
                <ArrowUpRight size={13} />
                {formatCompactRupiah(todayExpenses, isBalanceVisible)}
              </span>
            </div>
          </div>
        </button>

        {/* Card 3: Sisa Budget Siklus */}
        <button
          type="button"
          className="dhome-kpi-card"
          onClick={() => navigateTo('finance', 'budget')}
          title="Buka Pengaturan Budget Siklus"
        >
          <div className="dhome-kpi-top">
            <span className="dhome-kpi-label">Sisa Budget Siklus</span>
            <span className={`dhome-kpi-pill ${budgetToneClass}`}>
              {isBalanceVisible ? `${percentUsed || 0}%` : '••%'}
            </span>
          </div>

          <div className="dhome-kpi-val">{maskMoney(remainingBudget, isBalanceVisible)}</div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 'auto' }}>
            <div className="dhome-progress-track">
              <div
                className={`dhome-progress-fill ${percentUsed > 85 ? 'is-danger' : percentUsed > 65 ? 'is-warning' : ''}`}
                style={{ width: `${Math.min(100, percentUsed || 0)}%` }}
              />
            </div>
            <div className="dhome-kpi-foot" style={{ paddingTop: 0, borderTop: 'none' }}>
              <span>Batas {formatCompactRupiah(totalBudget, isBalanceVisible)}</span>
              <span>{financialCycle.daysRemaining}h sisa</span>
            </div>
          </div>
        </button>

        {/* Card 4: IPK & SKS Aktif */}
        <button
          type="button"
          className="dhome-kpi-card"
          onClick={() => navigateTo('grades')}
          title="Buka Rekap Nilai & IPK"
        >
          <div className="dhome-kpi-top">
            <span className="dhome-kpi-label">Indeks Prestasi</span>
            <span className={`dhome-kpi-pill ${gpaPredicate.cls}`}>{gpaPredicate.label}</span>
          </div>

          <div className="dhome-kpi-val">
            {cumulativeGpa > 0 ? cumulativeGpa.toFixed(2) : '0.00'}
            <span className="dhome-kpi-scale">/4.00</span>
          </div>

          <div className="dhome-kpi-foot">
            <span>Smt {currentSemesterNum} · {totalSemesterSks} SKS aktif</span>
            <span>{totalCumulativeSks} SKS total</span>
          </div>
        </button>
      </section>

      {/* ROW 2: BALANCED 7:5 SPLIT (CASHFLOW CHART + LEDGER | BUDGET TIP + SCHEDULE + TASKS) */}
      <div className="dhome-main-grid">
        {/* LEFT COLUMN */}
        <div className="dhome-col">
          {/* 6-Month Cashflow Chart */}
          <section className="dhome-panel" aria-label="Tren Arus Kas 6 Bulan">
            <div className="dhome-panel-head">
              <div className="dhome-panel-title-group">
                <h3 className="dhome-panel-title">Tren Arus Kas 6 Bulan</h3>
                <span className="dhome-panel-sub">per siklus</span>
              </div>
              <div className="dhome-panel-actions">
                <div className="dhome-chart-legend">
                  <span className="dhome-legend-item">
                    <span className="dhome-legend-swatch is-in" />
                    Masuk
                  </span>
                  <span className="dhome-legend-item">
                    <span className="dhome-legend-swatch is-out" />
                    Keluar
                  </span>
                </div>
                <button
                  type="button"
                  className="dhome-link-btn"
                  onClick={() => navigateTo('finance', 'report')}
                >
                  Detail <ChevronRight size={13} />
                </button>
              </div>
            </div>

            {activeBucket && (
              <div className="dhome-chart-readout">
                <span className="dhome-readout-month">{activeBucket.fullLabel}</span>
                <div className="dhome-readout-nums">
                  <span className="is-in">+{maskMoney(activeBucket.income, isBalanceVisible)}</span>
                  <span className="is-out">-{maskMoney(activeBucket.expense, isBalanceVisible)}</span>
                </div>
              </div>
            )}

            <div className="dhome-bars-stage" role="img" aria-label="Grafik perbandingan pemasukan dan pengeluaran 6 bulan terakhir">
              <div className="dhome-bars-gridlines" aria-hidden="true">
                <div className="dhome-bars-gridline" />
                <div className="dhome-bars-gridline" />
                <div className="dhome-bars-gridline" />
              </div>

              {cashflowSeries.map((b, idx) => {
                const incH = b.income > 0 ? Math.max(4, Math.round((b.income / maxCashflowVal) * 100)) : 2;
                const expH = b.expense > 0 ? Math.max(4, Math.round((b.expense / maxCashflowVal) * 100)) : 2;
                const isActive = idx === hoveredMonthIdx;
                return (
                  <button
                    key={b.fullLabel}
                    type="button"
                    className={`dhome-bar-col ${isActive ? 'is-active' : ''}`}
                    onMouseEnter={() => setHoveredMonthIdx(idx)}
                    onFocus={() => setHoveredMonthIdx(idx)}
                    onClick={() => navigateTo('finance', 'report')}
                    aria-label={`${b.fullLabel}: Masuk ${maskMoney(b.income, isBalanceVisible)}, Keluar ${maskMoney(b.expense, isBalanceVisible)}`}
                  >
                    <div className="dhome-bar-pair">
                      <span
                        className="dhome-bar-rect is-in"
                        style={{ height: `${b.income > 0 ? incH : 2}%`, opacity: b.income > 0 ? 1 : 0.35 }}
                      />
                      <span
                        className="dhome-bar-rect is-out"
                        style={{ height: `${b.expense > 0 ? expH : 2}%`, opacity: b.expense > 0 ? 1 : 0.35 }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="dhome-bars-labels">
              {cashflowSeries.map((b, idx) => (
                <span
                  key={b.shortLabel + idx}
                  className={`dhome-bar-label ${idx === hoveredMonthIdx ? 'is-active' : ''}`}
                >
                  {b.shortLabel}
                </span>
              ))}
            </div>
          </section>

          {/* Recent Transactions Ledger */}
          <section className="dhome-panel is-grow" aria-label={showingTodayOnly ? 'Transaksi Hari Ini' : 'Transaksi Terbaru'}>
            <div className="dhome-panel-head">
              <div className="dhome-panel-title-group">
                <h3 className="dhome-panel-title">
                  {showingTodayOnly ? 'Transaksi Hari Ini' : 'Transaksi Terbaru'}
                </h3>
                {recentTransactions.length > 0 && (
                  <span className="dhome-count-tag">{recentTransactions.length}</span>
                )}
              </div>
              <div className="dhome-panel-actions">
                <button
                  type="button"
                  className="dhome-mini-action"
                  onClick={() => {
                    setQuickAddType('transaction');
                    setIsQuickAddOpen(true);
                  }}
                >
                  <Plus size={12} />
                  Catat
                </button>
                <button
                  type="button"
                  className="dhome-link-btn"
                  onClick={() => navigateTo('finance', 'history')}
                >
                  Semua <ChevronRight size={13} />
                </button>
              </div>
            </div>

            {recentTransactions.length === 0 ? (
              <div className="dhome-empty-inline">
                <img src={mascotWallet} alt="" />
                <div className="dhome-empty-copy">
                  <strong>Belum ada transaksi tercatat</strong>
                  <span>Catat pemasukan atau pengeluaran pertamamu agar arus kas terpantau.</span>
                </div>
                <button
                  type="button"
                  className="dhome-mini-action"
                  onClick={() => {
                    setQuickAddType('transaction');
                    setIsQuickAddOpen(true);
                  }}
                >
                  <Plus size={12} />
                  Tambah
                </button>
              </div>
            ) : (
              <div className="dhome-ledger-table">
                {recentTransactions.map((tx) => {
                  const isTransfer = tx.type === 'transfer';
                  const isIncome = tx.type === 'income' || tx.type === 'debt_in';
                  const walletText = isTransfer
                    ? `${getAccountDisplayName(data.accounts, tx.accountId, tx.accountName || 'Dompet')} → ${getAccountDisplayName(data.accounts, tx.toAccountId, tx.toAccountName || 'Dompet')}`
                    : getAccountDisplayName(data.accounts, tx.accountId, tx.accountName || 'Dompet');

                  return (
                    <div
                      key={tx.id}
                      className="dhome-ledger-row"
                      role="button"
                      tabIndex={0}
                      onClick={() => navigateTo('finance', 'history')}
                      onKeyDown={(e) => handleActivateKey(e, () => navigateTo('finance', 'history'))}
                    >
                      <div className="dhome-ledger-main">
                        <div className="dhome-ledger-icon">
                          <CategoryIcon category={tx.category} type={tx.type} size={24} />
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <div className="dhome-ledger-title">
                            {tx.note || tx.merchant || tx.category}
                          </div>
                          <div className="dhome-ledger-sub">
                            {tx.category} · {walletText}
                          </div>
                        </div>
                      </div>
                      <span className="dhome-ledger-date">{formatTxShortDate(tx.date)}</span>
                      <span
                        className={`dhome-ledger-amt ${
                          isTransfer ? 'transfer' : isIncome ? 'income' : 'expense'
                        }`}
                      >
                        {isTransfer ? '' : isIncome ? '+' : '-'}
                        {maskMoney(tx.amount, isBalanceVisible)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* RIGHT COLUMN */}
        <div className="dhome-col">
          {/* Compact Budget Guidance Strip */}
          <button
            type="button"
            className={`dhome-tip-strip is-${mascotState.status}`}
            onClick={() => navigateTo('finance', 'budget')}
            title="Buka rincian alokasi budget"
          >
            <div className="dhome-tip-avatar">
              <img src={mascotState.mascotSrc} alt="" />
            </div>
            <div className="dhome-tip-body">
              <div className="dhome-tip-top">
                <span className="dhome-tip-title">
                  {mascotState.isExceeded
                    ? 'Anggaran Terlampaui'
                    : mascotState.status === 'danger'
                    ? 'Anggaran Menipis'
                    : mascotState.status === 'warning'
                    ? 'Pengeluaran Perlu Dijaga'
                    : 'Ritme Anggaran Aman'}
                </span>
                <span className="dhome-tip-days">{mascotState.daysRemaining}h sisa</span>
              </div>
              <div className="dhome-tip-desc">
                {mascotState.isExceeded ? (
                  'Tahan belanja non-pokok hingga siklus baru dimulai.'
                ) : (
                  <>
                    Jatah harian aman: <strong>{maskMoney(mascotState.dailyAllowance, isBalanceVisible)}/hari</strong>
                  </>
                )}
              </div>
            </div>
            <ChevronRight size={15} style={{ color: '#94A3B8', flexShrink: 0 }} />
          </button>

          {/* Today's Class Schedule Timeline */}
          <section className="dhome-panel" aria-label="Jadwal Kuliah Hari Ini">
            <div className="dhome-panel-head">
              <div className="dhome-panel-title-group">
                <h3 className="dhome-panel-title">Jadwal Hari Ini</h3>
                <span className="dhome-count-tag">{todayDayName}</span>
              </div>
              <button
                type="button"
                className="dhome-link-btn"
                onClick={() => navigateTo('academic', 'schedule')}
              >
                Semua Jadwal <ChevronRight size={13} />
              </button>
            </div>

            {todayClasses.length === 0 ? (
              <div className="dhome-empty-inline">
                <img src={mascotRelax} alt="" />
                <div className="dhome-empty-copy">
                  <strong>Tidak ada kelas hari ini</strong>
                  <span>Waktu ideal untuk review materi atau menyelesaikan tugas.</span>
                </div>
              </div>
            ) : (
              <div className="dhome-schedule-list">
                {todayClasses.map((crs) => {
                  const currentMinutes = now.getHours() * 60 + now.getMinutes();
                  const [startH, startM] = (crs.startTime || '00:00').split(':').map(Number);
                  const [endH, endM] = (crs.endTime || '00:00').split(':').map(Number);
                  const startMinutes = (startH || 0) * 60 + (startM || 0);
                  const endMinutes = (endH || 0) * 60 + (endM || 0);

                  let statusBadge;
                  if (endMinutes >= startMinutes && currentMinutes >= startMinutes && currentMinutes <= endMinutes) {
                    statusBadge = { text: 'Berlangsung', bg: '#ECFDF5', color: '#047857' };
                  } else if (endMinutes >= startMinutes && currentMinutes > endMinutes) {
                    statusBadge = { text: 'Selesai', bg: '#F1F5F9', color: '#64748B' };
                  } else {
                    statusBadge = { text: 'Akan Datang', bg: '#EFF6FF', color: '#1665D8' };
                  }

                  return (
                    <div
                      key={crs.id}
                      className="dhome-schedule-row"
                      role="button"
                      tabIndex={0}
                      onClick={() => navigateTo('academic', 'schedule')}
                      onKeyDown={(e) => handleActivateKey(e, () => navigateTo('academic', 'schedule'))}
                    >
                      <div
                        className="dhome-time-col"
                        style={{ borderLeftColor: crs.color || '#1665D8' }}
                      >
                        <span className="dhome-time-start">{crs.startTime || '--:--'}</span>
                        <span className="dhome-time-end">{crs.endTime || '--:--'}</span>
                      </div>
                      <div className="dhome-course-info">
                        <div className="dhome-course-name">{crs.name}</div>
                        <div className="dhome-course-meta">
                          {crs.room && (
                            <span style={{ whiteSpace: 'nowrap', flexShrink: 0 }}>
                              <MapPin size={11} /> {crs.room}
                            </span>
                          )}
                          {crs.lecturer && (
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>
                              · {crs.lecturer}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="dhome-course-right">
                        <span
                          className="dhome-status-pill"
                          style={{ background: statusBadge.bg, color: statusBadge.color }}
                        >
                          {statusBadge.text}
                        </span>
                        <span className="dhome-sks-mono">{crs.sks} SKS</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Urgent Tasks Panel */}
          <section className="dhome-panel is-grow" aria-label="Tugas Kuliah">
            <div className="dhome-panel-head">
              <div className="dhome-panel-title-group">
                <h3 className="dhome-panel-title">Tugas Kuliah</h3>
                <span className="dhome-count-tag">{totalPendingAssignments} aktif</span>
              </div>
              <button
                type="button"
                className="dhome-link-btn"
                onClick={() => navigateTo('academic', 'assignments')}
              >
                Semua Tugas <ChevronRight size={13} />
              </button>
            </div>

            {pendingAssignments.length > 0 ? (
              <div className="dhome-task-list">
                {pendingAssignments.map((asg) => (
                  <div
                    key={asg.id}
                    className="dhome-task-row"
                    role="button"
                    tabIndex={0}
                    onClick={() => navigateTo('academic', 'assignments')}
                    onKeyDown={(e) => handleActivateKey(e, () => navigateTo('academic', 'assignments'))}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div className="dhome-task-title">{asg.title}</div>
                      <div className="dhome-task-meta">
                        <Clock size={10} style={{ display: 'inline', verticalAlign: '-1px', marginRight: 4 }} />
                        {asg.courseName} ·{' '}
                        {new Date(asg.deadline).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'short'
                        })}
                      </div>
                    </div>
                    <span className={`priority-tag ${asg.priority || 'high'}`}>
                      {asg.priority === 'low' ? 'Santai' : asg.priority === 'medium' ? 'Sedang' : 'Prioritas'}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="dhome-empty-inline">
                <img src={mascotTask} alt="" />
                <div className="dhome-empty-copy">
                  <strong>Tidak ada tugas mendesak</strong>
                  <span>Semua deadline sudah beres atau belum ada tugas baru.</span>
                </div>
                <button
                  type="button"
                  className="dhome-mini-action"
                  onClick={() => navigateTo('academic', 'assignments')}
                >
                  Buka
                </button>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* ROW 3: 4-COLUMN FULL-WIDTH UTILITY TELEMETRY STRIP (Zero Truncation!) */}
      <section className="dhome-util-grid" aria-label="Ringkasan Modul Utilitas">
        {/* 1. Dompet & Akun */}
        <button
          type="button"
          className="dhome-util-card is-clickable"
          onClick={() => navigateTo('finance', 'accounts')}
        >
          <div className="dhome-util-top">
            <div className="dhome-util-brand">
              <img src={iconWallet} alt="" className="dhome-util-img" />
              <span className="dhome-util-title">Dompet &amp; Akun</span>
            </div>
            <span className="dhome-util-badge">{activeAccounts.length} aktif</span>
          </div>
          <div className="dhome-util-bottom">
            <div className="dhome-util-metric-stack">
              <span className="dhome-util-val">{formatCompactRupiah(totalBalance, isBalanceVisible)}</span>
              <span className="dhome-util-sub">Kelola bank, e-wallet &amp; tunai</span>
            </div>
            <ChevronRight size={15} style={{ color: '#94A3B8', flexShrink: 0 }} />
          </div>
        </button>

        {/* 2. Utang & Piutang */}
        <button
          type="button"
          className="dhome-util-card is-clickable"
          onClick={() => navigateTo('extras', 'debt')}
        >
          <div className="dhome-util-top">
            <div className="dhome-util-brand">
              <img src={iconDebt} alt="" className="dhome-util-img" />
              <span className="dhome-util-title">Utang &amp; Piutang</span>
            </div>
            <span className={`dhome-util-badge ${activeDebtsCount > 0 ? (netDebt >= 0 ? 'is-positive' : 'is-negative') : ''}`}>
              {activeDebtsCount > 0 ? `${activeDebtsCount} aktif` : 'Lunas'}
            </span>
          </div>
          <div className="dhome-util-bottom">
            <div className="dhome-util-metric-stack">
              <span className={`dhome-util-val ${netDebt > 0 ? 'is-positive' : netDebt < 0 ? 'is-negative' : ''}`}>
                {netDebt >= 0 ? '+' : '-'}{maskMoney(Math.abs(netDebt), isBalanceVisible)}
              </span>
              <span className="dhome-util-sub">Selisih piutang dikurangi utang</span>
            </div>
            <ChevronRight size={15} style={{ color: '#94A3B8', flexShrink: 0 }} />
          </div>
        </button>

        {/* 3. BBM & Kendaraan */}
        <button
          type="button"
          className="dhome-util-card is-clickable"
          onClick={() => navigateTo('extras', 'fuel')}
        >
          <div className="dhome-util-top">
            <div className="dhome-util-brand">
              <img src={iconFuel} alt="" className="dhome-util-img" />
              <span className="dhome-util-title">BBM &amp; Motor</span>
            </div>
            <span className="dhome-util-badge">{tankLevel}%</span>
          </div>
          <div className="dhome-util-bottom">
            <div className="dhome-util-metric-stack">
              <span className="dhome-util-val">{fuelSettings?.motorName || 'Kendaraan'}</span>
              <div className="dhome-fuel-track">
                <div
                  className={`dhome-fuel-fill ${tankLevel <= 25 ? 'is-low' : ''}`}
                  style={{ width: `${tankLevel}%` }}
                />
              </div>
            </div>
            <ChevronRight size={15} style={{ color: '#94A3B8', flexShrink: 0 }} />
          </div>
        </button>

        {/* 4. SehatKu (Unobstructed Title + Full Status + Clean +250ml Button) */}
        <div className="dhome-util-card is-sehatku">
          <div className="dhome-util-top">
            <button
              type="button"
              className="dhome-util-link-area"
              onClick={() => navigateTo('extras', 'health')}
              style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
            >
              <div className="dhome-util-brand">
                <img src={iconHealth} alt="" className="dhome-util-img" />
                <span className="dhome-util-title">SehatKu</span>
              </div>
              <span className="dhome-util-badge is-teal">Skor {todayVitality?.score ?? 0}</span>
            </button>
          </div>
          <div className="dhome-util-bottom">
            <button
              type="button"
              className="dhome-util-metric-stack"
              onClick={() => navigateTo('extras', 'health')}
              style={{ background: 'none', border: 'none', padding: 0, textAlign: 'left', cursor: 'pointer', fontFamily: 'inherit' }}
            >
              <span className="dhome-util-val">Air {waterPct}%</span>
              <span className="dhome-util-sub">
                {totalDoses > 0 ? `Obat ${takenDoses}/${totalDoses} hari ini` : 'Buka modul wellness'}
              </span>
            </button>
            <button
              type="button"
              className="dhome-util-quick-btn"
              onClick={() => addWaterIntake(250)}
              title="Catat cepat +250 ml air minum"
              aria-label="Catat cepat tambah 250 ml air minum"
            >
              +250 ml
            </button>
          </div>
        </div>
      </section>

      <AccumulativeBalanceModal
        isOpen={isAccumulativeModalOpen}
        onClose={() => setIsAccumulativeModalOpen(false)}
      />
    </div>
  );
};
