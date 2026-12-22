import React, { useMemo, useState, useEffect } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  X,
  Plus
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getFinancialCycle } from '../../utils/dateCycle';
import { maskMoney, formatCompactRupiah } from '../../utils/formatters';
import {
  buildLifestyleReport,
  simulateSavingsImpact
} from '../../utils/lifestyleAnalytics';
import { MascotEmptyState } from '../common/MascotEmptyState';
import EditTransactionModal from '../finance/EditTransactionModal';

const INDONESIAN_MONTHS = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

const INDONESIAN_MONTHS_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'
];

const SIM_PRESETS = [20, 35, 50];

const formatShortDate = (dateStr) => {
  if (!dateStr) return '-';
  const clean = String(dateStr).split('T')[0];
  const parts = clean.split('-');
  if (parts.length !== 3) return dateStr;
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
};

export const LifestyleDashboard = ({ onBack }) => {
  const {
    data,
    activeSemester,
    fuelLogs = [],
    sleepLogs = [],
    moodLogs = [],
    isBalanceVisible,
    setIsBalanceVisible,
    setIsQuickAddOpen,
    setQuickAddType,
    setExtrasSubtab,
    navigateTo
  } = useApp();

  const [monthOffset, setMonthOffset] = useState(0);
  const [activeSection, setActiveSection] = useState('ringkasan'); // 'ringkasan' | 'kebiasaan' | 'simulasi'
  const [includeSemesterFees, setIncludeSemesterFees] = useState(false);
  const [reductionPct, setReductionPct] = useState(20); // Matches first preset chip
  const [drillDown, setDrillDown] = useState(null);
  const [editingTx, setEditingTx] = useState(null);

  useEffect(() => {
    if (!drillDown) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setDrillDown(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drillDown]);

  const startDayOfMonth = data.budget?.startDayOfMonth || 1;
  const currentSem = activeSemester || data.activeSemester || data.profile?.semester || 1;

  const targetDate = useMemo(() => {
    const d = new Date();
    d.setDate(15);
    d.setMonth(d.getMonth() - monthOffset);
    return d;
  }, [monthOffset]);

  const activeCycle = useMemo(
    () => getFinancialCycle(startDayOfMonth, targetDate),
    [startDayOfMonth, targetDate]
  );

  const monthTitle = `${INDONESIAN_MONTHS[targetDate.getMonth()]} ${targetDate.getFullYear()}`;
  const monthShort = `${INDONESIAN_MONTHS_SHORT[targetDate.getMonth()]} ${targetDate.getFullYear()}`;

  const report = useMemo(
    () =>
      buildLifestyleReport({
        transactions: data.transactions || [],
        budget: data.budget || null,
        bills: data.bills || [],
        savingsTargets: data.savingsTargets || [],
        courses: data.courses || [],
        activeSemester: currentSem,
        assignments: data.assignments || [],
        fuelLogs,
        sleepLogs,
        moodLogs,
        cycle: activeCycle,
        includeSemesterFees
      }),
    [
      data.transactions,
      data.budget,
      data.bills,
      data.savingsTargets,
      data.courses,
      currentSem,
      data.assignments,
      fuelLogs,
      sleepLogs,
      moodLogs,
      activeCycle,
      includeSemesterFees
    ]
  );

  const baseMonthlySaving = useMemo(() => {
    const cycleTx = (data.transactions || []).filter((t) => t && activeCycle.isDateInCycle(t.date));
    const income = cycleTx
      .filter((t) => t.type === 'income')
      .reduce((s, t) => s + (Number(t.amount) || 0), 0);
    const expense = cycleTx
      .filter((t) => t.type === 'expense')
      .reduce((s, t) => s + (Number(t.amount) || 0), 0);
    return income > expense ? income - expense : 0;
  }, [data.transactions, activeCycle]);

  const simBaseSpend = report.totals.lifestyle > 0
    ? report.totals.lifestyle
    : report.jajanBudget.limit > 0
      ? report.jajanBudget.limit
      : 0;

  const simulation = useMemo(
    () =>
      simulateSavingsImpact({
        monthlyLifestyleSpend: simBaseSpend,
        reductionPct,
        savingsTargets: data.savingsTargets || [],
        baseMonthlySaving
      }),
    [simBaseSpend, reductionPct, data.savingsTargets, baseMonthlySaving]
  );

  const latestActiveMonth = useMemo(() => {
    if (report.totals.txCount > 0) return null;
    const now = new Date();
    for (let i = 0; i <= 11; i++) {
      if (i === monthOffset) continue;
      const refD = new Date(now.getFullYear(), now.getMonth() - i, 15);
      const cycle = getFinancialCycle(startDayOfMonth, refD);
      const hasAny = (data.transactions || []).some(
        (t) => t && t.type === 'expense' && (Number(t.amount) || 0) > 0 && cycle.isDateInCycle(t.date)
      );
      if (hasAny) {
        return {
          offset: i,
          label: `${INDONESIAN_MONTHS[refD.getMonth()]} ${refD.getFullYear()}`
        };
      }
    }
    return null;
  }, [report.totals.txCount, monthOffset, startDayOfMonth, data.transactions]);

  const openDrillDown = (title, subtitle, transactions = []) => {
    if (!transactions || transactions.length === 0) return;
    const total = transactions.reduce((s, t) => s + (Number(t.amount) || 0), 0);
    setDrillDown({ title, subtitle, total, transactions });
  };

  const handleQuickAddExpense = () => {
    setQuickAddType('expense');
    setIsQuickAddOpen(true);
  };

  const maxDuel = Math.max(report.totals.lifestyle, report.totals.academic, 1);
  const lifestyleDuelWidth = report.totals.lifestyle > 0
    ? Math.max(4, Math.round((report.totals.lifestyle / maxDuel) * 100))
    : 0;
  const academicDuelWidth = report.totals.academic > 0
    ? Math.max(4, Math.round((report.totals.academic / maxDuel) * 100))
    : 0;

  const activeHabitsCount = report.habits.filter((h) => h.count > 0).length;

  return (
    <div className="ls-root animate-fade-in">
      {/* 1. Single-Row Header + Integrated Cycle Switcher */}
      <header className="ls-header">
        <div className="ls-header-left">
          <button
            type="button"
            className="ls-back-btn"
            onClick={onBack}
            aria-label="Kembali ke Menu Lainnya"
          >
            <ArrowLeft size={18} />
          </button>

          <div className="ls-header-text">
            <h1 className="ls-title">Statistik Gaya Hidup</h1>
            <span className="ls-header-meta">{activeCycle.label}</span>
          </div>
        </div>

        <div className="ls-header-controls">
          <nav className="ls-period-inline" aria-label="Pilih bulan siklus">
            <button
              type="button"
              className="ls-period-arrow"
              onClick={() => setMonthOffset((o) => Math.min(11, o + 1))}
              disabled={monthOffset >= 11}
              aria-label="Bulan sebelumnya"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="ls-period-label">{monthShort}</span>
            <button
              type="button"
              className="ls-period-arrow"
              onClick={() => setMonthOffset((o) => Math.max(0, o - 1))}
              disabled={monthOffset <= 0}
              aria-label="Bulan berikutnya"
            >
              <ChevronRight size={16} />
            </button>
          </nav>

          {monthOffset > 0 && (
            <button
              type="button"
              className="ls-today-btn"
              onClick={() => setMonthOffset(0)}
            >
              Bulan Ini
            </button>
          )}

          <button
            type="button"
            className="ls-eye-btn"
            onClick={() => setIsBalanceVisible((v) => !v)}
            aria-label={isBalanceVisible ? 'Sembunyikan nominal' : 'Tampilkan nominal'}
            title={isBalanceVisible ? 'Sembunyikan nominal' : 'Tampilkan nominal'}
          >
            {isBalanceVisible ? <Eye size={16} /> : <EyeOff size={16} />}
          </button>
        </div>
      </header>

      {/* 2. Unified Summary Card (Single Focal Point — Zero Nested Boxes) */}
      <section className={`ls-summary tone-${report.ratios.statusTone}`} aria-label="Ringkasan gaya hidup">
        <div className="ls-summary-top">
          <div className="ls-summary-status">
            <span className={`ls-dot tone-${report.ratios.statusTone}`} aria-hidden="true" />
            <div style={{ minWidth: 0 }}>
              <h2 className="ls-summary-headline">{report.ratios.headline}</h2>
              <p className="ls-summary-caption">
                {report.totals.txCount > 0
                  ? `${report.ratios.statusLabel} · ${maskMoney(report.totals.allExpense, isBalanceVisible)} dari ${report.totals.txCount} pengeluaran${
                      report.totals.excludedDebtOutCount > 0
                        ? ` · ${report.totals.excludedDebtOutCount} pinjaman dikecualikan`
                        : ''
                    }`
                  : activeCycle.label}
              </p>
            </div>
          </div>

          {report.totals.semesterFeeCount > 0 && (
            <button
              type="button"
              className={`ls-ukt-btn ${includeSemesterFees ? 'is-active' : ''}`}
              onClick={() => setIncludeSemesterFees((v) => !v)}
              title="UKT dipisahkan secara bawaan agar perbandingan bulanan tetap akurat"
            >
              {includeSemesterFees ? 'Pisahkan UKT' : 'Sertakan UKT'}
            </button>
          )}
        </div>

        <div
          className="ls-bar-track"
          role="img"
          aria-label={`Proporsi: Pokok ${report.ratios.essentialSharePct}%, Kuliah ${report.ratios.academicSharePct}%, Mobilitas ${report.ratios.mobilitySharePct}%, Gaya Hidup ${report.ratios.lifestyleSharePct}%`}
        >
          {report.totals.allExpense > 0 && (
            <>
              <div className="ls-bar-seg" style={{ width: `${report.ratios.essentialSharePct}%`, background: 'rgba(255, 255, 255, 0.45)' }} />
              <div className="ls-bar-seg" style={{ width: `${report.ratios.academicSharePct}%`, background: '#FFFFFF' }} />
              <div className="ls-bar-seg" style={{ width: `${report.ratios.mobilitySharePct}%`, background: '#6EE7B7' }} />
              <div className="ls-bar-seg" style={{ width: `${report.ratios.lifestyleSharePct}%`, background: '#FCD34D' }} />
            </>
          )}
        </div>

        <div className="ls-summary-divider" />

        <div className="ls-summary-metrics">
          <div className="ls-metric">
            <span className="ls-metric-label">Jajan & Gaya Hidup</span>
            <strong className="ls-metric-value">
              {maskMoney(report.totals.lifestyle, isBalanceVisible)}
            </strong>
            <span className="ls-metric-sub">
              {report.ratios.lifestyleSharePct}% total
            </span>
          </div>

          <div className="ls-metric">
            <span className="ls-metric-label">Kebutuhan Kuliah</span>
            <strong className="ls-metric-value">
              {maskMoney(report.totals.academic, isBalanceVisible)}
            </strong>
            <span className="ls-metric-sub">
              {report.ratios.academicSharePct}% total
            </span>
          </div>

          <div className="ls-metric">
            <span className="ls-metric-label">
              {report.jajanBudget.remaining < 0 ? 'Lewat Batas' : 'Sisa Ruang Jajan'}
            </span>
            <strong
              className={`ls-metric-value ${
                report.jajanBudget.limit > 0
                  ? report.jajanBudget.remaining < 0
                    ? 'is-danger'
                    : 'is-green'
                  : ''
              }`}
            >
              {report.jajanBudget.limit > 0
                ? maskMoney(Math.abs(report.jajanBudget.remaining), isBalanceVisible)
                : '—'}
            </strong>
            <span className="ls-metric-sub">
              {report.jajanBudget.source === 'budget_category'
                ? 'Plafon budget'
                : 'Batas 20%'}
            </span>
          </div>
        </div>
      </section>

      {/* Empty State */}
      {report.totals.txCount === 0 ? (
        <MascotEmptyState
          mascot="wallet"
          title="Belum ada pengeluaran"
          description="Catat makan, kopi, atau kebutuhan kuliah untuk mulai melihat ringkasan."
          actionText="Catat Pengeluaran"
          actionIcon={<Plus size={15} />}
          onAction={handleQuickAddExpense}
          secondaryText={latestActiveMonth ? `Lihat ${latestActiveMonth.label}` : undefined}
          onSecondary={latestActiveMonth ? () => setMonthOffset(latestActiveMonth.offset) : undefined}
        />
      ) : (
        <>
          {/* 3. Clean Underline Tabs */}
          <div className="ls-tabs" role="tablist" aria-label="Bagian statistik gaya hidup">
            <button
              type="button"
              role="tab"
              aria-selected={activeSection === 'ringkasan'}
              className={`ls-tab ${activeSection === 'ringkasan' ? 'is-active' : ''}`}
              onClick={() => setActiveSection('ringkasan')}
            >
              Ringkasan
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeSection === 'kebiasaan'}
              className={`ls-tab ${activeSection === 'kebiasaan' ? 'is-active' : ''}`}
              onClick={() => setActiveSection('kebiasaan')}
            >
              <span>Kebiasaan</span>
              {activeHabitsCount > 0 && (
                <span className="ls-tab-count">{activeHabitsCount}</span>
              )}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeSection === 'simulasi'}
              className={`ls-tab ${activeSection === 'simulasi' ? 'is-active' : ''}`}
              onClick={() => setActiveSection('simulasi')}
            >
              Simulasi
            </button>
          </div>

          {/* TAB 1: RINGKASAN — Clean 2-Column Balanced View */}
          {activeSection === 'ringkasan' && (
            <div className="ls-grid-2">
              {/* Left: Focused Comparison + 4-Bucket Breakdown */}
              <section className="ls-panel" aria-label="Perbandingan utama dan proporsi pengeluaran">
                <div className="ls-panel-head">
                  <div>
                    <h3 className="ls-panel-title">Gaya Hidup vs Kuliah</h3>
                    <p className="ls-panel-sub">Perbandingan belanja keinginan dan kebutuhan akademik.</p>
                  </div>

                  <span
                    className={`ls-ratio-tag ${
                      report.ratios.coffeeVsAcademicRatio !== null
                        ? report.ratios.coffeeVsAcademicRatio > 1.2
                          ? 'is-high'
                          : report.ratios.coffeeVsAcademicRatio <= 1
                            ? 'is-safe'
                            : ''
                        : ''
                    }`}
                  >
                    {report.ratios.coffeeVsAcademicRatio !== null
                      ? `${report.ratios.coffeeVsAcademicRatio}×`
                      : report.totals.academic === 0
                        ? 'Kuliah Rp 0'
                        : '0×'}
                  </span>
                </div>

                <div className="ls-compare-block">
                  <button
                    type="button"
                    className="ls-compare-row"
                    disabled={report.buckets.lifestyle.count === 0}
                    onClick={() =>
                      openDrillDown(
                        'Gaya Hidup & Jajan',
                        `${monthTitle} · ${report.buckets.lifestyle.count} transaksi`,
                        report.buckets.lifestyle.transactions
                      )
                    }
                  >
                    <div className="ls-compare-head">
                      <span className="ls-compare-name">
                        <span className="ls-row-dot" style={{ background: '#F59E0B' }} />
                        Gaya Hidup & Jajan
                      </span>
                      <span className="ls-compare-val">
                        {maskMoney(report.totals.lifestyle, isBalanceVisible)}
                      </span>
                    </div>
                    <div className="ls-compare-track">
                      <div
                        className="ls-compare-fill"
                        style={{ width: `${lifestyleDuelWidth}%`, background: '#F59E0B' }}
                      />
                    </div>
                    <div className="ls-compare-foot">
                      <span>{report.buckets.lifestyle.count} transaksi</span>
                      {report.buckets.lifestyle.count > 0 && <span>Rincian</span>}
                    </div>
                  </button>

                  <button
                    type="button"
                    className="ls-compare-row"
                    disabled={report.buckets.academic.count === 0}
                    onClick={() =>
                      openDrillDown(
                        'Kebutuhan Kuliah',
                        `${monthTitle} · ${report.buckets.academic.count} transaksi`,
                        report.buckets.academic.transactions
                      )
                    }
                  >
                    <div className="ls-compare-head">
                      <span className="ls-compare-name">
                        <span className="ls-row-dot" style={{ background: '#1665D8' }} />
                        Kebutuhan Kuliah
                      </span>
                      <span className="ls-compare-val">
                        {maskMoney(report.totals.academic, isBalanceVisible)}
                      </span>
                    </div>
                    <div className="ls-compare-track">
                      <div
                        className="ls-compare-fill"
                        style={{ width: `${academicDuelWidth}%`, background: '#1665D8' }}
                      />
                    </div>
                    <div className="ls-compare-foot">
                      <span>{report.buckets.academic.count} transaksi</span>
                      {report.buckets.academic.count > 0 && <span>Rincian</span>}
                    </div>
                  </button>
                </div>

                <div className="ls-note-line">
                  {report.totals.lifestyle > 0 ? (
                    <>
                      Setara <strong>{report.equivalences.mealCount}× makan harian</strong> atau{' '}
                      <strong>{report.equivalences.printCount}× print modul</strong>
                      {!report.equivalences.isMealFromUser && ' (estimasi)'}.
                    </>
                  ) : (
                    'Belum ada jajan atau hiburan yang tercatat di siklus ini.'
                  )}
                </div>

                {/* Hairline Breakdown of the remaining 2 buckets (no duplicate Lifestyle/Academic!) */}
                <div className="ls-list" style={{ borderTop: '1px solid #F1F5F9', paddingTop: 6 }}>
                  {['essential', 'mobility'].map((key) => {
                    const b = report.buckets[key];
                    const share = key === 'essential'
                      ? report.ratios.essentialSharePct
                      : report.ratios.mobilitySharePct;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        className="ls-row-btn"
                        disabled={b.count === 0}
                        onClick={() =>
                          openDrillDown(
                            b.label,
                            `${monthTitle} · ${b.count} transaksi`,
                            b.transactions
                          )
                        }
                      >
                        <span className="ls-row-dot" style={{ background: b.color }} />
                        <div className="ls-row-body">
                          <span className="ls-row-title">{b.label}</span>
                          <span className="ls-row-meta">{b.count} transaksi</span>
                        </div>
                        <div className="ls-row-right">
                          <div className="ls-row-amount-col">
                            <span className="ls-row-amount">
                              {maskMoney(b.amount, isBalanceVisible)}
                            </span>
                            <span className="ls-row-pct">{share}%</span>
                          </div>
                          <ChevronRight size={15} color="#CBD5E1" aria-hidden="true" />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Right: Schedule-Aware Daily Spending Pattern */}
              <section className="ls-panel" aria-label="Pola belanja berdasarkan jadwal">
                <div className="ls-panel-head">
                  <div>
                    <h3 className="ls-panel-title">
                      {report.schedulePattern.hasCourseSchedule
                        ? 'Hari Kuliah vs Hari Kosong'
                        : 'Hari Kerja vs Akhir Pekan'}
                    </h3>
                    <p className="ls-panel-sub">Rata-rata belanja per hari aktif.</p>
                  </div>
                  {report.schedulePattern.hasCourseSchedule && (
                    <span className="ls-ratio-tag">Sem. {currentSem}</span>
                  )}
                </div>

                <div className="ls-compare-block">
                  {report.schedulePattern.rows.map((row) => {
                    const widthPct = report.schedulePattern.maxAvg > 0
                      ? Math.round((row.avgPerDay / report.schedulePattern.maxAvg) * 100)
                      : 0;
                    const lifestylePct = row.avgPerDay > 0
                      ? Math.min(100, Math.round((row.avgLifestylePerDay / row.avgPerDay) * 100))
                      : 0;

                    return (
                      <div key={row.id} className="ls-compare-row" style={{ cursor: 'default' }}>
                        <div className="ls-compare-head">
                          <span className="ls-compare-name">{row.label}</span>
                          <span className="ls-compare-val">
                            {row.days > 0
                              ? `${formatCompactRupiah(row.avgPerDay, isBalanceVisible)}/hr`
                              : '—'}
                          </span>
                        </div>
                        <div className="ls-compare-track">
                          <div
                            className="ls-compare-fill"
                            style={{
                              width: `${widthPct}%`,
                              background: '#1665D8',
                              display: 'flex',
                              overflow: 'hidden'
                            }}
                          >
                            {lifestylePct > 0 && (
                              <div
                                className="ls-pattern-fill-inner"
                                style={{ width: `${lifestylePct}%` }}
                              />
                            )}
                          </div>
                        </div>
                        <div className="ls-compare-foot">
                          <span>{row.days > 0 ? `${row.days} hari` : '—'}</span>
                          {row.avgLifestylePerDay > 0 && (
                            <span>
                              Gaya hidup {formatCompactRupiah(row.avgLifestylePerDay, isBalanceVisible)}/hr
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="ls-legend-line">
                  <span className="ls-legend-item">
                    <span className="ls-row-dot" style={{ background: '#F59E0B', width: 8, height: 8 }} />
                    Gaya Hidup
                  </span>
                  <span className="ls-legend-item">
                    <span className="ls-row-dot" style={{ background: '#1665D8', width: 8, height: 8 }} />
                    Lainnya
                  </span>
                </div>

                {report.subscriptions.totalCount > 0 && (
                  <div className="ls-note-line" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                    <span>
                      <strong>{report.subscriptions.totalCount} langganan aktif</strong> ·{' '}
                      {formatCompactRupiah(report.subscriptions.totalMonthly, isBalanceVisible)}/bln
                      {' '}({report.subscriptions.paidCount}/{report.subscriptions.totalCount} lunas)
                    </span>
                    <button
                      type="button"
                      className="ls-text-btn"
                      onClick={() => navigateTo('finance', 'bills')}
                    >
                      Tagihan →
                    </button>
                  </div>
                )}
              </section>
            </div>
          )}

          {/* TAB 2: KEBIASAAN — Calm Ledger Lists */}
          {activeSection === 'kebiasaan' && (
            <div className="ls-grid-2">
              <section className="ls-panel" aria-label="Daftar jenis kebiasaan">
                <div className="ls-panel-head">
                  <div>
                    <h3 className="ls-panel-title">Kategori Kebiasaan</h3>
                    <p className="ls-panel-sub">Dikelompokkan dari kategori dan catatan transaksi.</p>
                  </div>
                </div>

                <div className="ls-list">
                  {report.habits.map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      className="ls-row-btn"
                      disabled={h.count === 0}
                      onClick={() =>
                        openDrillDown(
                          h.label,
                          `${monthTitle} · ${h.count}× transaksi`,
                          h.transactions
                        )
                      }
                    >
                      <span className="ls-row-dot" style={{ background: h.count > 0 ? h.color : '#CBD5E1' }} />
                      <div className="ls-row-body">
                        <span className="ls-row-title">{h.label}</span>
                        <span className="ls-row-meta">
                          {h.count > 0
                            ? `${h.count} transaksi · rata-rata ${formatCompactRupiah(h.avgTicket, isBalanceVisible)}`
                            : 'Belum tercatat'}
                        </span>
                      </div>
                      <div className="ls-row-right">
                        <span className="ls-row-amount">
                          {maskMoney(h.amount, isBalanceVisible)}
                        </span>
                        <ChevronRight size={15} color="#CBD5E1" aria-hidden="true" />
                      </div>
                    </button>
                  ))}
                </div>
              </section>

              <section className="ls-panel" aria-label="Merchant teratas">
                <div className="ls-panel-head">
                  <div>
                    <h3 className="ls-panel-title">Merchant Teratas</h3>
                    <p className="ls-panel-sub">Tempat yang paling sering dikunjungi.</p>
                  </div>
                </div>

                {report.topMerchants.length > 0 ? (
                  <div className="ls-list">
                    {report.topMerchants.map((m, idx) => (
                      <button
                        key={m.name}
                        type="button"
                        className="ls-row-btn"
                        onClick={() =>
                          openDrillDown(
                            m.name,
                            `${monthTitle} · ${m.count}× kunjungan`,
                            m.transactions
                          )
                        }
                      >
                        <span className={`ls-row-rank ${idx === 0 ? 'is-first' : ''}`}>
                          {idx + 1}
                        </span>
                        <div className="ls-row-body">
                          <span className="ls-row-title">{m.name}</span>
                          <span className="ls-row-meta">{m.count}× kunjungan</span>
                        </div>
                        <div className="ls-row-right">
                          <span className="ls-row-amount">
                            {maskMoney(m.amount, isBalanceVisible)}
                          </span>
                          <ChevronRight size={15} color="#CBD5E1" aria-hidden="true" />
                        </div>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="ls-empty-note">Belum ada merchant gaya hidup di siklus ini.</p>
                )}
              </section>
            </div>
          )}

          {/* TAB 3: SIMULASI — Clean Savings Impact & Cross-Module Context */}
          {activeSection === 'simulasi' && (
            <div className="ls-grid-2">
              <section className="ls-panel" aria-label="Simulator penghematan">
                <div className="ls-panel-head">
                  <div>
                    <h3 className="ls-panel-title">Simulasi Penghematan</h3>
                    {simBaseSpend > 0 && (
                      <p className="ls-panel-sub">
                        Dari belanja gaya hidup {formatCompactRupiah(simBaseSpend, isBalanceVisible)}/bulan.
                      </p>
                    )}
                  </div>
                </div>

                {simBaseSpend > 0 ? (
                  <>
                    <div className="ls-sim-figure-row">
                      <div className="ls-sim-figure">
                        <span className="ls-sim-label">Hemat / bulan</span>
                        <strong className="ls-sim-val">
                          {maskMoney(simulation.monthlySaved, isBalanceVisible)}
                        </strong>
                      </div>
                      <div className="ls-sim-figure">
                        <span className="ls-sim-label">Hemat / 6 bulan</span>
                        <strong className="ls-sim-val is-accent">
                          {maskMoney(simulation.semesterSaved, isBalanceVisible)}
                        </strong>
                      </div>
                    </div>

                    <div className="ls-preset-row">
                      {SIM_PRESETS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          className={`ls-preset-btn ${reductionPct === preset ? 'is-active' : ''}`}
                          onClick={() => setReductionPct(preset)}
                        >
                          -{preset}%
                        </button>
                      ))}
                    </div>

                    <div className="ls-slider-group">
                      <div className="ls-slider-head">
                        <span>Pengurangan</span>
                        <strong>{reductionPct}%</strong>
                      </div>
                      <input
                        type="range"
                        className="ls-slider"
                        min={5}
                        max={75}
                        step={5}
                        value={reductionPct}
                        aria-label="Persentase pengurangan gaya hidup"
                        onChange={(e) => setReductionPct(Number(e.target.value))}
                      />
                    </div>

                    {simulation.targetImpact ? (
                      <div className="ls-target-preview">
                        <div className="ls-target-head">
                          <span style={{ fontSize: 13, fontWeight: 700, color: '#0F172A' }}>
                            {simulation.targetImpact.title}
                          </span>
                          <button
                            type="button"
                            className="ls-text-btn"
                            onClick={() => navigateTo('finance', 'targets')}
                          >
                            Target →
                          </button>
                        </div>

                        <div className="ls-target-track">
                          <div
                            className="ls-target-now"
                            style={{ width: `${simulation.targetImpact.currentProgressPct}%` }}
                          />
                          <div
                            className="ls-target-add"
                            style={{ width: `${simulation.targetImpact.addedPctSemester}%` }}
                          />
                        </div>

                        <div className="ls-target-caption">
                          Saat ini {simulation.targetImpact.currentProgressPct}% · bisa tambah{' '}
                          <strong>+{simulation.targetImpact.addedPctSemester}%</strong> dalam 6 bulan
                          {simulation.targetImpact.monthsFaster
                            ? `, sekitar ${simulation.targetImpact.monthsFaster} bln lebih cepat.`
                            : '.'}
                        </div>
                      </div>
                    ) : (
                      <div className="ls-note-line" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                        <span>Belum ada target tabungan aktif.</span>
                        <button
                          type="button"
                          className="ls-text-btn"
                          onClick={() => navigateTo('finance', 'targets')}
                        >
                          Buat Target →
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  <p className="ls-empty-note">
                    Catat jajan atau atur plafon kategori untuk melihat simulasi.
                  </p>
                )}
              </section>

              {/* Right: Clean Cross-Module Context Ledger */}
              <section className="ls-panel" aria-label="Modul terkait">
                <div className="ls-panel-head">
                  <div>
                    <h3 className="ls-panel-title">Modul Terkait</h3>
                    <p className="ls-panel-sub">Data ringkas dari fitur pendukung lainnya.</p>
                  </div>
                </div>

                <div className="ls-list">
                  <button
                    type="button"
                    className="ls-row-btn"
                    onClick={() => setExtrasSubtab('fuel')}
                  >
                    <div className="ls-row-body">
                      <span className="ls-row-title">BBM & Mobilitas</span>
                      <span className="ls-row-meta">
                        {report.crossPulse.mobility.avgKmPerLiter
                          ? `Efisiensi ${report.crossPulse.mobility.avgKmPerLiter} km/L`
                          : 'Efisiensi belum tercatat'}
                      </span>
                    </div>
                    <div className="ls-row-right">
                      <span className="ls-row-amount">
                        {formatCompactRupiah(report.crossPulse.mobility.amount, isBalanceVisible)}
                      </span>
                      <ChevronRight size={15} color="#CBD5E1" aria-hidden="true" />
                    </div>
                  </button>

                  <button
                    type="button"
                    className="ls-row-btn"
                    onClick={() => navigateTo('finance', 'bills')}
                  >
                    <div className="ls-row-body">
                      <span className="ls-row-title">Tagihan Rutin</span>
                      <span className="ls-row-meta">
                        {report.crossPulse.bills.totalCount > 0
                          ? `${report.crossPulse.bills.paidCount} dari ${report.crossPulse.bills.totalCount} lunas`
                          : 'Belum ada tagihan'}
                      </span>
                    </div>
                    <ChevronRight size={15} color="#CBD5E1" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    className="ls-row-btn"
                    onClick={() => setExtrasSubtab('health')}
                  >
                    <div className="ls-row-body">
                      <span className="ls-row-title">SehatKu</span>
                      <span className="ls-row-meta">
                        {report.crossPulse.wellness.available
                          ? report.crossPulse.wellness.note
                          : 'Tersedia setelah 3 hari catatan tidur/mood'}
                      </span>
                    </div>
                    <ChevronRight size={15} color="#CBD5E1" aria-hidden="true" />
                  </button>
                </div>
              </section>
            </div>
          )}
        </>
      )}

      {/* Drill-down Modal */}
      {drillDown && (
        <div
          className="fn-dialog-overlay"
          onClick={() => setDrillDown(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="ls-drill-title"
        >
          <div
            className="fn-dialog-shell"
            style={{ maxWidth: 440 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="fn-modal-header">
              <div>
                <h3 id="ls-drill-title" className="fn-modal-title">
                  {drillDown.title}
                </h3>
                <p className="fn-modal-subtitle">
                  {drillDown.subtitle} · {maskMoney(drillDown.total, isBalanceVisible)}
                </p>
              </div>
              <button
                type="button"
                className="fn-modal-close"
                onClick={() => setDrillDown(null)}
                aria-label="Tutup rincian"
              >
                <X size={18} />
              </button>
            </div>

            <div className="fn-modal-body">
              <div className="ls-drill-list">
                {drillDown.transactions.map((tx) => (
                  <button
                    key={tx.id}
                    type="button"
                    className="ls-drill-row"
                    onClick={() => {
                      setDrillDown(null);
                      setEditingTx(tx);
                    }}
                  >
                    <div className="ls-drill-left">
                      <span className="ls-drill-title">
                        {tx.merchant || tx.category || 'Pengeluaran'}
                      </span>
                      {tx.note && <span className="ls-drill-meta">{tx.note}</span>}
                      {tx.classification?.matchReason && (
                        <span className="ls-drill-reason">{tx.classification.matchReason}</span>
                      )}
                    </div>
                    <div className="ls-drill-right">
                      <span className="ls-drill-amt">
                        {maskMoney(tx.amount, isBalanceVisible)}
                      </span>
                      <span className="ls-drill-date">{formatShortDate(tx.date)}</span>
                    </div>
                  </button>
                ))}
              </div>

              <p className="ls-empty-note" style={{ marginTop: 10 }}>
                Pilih transaksi untuk mengubah kategori atau catatan.
              </p>
            </div>

            <div className="fn-modal-footer">
              <button
                type="button"
                className="ex-preview-cta"
                onClick={() => setDrillDown(null)}
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Direct Edit Transaction Modal */}
      <EditTransactionModal
        transaction={editingTx}
        isOpen={Boolean(editingTx)}
        onClose={() => setEditingTx(null)}
      />
    </div>
  );
};

export default LifestyleDashboard;
