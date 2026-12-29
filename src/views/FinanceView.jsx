import React, { useState, useMemo } from 'react';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { useApp } from '../context/AppContext';
import { FinanceReportView } from '../components/finance/FinanceReportView';
import { formatRupiahNumber, parseRupiahNumber, maskMoney, formatCompactRupiah, getRelativeDateInfo, getLocalDateString } from '../utils/formatters';
import { getBudgetMascotState } from '../utils/budgetMascot';
import SwipeableItem from '../components/common/SwipeableItem';
import EditTransactionModal from '../components/finance/EditTransactionModal';
import { AccountDetailModal } from '../components/finance/AccountDetailModal';
import { DeleteWalletModal } from '../components/finance/DeleteWalletModal';
import { WalletFormModal } from '../components/finance/WalletFormModal';
import { HistoryFilterModal, HistoryPeriodModal, getPeriodDateBounds, formatPeriodShortLabel } from '../components/finance/HistoryFilterModals';
import { CategoryDetailModal } from '../components/finance/CategoryDetailModal';
import { BudgetSettingsModal } from '../components/finance/BudgetSettingsModal';
import { FinancialStatementModal } from '../components/finance/FinancialStatementModal';
import { PayBillModal } from '../components/finance/PayBillModal';
import { BillFormModal } from '../components/finance/BillFormModal';
import { BillPaidDetailModal } from '../components/finance/BillPaidDetailModal';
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
  SlidersHorizontal,
  ChevronDown,
  X,
  Printer,
  FileText,
  Star
} from 'lucide-react';
import confetti from 'canvas-confetti';
import {
  getActiveAccounts,
  getArchivedAccounts,
  getAccountDisplayName,
  getAmbiguousTransactions,
  txInvolvesAccount,
  isAccountArchived,
  isDetachedAccountTx,
  isSourceAccountDeleted,
  isToAccountDeleted,
  isTransactionAmbiguous,
  computeAllocationPercentages,
  formatAllocationPctLabel
} from '../utils/financeLedger';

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
    editBill,
    payBill,
    unpayBill,
    deleteBill,
    addSavingsTarget,
    depositToTarget,
    deleteSavingsTarget,
    deleteTransaction,
    addAccount,
    editAccount,
    archiveAccount,
    restoreAccount,
    deleteAccount,
    setPrimaryAccount,
    resolveTransactionAccount,
    isLocalAccount,
    isDemoMode,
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

  // Precomputed spend per category in the active financial cycle (reused by Budget cards & Settings modal)
  const spentByCategory = useMemo(() => {
    const map = {};
    (data.transactions || []).forEach((t) => {
      if (t.type !== 'expense') return;
      if (!financialCycle.isDateInCycle(t.date)) return;
      const key = (t.category || '').toLowerCase();
      if (!key) return;
      map[key] = (map[key] || 0) + (Number(t.amount) || 0);
    });
    return map;
  }, [data.transactions, financialCycle]);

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

  // Bill Form, Pay & Paid-Detail modals + Filter
  const [isAddBillOpen, setIsAddBillOpen] = useState(false);
  const [editingBill, setEditingBill] = useState(null);
  const [payingBill, setPayingBill] = useState(null);
  const [paidDetailBill, setPaidDetailBill] = useState(null);
  const [billStatusFilter, setBillStatusFilter] = useState('all'); // 'all' | 'unpaid' | 'paid'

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

  // History Search, Unified Filter & Period Range (Built for 180+ real transactions)
  const [historySearch, setHistorySearch] = useState('');
  const [historyTypesFilter, setHistoryTypesFilter] = useState([]); // [] = Semua, or subset of ['expense', 'income', 'transfer']
  const [historyAccountFilter, setHistoryAccountFilter] = useState('all');
  const [historyPeriodPreset, setHistoryPeriodPreset] = useState('all'); // 'all' | '7d' | '30d' | '90d' | '1y' | 'cycle' | 'custom'
  const [historyCustomRange, setHistoryCustomRange] = useState({ start: '', end: '' });
  const [isHistoryFilterOpen, setIsHistoryFilterOpen] = useState(false);
  const [isHistoryPeriodOpen, setIsHistoryPeriodOpen] = useState(false);
  const [historyVisibleLimit, setHistoryVisibleLimit] = useState(40);

  const matchTransactionFilters = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return (tx, typesList, accountIdFilter, periodPreset, customRange) => {
      // 1. Type filter (supports multi-select; debt_out maps to expense, debt_in to income)
      if (typesList && typesList.length > 0) {
        const normalizedType =
          tx.type === 'debt_out' ? 'expense' : tx.type === 'debt_in' ? 'income' : tx.type;
        if (!typesList.includes(normalizedType)) return false;
      }

      // 2. Account filter (strictly by account ID)
      if (
        accountIdFilter &&
        accountIdFilter !== 'all' &&
        !txInvolvesAccount(tx, accountIdFilter)
      ) {
        return false;
      }

      // 3. Period filter
      if (periodPreset && periodPreset !== 'all') {
        const txDate = getLocalDateString(tx.date);
        if (!txDate) return false;
        const { start, end } = getPeriodDateBounds(periodPreset, customRange, financialCycle);
        if (start && txDate < start) return false;
        if (end && txDate > end) return false;
      }

      // 4. Search query
      if (q) {
        const srcName = getAccountDisplayName(data.accounts, tx.accountId, tx.accountName || '', { includeArchivedTag: false });
        const dstName = tx.type === 'transfer' ? getAccountDisplayName(data.accounts, tx.toAccountId, tx.toAccountName || '', { includeArchivedTag: false }) : '';
        const hay = `${tx.category || ''} ${tx.merchant || ''} ${tx.note || ''} ${srcName} ${dstName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    };
  }, [historySearch, financialCycle, data.accounts]);

  const filteredTransactions = useMemo(() => {
    return (data.transactions || []).filter((tx) =>
      matchTransactionFilters(
        tx,
        historyTypesFilter,
        historyAccountFilter,
        historyPeriodPreset,
        historyCustomRange
      )
    );
  }, [
    data.transactions,
    matchTransactionFilters,
    historyTypesFilter,
    historyAccountFilter,
    historyPeriodPreset,
    historyCustomRange
  ]);

  const activeFilterCount =
    (historyTypesFilter.length > 0 ? 1 : 0) + (historyAccountFilter !== 'all' ? 1 : 0);
  const isPeriodActive = historyPeriodPreset !== 'all';
  const hasAnyHistoryFilter =
    Boolean(historySearch.trim()) || activeFilterCount > 0 || isPeriodActive;

  const resetAllHistoryFilters = () => {
    setHistorySearch('');
    setHistoryTypesFilter([]);
    setHistoryAccountFilter('all');
    setHistoryPeriodPreset('all');
    setHistoryCustomRange({ start: '', end: '' });
    setHistoryVisibleLimit(40);
  };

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

  const activeAccounts = useMemo(() => getActiveAccounts(data.accounts || []), [data.accounts]);
  const archivedAccounts = useMemo(() => getArchivedAccounts(data.accounts || []), [data.accounts]);
  const ambiguousTransactions = useMemo(() => getAmbiguousTransactions(data.transactions || []), [data.transactions]);
  const [archiveError, setArchiveError] = useState('');
  const [resolutionDrafts, setResolutionDrafts] = useState({});

  const bankAccounts = useMemo(() => activeAccounts.filter(a => a.type === 'bank'), [activeAccounts]);
  const ewalletAccounts = useMemo(() => activeAccounts.filter(a => a.type === 'ewallet'), [activeAccounts]);
  const cashAccounts = useMemo(() => activeAccounts.filter(a => a.type === 'cash'), [activeAccounts]);
  const otherAccounts = useMemo(() => activeAccounts.filter(a => !['bank', 'ewallet', 'cash'].includes(a.type)), [activeAccounts]);

  const bankTotal = useMemo(() => bankAccounts.reduce((s, a) => s + (Number(a.balance) || 0), 0), [bankAccounts]);
  const ewalletTotal = useMemo(() => ewalletAccounts.reduce((s, a) => s + (Number(a.balance) || 0), 0), [ewalletAccounts]);
  const cashTotal = useMemo(() => cashAccounts.reduce((s, a) => s + (Number(a.balance) || 0), 0), [cashAccounts]);
  const otherTotal = useMemo(() => otherAccounts.reduce((s, a) => s + (Number(a.balance) || 0), 0), [otherAccounts]);

  const activeTotalBalance = useMemo(
    () => bankTotal + ewalletTotal + cashTotal + otherTotal,
    [bankTotal, ewalletTotal, cashTotal, otherTotal]
  );
  const archivedTotalBalance = useMemo(
    () => archivedAccounts.reduce((s, a) => s + (Number(a.balance) || 0), 0),
    [archivedAccounts]
  );

  // Use activeTotalBalance so nominal filter chips and percentages share the exact same basis (never leak remainder onto Rp 0)
  const allocPct = useMemo(
    () => computeAllocationPercentages({ bank: bankTotal, ewallet: ewalletTotal, cash: cashTotal, other: otherTotal }),
    [bankTotal, ewalletTotal, cashTotal, otherTotal]
  );
  const pctBank = allocPct.bank;
  const pctEwallet = allocPct.ewallet;
  const pctCash = allocPct.cash;
  const pctOther = allocPct.other;

  const filteredAccounts = useMemo(() => {
    if (accountTypeFilter === 'all') return activeAccounts;
    if (accountTypeFilter === 'bank') return bankAccounts;
    if (accountTypeFilter === 'ewallet') return ewalletAccounts;
    if (accountTypeFilter === 'cash') return cashAccounts;
    if (accountTypeFilter === 'other') return otherAccounts;
    return activeAccounts;
  }, [activeAccounts, accountTypeFilter, bankAccounts, ewalletAccounts, cashAccounts, otherAccounts]);

  const getBillUrgency = (dueDateStr) => {
    if (!dueDateStr) return { tone: 'scheduled', label: 'Terjadwal', diffDays: 9999 };
    const parts = String(dueDateStr).split('-').map(Number);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const due =
      parts.length === 3 && !parts.some(isNaN)
        ? new Date(parts[0], parts[1] - 1, parts[2])
        : new Date(dueDateStr);
    if (isNaN(due.getTime())) return { tone: 'scheduled', label: 'Terjadwal', diffDays: 9999 };
    const diffDays = Math.round((due.getTime() - today.getTime()) / 86400000);
    if (diffDays < 0) {
      return { tone: 'overdue', label: `Terlewat ${Math.abs(diffDays)} hari`, diffDays };
    }
    if (diffDays === 0) {
      return { tone: 'today', label: 'Jatuh Tempo Hari Ini', diffDays: 0 };
    }
    if (diffDays <= 7) {
      return { tone: 'soon', label: `H-${diffDays} hari`, diffDays };
    }
    return { tone: 'scheduled', label: `H-${diffDays} hari`, diffDays };
  };

  const unpaidBillsCount = useMemo(() => (data.bills || []).filter(b => !b.isPaid).length, [data.bills]);
  const unpaidBillsTotal = useMemo(
    () => (data.bills || []).filter(b => !b.isPaid).reduce((s, b) => s + (Number(b.amount) || 0), 0),
    [data.bills]
  );
  const paidBillsCount = useMemo(() => (data.bills || []).filter(b => b.isPaid).length, [data.bills]);
  const paidBillsTotal = useMemo(
    () => (data.bills || []).filter(b => b.isPaid).reduce((s, b) => s + (Number(b.paidAmount || b.amount) || 0), 0),
    [data.bills]
  );
  const allBillsTotal = unpaidBillsTotal + paidBillsTotal;
  const billsCompletionPct = useMemo(() => {
    const total = (data.bills || []).length;
    return total > 0 ? Math.round((paidBillsCount / total) * 100) : 0;
  }, [data.bills, paidBillsCount]);

  const sortedBills = useMemo(() => {
    const list = [...(data.bills || [])];
    return list.sort((a, b) => {
      if (Boolean(a.isPaid) !== Boolean(b.isPaid)) {
        return a.isPaid ? 1 : -1; // Unpaid always prioritized above Paid
      }
      const dateA = new Date(a.dueDate || '2099-12-31').getTime();
      const dateB = new Date(b.dueDate || '2099-12-31').getTime();
      return a.isPaid ? dateB - dateA : dateA - dateB;
    });
  }, [data.bills]);

  const filteredBills = useMemo(() => {
    if (billStatusFilter === 'unpaid') return sortedBills.filter(b => !b.isPaid);
    if (billStatusFilter === 'paid') return sortedBills.filter(b => b.isPaid);
    return sortedBills;
  }, [sortedBills, billStatusFilter]);

  const nextUrgentBill = useMemo(
    () => sortedBills.find(b => !b.isPaid) || null,
    [sortedBills]
  );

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

  const handleSaveBillForm = (billPayload) => {
    if (editingBill) {
      editBill(editingBill.id, billPayload);
      setEditingBill(null);
    } else {
      addBill({
        ...billPayload,
        recurrence: 'Bulanan',
        icon: '🧾'
      });
      setIsAddBillOpen(false);
    }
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

  const [confirmState, setConfirmState] = useState(null);
  const [deletingAccount, setDeletingAccount] = useState(null);

  const handleDeleteAccount = (accId) => {
    setArchiveError('');
    const targetAcc = (data.accounts || []).find(a => String(a.id) === String(accId));
    if (!targetAcc) return;
    if (!isAccountArchived(targetAcc) && activeAccounts.length <= 1) {
      setArchiveError('Kamu harus memiliki minimal satu dompet aktif.');
      return;
    }
    setDeletingAccount(targetAcc);
  };

  const handleDeleteTransaction = (txId, note, amount) => {
    const targetTx = (data.transactions || []).find(t => String(t.id) === String(txId));
    if (targetTx && isTransactionAmbiguous(targetTx)) {
      setArchiveError('Transaksi lama ini belum terhubung ke ID dompet yang pasti. Pilih dompetnya terlebih dahulu di daftar peringatan pada tab Dompet atau Riwayat sebelum menghapus.');
      return;
    }
    const isDetached = Boolean(targetTx && isDetachedAccountTx(targetTx));
    const hasLiveTransferSide = Boolean(
      targetTx &&
      targetTx.type === 'transfer' &&
      ((targetTx.accountId && !isSourceAccountDeleted(targetTx)) || (targetTx.toAccountId && !isToAccountDeleted(targetTx)))
    );
    const descSuffix = isDetached
      ? hasLiveTransferSide
        ? 'Salah satu dompet sudah dihapus. Hanya saldo dompet yang masih aktif yang akan dikoreksi.'
        : 'Dompet asal sudah dihapus, jadi saldo dompet lain tidak berubah.'
      : 'Saldo dompet akan otomatis dikoreksi.';

    setConfirmState({
      title: 'Hapus Transaksi?',
      description: `Transaksi "${note || 'Transaksi'}" sebesar Rp ${Number(amount || 0).toLocaleString('id-ID')} akan dihapus. ${descSuffix}`,
      onConfirm: async () => {
        const res = await deleteTransaction(txId, true);
        if (res && res.success === false) {
          setArchiveError(res.error || 'Gagal menghapus transaksi.');
        }
        setConfirmState(null);
      }
    });
  };

  const handleDeleteBill = (billId, title) => {
    setConfirmState({
      title: 'Hapus Tagihan?',
      description: `Tagihan "${title}" akan dihapus permanen.`,
      onConfirm: () => {
        deleteBill(billId);
        setConfirmState(null);
      }
    });
  };

  const handleDeleteTarget = (targetId, title) => {
    setConfirmState({
      title: 'Hapus Target Celengan?',
      description: `Target celengan "${title}" akan dihapus permanen.`,
      onConfirm: () => {
        deleteSavingsTarget(targetId);
        setConfirmState(null);
      }
    });
  };

  const desktopMeta = {
    accounts: {
      title: 'Dompet & Kekayaan',
      desc: isDemoMode
        ? `${activeAccounts.length} dompet simulasi · Mode Demo (tidak disimpan)`
        : isLocalAccount
        ? `${activeAccounts.length} dompet aktif · Tersimpan di perangkat ini, belum tersinkron ke cloud`
        : `${activeAccounts.length} rekening & dompet aktif`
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
          aria-current={financeSubtab === 'accounts' ? 'page' : undefined}
          className={`fn-dock-item ${financeSubtab === 'accounts' ? 'active' : ''}`}
          onClick={() => setFinanceSubtab('accounts')}
        >
          <Wallet size={14} />
          <span className="fn-dock-label">Dompet</span>
          <span className="fn-dock-badge">{data.accounts.length}</span>
        </button>
        <button
          type="button"
          aria-current={financeSubtab === 'budget' ? 'page' : undefined}
          className={`fn-dock-item ${financeSubtab === 'budget' ? 'active' : ''}`}
          onClick={() => setFinanceSubtab('budget')}
        >
          <PieChart size={14} />
          <span className="fn-dock-label">Budget</span>
        </button>
        <button
          type="button"
          aria-current={financeSubtab === 'history' ? 'page' : undefined}
          className={`fn-dock-item ${financeSubtab === 'history' ? 'active' : ''}`}
          onClick={() => setFinanceSubtab('history')}
        >
          <History size={14} />
          <span className="fn-dock-label">Riwayat</span>
          {data.transactions.length > 0 && (
            <span className="fn-dock-badge">
              {data.transactions.length > 99 ? '99+' : data.transactions.length}
            </span>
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
                <span>Atur Alokasi</span>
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
          {financeSubtab === 'report' && (
            <button type="button" className="fn-outline-btn" onClick={() => setIsStatementModalOpen(true)}>
              <FileText size={14} />
              <span>Export Rekening Koran</span>
            </button>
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
            <div className="section-header-row fn-budget-sec-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <h3 className="section-title" style={{ margin: 0 }}>Kategori Budget</h3>
                <span className="budget-count-chip">{data.budget.categories.length}</span>
              </div>
              <button
                type="button"
                className="budget-manage-btn fn-budget-manage-btn"
                onClick={() => setIsBudgetSettingsOpen(true)}
                title="Atur persentase & alokasi budget"
              >
                <Sliders size={13} strokeWidth={2.2} />
                <span>Atur Alokasi</span>
              </button>
            </div>

            <div className="budget-categories-list fn-budget-cat-grid">
              {data.budget.categories.map(cat => {
                const spentInCat = spentByCategory[(cat.name || '').toLowerCase()] || 0;

                const catBudget = Number(cat.budget) || 0;
                const catPercent = catBudget > 0 ? Math.round((spentInCat / catBudget) * 100) : 0;
                const allocShare =
                  cat.percentage !== undefined && cat.percentage !== null
                    ? Number(cat.percentage)
                    : totalBudget > 0
                    ? Math.round((catBudget / totalBudget) * 100)
                    : 0;
                const catRemaining = Math.max(0, catBudget - spentInCat);
                const isOver = spentInCat > catBudget;

                return (
                  <div
                    key={cat.id}
                    className={`budget-category-card fn-budget-cat-card ${isOver ? 'is-over' : ''}`}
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
                          <CategoryIcon category={cat.name} icon={cat.icon} size={34} />
                        </div>
                        <div className="fn-budget-cat-title-stack">
                          <span className="budget-cat-name" title={cat.name}>
                            {cat.name}
                          </span>
                          <span className="fn-budget-cat-share">
                            Alokasi {allocShare}% dari plafon
                          </span>
                        </div>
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
                          aria-label={`Catat pengeluaran di ${cat.name}`}
                        >
                          <Plus size={13} />
                        </button>
                        <ChevronRight size={14} className="budget-cat-chevron" />
                      </div>
                    </div>

                    {/* Middle Row: Progress Bar */}
                    <div className="budget-cat-progress-track fn-budget-cat-track">
                      <div
                        className="budget-cat-progress-bar"
                        style={{
                          width: `${Math.min(100, catBudget > 0 ? catPercent : 0)}%`,
                          minWidth: spentInCat > 0 ? '6px' : '0px',
                          background: isOver
                            ? '#EF4444'
                            : catPercent > 80
                            ? '#F59E0B'
                            : '#10B981'
                        }}
                      />
                    </div>

                    {/* Bottom Row: Clear, tabular financial figures */}
                    <div className="budget-cat-footer-row fn-budget-cat-footer">
                      <div className="budget-cat-figure-col">
                        <span className="figure-label">Terpakai</span>
                        <span className="figure-value spent">{maskMoney(spentInCat, isBalanceVisible)}</span>
                      </div>

                      <div className="budget-cat-figure-col align-right">
                        {isOver ? (
                          <>
                            <span className="figure-label over">Lebih</span>
                            <span className="figure-value over">
                              +{maskMoney(spentInCat - catBudget, isBalanceVisible)}
                            </span>
                          </>
                        ) : (
                          <>
                            <span className="figure-label">Sisa</span>
                            <span className="figure-value remaining">
                              {maskMoney(catRemaining, isBalanceVisible)}
                            </span>
                            <span className="figure-subtotal fn-budget-subtotal">
                              / {maskMoney(catBudget, isBalanceVisible)}
                            </span>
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

      {/* 2. RIWAYAT TRANSAKSI (Searchable, Period & Unified Filter Ledger) */}
      {financeSubtab === 'history' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div className="section-header-row fn-mobile-only-header" style={{ alignItems: 'center', marginBottom: 0 }}>
            <div>
              <h3 className="section-title">Semua Transaksi</h3>
              <span style={{ fontSize: '11.5px', color: '#64748B', fontWeight: 600 }}>
                {hasAnyHistoryFilter
                  ? `${filteredTransactions.length} dari ${data.transactions.length} transaksi`
                  : `${data.transactions.length} catatan arus kas`}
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
              {/* Search, Period & Unified Filter Toolbar + 2-Column Financial Summary */}
              <div className="fn-history-controls">
                <div className="fn-history-toolbar">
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

                  <div className="fn-toolbar-actions">
                    <button
                      type="button"
                      className={`fn-toolbar-btn ${isPeriodActive ? 'active' : ''}`}
                      onClick={() => setIsHistoryPeriodOpen(true)}
                      title="Pilih periode riwayat transaksi"
                    >
                      <Calendar size={14} />
                      <span>{formatPeriodShortLabel(historyPeriodPreset, historyCustomRange, financialCycle)}</span>
                      <ChevronDown size={13} style={{ opacity: 0.7 }} />
                    </button>

                    <button
                      type="button"
                      className={`fn-toolbar-btn ${activeFilterCount > 0 ? 'active' : ''}`}
                      onClick={() => setIsHistoryFilterOpen(true)}
                      title="Filter tipe transaksi & dompet"
                    >
                      <SlidersHorizontal size={14} />
                      <span>Filter</span>
                      {activeFilterCount > 0 && (
                        <span className="fn-toolbar-badge">{activeFilterCount}</span>
                      )}
                    </button>
                  </div>
                </div>

                {/* Clean 2-Column Financial Summary Strip with Subtle Divider */}
                <div className="fn-history-summary-strip">
                  <div className="fn-hsum-item">
                    <span className="fn-hsum-label">Masuk</span>
                    <span className="fn-hsum-val income">
                      +{maskMoney(historySummary.totalIn, isBalanceVisible)}
                    </span>
                  </div>
                  <div className="fn-hsum-divider" aria-hidden="true" />
                  <div className="fn-hsum-item">
                    <span className="fn-hsum-label">Keluar</span>
                    <span className="fn-hsum-val expense">
                      -{maskMoney(historySummary.totalOut, isBalanceVisible)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Minimal Ledger Meta Bar (Active chips when filtered + subtle count) */}
              <div className="fn-ledger-meta-bar">
                <div className="fn-active-chips">
                  {isPeriodActive && (
                    <button
                      type="button"
                      className="fn-active-chip"
                      onClick={() => {
                        setHistoryPeriodPreset('all');
                        setHistoryCustomRange({ start: '', end: '' });
                        setHistoryVisibleLimit(40);
                      }}
                      title="Hapus filter periode"
                    >
                      <Calendar size={11} />
                      <span>{formatPeriodShortLabel(historyPeriodPreset, historyCustomRange, financialCycle)}</span>
                      <X size={11} />
                    </button>
                  )}

                  {historyTypesFilter.map((tId) => {
                    const labelMap = { expense: 'Pengeluaran', income: 'Pemasukan', transfer: 'Transfer' };
                    return (
                      <button
                        key={tId}
                        type="button"
                        className="fn-active-chip"
                        onClick={() => {
                          setHistoryTypesFilter((prev) => prev.filter((x) => x !== tId));
                          setHistoryVisibleLimit(40);
                        }}
                        title={`Hapus filter ${labelMap[tId]}`}
                      >
                        <span>{labelMap[tId]}</span>
                        <X size={11} />
                      </button>
                    );
                  })}

                  {historyAccountFilter !== 'all' && (
                    <button
                      type="button"
                      className="fn-active-chip"
                      onClick={() => {
                        setHistoryAccountFilter('all');
                        setHistoryVisibleLimit(40);
                      }}
                      title="Hapus filter dompet"
                    >
                      <span>{getAccountDisplayName(data.accounts, historyAccountFilter, 'Dompet')}</span>
                      <X size={11} />
                    </button>
                  )}
                </div>

                <div className="fn-ledger-count-wrap">
                  {hasAnyHistoryFilter && (
                    <button
                      type="button"
                      className="fn-inline-reset-link"
                      onClick={resetAllHistoryFilters}
                    >
                      Reset
                    </button>
                  )}
                  <span className="fn-ledger-count">
                    {hasAnyHistoryFilter
                      ? `${filteredTransactions.length} dari ${data.transactions.length} transaksi`
                      : `${data.transactions.length} transaksi`}
                  </span>
                </div>
              </div>

              {filteredTransactions.length === 0 ? (
                <div className="empty-state-card" style={{ padding: '28px 20px', textAlign: 'center' }}>
                  <h4 style={{ fontSize: '15px', fontWeight: 800, color: '#0F172A', marginBottom: '6px' }}>
                    Tidak ada transaksi yang cocok
                  </h4>
                  <p style={{ fontSize: '12.5px', color: '#64748B', marginBottom: '14px' }}>
                    Coba ubah rentang periode, kata kunci pencarian, atau filter yang aktif.
                  </p>
                  <button
                    type="button"
                    className="fn-outline-btn"
                    onClick={resetAllHistoryFilters}
                  >
                    Tampilkan Semua Transaksi
                  </button>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>

              {sortedDateGroups.map(([date, txs]) => {
                const dayExpense = txs
                  .filter(t => t.type === 'expense' || t.type === 'debt_out')
                  .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
                const dayIncome = txs
                  .filter(t => t.type === 'income' || t.type === 'debt_in')
                  .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);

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
                      {dayExpense > 0 ? (
                        <span style={{ color: '#B91C1C', fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>
                          -{maskMoney(dayExpense, isBalanceVisible)}
                        </span>
                      ) : dayIncome > 0 ? (
                        <span style={{ color: '#047857', fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>
                          +{maskMoney(dayIncome, isBalanceVisible)}
                        </span>
                      ) : null}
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
                                    {tx.type === 'transfer' && (tx.toAccountId || tx.toAccountName)
                                      ? `${getAccountDisplayName(data.accounts, tx.accountId, tx.accountName || '?')} ➔ ${getAccountDisplayName(data.accounts, tx.toAccountId, tx.toAccountName || '?')}`
                                      : getAccountDisplayName(data.accounts, tx.accountId, tx.accountName || 'Perlu pilih dompet')}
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

      {/* 4. TAGIHAN RUTIN TERINTEGRASI DOMPET & RIWAYAT */}
      {financeSubtab === 'bills' && (
        <div className="fn-bills-root">
          {/* Asymmetric Executive Top Summary Grid (Full-Width Balanced) */}
          <div className="fn-bills-top-grid">
            {/* Primary Obsidian-Ink Hero Card */}
            <div className="fn-bills-hero">
              <div className="fn-bills-hero-head">
                <div className="fn-bills-hero-tag">
                  <span className={`fn-bills-dot ${unpaidBillsCount > 0 ? 'alert' : 'safe'}`} />
                  <span>Total Belum Dibayar</span>
                </div>
                <span className={`fn-bills-hero-pill ${unpaidBillsCount > 0 ? 'alert' : 'safe'}`}>
                  {unpaidBillsCount > 0
                    ? `${unpaidBillsCount} tagihan aktif`
                    : 'Semua lunas'}
                </span>
              </div>

              <div className="fn-bills-hero-amount">
                {maskMoney(unpaidBillsTotal, isBalanceVisible)}
              </div>

              {/* Settlement Progress Track */}
              <div className="fn-bills-progress-block">
                <div className="fn-bills-progress-meta">
                  <span>Progres pelunasan</span>
                  <strong>
                    {paidBillsCount} / {(data.bills || []).length} tagihan ({billsCompletionPct}%)
                  </strong>
                </div>
                <div className="fn-bills-progress-track">
                  <div
                    className="fn-bills-progress-fill"
                    style={{ width: `${billsCompletionPct}%` }}
                  />
                </div>
              </div>

              <div className="fn-bills-hero-metrics">
                <div className="fn-bills-metric">
                  <span>Sudah Lunas</span>
                  <strong className="paid">{maskMoney(paidBillsTotal, isBalanceVisible)}</strong>
                </div>
                <div className="fn-bills-metric-div" />
                <div className="fn-bills-metric align-right">
                  <span>Total Catatan Tagihan</span>
                  <strong>{maskMoney(allBillsTotal, isBalanceVisible)}</strong>
                </div>
              </div>
            </div>

            {/* Secondary Actionable Urgency Card */}
            <div className="fn-bills-urgency-card">
              {nextUrgentBill ? (() => {
                const urgency = getBillUrgency(nextUrgentBill.dueDate);
                const urgentTitle = nextUrgentBill.title || nextUrgentBill.name || 'Tagihan';
                return (
                  <>
                    <div className="fn-bills-urgency-top">
                      <span className="fn-bills-urgency-eyebrow">Prioritas Terdekat</span>
                      <span className={`fn-urgency-pill ${urgency.tone}`}>
                        <Clock size={11} />
                        <span>{urgency.label}</span>
                      </span>
                    </div>

                    <div className="fn-bills-urgency-body">
                      <h4 className="fn-bills-urgency-title">{urgentTitle}</h4>
                      <div className="fn-bills-urgency-sub">
                        Jatuh tempo{' '}
                        {nextUrgentBill.dueDate
                          ? new Date(nextUrgentBill.dueDate).toLocaleDateString('id-ID', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric'
                            })
                          : '-'}
                        {nextUrgentBill.category ? ` · ${nextUrgentBill.category}` : ''}
                      </div>
                      <div className="fn-bills-urgency-amount">
                        {maskMoney(nextUrgentBill.amount, isBalanceVisible)}
                      </div>
                    </div>

                    <button
                      type="button"
                      className="fn-primary-btn fn-bills-urgency-cta"
                      onClick={() => setPayingBill(nextUrgentBill)}
                    >
                      <Wallet size={14} />
                      <span>Bayar Sekarang</span>
                    </button>
                  </>
                );
              })() : (
                <div className="fn-bills-allclear">
                  <div className="fn-bills-allclear-icon">
                    <ShieldCheck size={22} />
                  </div>
                  <h4>Semua Tagihan Aman</h4>
                  <p>
                    {(data.bills || []).length > 0
                      ? 'Seluruh tagihan pada daftar saat ini sudah lunas. Kamu bebas dari denda jatuh tempo.'
                      : 'Tambahkan jadwal kost, Wi-Fi, atau UKT untuk memantau jatuh tempo dan membayar langsung dari dompet.'}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Mobile Section Header */}
          <div className="section-header-row fn-mobile-only-header" style={{ marginBottom: 0 }}>
            <h3 className="section-title">Tagihan Rutin</h3>
            <button
              type="button"
              className="fn-primary-btn"
              onClick={() => setIsAddBillOpen(true)}
            >
              <Plus size={14} /> Tambah
            </button>
          </div>

          {/* Filter Toolbar (Semua / Belum Bayar / Lunas) */}
          {(data.bills || []).length > 0 && (
            <div className="fn-bills-toolbar">
              <div className="fn-filter-tabs">
                <button
                  type="button"
                  className={`fn-filter-tab ${billStatusFilter === 'all' ? 'active' : ''}`}
                  onClick={() => setBillStatusFilter('all')}
                >
                  <span>Semua</span>
                  <span className="cnt">{(data.bills || []).length}</span>
                </button>
                <button
                  type="button"
                  className={`fn-filter-tab ${billStatusFilter === 'unpaid' ? 'active' : ''}`}
                  onClick={() => setBillStatusFilter('unpaid')}
                >
                  <span>Belum Bayar</span>
                  <span className="cnt">{unpaidBillsCount}</span>
                </button>
                <button
                  type="button"
                  className={`fn-filter-tab ${billStatusFilter === 'paid' ? 'active' : ''}`}
                  onClick={() => setBillStatusFilter('paid')}
                >
                  <span>Lunas</span>
                  <span className="cnt">{paidBillsCount}</span>
                </button>
              </div>
              <span className="fn-bills-sync-hint">
                Pembayaran otomatis masuk kategori <strong>Tagihan &amp; utilitas</strong>
              </span>
            </div>
          )}

          {/* Bills List / Anti-Slop Empty States */}
          {(data.bills || []).length === 0 ? (
            <div className="fn-bills-empty">
              <div className="fn-bills-empty-icon">
                <Receipt size={24} />
              </div>
              <h4>Belum Ada Tagihan Rutin</h4>
              <p>
                Catat tagihan kos, SPP/UKT, Wi-Fi, listrik, atau langganan agar pembayaran tercatat otomatis ke dompet &amp; budget.
              </p>
              <button
                type="button"
                className="fn-primary-btn"
                onClick={() => setIsAddBillOpen(true)}
              >
                <Plus size={15} />
                <span>Catat Tagihan Pertama</span>
              </button>
            </div>
          ) : filteredBills.length === 0 ? (
            <div className="fn-bills-empty compact">
              <div className="fn-bills-empty-icon">
                <CheckCircle2 size={22} />
              </div>
              <h4>
                {billStatusFilter === 'unpaid'
                  ? 'Tidak Ada Tagihan Menunggu'
                  : 'Belum Ada Tagihan yang Lunas'}
              </h4>
              <p>
                {billStatusFilter === 'unpaid'
                  ? 'Semua tagihanmu sudah berstatus lunas.'
                  : 'Klik Bayar pada tagihan aktif untuk mulai mencatat pelunasan dari dompet.'}
              </p>
              <button
                type="button"
                className="fn-outline-btn"
                onClick={() => setBillStatusFilter('all')}
              >
                Tampilkan Semua Tagihan
              </button>
            </div>
          ) : (
            <div className="fn-bills-grid">
              {filteredBills.map(bill => {
                const billTitle = bill.title || bill.name || 'Tagihan';
                const urgency = getBillUrgency(bill.dueDate);
                const formattedDue = bill.dueDate
                  ? new Date(bill.dueDate).toLocaleDateString('id-ID', {
                      day: 'numeric',
                      month: 'short'
                    })
                  : '-';
                const formattedPaidAt = bill.paidAt
                  ? new Date(bill.paidAt).toLocaleDateString('id-ID', {
                      day: 'numeric',
                      month: 'short'
                    })
                  : null;

                return (
                  <div
                    key={bill.id}
                    className={`fn-bill-card-v2 ${bill.isPaid ? 'is-paid' : ''} ${
                      !bill.isPaid ? `tone-${urgency.tone}` : ''
                    }`}
                  >
                    <div className="fn-bill-v2-top">
                      <div className="fn-bill-v2-identity">
                        <div className={`fn-bill-icon-box ${bill.isPaid ? 'paid' : urgency.tone}`}>
                          {bill.isPaid ? <CheckCircle2 size={18} /> : <Receipt size={18} />}
                        </div>
                        <div className="fn-bill-v2-text">
                          <h4 className="fn-bill-v2-title" title={billTitle}>
                            {billTitle}
                          </h4>
                          <div className="fn-bill-v2-meta">
                            <span>Jatuh tempo {formattedDue}</span>
                            {bill.category && (
                              <>
                                <span>·</span>
                                <span>{bill.category}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      {!bill.isPaid ? (
                        <span className={`fn-urgency-pill ${urgency.tone}`}>
                          {urgency.label}
                        </span>
                      ) : (
                        <span className="fn-bill-provenance-pill">
                          {(bill.paidAccountId || bill.paidAccountName)
                            ? `Via ${getAccountDisplayName(data.accounts, bill.paidAccountId, bill.paidAccountName)}${formattedPaidAt ? ` · ${formattedPaidAt}` : ''}`
                            : 'Tercatat Lunas'}
                        </span>
                      )}
                    </div>

                    <div className="fn-bill-v2-bottom">
                      <div className="fn-bill-v2-amount-wrap">
                        <span className={`fn-bill-v2-amount ${bill.isPaid ? 'paid' : ''}`}>
                          {maskMoney(bill.isPaid ? (bill.paidAmount || bill.amount) : bill.amount, isBalanceVisible)}
                        </span>
                      </div>

                      <div className="fn-bill-v2-actions">
                        {!bill.isPaid ? (
                          <>
                            <button
                              type="button"
                              className="fn-bill-cta-pay"
                              onClick={() => setPayingBill(bill)}
                            >
                              <Wallet size={13} />
                              <span>Bayar</span>
                            </button>
                            <button
                              type="button"
                              className="fn-icon-edit-btn"
                              onClick={() => setEditingBill(bill)}
                              title="Edit Tagihan"
                              aria-label={`Edit ${billTitle}`}
                            >
                              <Edit2 size={14} />
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            className="fn-bill-pay-btn paid"
                            onClick={() => setPaidDetailBill(bill)}
                            title="Lihat detail pelunasan atau batalkan lunas"
                          >
                            <CheckCircle2 size={13} />
                            <span>Lunas</span>
                          </button>
                        )}
                        <button
                          type="button"
                          className="fn-icon-del-btn"
                          onClick={() => handleDeleteBill(bill.id, billTitle)}
                          title="Hapus Tagihan"
                          aria-label={`Hapus ${billTitle}`}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 5. TARGET TABUNGAN DENGAN OPSI HAPUS */}
      {financeSubtab === 'targets' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Savings Targets Summary Strip */}
          <div className="fn-kpi-mini-row cols-2">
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

          <div className="section-header-row fn-mobile-only-header" style={{ marginBottom: 0 }}>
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
                  <div key={target.id} className="fn-target-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
                      <div style={{ display: 'flex', gap: '12px', alignItems: 'center', minWidth: 0 }}>
                        <div className="fn-target-icon-box">
                          <Target size={19} />
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <h4 style={{ fontSize: '15px', fontWeight: 800, color: '#0F172A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {target.title}
                          </h4>
                          <div style={{ fontSize: '11.5px', color: '#64748B', marginTop: '1px' }}>
                            Target: {target.deadline}
                          </div>
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                        <span style={{ fontSize: '13.5px', fontWeight: 800, color: percent >= 100 ? '#059669' : '#1665D8' }}>
                          {percent}%
                        </span>
                        <button
                          type="button"
                          className="fn-icon-del-btn"
                          onClick={() => handleDeleteTarget(target.id, target.title)}
                          title="Hapus Target"
                          aria-label="Hapus Target"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>

                    <div className="progress-bar-container" style={{ margin: 0 }}>
                      <div className="progress-bar-fill success" style={{ width: `${percent}%` }} />
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px' }}>
                      <div>
                        <span style={{ fontSize: '11px', color: '#64748B' }}>Terkumpul </span>
                        <strong style={{ color: '#059669' }}>{maskMoney(target.currentAmount, isBalanceVisible)}</strong>
                      </div>
                      <div>
                        <span style={{ fontSize: '11px', color: '#64748B' }}>Kurang </span>
                        <strong style={{ color: '#334155' }}>{maskMoney(remaining, isBalanceVisible)}</strong>
                      </div>
                    </div>

                    <button
                      type="button"
                      className="fn-outline-btn"
                      style={{ width: '100%', height: '38px', borderColor: '#BFDBFE', background: '#EFF6FF', color: '#1665D8' }}
                      onClick={() => setDepositModalTarget(target)}
                    >
                      <Plus size={14} /> Tambah Setoran
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* Modal Setoran (Precision Dialog) */}
          {depositModalTarget && (
            <div className="fn-dialog-overlay" onClick={() => setDepositModalTarget(null)}>
              <div
                className="fn-dialog-shell"
                role="dialog"
                aria-modal="true"
                aria-label="Tambah Setoran Tabungan"
                onClick={e => e.stopPropagation()}
              >
                <div className="fn-modal-header">
                  <div>
                    <h3 className="fn-modal-title">Setor ke &ldquo;{depositModalTarget.title}&rdquo;</h3>
                    <p className="fn-modal-subtitle">Tambahkan progres celengan target impianmu</p>
                  </div>
                  <button type="button" className="fn-modal-close" onClick={() => setDepositModalTarget(null)} aria-label="Tutup">
                    <X size={17} />
                  </button>
                </div>
                <form onSubmit={handleDepositSubmit} style={{ display: 'contents' }}>
                  <div className="fn-modal-body">
                    <div className="fn-field">
                      <label className="fn-field-label">Nominal Setoran</label>
                      <div className="fn-input-prefix-wrap">
                        <span className="fn-input-prefix">Rp</span>
                        <input
                          type="text"
                          inputMode="numeric"
                          placeholder="50.000"
                          className="fn-input has-prefix"
                          value={depositAmount}
                          onChange={e => setDepositAmount(formatRupiahNumber(e.target.value))}
                          required
                          autoFocus
                        />
                      </div>
                    </div>
                    <div className="fn-field">
                      <label className="fn-field-label">
                        <span>Keterangan</span>
                        <span className="fn-field-optional">Opsional</span>
                      </label>
                      <input
                        type="text"
                        placeholder="cth: Sisa jajan minggu ini"
                        className="fn-input"
                        value={depositNote}
                        onChange={e => setDepositNote(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="fn-modal-footer">
                    <button type="button" className="fn-outline-btn" onClick={() => setDepositModalTarget(null)}>
                      Batal
                    </button>
                    <button type="submit" className="fn-primary-btn">
                      Konfirmasi Setoran
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Modal Buat Target (Precision Dialog) */}
          {isAddTargetOpen && (
            <div className="fn-dialog-overlay" onClick={() => setIsAddTargetOpen(false)}>
              <div
                className="fn-dialog-shell"
                role="dialog"
                aria-modal="true"
                aria-label="Buat Target Baru"
                onClick={e => e.stopPropagation()}
              >
                <div className="fn-modal-header">
                  <div>
                    <h3 className="fn-modal-title">Buat Target Celengan Baru</h3>
                    <p className="fn-modal-subtitle">Tentukan tujuan dan target nominal tabunganmu</p>
                  </div>
                  <button type="button" className="fn-modal-close" onClick={() => setIsAddTargetOpen(false)} aria-label="Tutup">
                    <X size={17} />
                  </button>
                </div>
                <form onSubmit={handleCreateTarget} style={{ display: 'contents' }}>
                  <div className="fn-modal-body">
                    <div className="fn-field">
                      <label className="fn-field-label">Nama Target Impian</label>
                      <input
                        type="text"
                        placeholder="cth: Beli Laptop Baru, Dana Darurat"
                        className="fn-input"
                        value={newTargetTitle}
                        onChange={e => setNewTargetTitle(e.target.value)}
                        required
                        autoFocus
                      />
                    </div>
                    <div className="fn-form-row-2">
                      <div className="fn-field">
                        <label className="fn-field-label">Target Nominal</label>
                        <div className="fn-input-prefix-wrap">
                          <span className="fn-input-prefix">Rp</span>
                          <input
                            type="text"
                            inputMode="numeric"
                            placeholder="5.000.000"
                            className="fn-input has-prefix"
                            value={newTargetAmount}
                            onChange={e => setNewTargetAmount(formatRupiahNumber(e.target.value))}
                            required
                          />
                        </div>
                      </div>
                      <div className="fn-field">
                        <label className="fn-field-label">
                          <span>Target Tanggal</span>
                          <span className="fn-field-optional">Opsional</span>
                        </label>
                        <input
                          type="date"
                          className="fn-input"
                          value={newTargetDeadline}
                          onChange={e => setNewTargetDeadline(e.target.value)}
                        />
                      </div>
                    </div>
                  </div>
                  <div className="fn-modal-footer">
                    <button type="button" className="fn-outline-btn" onClick={() => setIsAddTargetOpen(false)}>
                      Batal
                    </button>
                    <button type="submit" className="fn-primary-btn">
                      Simpan Target
                    </button>
                  </div>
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
                      className="fn-wealth-ghost-btn fn-mobile-only-header"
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

                <div className="fn-wealth-subtitle-row">
                  <div className="fn-wealth-subtitle">
                    {accountTypeFilter !== 'all' ? (
                      `Filter: ${filteredAccounts.length} akun ${accountTypeFilter === 'bank' ? 'Bank' : accountTypeFilter === 'ewallet' ? 'E-Wallet' : accountTypeFilter === 'cash' ? 'Tunai' : 'Lainnya'}`
                    ) : (
                      <span className="fn-mobile-only-header">
                        {isDemoMode
                          ? `${activeAccounts.length} dompet simulasi · Mode Demo`
                          : isLocalAccount
                          ? `${activeAccounts.length} dompet aktif · Tersimpan di perangkat ini, belum tersinkron ke cloud`
                          : `${activeAccounts.length} rekening & dompet aktif`}
                      </span>
                    )}
                    {archivedAccounts.length > 0 && (
                      <div style={{ marginTop: 2, fontSize: 11.5, color: 'rgba(255, 255, 255, 0.86)' }}>
                        Termasuk {archivedAccounts.length} arsip ({maskMoney(archivedTotalBalance, isBalanceVisible)}). Kategori hanya hitung dompet aktif.
                      </div>
                    )}
                  </div>
                  {accountTypeFilter !== 'all' && (
                    <button
                      type="button"
                      className="fn-wealth-reset-btn"
                      onClick={() => setAccountTypeFilter('all')}
                    >
                      <X size={11} strokeWidth={2.5} />
                      <span>Reset</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Clean Segmented Allocation Bar + Equal-Width Interactive Metric Tiles */}
              <div className="fn-alloc-wrap">
                <div className="fn-alloc-track" aria-hidden="true">
                  {pctBank > 0 && (
                    <div
                      className={`fn-alloc-seg bank ${accountTypeFilter !== 'all' && accountTypeFilter !== 'bank' ? 'is-dimmed' : ''} ${accountTypeFilter === 'bank' ? 'is-selected' : ''}`}
                      style={{ flexGrow: pctBank }}
                      onClick={() => setAccountTypeFilter((p) => (p === 'bank' ? 'all' : 'bank'))}
                      title={`Bank: ${maskMoney(bankTotal, isBalanceVisible)} (${pctBank}%)`}
                    />
                  )}
                  {pctEwallet > 0 && (
                    <div
                      className={`fn-alloc-seg ewallet ${accountTypeFilter !== 'all' && accountTypeFilter !== 'ewallet' ? 'is-dimmed' : ''} ${accountTypeFilter === 'ewallet' ? 'is-selected' : ''}`}
                      style={{ flexGrow: pctEwallet }}
                      onClick={() => setAccountTypeFilter((p) => (p === 'ewallet' ? 'all' : 'ewallet'))}
                      title={`E-Wallet: ${maskMoney(ewalletTotal, isBalanceVisible)} (${pctEwallet}%)`}
                    />
                  )}
                  {pctCash > 0 && (
                    <div
                      className={`fn-alloc-seg cash ${accountTypeFilter !== 'all' && accountTypeFilter !== 'cash' ? 'is-dimmed' : ''} ${accountTypeFilter === 'cash' ? 'is-selected' : ''}`}
                      style={{ flexGrow: pctCash }}
                      onClick={() => setAccountTypeFilter((p) => (p === 'cash' ? 'all' : 'cash'))}
                      title={`Tunai: ${maskMoney(cashTotal, isBalanceVisible)} (${pctCash}%)`}
                    />
                  )}
                  {pctOther > 0 && (
                    <div
                      className={`fn-alloc-seg other ${accountTypeFilter !== 'all' && accountTypeFilter !== 'other' ? 'is-dimmed' : ''} ${accountTypeFilter === 'other' ? 'is-selected' : ''}`}
                      style={{ flexGrow: pctOther }}
                      onClick={() => setAccountTypeFilter((p) => (p === 'other' ? 'all' : 'other'))}
                      title={`Lainnya: ${maskMoney(otherTotal, isBalanceVisible)} (${pctOther}%)`}
                    />
                  )}
                </div>

                <div className={`fn-alloc-legend ${otherTotal > 0 ? 'has-other' : ''}`}>
                  <button
                    type="button"
                    aria-pressed={accountTypeFilter === 'bank'}
                    aria-label={`Filter Bank: ${pctBank}%, ${maskMoney(bankTotal, isBalanceVisible)}`}
                    title={`Bank: ${maskMoney(bankTotal, isBalanceVisible)} (${pctBank}%)`}
                    className={`fn-alloc-chip ${accountTypeFilter === 'bank' ? 'active' : ''} ${accountTypeFilter !== 'all' && accountTypeFilter !== 'bank' ? 'is-dimmed' : ''}`}
                    onClick={() => setAccountTypeFilter((p) => (p === 'bank' ? 'all' : 'bank'))}
                  >
                    <span className="fn-alloc-chip-top">
                      <span className="fn-alloc-label-wrap">
                        <span className="fn-alloc-dot bank" aria-hidden="true" />
                        <span className="fn-alloc-label">Bank</span>
                      </span>
                      <span className="fn-alloc-pct">{formatAllocationPctLabel(pctBank, bankTotal)}</span>
                    </span>
                    <span className="fn-alloc-amt">{formatCompactRupiah(bankTotal, isBalanceVisible)}</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={accountTypeFilter === 'ewallet'}
                    aria-label={`Filter E-Wallet: ${pctEwallet}%, ${maskMoney(ewalletTotal, isBalanceVisible)}`}
                    title={`E-Wallet: ${maskMoney(ewalletTotal, isBalanceVisible)} (${pctEwallet}%)`}
                    className={`fn-alloc-chip ${accountTypeFilter === 'ewallet' ? 'active' : ''} ${accountTypeFilter !== 'all' && accountTypeFilter !== 'ewallet' ? 'is-dimmed' : ''}`}
                    onClick={() => setAccountTypeFilter((p) => (p === 'ewallet' ? 'all' : 'ewallet'))}
                  >
                    <span className="fn-alloc-chip-top">
                      <span className="fn-alloc-label-wrap">
                        <span className="fn-alloc-dot ewallet" aria-hidden="true" />
                        <span className="fn-alloc-label">E-Wallet</span>
                      </span>
                      <span className="fn-alloc-pct">{formatAllocationPctLabel(pctEwallet, ewalletTotal)}</span>
                    </span>
                    <span className="fn-alloc-amt">{formatCompactRupiah(ewalletTotal, isBalanceVisible)}</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={accountTypeFilter === 'cash'}
                    aria-label={`Filter Tunai: ${pctCash}%, ${maskMoney(cashTotal, isBalanceVisible)}`}
                    title={`Tunai: ${maskMoney(cashTotal, isBalanceVisible)} (${pctCash}%)`}
                    className={`fn-alloc-chip ${accountTypeFilter === 'cash' ? 'active' : ''} ${accountTypeFilter !== 'all' && accountTypeFilter !== 'cash' ? 'is-dimmed' : ''}`}
                    onClick={() => setAccountTypeFilter((p) => (p === 'cash' ? 'all' : 'cash'))}
                  >
                    <span className="fn-alloc-chip-top">
                      <span className="fn-alloc-label-wrap">
                        <span className="fn-alloc-dot cash" aria-hidden="true" />
                        <span className="fn-alloc-label">Tunai</span>
                      </span>
                      <span className="fn-alloc-pct">{formatAllocationPctLabel(pctCash, cashTotal)}</span>
                    </span>
                    <span className="fn-alloc-amt">{formatCompactRupiah(cashTotal, isBalanceVisible)}</span>
                  </button>
                  {otherTotal > 0 && (
                    <button
                      type="button"
                      aria-pressed={accountTypeFilter === 'other'}
                      aria-label={`Filter Lainnya: ${pctOther}%, ${maskMoney(otherTotal, isBalanceVisible)}`}
                      title={`Lainnya: ${maskMoney(otherTotal, isBalanceVisible)} (${pctOther}%)`}
                      className={`fn-alloc-chip ${accountTypeFilter === 'other' ? 'active' : ''} ${accountTypeFilter !== 'all' && accountTypeFilter !== 'other' ? 'is-dimmed' : ''}`}
                      onClick={() => setAccountTypeFilter((p) => (p === 'other' ? 'all' : 'other'))}
                    >
                      <span className="fn-alloc-chip-top">
                        <span className="fn-alloc-label-wrap">
                          <span className="fn-alloc-dot other" aria-hidden="true" />
                          <span className="fn-alloc-label">Lainnya</span>
                        </span>
                        <span className="fn-alloc-pct">{formatAllocationPctLabel(pctOther, otherTotal)}</span>
                      </span>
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
                <span className="cnt">{activeAccounts.length}</span>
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
                const pct = activeTotalBalance > 0 ? Math.max(0, Math.round((acc.balance / activeTotalBalance) * 100)) : 0;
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

          {archiveError && (
            <div role="alert" style={{ marginTop: 12, padding: '10px 12px', borderRadius: 10, background: '#FEF2F2', border: '1px solid #FECACA', color: '#B91C1C', fontSize: 12.5, fontWeight: 600, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <span>{archiveError}</span>
              <button type="button" onClick={() => setArchiveError('')} style={{ background: 'none', border: 'none', color: '#B91C1C', cursor: 'pointer', fontWeight: 700 }}>Tutup</button>
            </div>
          )}

          {ambiguousTransactions.length > 0 && (
            <section style={{ marginTop: 14, padding: 14, borderRadius: 14, background: '#FFFBEB', border: '1px solid #FDE68A' }} aria-label="Transaksi Perlu Pilih Dompet">
              <div style={{ fontSize: 13, fontWeight: 800, color: '#92400E', marginBottom: 4 }}>
                {ambiguousTransactions.length} transaksi lama perlu dipilih dompetnya
              </div>
              <p style={{ fontSize: 12, color: '#B45309', margin: '0 0 10px' }}>
                Edit dan hapus dengan pengembalian saldo ditahan sementara sampai ID dompet dipastikan agar saldo tidak salah potong.
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {ambiguousTransactions.slice(0, 10).map((tx) => {
                  const draft = resolutionDrafts[tx.id] || {};
                  const srcVal = draft.accountId || '';
                  const dstVal = draft.toAccountId || '';
                  const isTransfer = tx.type === 'transfer';
                  const canSave = Boolean(srcVal) && (!isTransfer || (Boolean(dstVal) && String(dstVal) !== String(srcVal)));
                  const formatAccountOption = (a) => {
                    const tLabel = a.type === 'bank' ? 'Bank' : a.type === 'ewallet' ? 'E-Wallet' : a.type === 'cash' ? 'Tunai' : 'Investasi';
                    const archTag = isAccountArchived(a) ? ' (Arsip)' : '';
                    return `${a.name} · ${tLabel}${archTag} — ${maskMoney(a.balance, isBalanceVisible)}`;
                  };
                  return (
                    <div key={tx.id} style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', padding: 8, borderRadius: 10, background: '#FFFFFF', border: '1px solid #FDE68A' }}>
                      <div style={{ flex: '1 1 180px', fontSize: 12 }}>
                        <strong style={{ color: '#0F172A' }}>{tx.merchant || tx.category}</strong>
                        <div style={{ color: '#64748B' }}>{tx.date} · Rp {Number(tx.amount || 0).toLocaleString('id-ID')} · Nama lama: {tx.accountName || '-'}{isTransfer ? ` → ${tx.toAccountName || '-'}` : ''}</div>
                      </div>
                      <select
                        className="fn-input"
                        aria-label="Pilih dompet sumber"
                        style={{ width: 'auto', minWidth: 180, maxWidth: '100%', padding: '6px 8px', fontSize: 12 }}
                        value={srcVal}
                        required
                        onChange={(e) => setResolutionDrafts(prev => ({
                          ...prev,
                          [tx.id]: {
                            ...draft,
                            accountId: e.target.value,
                            ...(String(draft.toAccountId || '') === String(e.target.value) ? { toAccountId: '' } : {})
                          }
                        }))}
                      >
                        <option value="">Pilih dompet</option>
                        {(data.accounts || []).map(a => (
                          <option key={a.id} value={a.id}>{formatAccountOption(a)}</option>
                        ))}
                      </select>
                      {isTransfer && (
                        <select
                          className="fn-input"
                          aria-label="Pilih dompet tujuan"
                          style={{ width: 'auto', minWidth: 180, maxWidth: '100%', padding: '6px 8px', fontSize: 12 }}
                          value={dstVal}
                          required
                          onChange={(e) => setResolutionDrafts(prev => ({ ...prev, [tx.id]: { ...draft, toAccountId: e.target.value } }))}
                        >
                          <option value="">Pilih dompet tujuan</option>
                          {(data.accounts || []).filter(a => String(a.id) !== String(srcVal)).map(a => (
                            <option key={a.id} value={a.id}>{formatAccountOption(a)}</option>
                          ))}
                        </select>
                      )}
                      <button
                        type="button"
                        className="fn-primary-btn"
                        disabled={!canSave}
                        style={{ padding: '6px 12px', fontSize: 12, opacity: canSave ? 1 : 0.5, cursor: canSave ? 'pointer' : 'not-allowed' }}
                        onClick={async () => {
                          if (!canSave) return;
                          const res = await resolveTransactionAccount(tx.id, srcVal, isTransfer ? dstVal : null);
                          if (res && res.success === false) {
                            setArchiveError(res.error || 'Gagal menautkan dompet.');
                          }
                        }}
                      >
                        Simpan Dompet
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {archivedAccounts.length > 0 && (
            <section style={{ marginTop: 18 }} aria-label="Dompet Terarsip">
              <div className="fn-section-head">
                <h3 className="fn-section-title">
                  <span>Dompet Terarsip</span>
                  <span className="fn-count-tag">{archivedAccounts.length}</span>
                </h3>
              </div>
              <p style={{ fontSize: 12, color: '#64748B', margin: '0 0 10px' }}>
                Saldo dompet terarsip tetap dihitung dalam total aset, namun disembunyikan dari pilihan transaksi baru.
              </p>
              <div className="fn-wallet-grid">
                {archivedAccounts.map((acc) => (
                  <div key={acc.id} className="fn-wallet-card" style={{ opacity: 0.85 }}>
                    <div className="fn-wallet-card-top">
                      <div className="fn-wallet-name-wrap">
                        <div className="fn-wallet-name">{acc.name}</div>
                        <span style={{ fontSize: 11, color: '#64748B', fontWeight: 600 }}>Diarsipkan</span>
                      </div>
                      <button
                        type="button"
                        className="fn-outline-btn"
                        style={{ padding: '5px 10px', fontSize: 12 }}
                        onClick={() => {
                          const res = restoreAccount(acc.id);
                          if (res && res.success === false) {
                            setArchiveError(res.error || 'Gagal memulihkan dompet.');
                          }
                        }}
                      >
                        Pulihkan
                      </button>
                    </div>
                    <div className="fn-wallet-balance-row" style={{ marginTop: 8 }}>
                      <span className="fn-wallet-balance">{maskMoney(acc.balance, isBalanceVisible)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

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

          {/* Precision Wallet Form Modals (Add & Edit with Live Card Preview + Presets) */}
          <WalletFormModal
            isOpen={isAddAccountOpen}
            mode="add"
            defaultType={newAccType}
            existingAccounts={data.accounts || []}
            onClose={() => setIsAddAccountOpen(false)}
            onSubmit={(payload) => {
              const res = addAccount(payload);
              if (res && res.success === false) return res;
              setIsAddAccountOpen(false);
              return res;
            }}
          />

          <WalletFormModal
            isOpen={Boolean(editingAccount)}
            mode="edit"
            initialAccount={editingAccount}
            existingAccounts={data.accounts || []}
            onClose={() => setEditingAccount(null)}
            onSubmit={(payload) => {
              if (!editingAccount) return { success: false, error: 'Dompet tidak ditemukan.' };
              const res = editAccount(editingAccount.id, payload);
              if (res && res.success === false) return res;
              if (selectedAccountDetail && selectedAccountDetail.id === editingAccount.id) {
                setSelectedAccountDetail((prev) => ({ ...prev, ...payload }));
              }
              setEditingAccount(null);
              return res;
            }}
          />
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
        spentByCategory={spentByCategory}
        cycleDays={financialCycle.totalDays || 30}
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

      {/* History Unified Filter & Period Range Modals */}
      <HistoryFilterModal
        isOpen={isHistoryFilterOpen}
        onClose={() => setIsHistoryFilterOpen(false)}
        selectedTypes={historyTypesFilter}
        selectedAccount={historyAccountFilter}
        accounts={data.accounts || []}
        onApply={(types, account) => {
          setHistoryTypesFilter(types);
          setHistoryAccountFilter(account);
          setHistoryVisibleLimit(40);
        }}
        getMatchCount={(draftTypes, draftAcc) =>
          (data.transactions || []).filter((tx) =>
            matchTransactionFilters(
              tx,
              draftTypes,
              draftAcc,
              historyPeriodPreset,
              historyCustomRange
            )
          ).length
        }
      />

      <HistoryPeriodModal
        isOpen={isHistoryPeriodOpen}
        onClose={() => setIsHistoryPeriodOpen(false)}
        periodPreset={historyPeriodPreset}
        customRange={historyCustomRange}
        financialCycle={financialCycle}
        onApply={(preset, range) => {
          setHistoryPeriodPreset(preset);
          setHistoryCustomRange(range);
          setHistoryVisibleLimit(40);
        }}
        getMatchCount={(draftPreset, draftRange) =>
          (data.transactions || []).filter((tx) =>
            matchTransactionFilters(
              tx,
              historyTypesFilter,
              historyAccountFilter,
              draftPreset,
              draftRange
            )
          ).length
        }
      />
      {/* Bills Precision Modals (Pay, Create/Edit, Paid Detail & Undo) */}
      <PayBillModal
        bill={payingBill}
        isOpen={Boolean(payingBill)}
        onClose={() => setPayingBill(null)}
        accounts={data.accounts || []}
        isBalanceVisible={isBalanceVisible}
        onConfirmPay={async (billId, payOpts) => {
          await payBill(billId, payOpts);
        }}
      />

      <BillFormModal
        isOpen={isAddBillOpen || Boolean(editingBill)}
        onClose={() => {
          setIsAddBillOpen(false);
          setEditingBill(null);
        }}
        editingBill={editingBill}
        onSubmit={handleSaveBillForm}
      />

      <BillPaidDetailModal
        bill={paidDetailBill}
        isOpen={Boolean(paidDetailBill)}
        onClose={() => setPaidDetailBill(null)}
        hasLinkedTransaction={Boolean(
          paidDetailBill?.paidTransactionId &&
            (data.transactions || []).some(
              (t) => String(t.id) === String(paidDetailBill.paidTransactionId)
            )
        )}
        isBalanceVisible={isBalanceVisible}
        onConfirmUnpay={async (billId, opts) => {
          await unpayBill(billId, opts);
        }}
      />

      <DeleteWalletModal
        isOpen={Boolean(deletingAccount)}
        account={deletingAccount ? ((data.accounts || []).find(a => String(a.id) === String(deletingAccount.id)) || deletingAccount) : null}
        stateSnapshot={data}
        isBalanceVisible={isBalanceVisible}
        onClose={() => setDeletingAccount(null)}
        onArchive={(accId) => {
          const res = archiveAccount(accId);
          if (res && res.success === false) {
            setArchiveError(res.error || 'Gagal mengarsipkan dompet.');
          }
          return res;
        }}
        onDelete={async (accId, opts) => {
          const res = await deleteAccount(accId, opts);
          if (res && res.success === false) {
            setArchiveError(res.error || 'Gagal menghapus dompet.');
          }
          return res;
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
    </div>
  );
};
