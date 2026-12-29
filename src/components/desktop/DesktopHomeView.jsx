import React, { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { getAccountDisplayName } from '../../utils/financeLedger';
import { maskMoney, getRelativeDateInfo, getLocalDateString } from '../../utils/formatters';
import { SmartBudgetTipCard } from '../finance/SmartBudgetTipCard';
import { AccumulativeBalanceModal } from '../finance/AccumulativeBalanceModal';
import { CategoryIcon } from '../common/CategoryIcon';
import { MascotEmptyState } from '../common/MascotEmptyState';
import { LocalAccountBanner } from '../common/LocalAccountBanner';
import iconReport from '../../assets/quick-actions/finance-report.png';
import iconDebt from '../../assets/extras/extra-debt.png';
import iconFuel from '../../assets/extras/extra-fuel.png';
import iconHealth from '../../assets/extras/extra-health.png';
import {
  Sparkles,
  Wallet,
  ArrowDown,
  ArrowUp,
  ChevronRight,
  Calendar,
  Clock,
  MapPin,
  Plus,
  Layers,
  Award,
  PieChart
} from 'lucide-react';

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
    cycleIncome,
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
    fuelSettings,
    todayWaterIntake,
    waterIntakeTarget,
    todayVitality,
    addWaterIntake,
    todayDoseSchedule,
    syncStatus
  } = useApp();

  const [isAccumulativeModalOpen, setIsAccumulativeModalOpen] = useState(false);

  const currentSemesterNum = activeSemester || data.activeSemester || data.profile?.semester || 1;
  const currentCourses = useMemo(
    () => (data.courses || []).filter((c) => !c.semester || c.semester === currentSemesterNum),
    [data.courses, currentSemesterNum]
  );

  const totalSemesterSks = useMemo(
    () => currentCourses.reduce((sum, c) => sum + (Number(c.sks) || 0), 0),
    [currentCourses]
  );

  const indonesianDays = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const now = new Date();
  const todayDayName = indonesianDays[now.getDay()];
  const formattedTodayDate = now.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'short'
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

  const todayTransactions = useMemo(() => {
    const todayLocal = getLocalDateString();
    return (data.transactions || []).filter((tx) => {
      if (!tx.date) return false;
      const rel = getRelativeDateInfo(tx.date);
      return rel.isToday || tx.date === todayLocal || tx.date.startsWith(todayLocal);
    });
  }, [data.transactions]);

  const displayedTransactions = todayTransactions.slice(0, 6);

  const netDebt = (totalReceivable || 0) - (totalPayable || 0);
  const tankLevel = fuelSettings?.currentTankLevel ?? 50;
  const waterPct = Math.min(100, Math.round(((todayWaterIntake || 0) / (waterIntakeTarget || 2000)) * 100));
  const takenDoses = (todayDoseSchedule || []).filter((d) => d.status === 'taken').length;
  const totalDoses = (todayDoseSchedule || []).length;

  const formattedTotalBalance = isBalanceVisible
    ? totalBalance < 0
      ? `-Rp ${Math.abs(totalBalance).toLocaleString('id-ID')}`
      : `Rp ${totalBalance.toLocaleString('id-ID')}`
    : 'Rp ••••••••';

  const formattedTodayNet = isBalanceVisible
    ? todayNet >= 0
      ? `+Rp ${todayNet.toLocaleString('id-ID')}`
      : `-Rp ${Math.abs(todayNet).toLocaleString('id-ID')}`
    : 'Rp ••••••••';

  return (
    <div className="desktop-home-root animate-fade-in">
      <LocalAccountBanner />
      {/* ROW 1: 3-Column Financial KPI Hero Strip */}
      <section className="desktop-kpi-grid" aria-label="Ringkasan Keuangan Utama">
        {/* Card 1: Total Saldo Akumulatif (Royal Blue Signature Hero) */}
        <div className="desktop-kpi-card is-hero-primary">
          <div className="desktop-kpi-top">
            <span className="desktop-kpi-tag is-gold">
              <Sparkles size={13} />
              <span>Total Saldo Akumulatif</span>
            </span>
          </div>

          <button
            type="button"
            className="desktop-kpi-balance-btn"
            onClick={() => setIsAccumulativeModalOpen(true)}
            title="Lihat rincian saldo seluruh dompet"
          >
            <span className="desktop-kpi-amount">{formattedTotalBalance}</span>
            <ChevronRight size={20} className="desktop-kpi-arrow" />
          </button>

          <p className="desktop-kpi-sub">
            Gabungan dari <strong>{data.accounts.length} dompet aktif</strong> · Siklus {financialCycle.label}
          </p>

          <div className="desktop-kpi-footer-actions">
            <button
              type="button"
              className="desktop-kpi-mini-btn"
              onClick={() => setIsAccumulativeModalOpen(true)}
            >
              <Layers size={14} />
              <span>{data.accounts.length} Akun</span>
            </button>
            <button
              type="button"
              className="desktop-kpi-mini-btn is-accent"
              onClick={() => navigateTo('finance', 'accounts')}
            >
              <Wallet size={14} />
              <span>Kelola Dompet</span>
            </button>
          </div>
        </div>

        {/* Card 2: Arus Kas Hari Ini */}
        <div
          className="desktop-kpi-card is-surface"
          onClick={() => navigateTo('finance', 'history')}
          role="button"
          tabIndex={0}
          title="Buka Riwayat Transaksi Hari Ini"
        >
          <div className="desktop-kpi-top">
            <span className="desktop-kpi-tag is-cyan">
              <span className="desktop-live-dot cyan" />
              <span>Arus Kas Hari Ini</span>
            </span>
            <span className="desktop-kpi-count-pill">{todayTxCount} Transaksi</span>
          </div>

          <div className="desktop-kpi-amount-dark">{formattedTodayNet}</div>
          <p className="desktop-kpi-sub-dark">{formattedTodayDate}</p>

          <div className="desktop-kpi-split-pills">
            <div className="desktop-split-pill income">
              <span className="desktop-split-icon">
                <ArrowDown size={13} />
              </span>
              <div>
                <span className="desktop-split-label">Masuk</span>
                <strong className="desktop-split-val">{maskMoney(todayIncome, isBalanceVisible)}</strong>
              </div>
            </div>
            <div className="desktop-split-pill expense">
              <span className="desktop-split-icon">
                <ArrowUp size={13} />
              </span>
              <div>
                <span className="desktop-split-label">Keluar</span>
                <strong className="desktop-split-val">{maskMoney(todayExpenses, isBalanceVisible)}</strong>
              </div>
            </div>
          </div>
        </div>

        {/* Card 3: Sisa Budget Siklus */}
        <div
          className="desktop-kpi-card is-surface"
          onClick={() => navigateTo('finance', 'budget')}
          role="button"
          tabIndex={0}
          title="Buka Rincian Budget Siklus"
        >
          <div className="desktop-kpi-top">
            <span className="desktop-kpi-tag is-emerald">
              <PieChart size={13} />
              <span>Sisa Budget Siklus</span>
            </span>
            <span className={`desktop-kpi-pct-pill ${percentUsed > 85 ? 'danger' : percentUsed > 60 ? 'warning' : 'safe'}`}>
              {isBalanceVisible ? `${percentUsed || 0}%` : '••%'} terpakai
            </span>
          </div>

          <div className="desktop-kpi-amount-dark">
            {maskMoney(remainingBudget, isBalanceVisible)}
          </div>
          <p className="desktop-kpi-sub-dark">
            Alokasi aman: <strong>{maskMoney(dailyAllowance, isBalanceVisible)}/hari</strong> · {financialCycle.daysRemaining} hari sisa
          </p>

          <div className="desktop-kpi-progress-wrap">
            <div className="progress-bar-container" style={{ margin: '0 0 8px' }}>
              <div
                className={`progress-bar-fill ${percentUsed > 85 ? 'danger' : percentUsed > 60 ? 'warning' : 'success'}`}
                style={{ width: `${Math.min(100, percentUsed || 0)}%` }}
              />
            </div>
            <div className="desktop-kpi-progress-meta">
              <span>Terpakai {maskMoney(cycleExpenses, isBalanceVisible)}</span>
              <span>Plafon {maskMoney(totalBudget, isBalanceVisible)}</span>
            </div>
          </div>
        </div>
      </section>

      {/* ROW 2: Smart Daily Budget Mascot Banner */}
      <div className="desktop-mascot-strip">
        <SmartBudgetTipCard />
      </div>

      {/* ROW 3: Asymmetric 2-Column Bento Grid */}
      <div className="desktop-bento-grid">
        {/* LEFT COLUMN (Keuangan & Pintasan Utilitas) */}
        <div className="desktop-bento-col">
          {/* Transaksi Hari Ini */}
          <section className="desktop-panel">
            <div className="desktop-panel-header">
              <div className="desktop-panel-title-wrap">
                <h2 className="desktop-panel-title">Transaksi Hari Ini</h2>
                {todayTransactions.length > 0 && (
                  <span className="badge-date-pill today">{todayTransactions.length} item</span>
                )}
              </div>
              <div className="desktop-panel-header-actions">
                <button
                  type="button"
                  className="desktop-subtle-btn"
                  onClick={() => {
                    setQuickAddType('transaction');
                    setIsQuickAddOpen(true);
                  }}
                >
                  <Plus size={14} />
                  <span>Catat</span>
                </button>
                <button
                  type="button"
                  className="section-action-link"
                  onClick={() => navigateTo('finance', 'history')}
                >
                  Semua Riwayat <ChevronRight size={14} />
                </button>
              </div>
            </div>

            {displayedTransactions.length === 0 ? (
              <MascotEmptyState
                mascot="wallet"
                mascotSize={88}
                title="Belum ada transaksi hari ini"
                description="Catat pemasukan atau pengeluaranmu hari ini agar arus kas tetap akurat."
                actionText="Catat Transaksi"
                actionIcon={<Plus size={13} />}
                onAction={() => {
                  setQuickAddType('transaction');
                  setIsQuickAddOpen(true);
                }}
                style={{ background: '#F8FAFC', border: '1px dashed #CBD5E1', padding: '20px 16px', margin: 0 }}
              />
            ) : (
              <div className="desktop-ledger-list">
                {displayedTransactions.map((tx) => {
                  const isTransfer = tx.type === 'transfer';
                  const isIncome = tx.type === 'income' || tx.type === 'debt_in';
                  return (
                    <div
                      key={tx.id}
                      className="desktop-ledger-row"
                      onClick={() => navigateTo('finance', 'history')}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          navigateTo('finance', 'history');
                        }
                      }}
                      role="button"
                      tabIndex={0}
                    >
                      <div className="desktop-ledger-left">
                        <div className="category-icon-box has-3d-icon">
                          <CategoryIcon category={tx.category} type={tx.type} size={34} />
                        </div>
                        <div className="desktop-ledger-info">
                          <div className="desktop-ledger-title">
                            {tx.note || tx.merchant || tx.category}
                          </div>
                          <div className="desktop-ledger-meta">
                            <span>{tx.category}</span>
                            <span>•</span>
                            <span className="desktop-wallet-chip">
                              {isTransfer
                                ? `${getAccountDisplayName(data.accounts, tx.accountId, tx.accountName || 'Dompet')} → ${getAccountDisplayName(data.accounts, tx.toAccountId, tx.toAccountName || 'Dompet')}`
                                : getAccountDisplayName(data.accounts, tx.accountId, tx.accountName || 'Dompet')}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div
                        className={`desktop-ledger-amount ${
                          isTransfer ? 'transfer' : isIncome ? 'income' : 'expense'
                        }`}
                      >
                        {isTransfer ? '' : isIncome ? '+' : '-'}
                        {maskMoney(tx.amount, isBalanceVisible)}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Quick Utility Launchpad with Live Metrics */}
          <section className="desktop-panel">
            <div className="desktop-panel-header">
              <h2 className="desktop-panel-title">Pintasan Cepat & Utilitas</h2>
              <button
                type="button"
                className="section-action-link"
                onClick={() => navigateTo('extras', 'menu')}
              >
                Semua Modul <ChevronRight size={14} />
              </button>
            </div>

            <div className="desktop-utility-grid">
              <button
                type="button"
                className="desktop-utility-card"
                onClick={() => navigateTo('finance', 'report')}
              >
                <img src={iconReport} alt="Laporan Keuangan" className="desktop-utility-img" />
                <div className="desktop-utility-info">
                  <span className="desktop-utility-title">Laporan Keuangan</span>
                  <span className="desktop-utility-metric">
                    Masuk {maskMoney(cycleIncome, isBalanceVisible)}
                  </span>
                </div>
                <ChevronRight size={15} className="desktop-utility-chevron" />
              </button>

              <button
                type="button"
                className="desktop-utility-card"
                onClick={() => navigateTo('extras', 'debt')}
              >
                <img src={iconDebt} alt="Utang & Piutang" className="desktop-utility-img" />
                <div className="desktop-utility-info">
                  <span className="desktop-utility-title">Utang & Piutang</span>
                  <span className={`desktop-utility-metric ${netDebt >= 0 ? 'positive' : 'negative'}`}>
                    Net {netDebt >= 0 ? '+' : '-'}{maskMoney(Math.abs(netDebt), isBalanceVisible)}
                  </span>
                </div>
                <ChevronRight size={15} className="desktop-utility-chevron" />
              </button>

              <button
                type="button"
                className="desktop-utility-card"
                onClick={() => navigateTo('extras', 'fuel')}
              >
                <img src={iconFuel} alt="BBM & Kendaraan" className="desktop-utility-img" />
                <div className="desktop-utility-info">
                  <span className="desktop-utility-title">BBM & Kendaraan</span>
                  <span className="desktop-utility-metric">
                    Tangki ~{tankLevel}% · {fuelSettings?.motorName || 'Motor'}
                  </span>
                </div>
                <ChevronRight size={15} className="desktop-utility-chevron" />
              </button>

              <div
                className="desktop-utility-card"
                style={{ display: 'flex', alignItems: 'center', gap: 10, borderColor: '#BFEAE3', background: 'linear-gradient(135deg, #FFFFFF 0%, #F0FDFA 100%)', paddingRight: 10 }}
              >
                <button
                  type="button"
                  onClick={() => navigateTo('extras', 'health')}
                  style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1, minWidth: 0, border: 'none', background: 'transparent', padding: 0, textAlign: 'left', cursor: 'pointer', fontFamily: 'inherit' }}
                >
                  <img src={iconHealth} alt="SehatKu" className="desktop-utility-img" />
                  <div className="desktop-utility-info">
                    <span className="desktop-utility-title">
                      SehatKu <span style={{ fontSize: 10, fontWeight: 800, padding: '1px 6px', borderRadius: 999, background: '#CCFBF1', color: '#0F766E', marginLeft: 4 }}>Skor {todayVitality?.score ?? 0}</span>
                    </span>
                    <span className="desktop-utility-metric">
                      Air {waterPct}%{totalDoses > 0 ? ` · Obat ${takenDoses}/${totalDoses}` : ' · Standalone App'}
                    </span>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => addWaterIntake(250)}
                  title="Catat cepat +250 ml air minum"
                  aria-label="Catat cepat tambah 250 ml air minum"
                  style={{
                    border: '1px solid #BAE6FD',
                    background: '#E0F2FE',
                    color: '#0369A1',
                    borderRadius: 8,
                    padding: '5px 8px',
                    fontSize: 11,
                    fontWeight: 800,
                    cursor: 'pointer',
                    flexShrink: 0
                  }}
                >
                  +250ml
                </button>
              </div>
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN (Akademik & Fokus Hari Ini) */}
        <div className="desktop-bento-col">
          {/* Jadwal Kuliah Hari Ini */}
          <section className="desktop-panel">
            <div className="desktop-panel-header">
              <div>
                <h2 className="desktop-panel-title">
                  <Calendar size={17} style={{ color: '#1665D8' }} />
                  <span>Jadwal Kuliah Hari Ini</span>
                </h2>
                <span className="desktop-panel-subtitle">{formattedTodayDate}</span>
              </div>
              <button
                type="button"
                className="section-action-link"
                onClick={() => navigateTo('academic', 'schedule')}
              >
                Lihat Semua <ChevronRight size={14} />
              </button>
            </div>

            {todayClasses.length === 0 ? (
              <MascotEmptyState
                mascot="relax"
                mascotSize={84}
                title="Tidak ada jadwal kuliah hari ini"
                description={
                  todayDayName === 'Minggu'
                    ? 'Selamat berlibur! Siapkan energimu untuk perkuliahan besok.'
                    : 'Hari ini kosong. Waktunya belajar mandiri atau santai sejenak!'
                }
                actionText="Lihat Semua Jadwal"
                actionIcon={<Calendar size={13} />}
                onAction={() => navigateTo('academic', 'schedule')}
                style={{ background: '#F8FAFC', border: '1px dashed #CBD5E1', padding: '18px 14px', margin: 0 }}
              />
            ) : (
              <div className="desktop-stack-list">
                {todayClasses.map((crs) => {
                  const currentMinutes = now.getHours() * 60 + now.getMinutes();
                  const [startH, startM] = (crs.startTime || '00:00').split(':').map(Number);
                  const [endH, endM] = (crs.endTime || '00:00').split(':').map(Number);
                  const startMinutes = (startH || 0) * 60 + (startM || 0);
                  const endMinutes = (endH || 0) * 60 + (endM || 0);

                  let statusBadge;
                  if (currentMinutes >= startMinutes && currentMinutes <= endMinutes) {
                    statusBadge = { text: 'Sedang Berlangsung', bg: '#DCFCE7', color: '#166534', dot: true };
                  } else if (currentMinutes > endMinutes) {
                    statusBadge = { text: 'Selesai', bg: '#F1F5F9', color: '#64748B', dot: false };
                  } else {
                    statusBadge = { text: 'Akan Datang', bg: '#EFF6FF', color: '#1665D8', dot: false };
                  }

                  return (
                    <div
                      key={crs.id}
                      className="desktop-class-card"
                      style={{ borderLeftColor: crs.color || '#1665D8' }}
                      onClick={() => navigateTo('academic', 'schedule')}
                      role="button"
                      tabIndex={0}
                    >
                      <div className="desktop-class-main">
                        <span
                          className="desktop-status-badge"
                          style={{ background: statusBadge.bg, color: statusBadge.color }}
                        >
                          {statusBadge.dot && (
                            <span
                              className="desktop-status-dot"
                              style={{ background: statusBadge.color }}
                            />
                          )}
                          {statusBadge.text}
                        </span>
                        <div className="desktop-class-name">{crs.name}</div>
                        <div className="desktop-class-meta">
                          <span>
                            <Clock size={11} /> {crs.startTime} - {crs.endTime}
                          </span>
                          {crs.room && (
                            <span>
                              <MapPin size={11} /> {crs.room}
                            </span>
                          )}
                        </div>
                      </div>
                      <span className="desktop-sks-badge">{crs.sks} SKS</span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Tugas Kuliah Mendesak */}
          <section className="desktop-panel">
            <div className="desktop-panel-header">
              <h2 className="desktop-panel-title">
                <Clock size={17} style={{ color: pendingAssignments.length > 0 ? '#EF4444' : '#10B981' }} />
                <span>Tugas Kuliah</span>
              </h2>
              <button
                type="button"
                className="section-action-link"
                onClick={() => navigateTo('academic', 'assignments')}
              >
                Semua Tugas <ChevronRight size={14} />
              </button>
            </div>

            {pendingAssignments.length > 0 ? (
              <div className="desktop-stack-list">
                {pendingAssignments.map((asg) => (
                  <div
                    key={asg.id}
                    className="desktop-task-card"
                    onClick={() => navigateTo('academic', 'assignments')}
                    role="button"
                    tabIndex={0}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div className="desktop-task-title">{asg.title}</div>
                      <div className="desktop-task-meta">
                        {asg.courseName} · Deadline:{' '}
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
              <MascotEmptyState
                mascot="task"
                mascotSize={82}
                title="Tidak Ada Tugas Mendesak"
                description="Semua tugas beres atau belum ada deadline baru."
                actionText="Buka Semua Tugas"
                actionIcon={<ChevronRight size={13} />}
                onAction={() => navigateTo('academic', 'assignments')}
                style={{ background: '#F8FAFC', border: '1px dashed #CBD5E1', padding: '16px 12px', margin: 0 }}
              />
            )}
          </section>

          {/* Mini IPK & Academic Snapshot */}
          <button
            type="button"
            className="desktop-gpa-snapshot"
            onClick={() => navigateTo('grades')}
          >
            <div className="desktop-gpa-left">
              <div className="desktop-gpa-icon">
                <Award size={20} />
              </div>
              <div>
                <div className="desktop-gpa-label">Indeks Prestasi Kumulatif</div>
                <div className="desktop-gpa-sub">
                  Smt {currentSemesterNum} · {currentCourses.length} MK ({totalSemesterSks} SKS) · Total {totalCumulativeSks} SKS
                </div>
              </div>
            </div>
            <div className="desktop-gpa-right">
              <span className="desktop-gpa-score">
                {cumulativeGpa > 0 ? cumulativeGpa.toFixed(2) : '0.00'}
              </span>
              <span className="desktop-gpa-max">/ 4.00</span>
            </div>
          </button>
        </div>
      </div>

      {/* Shared Accumulative Balance Breakdown Modal */}
      <AccumulativeBalanceModal
        isOpen={isAccumulativeModalOpen}
        onClose={() => setIsAccumulativeModalOpen(false)}
      />
    </div>
  );
};
