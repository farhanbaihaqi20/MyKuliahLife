import React, { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { FinanceReportView } from '../components/finance/FinanceReportView';
import { formatRupiahNumber, parseRupiahNumber, maskMoney, formatCompactRupiah, getRelativeDateInfo } from '../utils/formatters';
import { getBudgetMascotState } from '../utils/budgetMascot';
import SwipeableItem from '../components/common/SwipeableItem';
import EditTransactionModal from '../components/finance/EditTransactionModal';
import { AccountDetailModal } from '../components/finance/AccountDetailModal';
import { CategoryDetailModal } from '../components/finance/CategoryDetailModal';
import { BudgetSettingsModal } from '../components/finance/BudgetSettingsModal';
import { FinancialStatementModal } from '../components/finance/FinancialStatementModal';
import { CategoryIcon } from '../components/common/CategoryIcon';
import { MascotEmptyState } from '../components/common/MascotEmptyState';
import { getAccountTypeIcon, getAccountBrandInfo, COLOR_SWATCHES } from '../utils/accountBrand';
import {
  Wallet,
  Receipt,
  PieChart,
  Calendar,
  Target,
  Plus,
  ArrowDown,
  ArrowUp,
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  History,
  BarChart3,
  Search,
  Eye,
  EyeOff,
  CreditCard,
  Building,
  CheckCircle2,
  Clock,
  ChevronRight,
  Trash2,
  Edit2,
  MoreVertical,
  Sparkles,
  ShieldCheck,
  Sliders,
  X,
  Printer,
  FileText,
  Star
} from 'lucide-react';
import confetti from 'canvas-confetti';

export const FinanceView = () => {
  const {
    data,
    totalBalance,
    cycleExpenses,
    cycleIncome,
    totalBudget,
    remainingBudget,
    percentUsed,
    dailyAllowance,
    financialCycle,
    toggleBillPaid,
    addBill,
    deleteBill,
    addSavingsTarget,
    depositToTarget,
    deleteSavingsTarget,
    deleteTransaction,
    addAccount,
    editAccount,
    deleteAccount,
    setPrimaryAccount,
    setIsQuickAddOpen,
    setQuickAddType,
    setQuickAddCategory,
    setIsCycleModalOpen,
    isBalanceVisible,
    setIsBalanceVisible,
    financeSubtab,
    setFinanceSubtab,
    updateBudget
  } = useApp();

  const mascotState = useMemo(() => {
    return getBudgetMascotState({
      totalBudget,
      remainingBudget,
      cycleExpenses,
      percentUsed,
      dailyAllowance,
      financialCycle
    });
  }, [totalBudget, remainingBudget, cycleExpenses, percentUsed, dailyAllowance, financialCycle]);

  // Edit transaction modal state
  const [editingTransaction, setEditingTransaction] = useState(null);

  // Deposit modal state
  const [depositModalTarget, setDepositModalTarget] = useState(null);
  const [depositAmount, setDepositAmount] = useState('');
  const [depositNote, setDepositNote] = useState('');

  // Target Form modal
  const [isAddTargetOpen, setIsAddTargetOpen] = useState(false);
  const [newTargetTitle, setNewTargetTitle] = useState('');
  const [newTargetAmount, setNewTargetAmount] = useState('');
  const [newTargetDeadline, setNewTargetDeadline] = useState('');

  // Bill Form modal
  const [isAddBillOpen, setIsAddBillOpen] = useState(false);
  const [newBillTitle, setNewBillTitle] = useState('');
  const [newBillAmount, setNewBillAmount] = useState('');
  const [newBillDate, setNewBillDate] = useState('');
  const [newBillCategory, setNewBillCategory] = useState('Kost & Rumah');

  // Account Form modals & Interactive Detail Modal
  const [selectedAccountDetail, setSelectedAccountDetail] = useState(null);
  const [selectedCategoryDetail, setSelectedCategoryDetail] = useState(null);
  const [isBudgetSettingsOpen, setIsBudgetSettingsOpen] = useState(false);
  const [isStatementModalOpen, setIsStatementModalOpen] = useState(false);
  const [isAddAccountOpen, setIsAddAccountOpen] = useState(false);
  const [newAccName, setNewAccName] = useState('');
  const [newAccType, setNewAccType] = useState('bank');
  const [newAccBalance, setNewAccBalance] = useState('');
  const [newAccIcon, setNewAccIcon] = useState('💳');
  const [newAccNumber, setNewAccNumber] = useState('');
  const [newAccNotes, setNewAccNotes] = useState('');
  const [newAccIsPrimary, setNewAccIsPrimary] = useState(false);
  const [newAccColor, setNewAccColor] = useState('');

  const [editingAccount, setEditingAccount] = useState(null);
  const [editAccName, setEditAccName] = useState('');
  const [editAccBalance, setEditAccBalance] = useState('');
  const [editAccNumber, setEditAccNumber] = useState('');
  const [editAccNotes, setEditAccNotes] = useState('');
  const [editAccIsPrimary, setEditAccIsPrimary] = useState(false);
  const [editAccColor, setEditAccColor] = useState('');

  // History Search & Filters (Built for 180+ real transactions)
  const [historySearch, setHistorySearch] = useState('');
  const [historyTypeFilter, setHistoryTypeFilter] = useState('all'); // 'all' | 'expense' | 'income' | 'transfer'
  const [historyAccountFilter, setHistoryAccountFilter] = useState('all');
  const [historyVisibleLimit, setHistoryVisibleLimit] = useState(40);

  const filteredTransactions = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return (data.transactions || []).filter((tx) => {
      if (historyTypeFilter !== 'all' && tx.type !== historyTypeFilter) return false;
      if (
        historyAccountFilter !== 'all' &&
        tx.accountName !== historyAccountFilter &&
        tx.toAccountName !== historyAccountFilter
      ) {
        return false;
      }
      if (q) {
        const hay = `${tx.category || ''} ${tx.merchant || ''} ${tx.note || ''} ${tx.accountName || ''} ${tx.toAccountName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data.transactions, historySearch, historyTypeFilter, historyAccountFilter]);

  const historySummary = useMemo(() => {
    let totalIn = 0;
    let totalOut = 0;
    filteredTransactions.forEach((tx) => {
      const amt = Number(tx.amount) || 0;
      if (tx.type === 'income' || tx.type === 'debt_in') totalIn += amt;
      else if (tx.type === 'expense' || tx.type === 'debt_out') totalOut += amt;
    });
    return { totalIn, totalOut };
  }, [filteredTransactions]);

  const visibleTransactions = useMemo(
    () => filteredTransactions.slice(0, historyVisibleLimit),
    [filteredTransactions, historyVisibleLimit]
  );

  // Group filtered & visible transactions by date & sort descending (Hari Ini on top)
  const groupedTransactions = useMemo(() => {
    return visibleTransactions.reduce((acc, tx) => {
      if (!acc[tx.date]) acc[tx.date] = [];
      acc[tx.date].push(tx);
      return acc;
    }, {});
  }, [visibleTransactions]);

  const sortedDateGroups = useMemo(() => {
    return Object.entries(groupedTransactions).sort((a, b) => new Date(b[0]) - new Date(a[0]));
  }, [groupedTransactions]);



  // Filter state for accounts tab: 'all' | 'bank' | 'ewallet' | 'cash' | 'other'
  const [accountTypeFilter, setAccountTypeFilter] = useState('all');

  const bankAccounts = useMemo(() => (data.accounts || []).filter(a => a.type === 'bank'), [data.accounts]);
  const ewalletAccounts = useMemo(() => (data.accounts || []).filter(a => a.type === 'ewallet'), [data.accounts]);
  const cashAccounts = useMemo(() => (data.accounts || []).filter(a => a.type === 'cash'), [data.accounts]);
  const otherAccounts = useMemo(() => (data.accounts || []).filter(a => !['bank', 'ewallet', 'cash'].includes(a.type)), [data.accounts]);

  const bankTotal = useMemo(() => bankAccounts.reduce((s, a) => s + (Number(a.balance) || 0), 0), [bankAccounts]);
  const ewalletTotal = useMemo(() => ewalletAccounts.reduce((s, a) => s + (Number(a.balance) || 0), 0), [ewalletAccounts]);
  const cashTotal = useMemo(() => cashAccounts.reduce((s, a) => s + (Number(a.balance) || 0), 0), [cashAccounts]);
  const otherTotal = useMemo(() => otherAccounts.reduce((s, a) => s + (Number(a.balance) || 0), 0), [otherAccounts]);

  const pctBank = useMemo(() => totalBalance > 0 ? Math.round((bankTotal / totalBalance) * 100) : 0, [bankTotal, totalBalance]);
  const pctEwallet = useMemo(() => totalBalance > 0 ? Math.round((ewalletTotal / totalBalance) * 100) : 0, [ewalletTotal, totalBalance]);
  const pctOther = useMemo(() => totalBalance > 0 && otherTotal > 0 ? Math.round((otherTotal / totalBalance) * 100) : 0, [otherTotal, totalBalance]);
  const pctCash = useMemo(() => totalBalance > 0 ? Math.max(0, 100 - pctBank - pctEwallet - pctOther) : 0, [totalBalance, pctBank, pctEwallet, pctOther]);

  const filteredAccounts = useMemo(() => {
    if (accountTypeFilter === 'all') return data.accounts || [];
    if (accountTypeFilter === 'bank') return bankAccounts;
    if (accountTypeFilter === 'ewallet') return ewalletAccounts;
    if (accountTypeFilter === 'cash') return cashAccounts;
    if (accountTypeFilter === 'other') return otherAccounts;
    return data.accounts || [];
  }, [data.accounts, accountTypeFilter, bankAccounts, ewalletAccounts, cashAccounts, otherAccounts]);

  const unpaidBillsCount = useMemo(() => (data.bills || []).filter(b => !b.isPaid).length, [data.bills]);
  const unpaidBillsTotal = useMemo(
    () => (data.bills || []).filter(b => !b.isPaid).reduce((s, b) => s + (Number(b.amount) || 0), 0),
    [data.bills]
  );
  const paidBillsCount = useMemo(() => (data.bills || []).filter(b => b.isPaid).length, [data.bills]);

  const totalTargetsCollected = useMemo(
    () => (data.savingsTargets || []).reduce((s, t) => s + (Number(t.currentAmount) || 0), 0),
    [data.savingsTargets]
  );
  const totalTargetsGoal = useMemo(
    () => (data.savingsTargets || []).reduce((s, t) => s + (Number(t.targetAmount) || 0), 0),
    [data.savingsTargets]
  );
  const overallTargetsPct = totalTargetsGoal > 0
    ? Math.min(100, Math.round((totalTargetsCollected / totalTargetsGoal) * 100))
    : 0;

  const openQuickTx = (mode, categoryName = null) => {
    if (setQuickAddCategory) setQuickAddCategory(categoryName);
    setQuickAddType(mode);
    setIsQuickAddOpen(true);
  };

  const handleDepositSubmit = (e) => {
    e.preventDefault();
    const rawAmount = parseRupiahNumber(depositAmount);
    if (!rawAmount || rawAmount <= 0 || !depositModalTarget) return;

    depositToTarget(depositModalTarget.id, rawAmount, depositNote || 'Setoran tabungan');
    confetti({ particleCount: 50, spread: 70, origin: { y: 0.7 } });
    setDepositModalTarget(null);
    setDepositAmount('');
    setDepositNote('');
  };

  const handleCreateTarget = (e) => {
    e.preventDefault();
    const rawAmount = parseRupiahNumber(newTargetAmount);
    if (!newTargetTitle || !rawAmount) return;

    addSavingsTarget({
      title: newTargetTitle,
      targetAmount: rawAmount,
      currentAmount: 0,
      deadline: newTargetDeadline || '2026-12-31',
      category: 'Pendidikan',
      icon: '🎯'
    });

    setIsAddTargetOpen(false);
    setNewTargetTitle('');
    setNewTargetAmount('');
  };

  const handleCreateBill = (e) => {
    e.preventDefault();
    const rawAmount = parseRupiahNumber(newBillAmount);
    if (!newBillTitle || !rawAmount) return;

    addBill({
      title: newBillTitle,
      amount: rawAmount,
      dueDate: newBillDate || '2026-09-30',
      category: newBillCategory,
      recurrence: 'Bulanan',
      icon: '🧾'
    });

    setIsAddBillOpen(false);
    setNewBillTitle('');
    setNewBillAmount('');
  };

  const handleCreateAccount = (e) => {
    e.preventDefault();
    if (!newAccName.trim()) return;

    addAccount({
      name: newAccName.trim(),
      type: newAccType,
      balance: parseRupiahNumber(newAccBalance) || 0,
      accountNumber: newAccNumber.trim(),
      notes: newAccNotes.trim(),
      isPrimary: newAccIsPrimary,
      color: newAccColor || undefined
    });

    setIsAddAccountOpen(false);
    setNewAccName('');
    setNewAccBalance('');
    setNewAccNumber('');
    setNewAccNotes('');
    setNewAccIsPrimary(false);
    setNewAccColor('');
  };

  const openEditModal = (acc) => {
    setSelectedAccountDetail(null);
    setEditingAccount(acc);
    setEditAccName(acc.name);
    setEditAccBalance(formatRupiahNumber(acc.balance));
    setEditAccNumber(acc.accountNumber || '');
    setEditAccNotes(acc.notes || '');
    setEditAccIsPrimary(Boolean(acc.isPrimary));
    setEditAccColor(acc.color || '');
  };

  const handleSaveEditAccount = (e) => {
    e.preventDefault();
    if (!editingAccount) return;

    const updatedData = {
      name: editAccName.trim(),
      balance: parseRupiahNumber(editAccBalance) || 0,
      accountNumber: editAccNumber.trim(),
      notes: editAccNotes.trim(),
      isPrimary: editAccIsPrimary,
      color: editAccColor || undefined
    };

    editAccount(editingAccount.id, updatedData);

    // If modal detail is currently open for this account, update it too
    if (selectedAccountDetail && selectedAccountDetail.id === editingAccount.id) {
      setSelectedAccountDetail(prev => ({
        ...prev,
        ...updatedData
      }));
    }

    setEditingAccount(null);
  };

  const handleDeleteAccount = (accId, accName) => {
    if (data.accounts.length <= 1) {
      alert('Kamu harus memiliki minimal satu dompet aktif!');
      return;
    }
    if (window.confirm(`Hapus dompet "${accName}"?`)) {
      deleteAccount(accId);
    }
  };

  const handleDeleteTransaction = (txId, note, amount) => {
    if (window.confirm(`Hapus transaksi "${note || 'Transaksi'}" sebesar Rp ${amount.toLocaleString('id-ID')}? Saldo dompet akan otomatis dikoreksi.`)) {
      deleteTransaction(txId, true);
    }
  };

  const handleDeleteBill = (billId, title) => {
    if (window.confirm(`Hapus tagihan "${title}"?`)) {
      deleteBill(billId);
    }
  };

  const handleDeleteTarget = (targetId, title) => {
    if (window.confirm(`Hapus target celengan "${title}"?`)) {
      deleteSavingsTarget(targetId);
    }
  };

  const desktopMeta = {
    accounts: {
      title: 'Dompet & Kekayaan',
      desc: `${(data.accounts || []).length} rekening & dompet aktif · Sinkron otomatis`
    },
    budget: {
      title: 'Budget Siklus',
      desc: `Periode ${financialCycle.periodLabel || financialCycle.label} · ${financialCycle.daysRemaining} hari tersisa`
    },
    history: {
      title: 'Riwayat Transaksi',
      desc: `${(data.transactions || []).length} catatan arus kas tersimpan`
    },
    report: {
      title: 'Laporan & Analitik',
      desc: 'Breakdown pengeluaran per kategori, dompet, dan pola harian'
    },
    bills: {
      title: 'Tagihan Rutin',
      desc: unpaidBillsCount > 0 ? `${unpaidBillsCount} tagihan menunggu pembayaran` : 'Semua tagihan periode ini lunas'
    },
    targets: {
      title: 'Target & Celengan',
      desc: `${(data.savingsTargets || []).length} target tabungan aktif`
    }
  }[financeSubtab] || { title: 'Keuangan', desc: 'Kelola dompet, budget, dan arus kas' };

  return (
    <div className="main-content fn-root" style={{ paddingTop: '14px' }}>
      {/* Mobile 6-Module Dock (100% visible without horizontal clipping; hidden on Desktop) */}
      <nav className="fn-mobile-dock" aria-label="Menu Keuangan">
        <button
          type="button"
          className={`fn-dock-item ${financeSubtab === 'accounts' ? 'active' : ''}`}
          onClick={() => setFinanceSubtab('accounts')}
        >
          <Wallet size={14} />
          <span className="fn-dock-label">Dompet</span>
          <span className="fn-dock-badge">{data.accounts.length}</span>
        </button>
        <button
          type="button"
          className={`fn-dock-item ${financeSubtab === 'budget' ? 'active' : ''}`}
          onClick={() => setFinanceSubtab('budget')}
        >
          <PieChart size={14} />
          <span className="fn-dock-label">Budget</span>
        </button>
        <button
          type="button"
          className={`fn-dock-item ${financeSubtab === 'history' ? 'active' : ''}`}
          onClick={() => setFinanceSubtab('history')}
        >
          <History size={14} />
          <span className="fn-dock-label">Riwayat</span>
          {data.transactions.length > 0 && (
            <span className="fn-dock-badge">{data.transactions.length}</span>
          )}
        </button>
        <button
          type="button"
          className={`fn-dock-item ${financeSubtab === 'report' ? 'active' : ''}`}
          onClick={() => setFinanceSubtab('report')}
        >
          <BarChart3 size={14} />
          <span className="fn-dock-label">Laporan</span>
        </button>
        <button
          type="button"
          className={`fn-dock-item ${financeSubtab === 'bills' ? 'active' : ''}`}
          onClick={() => setFinanceSubtab('bills')}
        >
          <Receipt size={14} />
          <span className="fn-dock-label">Tagihan</span>
          {unpaidBillsCount > 0 ? (
            <span className="fn-dock-badge alert">{unpaidBillsCount}</span>
          ) : data.bills.length > 0 ? (
            <span className="fn-dock-badge">{data.bills.length}</span>
          ) : null}
        </button>
        <button
          type="button"
          className={`fn-dock-item ${financeSubtab === 'targets' ? 'active' : ''}`}
          onClick={() => setFinanceSubtab('targets')}
        >
          <Target size={14} />
          <span className="fn-dock-label">Target</span>
          {data.savingsTargets.length > 0 && (
            <span className="fn-dock-badge">{data.savingsTargets.length}</span>
          )}
        </button>
      </nav>

      {/* Desktop Contextual Header (Eliminates duplicate tab bar on >= 1024px) */}
      <div className="fn-desktop-header">
        <div className="fn-desktop-header-text">
          <h2>{desktopMeta.title}</h2>
          <p>{desktopMeta.desc}</p>
        </div>
        <div className="fn-desktop-header-actions">
          {financeSubtab === 'accounts' && (
            <>
              <button type="button" className="fn-outline-btn" onClick={() => openQuickTx('transfer')}>
                <ArrowLeftRight size={14} />
                <span>Transfer</span>
              </button>
              <button
                type="button"
                className="fn-primary-btn"
                onClick={() => {
                  if (accountTypeFilter !== 'all' && ['bank', 'ewallet', 'cash'].includes(accountTypeFilter)) {
                    setNewAccType(accountTypeFilter);
                  }
                  setIsAddAccountOpen(true);
                }}
              >
                <Plus size={15} />
                <span>Tambah Dompet</span>
              </button>
            </>
          )}
          {financeSubtab === 'budget' && (
            <>
              <button type="button" className="fn-outline-btn" onClick={() => setIsCycleModalOpen(true)}>
                <Calendar size={14} />
                <span>Ubah Siklus</span>
              </button>
              <button type="button" className="fn-primary-btn" onClick={() => setIsBudgetSettingsOpen(true)}>
                <Sliders size={14} />
                <span>Atur Plafon</span>
              </button>
            </>
          )}
          {financeSubtab === 'history' && (
            <>
              <button type="button" className="fn-outline-btn" onClick={() => setIsStatementModalOpen(true)}>
                <FileText size={14} />
                <span>Rekening Koran</span>
              </button>
              <button type="button" className="fn-primary-btn" onClick={() => openQuickTx('expense')}>
                <Plus size={15} />
                <span>Catat Transaksi</span>
              </button>
            </>
          )}
          {financeSubtab === 'bills' && (
            <button type="button" className="fn-primary-btn" onClick={() => setIsAddBillOpen(true)}>
              <Plus size={15} />
              <span>Tambah Tagihan</span>
            </button>
          )}
          {financeSubtab === 'targets' && (
            <button type="button" className="fn-primary-btn" onClick={() => setIsAddTargetOpen(true)}>
              <Plus size={15} />
              <span>Buat Target</span>
            </button>
          )}
        </div>
      </div>

      {/* 1. BUDGET BULANAN (Dinamis sesuai siklus gajian) */}
      {financeSubtab === 'budget' && (
        <div className="finance-budget-section" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div className="finance-budget-top-grid">
          {/* Card Sisa Budget (Luxury Midnight Minimalist) */}
          <div className="budget-hero-card">
            <div className="budget-hero-header">
              <div className="budget-hero-tag">
                <span className="live-sync-dot" />
                <span>Sisa Budget Periode Ini</span>
              </div>
              <button
                onClick={() => setIsCycleModalOpen(true)}
                className="budget-hero-date-pill"
                title="Ubah tanggal siklus anggaran"
              >
                <Calendar size={11} />
                <span>{financialCycle.periodLabel || financialCycle.label}</span>
              </button>
            </div>

            <div className="budget-hero-amount-wrap">
              <div className="budget-hero-amount">
                {maskMoney(remainingBudget, isBalanceVisible)}
              </div>
              <span className={`budget-hero-health-pill ${percentUsed > 90 ? 'danger' : percentUsed > 75 ? 'warning' : 'safe'}`}>
                {isBalanceVisible ? `${Math.max(0, 100 - percentUsed)}% tersisa` : '••% sisa'}
              </span>
            </div>

            {/* Sleek Dynamic Progress Track */}
            <div className="budget-hero-track">
              <div
                className="budget-hero-fill"
                style={{
                  width: `${Math.min(100, percentUsed)}%`,
                  background: percentUsed > 90
                    ? 'linear-gradient(90deg, #EF4444 0%, #F87171 100%)'
                    : percentUsed > 75
                    ? 'linear-gradient(90deg, #F59E0B 0%, #FBBF24 100%)'
                    : 'linear-gradient(90deg, #10B981 0%, #34D399 100%)'
                }}
              />
            </div>

            <div className="budget-hero-metrics">
              <div className="budget-metric-item">
                <span className="budget-metric-label">Terpakai ({isBalanceVisible ? `${percentUsed}%` : '••%'})</span>
                <span className="budget-metric-val">{maskMoney(cycleExpenses, isBalanceVisible)}</span>
              </div>
              <div className="budget-metric-divider" />
              <div className="budget-metric-item align-right">
                <span className="budget-metric-label">Total Plafon</span>
                <span className="budget-metric-val">{maskMoney(totalBudget, isBalanceVisible)}</span>
              </div>
            </div>
          </div>

          {/* Smart Daily Allowance Insight - Minimalist & Compact with Mascot */}
          <div className={`smart-daily-insight-card smart-insight-${mascotState.status}`}>
            <div className={`smart-insight-icon-box smart-insight-avatar-${mascotState.status}`}>
              <img
                src={mascotState.mascotSrc}
                alt={mascotState.mascotAlt}
                className="smart-insight-mascot-img"
              />
            </div>
            <div className="smart-insight-content">
              <div className="smart-insight-top">
                <span className="smart-insight-title">{mascotState.title}</span>
                <span className={`smart-insight-days-badge badge-${mascotState.status}`}>
                  {financialCycle.daysRemaining} hari tersisa
                </span>
              </div>
              <div className="smart-insight-desc">
                {mascotState.isExceeded ? (
                  mascotState.descPrefix
                ) : (
                  <>
                    Alokasi belanja <strong className="smart-insight-highlight">{maskMoney(dailyAllowance, isBalanceVisible)}</strong> <span className="smart-insight-perday">/ hari</span> agar budget aman.
                  </>
                )}
              </div>
            </div>
          </div>
          </div>

          {/* Kategori Budget */}
          <div>
            <div className="section-header-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <h3 className="section-title" style={{ margin: 0 }}>Kategori Budget</h3>
                <span className="budget-count-chip">{data.budget.categories.length}</span>
              </div>
              <button
                type="button"
                className="budget-manage-btn"
                onClick={() => setIsBudgetSettingsOpen(true)}
                title="Atur persentase & alokasi budget"
              >
                <Sliders size={12} strokeWidth={2} />
                <span>Atur Alokasi (%)</span>
              </button>
            </div>

            <div className="budget-categories-list">
              {data.budget.categories.map(cat => {
                const spentInCat = data.transactions
                  .filter(t => t.type === 'expense' && t.category?.toLowerCase() === cat.name?.toLowerCase() && financialCycle.isDateInCycle(t.date))
                  .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);

                const catBudget = Number(cat.budget) || 0;
                const catPercent = catBudget > 0 ? Math.round((spentInCat / catBudget) * 100) : 0;
                const catRemaining = Math.max(0, catBudget - spentInCat);
                const isOver = spentInCat > catBudget;

                return (
                  <div
                    key={cat.id}
                    className="budget-category-card"
                    onClick={() => setSelectedCategoryDetail(cat)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedCategoryDetail(cat);
                      }
                    }}
                  >
                    {/* Top Row: Identity & Status Badge */}
                    <div className="budget-cat-header-row">
                      <div className="budget-cat-identity">
                        <div className="budget-cat-icon-box has-3d-icon">
                          <CategoryIcon category={cat.name} icon={cat.icon} size={36} />
                        </div>
                        <span className="budget-cat-name" title={cat.name}>
                          {cat.name}
                        </span>
                      </div>

                      <div className="budget-cat-status-wrap">
                        <span
                          className={`budget-cat-pill ${
                            isOver ? 'over' : catPercent > 80 ? 'warning' : 'safe'
                          }`}
                        >
                          {isOver
                            ? 'Over Budget'
                            : isBalanceVisible
                            ? `${catPercent}%`
                            : '••%'}
                        </span>
                        <button
                          type="button"
                          className="fn-cat-quick-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            openQuickTx('expense', cat.name);
                          }}
                          title={`Catat pengeluaran di ${cat.name}`}
                        >
                          <Plus size={13} />
                        </button>
                        <ChevronRight size={14} className="budget-cat-chevron" />
                      </div>
                    </div>

                    {/* Middle Row: Progress Bar */}
                    <div className="budget-cat-progress-track">
                      <div
                        className="budget-cat-progress-bar"
                        style={{
                          width: `${Math.min(100, catBudget > 0 ? catPercent : 0)}%`,
                          background: isOver
                            ? '#EF4444'
                            : catPercent > 80
                            ? '#F59E0B'
                            : '#10B981'
                        }}
                      />
                    </div>

                    {/* Bottom Row: Clear, dense financial figures */}
                    <div className="budget-cat-footer-row">
                      <div className="budget-cat-figure-col">
                        <span className="figure-label">Terpakai:</span>
                        <span className="figure-value spent">{maskMoney(spentInCat, isBalanceVisible)}</span>
                      </div>

                      <div className="budget-cat-figure-col align-right">
                        {isOver ? (
                          <>
                            <span className="figure-label over">Lebih:</span>
                            <span className="figure-value over">
                              +{maskMoney(spentInCat - catBudget, isBalanceVisible)}
                            </span>
                          </>
                        ) : (
                          <>
                            <span className="figure-label">Sisa:</span>
                            <span className="figure-value remaining">
                              {maskMoney(catRemaining, isBalanceVisible)}
                            </span>
                            <span className="figure-subtotal">/ {maskMoney(catBudget, isBalanceVisible)}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 2. RIWAYAT TRANSAKSI (Searchable & Filterable Ledger) */}
      {financeSubtab === 'history' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div className="section-header-row" style={{ alignItems: 'center', marginBottom: 0 }}>
            <div>
              <h3 className="section-title">Semua Transaksi</h3>
              <span style={{ fontSize: '11.5px', color: '#64748B', fontWeight: 600 }}>
                Menampilkan {filteredTransactions.length} dari {data.transactions.length} transaksi
              </span>
            </div>

            <button
              type="button"
              className="finance-export-pill"
              onClick={() => setIsStatementModalOpen(true)}
              title="Export Rekening Koran & Laporan Bank Resmi (PDF / Excel)"
            >
              <FileText size={13} className="export-pill-icon" />
              <span className="export-pill-text-full">Export Rekening Koran</span>
              <span className="export-pill-text-short">Export</span>
            </button>
          </div>

          {data.transactions.length === 0 ? (
            <MascotEmptyState
              mascot="wallet"
              mascotSize={110}
              title="Belum Ada Transaksi Tercatat"
              description="Semua catatan pemasukan dan pengeluaran harianmu akan otomatis tersusun rapi per tanggal di sini."
              actionText="Catat Transaksi Pertama"
              actionIcon={<Plus size={15} />}
              onAction={() => openQuickTx('expense')}
            />
          ) : (
            <>
              {/* Search, Filter & Live Summary Controls */}
              <div className="fn-history-controls">
                <div className="fn-search-row">
                  <div className="fn-search-box">
                    <Search size={15} className="fn-search-icon" />
                    <input
                      type="text"
                      className="fn-search-input"
                      placeholder="Cari merchant, catatan, atau kategori..."
                      value={historySearch}
                      onChange={(e) => {
                        setHistorySearch(e.target.value);
                        setHistoryVisibleLimit(40);
                      }}
                    />
                    {historySearch && (
                      <button
                        type="button"
                        className="fn-search-clear"
                        onClick={() => setHistorySearch('')}
                        aria-label="Hapus pencarian"
                      >
                        <X size={13} />
                      </button>
                    )}
                  </div>

                  <select
                    className="fn-account-select"
                    value={historyAccountFilter}
                    onChange={(e) => {
                      setHistoryAccountFilter(e.target.value);
                      setHistoryVisibleLimit(40);
                    }}
                    aria-label="Filter berdasarkan dompet"
                  >
                    <option value="all">Semua Dompet</option>
                    {(data.accounts || []).map((acc) => (
                      <option key={acc.id} value={acc.name}>
                        {acc.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="fn-filter-row">
                  <div className="fn-type-pills">
                    {[
                      { id: 'all', label: 'Semua' },
                      { id: 'expense', label: 'Pengeluaran' },
                      { id: 'income', label: 'Pemasukan' },
                      { id: 'transfer', label: 'Transfer' }
                    ].map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        className={`fn-type-pill ${historyTypeFilter === t.id ? 'active' : ''}`}
                        onClick={() => {
                          setHistoryTypeFilter(t.id);
                          setHistoryVisibleLimit(40);
                        }}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>

                  {(historySearch || historyTypeFilter !== 'all' || historyAccountFilter !== 'all') && (
                    <button
                      type="button"
                      className="fn-outline-btn"
                      style={{ height: '30px', padding: '0 10px', fontSize: '11.5px' }}
                      onClick={() => {
                        setHistorySearch('');
                        setHistoryTypeFilter('all');
                        setHistoryAccountFilter('all');
                      }}
                    >
                      Reset Filter
                    </button>
                  )}
                </div>

                <div className="fn-history-summary-strip">
                  <div className="fn-hsum-item">
                    <span className="fn-hsum-label">Total Masuk</span>
                    <span className="fn-hsum-val income">
                      +{maskMoney(historySummary.totalIn, isBalanceVisible)}
                    </span>
                  </div>
                  <div className="fn-hsum-item">
                    <span className="fn-hsum-label">Total Keluar</span>
                    <span className="fn-hsum-val expense">
                      -{maskMoney(historySummary.totalOut, isBalanceVisible)}
                    </span>
                  </div>
                  <div className="fn-hsum-item">
                    <span className="fn-hsum-label">Hasil Filter</span>
                    <span className="fn-hsum-val">{filteredTransactions.length} item</span>
                  </div>
                </div>
              </div>

              {filteredTransactions.length === 0 ? (
                <div className="empty-state-card" style={{ padding: '28px 20px', textAlign: 'center' }}>
                  <h4 style={{ fontSize: '15px', fontWeight: 800, color: '#0F172A', marginBottom: '6px' }}>
                    Tidak ada transaksi yang cocok
                  </h4>
                  <p style={{ fontSize: '12.5px', color: '#64748B', marginBottom: '14px' }}>
                    Coba ubah kata kunci pencarian atau pilih dompet / tipe transaksi lain.
                  </p>
                  <button
                    type="button"
                    className="fn-outline-btn"
                    onClick={() => {
                      setHistorySearch('');
                      setHistoryTypeFilter('all');
                      setHistoryAccountFilter('all');
                    }}
                  >
                    Tampilkan Semua Transaksi
                  </button>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  {/* Mobile-Only Gesture Hint (Hidden on Desktop) */}
                  <div
                    className="fn-mobile-swipe-hint"
                    style={{
                      background: '#F8FAFC',
                      border: '1px solid #E2E8F0',
                      borderRadius: '12px',
                      padding: '8px 12px',
                      fontSize: '11px',
                      color: '#475569',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px'
                    }}
                  >
                    <span>
                      <strong>Tips:</strong> Geser kanan untuk <strong>Hapus</strong>, geser kiri untuk <strong>Edit</strong>, atau ketuk transaksi.
                    </span>
                  </div>

              {sortedDateGroups.map(([date, txs]) => {
                const dayExpense = txs
                  .filter(t => t.type === 'expense')
                  .reduce((sum, t) => sum + t.amount, 0);

                const dateInfo = getRelativeDateInfo(date);

                return (
                  <div key={date} className="transaction-group">
                    <div className="group-date-header">
                      <div className="group-date-left">
                        {dateInfo.badgeText && (
                          <span className={`badge-date-pill ${dateInfo.isToday ? 'today' : dateInfo.isYesterday ? 'yesterday' : 'future'}`}>
                            {dateInfo.badgeText}
                          </span>
                        )}
                        <span className={`group-date-text ${dateInfo.isToday ? 'active-today' : ''}`}>
                          {dateInfo.badgeText ? dateInfo.dateText : dateInfo.fullLabel}
                        </span>
                      </div>
                      <span style={{ color: '#EF4444', fontWeight: 800 }}>
                        -{maskMoney(dayExpense, isBalanceVisible)}
                      </span>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {txs.map(tx => (
                        <SwipeableItem
                          key={tx.id}
                          itemTitle={`${tx.category} (Rp ${formatRupiahNumber(tx.amount)})`}
                          showDots={false}
                          onEdit={() => setEditingTransaction(tx)}
                          onDelete={() => deleteTransaction(tx.id, true)}
                          onClick={() => setEditingTransaction(tx)}
                        >
                          <div className="transaction-card" style={{ margin: 0, cursor: 'pointer' }}>
                            <div className="transaction-left">
                              <div className="category-icon-box has-3d-icon">
                                <CategoryIcon category={tx.category} icon={tx.icon} size={36} />
                              </div>
                              <div className="transaction-info">
                                <div className="transaction-title">
                                  {tx.type === 'transfer' ? (tx.merchant || 'Transfer Antar Akun') : tx.category}
                                </div>
                                <div className="transaction-subtitle">
                                  <span className="account-badge-micro">
                                    {tx.type === 'transfer' && tx.toAccountName
                                      ? `${tx.accountName} ➔ ${tx.toAccountName}`
                                      : tx.accountName}
                                  </span>
                                  <span className="transaction-subtitle-text">
                                    {tx.type === 'transfer'
                                      ? (tx.note || 'Pindah Saldo')
                                      : `${tx.merchant}${tx.note ? ` • ${tx.note}` : ''}`}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="transaction-right">
                              <div className={`transaction-amount ${tx.type}`}>
                                {tx.type === 'expense' || tx.type === 'debt_out'
                                  ? `-${maskMoney(tx.amount, isBalanceVisible)}`
                                  : tx.type === 'transfer'
                                    ? `${maskMoney(tx.amount, isBalanceVisible)}`
                                    : `+${maskMoney(tx.amount, isBalanceVisible)}`}
                              </div>
                              <button
                                type="button"
                                className="dots-action-btn"
                                style={{ width: '28px', height: '28px' }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setEditingTransaction(tx);
                                }}
                                title="Edit Transaksi"
                              >
                                <MoreVertical size={14} />
                              </button>
                              <button
                                type="button"
                                className="desktop-hover-delete-btn"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteTransaction(tx.id, tx.note || tx.merchant || tx.category, tx.amount);
                                }}
                                title="Hapus Transaksi"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>
                        </SwipeableItem>
                      ))}
                    </div>
                  </div>
                );
              })}

                  {filteredTransactions.length > historyVisibleLimit && (
                    <button
                      type="button"
                      className="fn-load-more-btn"
                      onClick={() => setHistoryVisibleLimit((prev) => prev + 60)}
                    >
                      Tampilkan Lebih Banyak ({filteredTransactions.length - historyVisibleLimit} tersisa)
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* 3. LAPORAN KEUANGAN LENGKAP DENGAN DRILL-DOWN & KOMPARASI */}
      {financeSubtab === 'report' && (
        <FinanceReportView onEditTransaction={(tx) => setEditingTransaction(tx)} />
      )}

      {/* 4. TAGIHAN MAHASISWA DENGAN OPSI HAPUS */}
      {financeSubtab === 'bills' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Bills Summary Strip */}
          <div className="fn-kpi-mini-row">
            <div className="fn-kpi-mini-card">
              <span className="fn-kpi-mini-label">Belum Dibayar</span>
              <span className={`fn-kpi-mini-val ${unpaidBillsCount > 0 ? 'alert' : 'success'}`}>
                {maskMoney(unpaidBillsTotal, isBalanceVisible)}
              </span>
              <span className="fn-kpi-mini-sub">
                {unpaidBillsCount > 0 ? `${unpaidBillsCount} tagihan aktif` : 'Semua tagihan aman'}
              </span>
            </div>
            <div className="fn-kpi-mini-card">
              <span className="fn-kpi-mini-label">Sudah Lunas</span>
              <span className="fn-kpi-mini-val success">{paidBillsCount} Tagihan</span>
              <span className="fn-kpi-mini-sub">Dari total {data.bills.length} catatan</span>
            </div>
          </div>

          <div className="section-header-row" style={{ marginBottom: 0 }}>
            <h3 className="section-title">Tagihan Mahasiswa</h3>
            <button
              type="button"
              className="fn-primary-btn"
              onClick={() => setIsAddBillOpen(true)}
            >
              <Plus size={14} /> Tambah Tagihan
            </button>
          </div>

          {data.bills.length === 0 ? (
            <div className="empty-state-card">
              <div className="empty-icon-circle">🧾</div>
              <h4 className="empty-title">Belum Ada Tagihan Aktif</h4>
              <p className="empty-desc">
                Catat tagihan kos, SPP/UKT, Wi-Fi, atau langganan aplikasi agar kamu selalu ingat sebelum jatuh tempo dan bebas denda.
              </p>
              <button
                type="button"
                className="btn-primary empty-cta-btn"
                onClick={() => setIsAddBillOpen(true)}
              >
                <Plus size={15} />
                <span>Catat Tagihan Pertama</span>
              </button>
            </div>
          ) : (
            <div className="finance-bills-grid" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {data.bills.map(bill => (
                <div key={bill.id} className="card-standard" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <div style={{ fontSize: '24px' }}>{bill.icon}</div>
                    <div>
                      <h4 style={{ fontSize: '15px', fontWeight: 800, color: '#0F172A' }}>
                        {bill.title}
                      </h4>
                      <div style={{ fontSize: '12px', color: '#64748B', marginTop: '2px' }}>
                        Jatuh Tempo: {new Date(bill.dueDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })} • {bill.category}
                      </div>
                      <div style={{ fontSize: '14px', fontWeight: 800, color: '#1665D8', marginTop: '4px' }}>
                        Rp {bill.amount.toLocaleString('id-ID')}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <button
                      onClick={() => toggleBillPaid(bill.id)}
                      style={{
                        padding: '8px 12px',
                        borderRadius: '12px',
                        border: 'none',
                        background: bill.isPaid ? '#ECFDF5' : '#FEF2F2',
                        color: bill.isPaid ? '#047857' : '#B91C1C',
                        fontWeight: 800,
                        fontSize: '12px',
                        cursor: 'pointer'
                      }}
                    >
                      {bill.isPaid ? '✓ Lunas' : 'Bayar'}
                    </button>
                    <button
                      onClick={() => handleDeleteBill(bill.id, bill.title)}
                      style={{ background: 'none', border: 'none', color: '#EF4444', cursor: 'pointer', padding: '4px' }}
                      title="Hapus Tagihan"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Modal Tambah Tagihan */}
          {isAddBillOpen && (
            <div className="modal-overlay" onClick={() => setIsAddBillOpen(false)}>
              <div className="modal-bottom-sheet" onClick={e => e.stopPropagation()}>
                <div className="sheet-handle-bar" />
                <h3 style={{ fontSize: '18px', fontWeight: 800, marginBottom: '14px' }}>Catat Tagihan Baru</h3>
                <form onSubmit={handleCreateBill}>
                  <div className="input-group">
                    <label className="input-label">Nama Tagihan</label>
                    <input
                      type="text"
                      placeholder="cth: Uang Kost, Wi-Fi, SPP/UKT"
                      className="input-field"
                      value={newBillTitle}
                      onChange={e => setNewBillTitle(e.target.value)}
                      required
                    />
                  </div>
                  <div className="input-group">
                    <label className="input-label">Nominal (Rp)</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="850.000"
                      className="input-field"
                      value={newBillAmount}
                      onChange={e => setNewBillAmount(formatRupiahNumber(e.target.value))}
                      required
                    />
                  </div>
                  <div className="input-group">
                    <label className="input-label">Tanggal Jatuh Tempo</label>
                    <input
                      type="date"
                      className="input-field"
                      value={newBillDate}
                      onChange={e => setNewBillDate(e.target.value)}
                      required
                    />
                  </div>
                  <div className="input-group">
                    <label className="input-label">Kategori</label>
                    <select
                      className="input-field"
                      value={newBillCategory}
                      onChange={e => setNewBillCategory(e.target.value)}
                    >
                      <option value="Kost & Rumah">Kost & Rumah</option>
                      <option value="Pendidikan">Pendidikan / SPP / UKT</option>
                      <option value="Internet">Internet / Wi-Fi</option>
                      <option value="Langganan">Langganan Aplikasi</option>
                    </select>
                  </div>
                  <button type="submit" className="btn-primary" style={{ marginTop: '14px' }}>
                    Simpan Tagihan
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 5. TARGET TABUNGAN DENGAN OPSI HAPUS */}
      {financeSubtab === 'targets' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Savings Targets Summary Strip */}
          <div className="fn-kpi-mini-row">
            <div className="fn-kpi-mini-card">
              <span className="fn-kpi-mini-label">Dana Terkumpul</span>
              <span className="fn-kpi-mini-val primary">
                {maskMoney(totalTargetsCollected, isBalanceVisible)}
              </span>
              <span className="fn-kpi-mini-sub">
                {overallTargetsPct}% dari total target
              </span>
            </div>
            <div className="fn-kpi-mini-card">
              <span className="fn-kpi-mini-label">Total Target</span>
              <span className="fn-kpi-mini-val">
                {maskMoney(totalTargetsGoal, isBalanceVisible)}
              </span>
              <span className="fn-kpi-mini-sub">{data.savingsTargets.length} celengan aktif</span>
            </div>
          </div>

          <div className="section-header-row" style={{ marginBottom: 0 }}>
            <h3 className="section-title">Target & Celengan Kamu</h3>
            <button
              type="button"
              className="fn-primary-btn"
              onClick={() => setIsAddTargetOpen(true)}
            >
              <Plus size={14} /> Buat Target
            </button>
          </div>

          {data.savingsTargets.length === 0 ? (
            <div className="empty-state-card">
              <div className="empty-icon-circle">🎯</div>
              <h4 className="empty-title">Belum Ada Target Celengan</h4>
              <p className="empty-desc">
                Punya rencana beli laptop baru, liburan semester, atau dana darurat? Buat target celengan sekarang dan tabung sedikit demi sedikit.
              </p>
              <button
                type="button"
                className="btn-primary empty-cta-btn"
                onClick={() => setIsAddTargetOpen(true)}
              >
                <Plus size={15} />
                <span>Buat Target Nabung Pertama</span>
              </button>
            </div>
          ) : (
            <div className="finance-targets-grid" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {data.savingsTargets.map(target => {
                const percent = Math.min(100, Math.round((target.currentAmount / target.targetAmount) * 100));
                const remaining = Math.max(0, target.targetAmount - target.currentAmount);

                return (
                  <div key={target.id} className="card-standard">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                        <span style={{ fontSize: '26px' }}>{target.icon}</span>
                        <div>
                          <h4 style={{ fontSize: '16px', fontWeight: 800, color: '#0F172A' }}>{target.title}</h4>
                          <div style={{ fontSize: '11px', color: '#64748B' }}>Target: {target.deadline}</div>
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ fontSize: '14px', fontWeight: 800, color: '#1665D8' }}>
                          {percent}%
                        </span>
                        <button
                          onClick={() => handleDeleteTarget(target.id, target.title)}
                          style={{ background: 'none', border: 'none', color: '#EF4444', cursor: 'pointer', padding: '4px' }}
                          title="Hapus Target"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>

                    <div className="progress-bar-container">
                      <div className="progress-bar-fill success" style={{ width: `${percent}%` }} />
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', marginTop: '6px' }}>
                      <div>
                        <span style={{ fontSize: '11px', color: '#64748B' }}>Terkumpul: </span>
                        <strong style={{ color: '#10B981' }}>Rp {target.currentAmount.toLocaleString('id-ID')}</strong>
                      </div>
                      <div>
                        <span style={{ fontSize: '11px', color: '#64748B' }}>Kurang: </span>
                        <strong style={{ color: '#475569' }}>Rp {remaining.toLocaleString('id-ID')}</strong>
                      </div>
                    </div>

                    <button
                      onClick={() => setDepositModalTarget(target)}
                      style={{
                        width: '100%',
                        background: '#EFF6FF',
                        color: '#1665D8',
                        border: '1px solid #BFDBFE',
                        borderRadius: '12px',
                        padding: '10px',
                        fontWeight: 700,
                        fontSize: '13px',
                        marginTop: '12px',
                        cursor: 'pointer'
                      }}
                    >
                      + Tambah Setoran Tabungan
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* Modal Setoran */}
          {depositModalTarget && (
            <div className="modal-overlay" onClick={() => setDepositModalTarget(null)}>
              <div className="modal-bottom-sheet" onClick={e => e.stopPropagation()}>
                <div className="sheet-handle-bar" />
                <h3 style={{ fontSize: '18px', fontWeight: 800, marginBottom: '6px' }}>
                  Nabung untuk "{depositModalTarget.title}"
                </h3>
                <form onSubmit={handleDepositSubmit}>
                  <div className="input-group">
                    <label className="input-label">Nominal Setoran (Rp)</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="50.000"
                      className="input-field"
                      value={depositAmount}
                      onChange={e => setDepositAmount(formatRupiahNumber(e.target.value))}
                      required
                      autoFocus
                    />
                  </div>
                  <div className="input-group">
                    <label className="input-label">Keterangan / Sumber Uang</label>
                    <input
                      type="text"
                      placeholder="cth: Sisa jajan minggu ini"
                      className="input-field"
                      value={depositNote}
                      onChange={e => setDepositNote(e.target.value)}
                    />
                  </div>
                  <button type="submit" className="btn-primary" style={{ marginTop: '12px' }}>
                    Konfirmasi Setoran Tabungan
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* Modal Buat Target */}
          {isAddTargetOpen && (
            <div className="modal-overlay" onClick={() => setIsAddTargetOpen(false)}>
              <div className="modal-bottom-sheet" onClick={e => e.stopPropagation()}>
                <div className="sheet-handle-bar" />
                <h3 style={{ fontSize: '18px', fontWeight: 800, marginBottom: '14px' }}>Buat Target Celengan Baru</h3>
                <form onSubmit={handleCreateTarget}>
                  <div className="input-group">
                    <label className="input-label">Nama Target Impian</label>
                    <input
                      type="text"
                      placeholder="cth: Beli Laptop Baru"
                      className="input-field"
                      value={newTargetTitle}
                      onChange={e => setNewTargetTitle(e.target.value)}
                      required
                    />
                  </div>
                  <div className="input-group">
                    <label className="input-label">Target Nominal (Rp)</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="5.000.000"
                      className="input-field"
                      value={newTargetAmount}
                      onChange={e => setNewTargetAmount(formatRupiahNumber(e.target.value))}
                      required
                    />
                  </div>
                  <div className="input-group">
                    <label className="input-label">Target Tanggal Capaian</label>
                    <input
                      type="date"
                      className="input-field"
                      value={newTargetDeadline}
                      onChange={e => setNewTargetDeadline(e.target.value)}
                    />
                  </div>
                  <button type="submit" className="btn-primary" style={{ marginTop: '14px' }}>
                    Simpan Target
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 6. DAFTAR SEMUA AKUN / DOMPET (PRECISION EDITORIAL FINTECH) */}
      {financeSubtab === 'accounts' && (
        <div className="accounts-management-view" style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          {/* Top Grid: Sculpted Obsidian-Ink Wealth Hero + 4-Action Quick Command Strip */}
          <div className="fn-dompet-top-grid">
            <section className="fn-wealth-card" aria-label="Ringkasan Kekayaan Bersih">
              <div>
                <div className="fn-wealth-top">
                  <span className="fn-wealth-eyebrow">
                    <span className="fn-wealth-dot" />
                    <span>Total Kekayaan Bersih</span>
                  </span>
                  <div className="fn-wealth-top-actions">
                    <button
                      type="button"
                      className="fn-wealth-ghost-btn icon-only"
                      onClick={() => setIsBalanceVisible(!isBalanceVisible)}
                      title={isBalanceVisible ? 'Sembunyikan saldo' : 'Tampilkan saldo'}
                      aria-label={isBalanceVisible ? 'Sembunyikan saldo' : 'Tampilkan saldo'}
                    >
                      {isBalanceVisible ? <Eye size={14} /> : <EyeOff size={14} />}
                    </button>
                    <button
                      type="button"
                      className="fn-wealth-ghost-btn"
                      onClick={() => {
                        if (accountTypeFilter !== 'all' && ['bank', 'ewallet', 'cash'].includes(accountTypeFilter)) {
                          setNewAccType(accountTypeFilter);
                        }
                        setIsAddAccountOpen(true);
                      }}
                    >
                      <Plus size={13} strokeWidth={2.5} />
                      <span>Dompet</span>
                    </button>
                  </div>
                </div>

                <div className="fn-wealth-figure-row">
                  <div className="fn-wealth-amount">
                    {maskMoney(totalBalance, isBalanceVisible)}
                  </div>
                </div>

                <div className="fn-wealth-subtitle">
                  {accountTypeFilter !== 'all'
                    ? `Filter aktif: ${filteredAccounts.length} akun ${accountTypeFilter === 'bank' ? 'Bank' : accountTypeFilter === 'ewallet' ? 'E-Wallet' : accountTypeFilter === 'cash' ? 'Tunai' : 'Lainnya'}`
                    : `${(data.accounts || []).length} rekening & dompet aktif · Sinkron otomatis`}
                </div>
              </div>

              {/* Clean Segmented Allocation Bar + Interactive Filter Legend */}
              <div className="fn-alloc-wrap">
                <div className="fn-alloc-track">
                  {pctBank > 0 && (
                    <div
                      className="fn-alloc-seg bank"
                      style={{ width: `${pctBank}%` }}
                      onClick={() => setAccountTypeFilter((p) => (p === 'bank' ? 'all' : 'bank'))}
                      title={`Bank: ${maskMoney(bankTotal, isBalanceVisible)} (${pctBank}%)`}
                    />
                  )}
                  {pctEwallet > 0 && (
                    <div
                      className="fn-alloc-seg ewallet"
                      style={{ width: `${pctEwallet}%` }}
                      onClick={() => setAccountTypeFilter((p) => (p === 'ewallet' ? 'all' : 'ewallet'))}
                      title={`E-Wallet: ${maskMoney(ewalletTotal, isBalanceVisible)} (${pctEwallet}%)`}
                    />
                  )}
                  {pctCash > 0 && (
                    <div
                      className="fn-alloc-seg cash"
                      style={{ width: `${pctCash}%` }}
                      onClick={() => setAccountTypeFilter((p) => (p === 'cash' ? 'all' : 'cash'))}
                      title={`Tunai: ${maskMoney(cashTotal, isBalanceVisible)} (${pctCash}%)`}
                    />
                  )}
                  {pctOther > 0 && (
                    <div
                      className="fn-alloc-seg other"
                      style={{ width: `${pctOther}%` }}
                      onClick={() => setAccountTypeFilter((p) => (p === 'other' ? 'all' : 'other'))}
                      title={`Lainnya: ${maskMoney(otherTotal, isBalanceVisible)} (${pctOther}%)`}
                    />
                  )}
                </div>

                <div className="fn-alloc-legend">
                  <button
                    type="button"
                    className={`fn-alloc-chip ${accountTypeFilter === 'bank' ? 'active' : ''}`}
                    onClick={() => setAccountTypeFilter((p) => (p === 'bank' ? 'all' : 'bank'))}
                  >
                    <span className="fn-alloc-dot bank" />
                    <span>Bank {pctBank}%</span>
                    <span className="fn-alloc-amt">{formatCompactRupiah(bankTotal, isBalanceVisible)}</span>
                  </button>
                  <button
                    type="button"
                    className={`fn-alloc-chip ${accountTypeFilter === 'ewallet' ? 'active' : ''}`}
                    onClick={() => setAccountTypeFilter((p) => (p === 'ewallet' ? 'all' : 'ewallet'))}
                  >
                    <span className="fn-alloc-dot ewallet" />
                    <span>E-Wallet {pctEwallet}%</span>
                    <span className="fn-alloc-amt">{formatCompactRupiah(ewalletTotal, isBalanceVisible)}</span>
                  </button>
                  <button
                    type="button"
                    className={`fn-alloc-chip ${accountTypeFilter === 'cash' ? 'active' : ''}`}
                    onClick={() => setAccountTypeFilter((p) => (p === 'cash' ? 'all' : 'cash'))}
                  >
                    <span className="fn-alloc-dot cash" />
                    <span>Tunai {pctCash}%</span>
                    <span className="fn-alloc-amt">{formatCompactRupiah(cashTotal, isBalanceVisible)}</span>
                  </button>
                  {otherTotal > 0 && (
                    <button
                      type="button"
                      className={`fn-alloc-chip ${accountTypeFilter === 'other' ? 'active' : ''}`}
                      onClick={() => setAccountTypeFilter((p) => (p === 'other' ? 'all' : 'other'))}
                    >
                      <span className="fn-alloc-dot other" />
                      <span>Lainnya {pctOther}%</span>
                      <span className="fn-alloc-amt">{formatCompactRupiah(otherTotal, isBalanceVisible)}</span>
                    </button>
                  )}
                </div>
              </div>
            </section>

            {/* 4-Action Quick Command Strip (1-Tap Daily Actions) */}
            <div className="fn-quick-strip">
              <button
                type="button"
                className="fn-quick-action"
                onClick={() => openQuickTx('expense')}
              >
                <span className="fn-quick-icon expense">
                  <ArrowUpRight size={18} />
                </span>
                <span>Catat Keluar</span>
              </button>
              <button
                type="button"
                className="fn-quick-action"
                onClick={() => openQuickTx('income')}
              >
                <span className="fn-quick-icon income">
                  <ArrowDownLeft size={18} />
                </span>
                <span>Catat Masuk</span>
              </button>
              <button
                type="button"
                className="fn-quick-action"
                onClick={() => openQuickTx('transfer')}
              >
                <span className="fn-quick-icon transfer">
                  <ArrowLeftRight size={17} />
                </span>
                <span>Transfer</span>
              </button>
              <button
                type="button"
                className="fn-quick-action"
                onClick={() => setIsStatementModalOpen(true)}
              >
                <span className="fn-quick-icon statement">
                  <FileText size={17} />
                </span>
                <span>Rek. Koran</span>
              </button>
            </div>
          </div>

          {/* Wallet List Header & Clean Minimalist Filter Tabs */}
          <div className="fn-section-head">
            <h3 className="fn-section-title">
              <span>Daftar Dompet</span>
              <span className="fn-count-tag">{filteredAccounts.length}</span>
            </h3>

            <div className="fn-filter-tabs">
              <button
                type="button"
                className={`fn-filter-tab ${accountTypeFilter === 'all' ? 'active' : ''}`}
                onClick={() => setAccountTypeFilter('all')}
              >
                <span>Semua</span>
                <span className="cnt">{data.accounts.length}</span>
              </button>
              <button
                type="button"
                className={`fn-filter-tab ${accountTypeFilter === 'bank' ? 'active' : ''}`}
                onClick={() => setAccountTypeFilter((p) => (p === 'bank' ? 'all' : 'bank'))}
              >
                <span>Bank</span>
                <span className="cnt">{bankAccounts.length}</span>
              </button>
              <button
                type="button"
                className={`fn-filter-tab ${accountTypeFilter === 'ewallet' ? 'active' : ''}`}
                onClick={() => setAccountTypeFilter((p) => (p === 'ewallet' ? 'all' : 'ewallet'))}
              >
                <span>E-Wallet</span>
                <span className="cnt">{ewalletAccounts.length}</span>
              </button>
              <button
                type="button"
                className={`fn-filter-tab ${accountTypeFilter === 'cash' ? 'active' : ''}`}
                onClick={() => setAccountTypeFilter((p) => (p === 'cash' ? 'all' : 'cash'))}
              >
                <span>Tunai</span>
                <span className="cnt">{cashAccounts.length}</span>
              </button>
            </div>
          </div>

          {/* True Multi-Column Anti-Slop Wallet Cards Grid */}
          <div className="fn-wallet-grid">
            {filteredAccounts.length === 0 ? (
              <div className="empty-state-card" style={{ gridColumn: '1 / -1', padding: '32px 20px', textAlign: 'center' }}>
                <h4 style={{ fontSize: '15px', fontWeight: 800, color: '#0F172A' }}>
                  {accountTypeFilter !== 'all'
                    ? `Belum Ada ${accountTypeFilter === 'bank' ? 'Rekening Bank' : accountTypeFilter === 'ewallet' ? 'E-Wallet' : 'Uang Tunai'}`
                    : 'Belum Ada Dompet'}
                </h4>
                <p style={{ fontSize: '12.5px', color: '#64748B', maxWidth: '320px', margin: '6px auto 16px' }}>
                  {accountTypeFilter !== 'all'
                    ? 'Kamu belum memiliki dompet atau rekening di kategori ini.'
                    : 'Tambahkan rekening bank, e-wallet, atau uang tunai untuk mulai mencatat keuangan.'}
                </p>
                <div style={{ display: 'flex', gap: '8px', justifyContent: 'center' }}>
                  {accountTypeFilter !== 'all' && (
                    <button
                      type="button"
                      onClick={() => setAccountTypeFilter('all')}
                      className="fn-outline-btn"
                    >
                      Lihat Semua
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      if (accountTypeFilter !== 'all' && ['bank', 'ewallet', 'cash'].includes(accountTypeFilter)) {
                        setNewAccType(accountTypeFilter);
                      }
                      setIsAddAccountOpen(true);
                    }}
                    className="fn-primary-btn"
                  >
                    <Plus size={14} /> Tambah Dompet
                  </button>
                </div>
              </div>
            ) : (
              filteredAccounts.map((acc) => {
                const pct = totalBalance > 0 ? Math.max(0, Math.round((acc.balance / totalBalance) * 100)) : 0;
                const isBank = acc.type === 'bank';
                const isEwallet = acc.type === 'ewallet';
                const isCash = acc.type === 'cash';
                const brand = getAccountBrandInfo(acc);
                const typeLabel = isBank ? 'Rekening Bank' : isEwallet ? 'E-Wallet' : isCash ? 'Dompet Tunai' : 'Investasi';
                const shortMonogram = (brand.shortCode || acc.name.slice(0, 3)).slice(0, 4).toUpperCase();

                return (
                  <div
                    key={acc.id}
                    className="fn-wallet-card"
                    onClick={() => setSelectedAccountDetail(acc)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedAccountDetail(acc);
                      }
                    }}
                  >
                    <div className="fn-wallet-card-top">
                      <div className="fn-wallet-identity">
                        <div
                          className="fn-wallet-monogram"
                          style={{ background: brand.color || '#1665D8' }}
                        >
                          {shortMonogram}
                        </div>
                        <div className="fn-wallet-name-wrap">
                          <div className="fn-wallet-name-row">
                            <span className="fn-wallet-name">{acc.name}</span>
                            {acc.isPrimary && (
                              <span className="fn-wallet-primary-badge">
                                <Star size={9} fill="currentColor" /> Utama
                              </span>
                            )}
                          </div>
                          <div className="fn-wallet-type">
                            {typeLabel}
                            {acc.accountNumber ? ` · ${acc.accountNumber}` : ''}
                          </div>
                        </div>
                      </div>
                      <ChevronRight size={16} className="fn-wallet-chevron" />
                    </div>

                    <div className="fn-wallet-card-bottom">
                      <div className="fn-wallet-balance-row">
                        <span className="fn-wallet-balance">
                          {maskMoney(acc.balance, isBalanceVisible)}
                        </span>
                        <span className="fn-wallet-share">{pct}% aset</span>
                      </div>
                      <div className="fn-wallet-share-track">
                        <div
                          className="fn-wallet-share-fill"
                          style={{
                            width: `${Math.min(100, Math.max(pct > 0 ? 4 : 0, pct))}%`,
                            background: brand.color || '#1665D8'
                          }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Cross-Module Finance Pulse (Surface Budget, Bills, Targets & Report in 1 Click!) */}
          <section className="fn-pulse-section" aria-label="Ringkasan Modul Keuangan Lain">
            <div className="fn-section-head">
              <h3 className="fn-section-title">Status Keuangan Lainnya</h3>
            </div>

            <div className="fn-pulse-grid">
              <button
                type="button"
                className="fn-pulse-card"
                onClick={() => setFinanceSubtab('budget')}
              >
                <div className="fn-pulse-left">
                  <div className="fn-pulse-icon budget">
                    <PieChart size={18} />
                  </div>
                  <div className="fn-pulse-meta">
                    <div className="fn-pulse-label">Budget Siklus</div>
                    <div className="fn-pulse-value">{maskMoney(remainingBudget, isBalanceVisible)}</div>
                    <div className="fn-pulse-sub">
                      {isBalanceVisible ? `${percentUsed || 0}%` : '••%'} terpakai · {financialCycle.daysRemaining}h sisa
                    </div>
                  </div>
                </div>
                <ChevronRight size={15} style={{ color: '#94A3B8', flexShrink: 0 }} />
              </button>

              <button
                type="button"
                className="fn-pulse-card"
                onClick={() => setFinanceSubtab('bills')}
              >
                <div className="fn-pulse-left">
                  <div className={`fn-pulse-icon bills ${unpaidBillsCount === 0 ? 'clear' : ''}`}>
                    <Receipt size={18} />
                  </div>
                  <div className="fn-pulse-meta">
                    <div className="fn-pulse-label">Tagihan Rutin</div>
                    <div className="fn-pulse-value">
                      {unpaidBillsCount > 0 ? `${unpaidBillsCount} Belum Bayar` : 'Semua Lunas'}
                    </div>
                    <div className="fn-pulse-sub">
                      {unpaidBillsCount > 0
                        ? maskMoney(unpaidBillsTotal, isBalanceVisible)
                        : `${data.bills.length} catatan tagihan`}
                    </div>
                  </div>
                </div>
                <ChevronRight size={15} style={{ color: '#94A3B8', flexShrink: 0 }} />
              </button>

              <button
                type="button"
                className="fn-pulse-card"
                onClick={() => setFinanceSubtab('targets')}
              >
                <div className="fn-pulse-left">
                  <div className="fn-pulse-icon targets">
                    <Target size={18} />
                  </div>
                  <div className="fn-pulse-meta">
                    <div className="fn-pulse-label">Target Nabung</div>
                    <div className="fn-pulse-value">{overallTargetsPct}% Tercapai</div>
                    <div className="fn-pulse-sub">
                      {data.savingsTargets.length > 0
                        ? `${data.savingsTargets.length} celengan aktif`
                        : 'Buat target pertama'}
                    </div>
                  </div>
                </div>
                <ChevronRight size={15} style={{ color: '#94A3B8', flexShrink: 0 }} />
              </button>

              <button
                type="button"
                className="fn-pulse-card"
                onClick={() => setFinanceSubtab('report')}
              >
                <div className="fn-pulse-left">
                  <div className="fn-pulse-icon report">
                    <BarChart3 size={18} />
                  </div>
                  <div className="fn-pulse-meta">
                    <div className="fn-pulse-label">Laporan Siklus</div>
                    <div className="fn-pulse-value">{maskMoney(cycleExpenses, isBalanceVisible)}</div>
                    <div className="fn-pulse-sub">Analisis kategori & pola</div>
                  </div>
                </div>
                <ChevronRight size={15} style={{ color: '#94A3B8', flexShrink: 0 }} />
              </button>
            </div>
          </section>

          {/* Modal Tambah Dompet Baru */}
          {isAddAccountOpen && (
            <div className="modal-overlay" onClick={() => setIsAddAccountOpen(false)} style={{ zIndex: 1300 }}>
              <div className="modal-bottom-sheet" onClick={e => e.stopPropagation()}>
                <div className="sheet-handle-bar" />
                <h3 style={{ fontSize: '18px', fontWeight: 800, marginBottom: '14px' }}>Tambah Dompet / Akun Baru</h3>
                <form onSubmit={handleCreateAccount}>
                  <div className="input-group">
                    <label className="input-label">Nama Dompet / Bank</label>
                    <input
                      type="text"
                      placeholder="cth: Bank Mandiri, OVO, ShopeePay, SeaBank"
                      className="input-field"
                      value={newAccName}
                      onChange={e => setNewAccName(e.target.value)}
                      required
                    />
                  </div>

                  <div className="input-group">
                    <label className="input-label">Tipe Akun</label>
                    <select
                      className="input-field"
                      value={newAccType}
                      onChange={e => setNewAccType(e.target.value)}
                    >
                      <option value="bank">Rekening Bank</option>
                      <option value="ewallet">E-Wallet</option>
                      <option value="cash">Uang Tunai / Cash</option>
                    </select>
                  </div>

                  <div className="input-group">
                    <label className="input-label">Saldo Awal (Rp)</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="0"
                      className="input-field"
                      value={newAccBalance}
                      onChange={e => setNewAccBalance(formatRupiahNumber(e.target.value))}
                      required
                    />
                  </div>

                  <div className="input-group">
                    <label className="input-label">
                      No. Rekening / No. HP E-Wallet <span style={{ fontSize: '11px', color: '#94A3B8', fontWeight: 'normal' }}>(Opsional)</span>
                    </label>
                    <input
                      type="text"
                      placeholder="cth: 1234567890 / 08123456789"
                      className="input-field"
                      value={newAccNumber}
                      onChange={e => setNewAccNumber(e.target.value)}
                    />
                  </div>

                  <div className="input-group">
                    <label className="input-label">
                      Catatan Peruntukan <span style={{ fontSize: '11px', color: '#94A3B8', fontWeight: 'normal' }}>(Opsional)</span>
                    </label>
                    <input
                      type="text"
                      placeholder="cth: Rekening beasiswa, Tabungan darurat, Jajan harian"
                      className="input-field"
                      value={newAccNotes}
                      onChange={e => setNewAccNotes(e.target.value)}
                    />
                  </div>

                  {/* Aksen Warna & Brand Swatches */}
                  <div className="input-group">
                    <label className="input-label">
                      Aksen Warna & Brand <span style={{ fontSize: '11px', color: '#94A3B8', fontWeight: 'normal' }}>(Opsional)</span>
                    </label>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '6px' }}>
                      {COLOR_SWATCHES.map(sw => (
                        <button
                          key={sw.hex}
                          type="button"
                          onClick={() => setNewAccColor(sw.hex)}
                          style={{
                            width: '26px',
                            height: '26px',
                            borderRadius: '50%',
                            background: sw.hex,
                            border: newAccColor === sw.hex ? '2.5px solid #0F172A' : '1.5px solid rgba(0,0,0,0.1)',
                            cursor: 'pointer',
                            transform: newAccColor === sw.hex ? 'scale(1.15)' : 'none',
                            transition: 'all 0.15s ease'
                          }}
                          title={sw.name}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Opsi Jadikan Dompet Utama */}
                  <div style={{ margin: '14px 0 10px', background: '#F8FAFC', padding: '10px 12px', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13px', fontWeight: 600, color: '#0F172A' }}>
                      <input
                        type="checkbox"
                        checked={newAccIsPrimary}
                        onChange={e => setNewAccIsPrimary(e.target.checked)}
                        style={{ width: '16px', height: '16px', accentColor: '#1665D8', cursor: 'pointer' }}
                      />
                      <span>Jadikan Dompet Utama (Default Transaksi)</span>
                    </label>
                    <p style={{ fontSize: '11px', color: '#64748B', margin: '4px 0 0 24px' }}>
                      Dompet ini akan otomatis dipilih pertama kali saat kamu mencatat transaksi baru.
                    </p>
                  </div>

                  <button type="submit" className="btn-primary" style={{ marginTop: '14px' }}>
                    Simpan Dompet
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* Modal Edit Dompet */}
          {editingAccount && (
            <div className="modal-overlay" onClick={() => setEditingAccount(null)} style={{ zIndex: 1300 }}>
              <div className="modal-bottom-sheet" onClick={e => e.stopPropagation()}>
                <div className="sheet-handle-bar" />
                <h3 style={{ fontSize: '18px', fontWeight: 800, marginBottom: '14px' }}>Edit Dompet: {editingAccount.name}</h3>
                <form onSubmit={handleSaveEditAccount}>
                  <div className="input-group">
                    <label className="input-label">Nama Dompet</label>
                    <input
                      type="text"
                      className="input-field"
                      value={editAccName}
                      onChange={e => setEditAccName(e.target.value)}
                      required
                    />
                  </div>

                  <div className="input-group">
                    <label className="input-label">Koreksi Saldo (Rp)</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      className="input-field"
                      value={editAccBalance}
                      onChange={e => setEditAccBalance(formatRupiahNumber(e.target.value))}
                      required
                    />
                  </div>

                  <div className="input-group">
                    <label className="input-label">
                      No. Rekening / No. HP E-Wallet <span style={{ fontSize: '11px', color: '#94A3B8', fontWeight: 'normal' }}>(Opsional)</span>
                    </label>
                    <input
                      type="text"
                      placeholder="cth: 1234567890 / 08123456789"
                      className="input-field"
                      value={editAccNumber}
                      onChange={e => setEditAccNumber(e.target.value)}
                    />
                  </div>

                  <div className="input-group">
                    <label className="input-label">
                      Catatan Peruntukan <span style={{ fontSize: '11px', color: '#94A3B8', fontWeight: 'normal' }}>(Opsional)</span>
                    </label>
                    <input
                      type="text"
                      placeholder="cth: Rekening beasiswa, Tabungan darurat, Jajan harian"
                      className="input-field"
                      value={editAccNotes}
                      onChange={e => setEditAccNotes(e.target.value)}
                    />
                  </div>

                  {/* Aksen Warna & Brand Swatches */}
                  <div className="input-group">
                    <label className="input-label">
                      Aksen Warna & Brand <span style={{ fontSize: '11px', color: '#94A3B8', fontWeight: 'normal' }}>(Opsional)</span>
                    </label>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '6px' }}>
                      {COLOR_SWATCHES.map(sw => (
                        <button
                          key={sw.hex}
                          type="button"
                          onClick={() => setEditAccColor(sw.hex)}
                          style={{
                            width: '26px',
                            height: '26px',
                            borderRadius: '50%',
                            background: sw.hex,
                            border: editAccColor === sw.hex ? '2.5px solid #0F172A' : '1.5px solid rgba(0,0,0,0.1)',
                            cursor: 'pointer',
                            transform: editAccColor === sw.hex ? 'scale(1.15)' : 'none',
                            transition: 'all 0.15s ease'
                          }}
                          title={sw.name}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Opsi Jadikan Dompet Utama */}
                  <div style={{ margin: '14px 0 10px', background: '#F8FAFC', padding: '10px 12px', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13px', fontWeight: 600, color: '#0F172A' }}>
                      <input
                        type="checkbox"
                        checked={editAccIsPrimary}
                        onChange={e => setEditAccIsPrimary(e.target.checked)}
                        style={{ width: '16px', height: '16px', accentColor: '#1665D8', cursor: 'pointer' }}
                      />
                      <span>Jadikan Dompet Utama (Default Transaksi)</span>
                    </label>
                    <p style={{ fontSize: '11px', color: '#64748B', margin: '4px 0 0 24px' }}>
                      Dompet ini akan otomatis dipilih pertama kali saat kamu mencatat transaksi baru.
                    </p>
                  </div>

                  <button type="submit" className="btn-primary" style={{ marginTop: '14px' }}>
                    Simpan Perubahan
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Account Detail Modal Hub */}
      <AccountDetailModal
        account={selectedAccountDetail ? (data.accounts.find(a => a.id === selectedAccountDetail.id) || selectedAccountDetail) : null}
        isOpen={Boolean(selectedAccountDetail)}
        onClose={() => setSelectedAccountDetail(null)}
        transactions={data.transactions}
        totalBalance={totalBalance}
        isBalanceVisible={isBalanceVisible}
        onEdit={(acc) => openEditModal(acc)}
        onDelete={(accId, accName) => {
          handleDeleteAccount(accId, accName);
          setSelectedAccountDetail(null);
        }}
        onQuickAdd={(type) => {
          setSelectedAccountDetail(null);
          setQuickAddType(type || 'expense');
          setIsQuickAddOpen(true);
        }}
      />

      {/* Category Detail Modal */}
      <CategoryDetailModal
        category={selectedCategoryDetail ? (data.budget.categories.find(c => c.id === selectedCategoryDetail.id) || selectedCategoryDetail) : null}
        isOpen={Boolean(selectedCategoryDetail)}
        onClose={() => setSelectedCategoryDetail(null)}
        transactions={data.transactions}
        financialCycle={financialCycle}
        isBalanceVisible={isBalanceVisible}
        onEditTransaction={(tx) => {
          setSelectedCategoryDetail(null);
          setEditingTransaction(tx);
        }}
        onDeleteTransaction={(txId) => {
          deleteTransaction(txId);
        }}
        onAddTransactionForCategory={(catName) => {
          setSelectedCategoryDetail(null);
          if (setQuickAddCategory) setQuickAddCategory(catName);
          setQuickAddType('transaction');
          setIsQuickAddOpen(true);
        }}
        onOpenBudgetSettings={() => {
          setSelectedCategoryDetail(null);
          setIsBudgetSettingsOpen(true);
        }}
      />

      {/* Budget Settings & Allocation Modal */}
      <BudgetSettingsModal
        isOpen={isBudgetSettingsOpen}
        onClose={() => setIsBudgetSettingsOpen(false)}
        totalBudget={totalBudget}
        categories={data.budget.categories}
        onSave={(newTotal, updatedCategories) => {
          updateBudget(newTotal, updatedCategories);
        }}
      />

      {/* Edit Transaction Modal */}
      <EditTransactionModal
        transaction={editingTransaction}
        isOpen={Boolean(editingTransaction)}
        onClose={() => setEditingTransaction(null)}
      />

      {/* Financial Statement & Official Export Modal */}
      <FinancialStatementModal
        isOpen={isStatementModalOpen}
        onClose={() => setIsStatementModalOpen(false)}
        data={data}
        totalBalance={totalBalance}
        activeCycle={financialCycle}
      />
    </div>
  );
};
