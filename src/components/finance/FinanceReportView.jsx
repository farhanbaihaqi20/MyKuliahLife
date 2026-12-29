import React, { useState, useMemo, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { getFinancialCycleForMonthOffset } from '../../utils/dateCycle';
import { maskMoney, formatCompactRupiah } from '../../utils/formatters';
import { getAccountBrandInfo } from '../../utils/accountBrand';
import { getAccountDisplayName } from '../../utils/financeLedger';
import { DonutChart } from '../charts/DonutChart';
import { CategoryIcon } from '../common/CategoryIcon';
import {
  ChevronLeft,
  ChevronRight,
  Calendar,
  TrendingUp,
  TrendingDown,
  Tag,
  CreditCard,
  Flame,
  X,
  FileText,
  BarChart3,
  ArrowRight
} from 'lucide-react';
import { FinancialStatementModal } from './FinancialStatementModal';

const INDONESIAN_MONTHS = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

const INDONESIAN_MONTHS_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'
];

// Chronological Senin -> Minggu for clear weekday vs weekend pattern chart
const DAYS_CHRONOLOGICAL = [
  { id: 1, name: 'Senin', short: 'Sen' },
  { id: 2, name: 'Selasa', short: 'Sel' },
  { id: 3, name: 'Rabu', short: 'Rab' },
  { id: 4, name: 'Kamis', short: 'Kam' },
  { id: 5, name: 'Jumat', short: 'Jum' },
  { id: 6, name: 'Sabtu', short: 'Sab' },
  { id: 0, name: 'Minggu', short: 'Min' }
];

const COLOR_PALETTE = [
  '#F97316', '#1665D8', '#10B981', '#EC4899',
  '#8B5CF6', '#EAB308', '#06B6D4', '#64748B',
  '#F43F5E', '#14B8A6', '#6366F1', '#D946EF'
];

export const FinanceReportView = ({ onEditTransaction }) => {
  const { data, isBalanceVisible, totalBalance } = useApp();

  // 0 = active/current month, 1 = 1 month ago, up to 11 = 11 months ago
  const [monthOffset, setMonthOffset] = useState(0);
  const [reportSubtab, setReportSubtab] = useState('kategori'); // 'kategori' | 'akun' | 'pola_hari'
  const [drillDownTarget, setDrillDownTarget] = useState(null);
  const [isStatementModalOpen, setIsStatementModalOpen] = useState(false);

  // Close Drill-Down dialog with Escape key
  useEffect(() => {
    if (!drillDownTarget) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setDrillDownTarget(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drillDownTarget]);

  const startDayOfMonth = data.budget?.startDayOfMonth || 1;

  const activeCycle = useMemo(
    () => getFinancialCycleForMonthOffset(startDayOfMonth, new Date(), monthOffset),
    [startDayOfMonth, monthOffset]
  );

  const monthDisplayTitle = useMemo(() => {
    const refIso = startDayOfMonth === 1 ? activeCycle.startDate : activeCycle.endDate;
    const [ry, rm] = refIso.split('-').map(Number);
    return `${INDONESIAN_MONTHS[rm - 1]} ${ry}`;
  }, [activeCycle, startDayOfMonth]);

  // Previous month cycle for MoM comparison
  const prevCycleInfo = useMemo(() => {
    const cycle = getFinancialCycleForMonthOffset(startDayOfMonth, new Date(), monthOffset + 1);
    const refIso = startDayOfMonth === 1 ? cycle.startDate : cycle.endDate;
    const [, rm] = refIso.split('-').map(Number);
    const expenses = (data.transactions || []).filter(
      (t) => t.type === 'expense' && cycle.isDateInCycle(t.date)
    );
    const total = expenses.reduce((s, t) => s + (Number(t.amount) || 0), 0);
    return {
      shortLabel: INDONESIAN_MONTHS_SHORT[rm - 1],
      total
    };
  }, [monthOffset, startDayOfMonth, data.transactions]);

  // Active cycle expenses & incomes (consistent with AppContext budget cycle totals)
  const monthExpenses = useMemo(() => {
    return (data.transactions || [])
      .filter((t) => t.type === 'expense' && activeCycle.isDateInCycle(t.date))
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [data.transactions, activeCycle]);

  const monthIncomes = useMemo(() => {
    return (data.transactions || []).filter(
      (t) => t.type === 'income' && activeCycle.isDateInCycle(t.date)
    );
  }, [data.transactions, activeCycle]);

  const totalMonthExpense = useMemo(
    () => monthExpenses.reduce((sum, t) => sum + (Number(t.amount) || 0), 0),
    [monthExpenses]
  );

  const totalMonthIncome = useMemo(
    () => monthIncomes.reduce((sum, t) => sum + (Number(t.amount) || 0), 0),
    [monthIncomes]
  );

  const monthNetFlow = totalMonthIncome - totalMonthExpense;
  const savingRate =
    totalMonthIncome > 0
      ? Math.round((monthNetFlow / totalMonthIncome) * 100)
      : null;

  // MoM delta calculation
  const momDelta = useMemo(() => {
    if (prevCycleInfo.total <= 0) return null;
    const diff = totalMonthExpense - prevCycleInfo.total;
    const pct = Math.round((Math.abs(diff) / prevCycleInfo.total) * 100);
    return {
      isHigher: diff > 0,
      isEqual: diff === 0,
      pct,
      prevShort: prevCycleInfo.shortLabel
    };
  }, [totalMonthExpense, prevCycleInfo]);

  // ----------------------------------------------------
  // 1. DATA KATEGORI
  // ----------------------------------------------------
  const categoryData = useMemo(() => {
    const map = {};
    monthExpenses.forEach((t) => {
      const cat = t.category || 'Lainnya';
      if (!map[cat]) {
        map[cat] = { label: cat, amount: 0, count: 0, transactions: [] };
      }
      map[cat].amount += Number(t.amount) || 0;
      map[cat].count += 1;
      map[cat].transactions.push(t);
    });

    const items = Object.values(map).sort((a, b) => b.amount - a.amount);

    return items.map((item, idx) => {
      const matchCat = (data.budget?.categories || []).find(
        (c) => c.name.toLowerCase() === item.label.toLowerCase()
      );
      return {
        ...item,
        color: matchCat?.color || COLOR_PALETTE[idx % COLOR_PALETTE.length],
        icon: matchCat?.icon || '🏷️',
        percentage: totalMonthExpense > 0 ? Math.round((item.amount / totalMonthExpense) * 100) : 0
      };
    });
  }, [monthExpenses, data.budget?.categories, totalMonthExpense]);

  // ----------------------------------------------------
  // 2. DATA AKUN / DOMPET (grouped strictly by accountId)
  // ----------------------------------------------------
  const accountData = useMemo(() => {
    const map = {};
    monthExpenses.forEach((t) => {
      const key = t.accountId ? `id:${t.accountId}` : `name:${t.accountName || 'Lainnya'}`;
      const label = getAccountDisplayName(data.accounts, t.accountId, t.accountName || 'Lainnya');
      if (!map[key]) {
        map[key] = { key, accountId: t.accountId || null, label, amount: 0, count: 0, transactions: [] };
      }
      map[key].amount += Number(t.amount) || 0;
      map[key].count += 1;
      map[key].transactions.push(t);
    });

    const items = Object.values(map).sort((a, b) => b.amount - a.amount);

    return items.map((item, idx) => {
      const matchAcc = item.accountId
        ? (data.accounts || []).find((a) => String(a.id) === String(item.accountId))
        : null;
      const brand = matchAcc ? getAccountBrandInfo(matchAcc) : null;
      const color = brand?.color || matchAcc?.color || COLOR_PALETTE[idx % COLOR_PALETTE.length];
      const monogram = (brand?.shortCode || item.label.slice(0, 3)).slice(0, 4).toUpperCase();
      return {
        ...item,
        color,
        monogram,
        icon: matchAcc?.icon || '💳',
        percentage: totalMonthExpense > 0 ? Math.round((item.amount / totalMonthExpense) * 100) : 0
      };
    });
  }, [monthExpenses, data.accounts, totalMonthExpense]);

  // ----------------------------------------------------
  // 3. DATA POLA HARI (Chronological + Ranked)
  // ----------------------------------------------------
  const { dayChronoData, dayRankedData, topDayInsight, maxDayAmount } = useMemo(() => {
    const map = {};
    DAYS_CHRONOLOGICAL.forEach((d) => {
      map[d.id] = {
        id: d.id,
        label: d.name,
        short: d.short,
        amount: 0,
        count: 0,
        transactions: []
      };
    });

    monthExpenses.forEach((t) => {
      if (!t.date) return;
      const parts = t.date.split('T')[0].split('-');
      if (parts.length < 3) return;
      const dateObj = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
      const dayOfWeek = dateObj.getDay();
      if (map[dayOfWeek]) {
        map[dayOfWeek].amount += Number(t.amount) || 0;
        map[dayOfWeek].count += 1;
        map[dayOfWeek].transactions.push(t);
      }
    });

    const chronoList = DAYS_CHRONOLOGICAL.map((d) => map[d.id]);
    const maxAmt = Math.max(...chronoList.map((d) => d.amount), 0);
    const ranked = [...chronoList]
      .sort((a, b) => b.amount - a.amount)
      .map((item, idx) => ({
        ...item,
        isHighest: maxAmt > 0 && item.amount === maxAmt,
        color:
          maxAmt > 0 && item.amount === maxAmt
            ? '#E11D48'
            : idx === 1
            ? '#F97316'
            : idx === 2
            ? '#1665D8'
            : '#94A3B8',
        percentage: totalMonthExpense > 0 ? Math.round((item.amount / totalMonthExpense) * 100) : 0
      }));

    const enrichedChrono = chronoList.map((item) => ({
      ...item,
      isHighest: maxAmt > 0 && item.amount === maxAmt,
      percentage: totalMonthExpense > 0 ? Math.round((item.amount / totalMonthExpense) * 100) : 0
    }));

    return {
      dayChronoData: enrichedChrono,
      dayRankedData: ranked,
      topDayInsight: ranked.find((d) => d.amount > 0) || null,
      maxDayAmount: maxAmt
    };
  }, [monthExpenses, totalMonthExpense]);

  // ----------------------------------------------------
  // 4. DATA TREN 6 BULAN TERAKHIR (Interactive Vertical Column Chart)
  // ----------------------------------------------------
  const comparisonData = useMemo(() => {
    const list = [];
    const now = new Date();

    for (let i = 5; i >= 0; i--) {
      const cycle = getFinancialCycleForMonthOffset(startDayOfMonth, now, i);
      const refIso = startDayOfMonth === 1 ? cycle.startDate : cycle.endDate;
      const [y, rm] = refIso.split('-').map(Number);
      const mIdx = rm - 1;
      const cycleTxs = (data.transactions || []).filter(
        (t) => t.type === 'expense' && cycle.isDateInCycle(t.date)
      );
      const amount = cycleTxs.reduce((s, t) => s + (Number(t.amount) || 0), 0);

      list.push({
        offset: i,
        shortMonth: INDONESIAN_MONTHS_SHORT[mIdx],
        monthName: `${INDONESIAN_MONTHS_SHORT[mIdx]} ${y}`,
        fullLabel: `${INDONESIAN_MONTHS[mIdx]} ${y}`,
        amount,
        txCount: cycleTxs.length,
        isCurrentSelected: i === monthOffset
      });
    }

    const maxSpend = Math.max(...list.map((l) => l.amount), 0);
    const withSpending = list.filter((l) => l.amount > 0);
    const avgSpend =
      withSpending.length > 0
        ? Math.round(withSpending.reduce((s, l) => s + l.amount, 0) / withSpending.length)
        : 0;
    const highestMonth = list.find((l) => maxSpend > 0 && l.amount === maxSpend) || null;
    const avgLineBottomPct = maxSpend > 0 && avgSpend > 0 ? Math.min(96, Math.round((avgSpend / maxSpend) * 100)) : 0;

    return {
      items: list.map((item) => ({
        ...item,
        isHighest: item.amount === maxSpend && maxSpend > 0
      })),
      maxSpend,
      avgSpend,
      highestMonth,
      avgLineBottomPct
    };
  }, [startDayOfMonth, data.transactions, monthOffset]);

  // Find latest month (within 12 months) that actually has expenses for smart empty-state recovery
  const latestActiveMonth = useMemo(() => {
    const now = new Date();
    for (let i = 0; i <= 11; i++) {
      if (i === monthOffset) continue;
      const cycle = getFinancialCycleForMonthOffset(startDayOfMonth, now, i);
      const hasAny = (data.transactions || []).some(
        (t) => t.type === 'expense' && cycle.isDateInCycle(t.date)
      );
      if (hasAny) {
        const refIso = startDayOfMonth === 1 ? cycle.startDate : cycle.endDate;
        const [ry, rm] = refIso.split('-').map(Number);
        return {
          offset: i,
          label: `${INDONESIAN_MONTHS[rm - 1]} ${ry}`
        };
      }
    }
    return null;
  }, [data.transactions, startDayOfMonth, monthOffset]);

  const handleOpenDrillDown = (type, item) => {
    if (!item || !item.transactions || item.transactions.length === 0) return;

    let title = item.label;
    let subtitle = `${monthDisplayTitle} · ${item.transactions.length} Transaksi`;
    let icon = item.icon || '🏷️';

    if (type === 'day') {
      title = `Hari ${item.label}`;
      subtitle = `Transaksi hari ${item.label} pada ${monthDisplayTitle}`;
      icon = '📅';
    }

    setDrillDownTarget({
      type,
      title,
      subtitle,
      icon,
      monogram: item.monogram || null,
      color: item.color || '#1665D8',
      amount: item.amount,
      count: item.transactions.length,
      transactions: item.transactions
    });
  };

  const formatMiniBarAmount = (val) => {
    if (!isBalanceVisible) return '•••';
    const num = Number(val) || 0;
    if (num <= 0) return '-';
    return formatCompactRupiah(num, true).replace(/^Rp\s*/i, '');
  };

  // Signed Net Flow formatting (-Rp 40.000, not Rp -40.000)
  const formattedNetFlow = !isBalanceVisible
    ? 'Rp ••••••'
    : monthNetFlow > 0
    ? `+${maskMoney(monthNetFlow, true)}`
    : monthNetFlow < 0
    ? `-${maskMoney(Math.abs(monthNetFlow), true)}`
    : 'Rp 0';

  return (
    <div className="fn-report-root">
      {/* Mobile-Only Compact Title + Export Row (Hidden on Desktop — no 3x stacked header!) */}
      <div className="section-header-row fn-mobile-only-header" style={{ alignItems: 'center', marginBottom: 0 }}>
        <div>
          <h3 className="section-title">Laporan &amp; Analitik</h3>
          <span style={{ fontSize: '11.5px', color: '#64748B', fontWeight: 600 }}>
            Ringkasan arus kas &amp; pola belanja
          </span>
        </div>

        <button
          type="button"
          className="finance-export-pill"
          onClick={() => setIsStatementModalOpen(true)}
          title="Export Rekening Koran (PDF / Excel)"
        >
          <FileText size={13} className="export-pill-icon" />
          <span className="export-pill-text-short">Export</span>
        </button>
      </div>

      {/* 1. COMPACT INTEGRATED PERIOD SWITCHER BAR */}
      <div className="fn-report-period-bar">
        <div className="fn-period-nav-group">
          <button
            type="button"
            className="fn-period-nav-btn"
            onClick={() => setMonthOffset((prev) => Math.min(11, prev + 1))}
            disabled={monthOffset >= 11}
            aria-label="Bulan sebelumnya"
            title="Bulan sebelumnya"
          >
            <ChevronLeft size={17} />
          </button>

          <div className="fn-period-center">
            <div className="fn-period-title-row">
              <Calendar size={13} style={{ color: '#1665D8', flexShrink: 0 }} />
              <span className="fn-period-month-title">{monthDisplayTitle}</span>
              {monthOffset === 0 && <span className="fn-period-active-pill">Aktif</span>}
            </div>
            <div className="fn-period-range-sub">{activeCycle.label}</div>
          </div>

          <button
            type="button"
            className="fn-period-nav-btn"
            onClick={() => setMonthOffset((prev) => Math.max(0, prev - 1))}
            disabled={monthOffset <= 0}
            aria-label="Bulan berikutnya"
            title="Bulan berikutnya"
          >
            <ChevronRight size={17} />
          </button>
        </div>

        {monthOffset > 0 && (
          <button
            type="button"
            className="fn-period-jump-today"
            onClick={() => setMonthOffset(0)}
          >
            Bulan Ini
          </button>
        )}
      </div>

      {/* 2. ROW 1 — 3-CARD EXECUTIVE FINANCIAL PULSE (Answers Surplus/Defisit & MoM in 1s!) */}
      <section className="fn-report-kpi-grid" aria-label="Ringkasan Keuangan Periode">
        {/* Card 1: Total Pengeluaran (Obsidian Hero) */}
        <div className="fn-report-kpi is-hero">
          <div className="fn-report-kpi-top">
            <span className="fn-report-kpi-label">Total Pengeluaran</span>
            {momDelta ? (
              <span
                className={`fn-report-delta-pill ${
                  momDelta.isEqual ? 'neutral' : momDelta.isHigher ? 'warn' : 'good'
                }`}
              >
                {momDelta.isHigher ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
                <span>
                  {momDelta.isEqual
                    ? `Sama vs ${momDelta.prevShort}`
                    : `${momDelta.isHigher ? '+' : '-'}${momDelta.pct}% vs ${momDelta.prevShort}`}
                </span>
              </span>
            ) : (
              <span className="fn-report-delta-pill neutral">{monthExpenses.length} tx</span>
            )}
          </div>

          <div className="fn-report-kpi-val">
            {maskMoney(totalMonthExpense, isBalanceVisible)}
          </div>

          <div className="fn-report-kpi-sub">
            {monthExpenses.length > 0
              ? `${monthExpenses.length} transaksi keluar · Rata-rata ${maskMoney(
                  Math.round(totalMonthExpense / monthExpenses.length),
                  isBalanceVisible
                )}/tx`
              : 'Belum ada pengeluaran di periode ini'}
          </div>
        </div>

        {/* Card 2: Total Pemasukan */}
        <div className="fn-report-kpi">
          <div className="fn-report-kpi-top">
            <span className="fn-report-kpi-label">Pemasukan</span>
            <span className="fn-count-tag">{monthIncomes.length} tx</span>
          </div>
          <div className="fn-report-kpi-val income">
            +{maskMoney(totalMonthIncome, isBalanceVisible)}
          </div>
          <div className="fn-report-kpi-sub">
            {monthIncomes.length > 0 ? 'Dana masuk siklus aktif' : 'Belum ada pemasukan'}
          </div>
        </div>

        {/* Card 3: Arus Bersih & Saving Rate */}
        <div className="fn-report-kpi">
          <div className="fn-report-kpi-top">
            <span className="fn-report-kpi-label">Arus Bersih</span>
            {savingRate !== null && (
              <span
                className={`fn-report-delta-pill ${
                  savingRate >= 0 ? 'light-good' : 'light-warn'
                }`}
              >
                {savingRate >= 0 ? `Hemat ${savingRate}%` : 'Defisit'}
              </span>
            )}
          </div>
          <div
            className={`fn-report-kpi-val ${
              monthNetFlow > 0 ? 'income' : monthNetFlow < 0 ? 'expense' : ''
            }`}
          >
            {formattedNetFlow}
          </div>
          <div className="fn-report-kpi-sub">
            {monthNetFlow > 0
              ? 'Surplus periode ini'
              : monthNetFlow < 0
              ? 'Pengeluaran melebihi masuk'
              : 'Arus kas seimbang'}
          </div>
        </div>
      </section>

      {/* 3. ROW 2 — INTERACTIVE 6-MONTH VERTICAL COLUMN TREND CHART */}
      <section className="fn-trend-card" aria-label="Tren Pengeluaran 6 Bulan Terakhir">
        <div className="fn-trend-head">
          <div>
            <h4 className="fn-trend-title">Tren Pengeluaran 6 Bulan</h4>
            <p className="fn-trend-sub">Klik batang bulan untuk langsung berpindah periode laporan</p>
          </div>

          <div className="fn-trend-meta-pills">
            <div className="fn-trend-meta-pill">
              <span>Rata-rata</span>
              <strong>{maskMoney(comparisonData.avgSpend, isBalanceVisible)}</strong>
            </div>
            {comparisonData.highestMonth && (
              <div className="fn-trend-meta-pill peak">
                <span>Tertinggi</span>
                <strong>{comparisonData.highestMonth.shortMonth}</strong>
              </div>
            )}
          </div>
        </div>

        <div className="fn-trend-stage">
          {/* Clean average reference dashed line (Average value already shown in header pill) */}
          {comparisonData.avgLineBottomPct > 0 && (
            <div
              className="fn-trend-avg-line"
              style={{
                bottom: `calc(26px + (var(--fn-track-h, 92px) * ${comparisonData.avgLineBottomPct / 100}))`
              }}
              aria-hidden="true"
            />
          )}

          <div className="fn-trend-columns">
            {comparisonData.items.map((item) => {
              const heightPct =
                comparisonData.maxSpend > 0
                  ? Math.max(item.amount > 0 ? 10 : 5, Math.round((item.amount / comparisonData.maxSpend) * 100))
                  : 5;
              const isSelected = item.offset === monthOffset;

              return (
                <button
                  key={item.monthName}
                  type="button"
                  className={`fn-trend-col-btn ${isSelected ? 'selected' : ''} ${
                    item.isHighest ? 'highest' : ''
                  }`}
                  onClick={() => setMonthOffset(item.offset)}
                  title={`${item.fullLabel}: ${maskMoney(item.amount, isBalanceVisible)} (${item.txCount} tx)`}
                >
                  <span className="fn-trend-val-top">
                    {formatMiniBarAmount(item.amount)}
                  </span>
                  <div className="fn-trend-bar-track">
                    <div
                      className="fn-trend-bar-fill"
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span className="fn-trend-col-label">{item.shortMonth}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. ROW 3 — BREAKDOWN WORKSPACE (KATEGORI | DOMPET | POLA HARI) */}
      <section aria-label="Rincian Pengeluaran">
        <div className="fn-report-tabs" role="tablist" aria-label="Jenis Rincian Pengeluaran">
          <button
            type="button"
            role="tab"
            aria-selected={reportSubtab === 'kategori'}
            className={`fn-report-tab-btn ${reportSubtab === 'kategori' ? 'active' : ''}`}
            onClick={() => setReportSubtab('kategori')}
          >
            <Tag size={14} />
            <span>Kategori</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={reportSubtab === 'akun'}
            className={`fn-report-tab-btn ${reportSubtab === 'akun' ? 'active' : ''}`}
            onClick={() => setReportSubtab('akun')}
          >
            <CreditCard size={14} />
            <span>Dompet</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={reportSubtab === 'pola_hari'}
            className={`fn-report-tab-btn ${reportSubtab === 'pola_hari' ? 'active' : ''}`}
            onClick={() => setReportSubtab('pola_hari')}
          >
            <Flame size={14} />
            <span>Pola Hari</span>
          </button>
        </div>

        {/* Smart Empty State with 1-Click Jump to Active Month */}
        {totalMonthExpense <= 0 ? (
          <div className="fn-report-empty">
            <div className="fn-report-empty-icon">
              <BarChart3 size={22} />
            </div>
            <h4 style={{ fontSize: '15.5px', fontWeight: 800, color: '#0F172A', margin: 0 }}>
              Belum ada pengeluaran di {monthDisplayTitle}
            </h4>
            <p style={{ fontSize: '12.5px', color: '#64748B', maxWidth: '380px', margin: 0, lineHeight: 1.5 }}>
              Tidak ada transaksi pengeluaran tercatat pada rentang <strong>{activeCycle.label}</strong>.
              Klik batang bulan pada grafik di atas atau lompat ke bulan terakhir yang aktif.
            </p>
            {latestActiveMonth && (
              <button
                type="button"
                className="fn-primary-btn"
                style={{ marginTop: '10px' }}
                onClick={() => setMonthOffset(latestActiveMonth.offset)}
              >
                <span>Lihat Laporan {latestActiveMonth.label}</span>
                <ArrowRight size={14} />
              </button>
            )}
          </div>
        ) : (
          <>
            {/* TAB 1: KATEGORI */}
            {reportSubtab === 'kategori' && (
              <div className="fn-report-split">
                <div className="fn-breakdown-panel">
                  <div className="fn-section-head">
                    <h4 className="fn-trend-title">Distribusi Kategori</h4>
                    <span className="fn-count-tag">{categoryData.length} kategori</span>
                  </div>
                  <DonutChart
                    items={categoryData}
                    totalAmount={totalMonthExpense}
                    centerLabel="Total Keluar"
                    isBalanceVisible={isBalanceVisible}
                    showLegend={false}
                    onSliceClick={(item) => handleOpenDrillDown('category', item)}
                  />
                </div>

                <div className="fn-breakdown-panel">
                  <div className="fn-section-head">
                    <h4 className="fn-trend-title">Rincian Kategori</h4>
                    <span style={{ fontSize: '11.5px', color: '#64748B', fontWeight: 600 }}>
                      Klik untuk mutasi
                    </span>
                  </div>

                  <div className="fn-breakdown-list">
                    {categoryData.map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        className="fn-breakdown-row"
                        onClick={() => handleOpenDrillDown('category', item)}
                      >
                        <div className="fn-breakdown-row-top">
                          <div className="fn-breakdown-left">
                            <div
                              className="has-3d-icon"
                              style={{
                                width: '36px',
                                height: '36px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0
                              }}
                            >
                              <CategoryIcon category={item.label} icon={item.icon} size={34} />
                            </div>
                            <div style={{ minWidth: 0 }}>
                              <div className="fn-breakdown-name">{item.label}</div>
                              <div className="fn-breakdown-meta">{item.count} transaksi</div>
                            </div>
                          </div>

                          <div className="fn-breakdown-right">
                            <div>
                              <div className="fn-breakdown-amount">
                                {maskMoney(item.amount, isBalanceVisible)}
                              </div>
                              <div className="fn-breakdown-pct">{item.percentage}%</div>
                            </div>
                            <ChevronRight size={15} style={{ color: '#94A3B8' }} />
                          </div>
                        </div>

                        <div className="fn-breakdown-bar-track">
                          <div
                            className="fn-breakdown-bar-fill"
                            style={{
                              width: `${Math.max(item.percentage, 3)}%`,
                              backgroundColor: item.color
                            }}
                          />
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: DOMPET */}
            {reportSubtab === 'akun' && (
              <div className="fn-report-split">
                <div className="fn-breakdown-panel">
                  <div className="fn-section-head">
                    <h4 className="fn-trend-title">Distribusi per Dompet</h4>
                    <span className="fn-count-tag">{accountData.length} dompet</span>
                  </div>
                  <DonutChart
                    items={accountData}
                    totalAmount={totalMonthExpense}
                    centerLabel="Total Dompet"
                    isBalanceVisible={isBalanceVisible}
                    showLegend={false}
                    onSliceClick={(item) => handleOpenDrillDown('account', item)}
                  />
                </div>

                <div className="fn-breakdown-panel">
                  <div className="fn-section-head">
                    <h4 className="fn-trend-title">Rincian Dompet</h4>
                    <span style={{ fontSize: '11.5px', color: '#64748B', fontWeight: 600 }}>
                      Klik untuk mutasi
                    </span>
                  </div>

                  <div className="fn-breakdown-list">
                    {accountData.map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        className="fn-breakdown-row"
                        onClick={() => handleOpenDrillDown('account', item)}
                      >
                        <div className="fn-breakdown-row-top">
                          <div className="fn-breakdown-left">
                            <div
                              className="fn-wallet-monogram"
                              style={{
                                background: item.color,
                                width: '36px',
                                height: '36px',
                                fontSize: '10.5px'
                              }}
                            >
                              {item.monogram}
                            </div>
                            <div style={{ minWidth: 0 }}>
                              <div className="fn-breakdown-name">{item.label}</div>
                              <div className="fn-breakdown-meta">{item.count} transaksi</div>
                            </div>
                          </div>

                          <div className="fn-breakdown-right">
                            <div>
                              <div className="fn-breakdown-amount">
                                {maskMoney(item.amount, isBalanceVisible)}
                              </div>
                              <div className="fn-breakdown-pct">{item.percentage}%</div>
                            </div>
                            <ChevronRight size={15} style={{ color: '#94A3B8' }} />
                          </div>
                        </div>

                        <div className="fn-breakdown-bar-track">
                          <div
                            className="fn-breakdown-bar-fill"
                            style={{
                              width: `${Math.max(item.percentage, 3)}%`,
                              backgroundColor: item.color
                            }}
                          />
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: POLA HARI (7-Day Column Chart + Ranked List) */}
            {reportSubtab === 'pola_hari' && (
              <div className="fn-report-split">
                {/* Left: 7-Day Vertical Column Chart (Senin -> Minggu) */}
                <div className="fn-breakdown-panel">
                  <div className="fn-section-head">
                    <div>
                      <h4 className="fn-trend-title">Pola Belanja Mingguan</h4>
                      <p className="fn-trend-sub">Senin hingga Minggu · Klik batang untuk detail</p>
                    </div>
                  </div>

                  <div className="fn-trend-columns days-7">
                    {dayChronoData.map((day) => {
                      const heightPct =
                        maxDayAmount > 0
                          ? Math.max(day.amount > 0 ? 10 : 5, Math.round((day.amount / maxDayAmount) * 100))
                          : 5;
                      return (
                        <button
                          key={day.id}
                          type="button"
                          className={`fn-trend-col-btn ${day.isHighest ? 'highest' : ''}`}
                          onClick={() => day.count > 0 && handleOpenDrillDown('day', day)}
                          disabled={day.count === 0}
                          style={{ cursor: day.count > 0 ? 'pointer' : 'default' }}
                          title={`${day.label}: ${maskMoney(day.amount, isBalanceVisible)} (${day.count} tx)`}
                        >
                          <span className="fn-trend-val-top">
                            {formatMiniBarAmount(day.amount)}
                          </span>
                          <div className="fn-trend-bar-track">
                            <div
                              className="fn-trend-bar-fill"
                              style={{ height: `${heightPct}%` }}
                            />
                          </div>
                          <span className="fn-trend-col-label">{day.short}</span>
                        </button>
                      );
                    })}
                  </div>

                  {topDayInsight && (
                    <div className="fn-day-insight-strip">
                      <div className="fn-day-insight-icon">
                        <Flame size={18} />
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: '13px', fontWeight: 800, color: '#881337' }}>
                          Hari paling aktif: {topDayInsight.label}
                        </div>
                        <div style={{ fontSize: '11.5px', color: '#9F1239', marginTop: '1px' }}>
                          Total <strong>{maskMoney(topDayInsight.amount, isBalanceVisible)}</strong> ({topDayInsight.percentage}% pengeluaran)
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Right: Ranked Days List */}
                <div className="fn-breakdown-panel">
                  <div className="fn-section-head">
                    <h4 className="fn-trend-title">Ranking Hari</h4>
                    <span className="fn-count-tag">Terbesar ke terkecil</span>
                  </div>

                  <div className="fn-breakdown-list">
                    {dayRankedData
                      .filter((d) => d.amount > 0)
                      .map((day, idx) => (
                        <button
                          key={day.id}
                          type="button"
                          className="fn-breakdown-row"
                          onClick={() => handleOpenDrillDown('day', day)}
                        >
                          <div className="fn-breakdown-row-top">
                            <div className="fn-breakdown-left">
                              <span
                                style={{
                                  width: '28px',
                                  height: '28px',
                                  borderRadius: '9px',
                                  background: day.isHighest ? '#FFF1F2' : '#F1F5F9',
                                  color: day.isHighest ? '#E11D48' : '#475569',
                                  fontSize: '12px',
                                  fontWeight: 800,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  flexShrink: 0
                                }}
                              >
                                {idx + 1}
                              </span>
                              <div style={{ minWidth: 0 }}>
                                <div className="fn-breakdown-name">
                                  {day.label}
                                  {day.isHighest && (
                                    <span
                                      style={{
                                        marginLeft: '6px',
                                        fontSize: '10px',
                                        fontWeight: 800,
                                        padding: '2px 6px',
                                        borderRadius: '6px',
                                        background: '#FFF1F2',
                                        color: '#E11D48'
                                      }}
                                    >
                                      Tertinggi
                                    </span>
                                  )}
                                </div>
                                <div className="fn-breakdown-meta">{day.count} transaksi</div>
                              </div>
                            </div>

                            <div className="fn-breakdown-right">
                              <div>
                                <div className="fn-breakdown-amount">
                                  {maskMoney(day.amount, isBalanceVisible)}
                                </div>
                                <div className="fn-breakdown-pct">{day.percentage}%</div>
                              </div>
                              <ChevronRight size={15} style={{ color: '#94A3B8' }} />
                            </div>
                          </div>

                          <div className="fn-breakdown-bar-track">
                            <div
                              className="fn-breakdown-bar-fill"
                              style={{
                                width: `${Math.max(day.percentage, 3)}%`,
                                backgroundColor: day.color
                              }}
                            />
                          </div>
                        </button>
                      ))}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </section>

      {/* 5. PRECISION DRILL-DOWN DIALOG (Unified with Finance Dialog System + Esc) */}
      {drillDownTarget && (
        <div
          className="fn-dialog-overlay"
          onClick={() => setDrillDownTarget(null)}
        >
          <div
            className="fn-dialog-shell"
            role="dialog"
            aria-modal="true"
            aria-label={`Rincian ${drillDownTarget.title}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="fn-modal-header">
              <div className="fn-modal-header-left">
                {drillDownTarget.type === 'account' && drillDownTarget.monogram ? (
                  <div
                    className="fn-wallet-monogram"
                    style={{
                      background: drillDownTarget.color,
                      width: '38px',
                      height: '38px'
                    }}
                  >
                    {drillDownTarget.monogram}
                  </div>
                ) : drillDownTarget.type === 'day' ? (
                  <div className="fn-modal-icon-badge">
                    <Calendar size={18} />
                  </div>
                ) : (
                  <div
                    className="has-3d-icon"
                    style={{
                      width: '38px',
                      height: '38px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}
                  >
                    <CategoryIcon
                      category={drillDownTarget.title}
                      icon={drillDownTarget.icon}
                      size={36}
                    />
                  </div>
                )}

                <div style={{ minWidth: 0 }}>
                  <h3 className="fn-modal-title">{drillDownTarget.title}</h3>
                  <p className="fn-modal-subtitle">{drillDownTarget.subtitle}</p>
                </div>
              </div>

              <button
                type="button"
                className="fn-modal-close"
                onClick={() => setDrillDownTarget(null)}
                aria-label="Tutup Rincian"
                title="Tutup (Esc)"
              >
                <X size={17} />
              </button>
            </div>

            <div className="fn-modal-body">
              {/* Clean 2-Column Summary Strip */}
              <div className="fn-history-summary-strip">
                <div className="fn-hsum-item">
                  <span className="fn-hsum-label">Total Pengeluaran</span>
                  <span className="fn-hsum-val expense">
                    -{maskMoney(drillDownTarget.amount, isBalanceVisible)}
                  </span>
                </div>
                <div className="fn-hsum-divider" aria-hidden="true" />
                <div className="fn-hsum-item">
                  <span className="fn-hsum-label">Rata-rata / Tx</span>
                  <span className="fn-hsum-val">
                    {drillDownTarget.count > 0
                      ? maskMoney(
                          Math.round(drillDownTarget.amount / drillDownTarget.count),
                          isBalanceVisible
                        )
                      : 'Rp 0'}
                  </span>
                </div>
              </div>

              {/* Transaction List */}
              <div className="fn-breakdown-list">
                {drillDownTarget.transactions.map((tx, idx) => {
                  let dateDisplay = tx.date;
                  try {
                    const parts = (tx.date || '').split('T')[0].split('-');
                    if (parts.length === 3) {
                      const mName = INDONESIAN_MONTHS_SHORT[Number(parts[1]) - 1] || parts[1];
                      dateDisplay = `${parts[2]} ${mName} ${parts[0]}`;
                    }
                  } catch {
                    dateDisplay = tx.date;
                  }

                  return (
                    <button
                      key={tx.id || idx}
                      type="button"
                      className="fn-breakdown-row"
                      style={{ padding: '11px 13px' }}
                      onClick={() => {
                        if (onEditTransaction) {
                          setDrillDownTarget(null);
                          onEditTransaction(tx);
                        }
                      }}
                    >
                      <div className="fn-breakdown-row-top">
                        <div className="fn-breakdown-left">
                          <div
                            className="has-3d-icon"
                            style={{
                              width: '32px',
                              height: '32px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0
                            }}
                          >
                            <CategoryIcon
                              category={tx.category || drillDownTarget.title}
                              icon={tx.icon}
                              size={28}
                            />
                          </div>
                          <div style={{ minWidth: 0 }}>
                            <div className="fn-breakdown-name">
                              {tx.merchant && tx.merchant !== '-' ? tx.merchant : tx.category || 'Transaksi'}
                            </div>
                            <div className="fn-breakdown-meta">
                              {dateDisplay} · {getAccountDisplayName(data.accounts, tx.accountId, tx.accountName || 'Tunai')}
                              {tx.note ? ` · ${tx.note}` : ''}
                            </div>
                          </div>
                        </div>

                        <div className="fn-breakdown-right">
                          <div className="fn-breakdown-amount" style={{ color: '#DC2626' }}>
                            -{maskMoney(tx.amount, isBalanceVisible)}
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* FINANCIAL STATEMENT & OFFICIAL BANK EXPORT MODAL (Mobile Export Trigger) */}
      <FinancialStatementModal
        isOpen={isStatementModalOpen}
        onClose={() => setIsStatementModalOpen(false)}
        data={data}
        totalBalance={totalBalance}
        activeCycle={activeCycle}
        currentMonthTitle={monthDisplayTitle}
      />
    </div>
  );
};
