import React, { useState, useEffect, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { formatRupiahNumber, parseRupiahNumber, getLocalDateString } from '../../utils/formatters';
import { getActiveAccounts } from '../../utils/financeLedger';
import {
  X,
  Check,
  Wallet,
  GraduationCap,
  ArrowUpRight,
  ArrowDownLeft,
  ArrowLeftRight,
  Fuel,
  CheckSquare,
  BookOpen,
  FileText,
  Sparkles,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  Info,
  Gauge,
  Calendar,
  MapPin,
  HeartPulse,
  Droplets,
  ArrowRight
} from 'lucide-react';
import confetti from 'canvas-confetti';

const DEFAULT_FUEL_PRICES = {
  pertalite: 10000,
  pertamax_90: 15950,
  pertamax_green: 19150,
  pertamax_turbo: 19600
};

const FUEL_QUICK_AMOUNTS = [20000, 30000, 50000];

export const QuickAddModal = () => {
  const {
    isQuickAddOpen,
    setIsQuickAddOpen,
    quickAddType,
    setQuickAddType,
    quickAddCategory,
    setQuickAddCategory,
    data,
    activeSemester,
    fuelLogs = [],
    fuelSettings = {},
    addTransaction,
    addFuelLog,
    addAssignment,
    addCourseNote,
    updateAttendance,
    todayWaterIntake = 0,
    waterIntakeTarget = 2000,
    addWaterIntake,
    todayMood,
    setTodayMood,
    navigateTo
  } = useApp();

  const currentSemester = Number(activeSemester || data.activeSemester || data.profile?.semester || 1);
  const activeSemesterCourses = useMemo(
    () => (data.courses || []).filter((crs) => Number(crs.semester || 1) === currentSemester),
    [data.courses, currentSemester]
  );

  // Remember last sub-mode per domain so switching Keuangan <-> Akademik feels effortless
  const [lastFinanceMode, setLastFinanceMode] = useState('transaction'); // 'transaction' | 'fuel'
  const [lastAcademicMode, setLastAcademicMode] = useState('assignment'); // 'assignment' | 'attendance' | 'note'

  // Transaction form state (strictly ID-based; excludes archived wallets)
  const activeAccounts = useMemo(() => getActiveAccounts(data.accounts || []), [data.accounts]);
  const primaryAccount = activeAccounts.find((a) => a.isPrimary) || activeAccounts[0];
  const [txType, setTxType] = useState('expense'); // expense | income | transfer
  const [txAmount, setTxAmount] = useState('');
  const [txAccountId, setTxAccountId] = useState(primaryAccount?.id || '');
  const [txToAccountId, setTxToAccountId] = useState('');
  const [txCategory, setTxCategory] = useState(data.budget?.categories?.[0]?.name || 'Makanan & minuman');
  const [txMerchant, setTxMerchant] = useState('');
  const [txNote, setTxNote] = useState('');
  const [txDate, setTxDate] = useState(() => getLocalDateString());
  const [txError, setTxError] = useState('');

  // Express BBM (Fuel) form state
  const [fuelType, setFuelType] = useState('pertalite');
  const [fuelAmountStr, setFuelAmountStr] = useState('');
  const [fuelAccountId, setFuelAccountId] = useState(primaryAccount?.id || '');
  const [fuelOdometer, setFuelOdometer] = useState('');
  const [fuelDate, setFuelDate] = useState(() => getLocalDateString());
  const [fuelStation, setFuelStation] = useState('SPBU Pertamina');
  const [fuelNote, setFuelNote] = useState('');
  const [fuelSyncTx, setFuelSyncTx] = useState(true);
  const [showFuelAdvanced, setShowFuelAdvanced] = useState(false);
  const [isFuelSubmitting, setIsFuelSubmitting] = useState(false);

  // Assignment form state
  const [asgCourseId, setAsgCourseId] = useState(activeSemesterCourses[0]?.id || '');
  const [asgTitle, setAsgTitle] = useState('');
  const [asgDesc, setAsgDesc] = useState('');
  const [asgDeadline, setAsgDeadline] = useState(() => getLocalDateString() + 'T23:59');
  const [asgPriority, setAsgPriority] = useState('medium');

  // Course Note form state
  const [noteCourseId, setNoteCourseId] = useState(activeSemesterCourses[0]?.id || '');
  const [noteWeek, setNoteWeek] = useState(1);
  const [noteTopic, setNoteTopic] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [noteUrl, setNoteUrl] = useState('');

  // Attendance form state
  const [attCourseId, setAttCourseId] = useState(activeSemesterCourses[0]?.id || '');
  const [attMeeting, setAttMeeting] = useState(1);
  const [attStatus, setAttStatus] = useState('present');

  // Academic form inline error (replaces ugly window.alert)
  const [academicError, setAcademicError] = useState('');

  // Normalize direct transaction sub-modes ('expense' | 'income' | 'transfer') into txType
  useEffect(() => {
    if (isQuickAddOpen && ['expense', 'income', 'transfer'].includes(quickAddType)) {
      setTxType(quickAddType);
      setQuickAddType('transaction');
    }
  }, [isQuickAddOpen, quickAddType, setQuickAddType]);

  // Track last mode per domain
  useEffect(() => {
    if (quickAddType === 'transaction' || quickAddType === 'fuel') {
      setLastFinanceMode(quickAddType);
    } else if (['assignment', 'attendance', 'note'].includes(quickAddType)) {
      setLastAcademicMode(quickAddType);
    }
  }, [quickAddType]);

  // Synchronize txCategory when opened with pre-filled category or if current is invalid
  useEffect(() => {
    if (isQuickAddOpen) {
      if (quickAddCategory) {
        setTxCategory(quickAddCategory);
        setTxType('expense');
      } else if (data.budget?.categories && data.budget.categories.length > 0) {
        const exists = data.budget.categories.some((c) => c.name === txCategory);
        if (!exists) {
          setTxCategory(data.budget.categories[0].name);
        }
      }
    }
  }, [isQuickAddOpen, quickAddCategory, data.budget?.categories]);

  // Escape key closes modal cleanly and resets transient category pre-selection
  useEffect(() => {
    if (!isQuickAddOpen) return undefined;
    const handleEsc = (e) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isQuickAddOpen]);

  // Reset transient dates, accounts, & last-used fuel type when modal opens
  useEffect(() => {
    if (isQuickAddOpen) {
      const today = getLocalDateString();
      setTxDate(today);
      setTxError('');
      setAcademicError('');

      // Express BBM smart defaults (Recognition over Recall)
      const latestFuel = fuelLogs?.[0]?.fuelType || 'pertalite';
      setFuelType(latestFuel);
      setFuelDate(today);
      setFuelStation(fuelLogs?.[0]?.station || 'SPBU Pertamina');
      setFuelOdometer('');
      setFuelNote('');
      setFuelAmountStr('');
      setFuelSyncTx(activeAccounts.length > 0);
      setShowFuelAdvanced(false);
      setIsFuelSubmitting(false);

      if (activeAccounts.length > 0) {
        const primary = activeAccounts.find((a) => a.isPrimary) || activeAccounts[0];
        setTxAccountId(primary.id);
        setFuelAccountId(primary.id);
        const secondary = activeAccounts.find((a) => String(a.id) !== String(primary.id)) || activeAccounts[1];
        setTxToAccountId(secondary ? secondary.id : '');
      }
    }
  }, [isQuickAddOpen, activeAccounts, fuelLogs]);

  // Synchronize academic form course IDs with active semester courses
  useEffect(() => {
    if (activeSemesterCourses.length > 0) {
      if (!activeSemesterCourses.some((c) => c.id === asgCourseId)) {
        setAsgCourseId(activeSemesterCourses[0].id);
      }
      if (!activeSemesterCourses.some((c) => c.id === noteCourseId)) {
        setNoteCourseId(activeSemesterCourses[0].id);
      }
      if (!activeSemesterCourses.some((c) => c.id === attCourseId)) {
        setAttCourseId(activeSemesterCourses[0].id);
      }
    } else {
      setAsgCourseId('');
      setNoteCourseId('');
      setAttCourseId('');
    }
  }, [activeSemesterCourses, isQuickAddOpen, currentSemester]);

  // Derived Fuel metrics
  const fuelPrices = useMemo(
    () => ({
      ...DEFAULT_FUEL_PRICES,
      ...(fuelSettings?.fuelPrices || {})
    }),
    [fuelSettings?.fuelPrices]
  );

  const fuelOptions = useMemo(
    () => [
      { id: 'pertalite', name: 'Pertalite', oktan: 'RON 90', color: '#10B981', price: fuelPrices.pertalite },
      { id: 'pertamax_90', name: 'Pertamax', oktan: 'RON 92', color: '#0284C7', price: fuelPrices.pertamax_90 },
      { id: 'pertamax_green', name: 'Green 95', oktan: 'RON 95', color: '#059669', price: fuelPrices.pertamax_green },
      { id: 'pertamax_turbo', name: 'Turbo', oktan: 'RON 98', color: '#DC2626', price: fuelPrices.pertamax_turbo }
    ],
    [fuelPrices]
  );

  const selectedFuelOpt = useMemo(
    () => fuelOptions.find((o) => o.id === fuelType) || fuelOptions[0],
    [fuelOptions, fuelType]
  );

  const fuelAmountNum = useMemo(() => parseRupiahNumber(fuelAmountStr) || 0, [fuelAmountStr]);
  const currentFuelPrice = Number(selectedFuelOpt?.price) || 10000;
  const estimatedLiters = useMemo(
    () => (currentFuelPrice > 0 ? Number((fuelAmountNum / currentFuelPrice).toFixed(3)) : 0),
    [fuelAmountNum, currentFuelPrice]
  );

  const selectedFuelAccountObj = useMemo(
    () => activeAccounts.find((a) => String(a.id) === String(fuelAccountId)) || activeAccounts[0] || null,
    [activeAccounts, fuelAccountId]
  );

  const isFuelBalanceLow = Boolean(
    fuelSyncTx &&
      selectedFuelAccountObj &&
      fuelAmountNum > (Number(selectedFuelAccountObj.balance) || 0)
  );

  if (!isQuickAddOpen) return null;

  const isAcademicDomain = ['assignment', 'attendance', 'note'].includes(quickAddType);
  const isWellnessDomain = quickAddType === 'wellness';
  const activeDomain = isWellnessDomain ? 'wellness' : (isAcademicDomain ? 'academic' : 'finance');

  const handleClose = () => {
    if (setQuickAddCategory) setQuickAddCategory(null);
    setIsQuickAddOpen(false);
  };

  const handleDomainSwitch = (domain) => {
    setTxError('');
    setAcademicError('');
    if (domain === 'finance') {
      setQuickAddType(lastFinanceMode === 'fuel' ? 'fuel' : 'transaction');
    } else if (domain === 'wellness') {
      setQuickAddType('wellness');
    } else {
      setQuickAddType(lastAcademicMode || 'assignment');
    }
  };

  const handleFullTankEstimate = () => {
    const cap = Number(fuelSettings?.tankCapacity) || 4.2;
    const currentLiters = ((Number(fuelSettings?.currentTankLevel) || 50) / 100) * cap;
    const neededLiters = Math.max(0.5, cap - currentLiters);
    const approxNominal = Math.ceil((neededLiters * currentFuelPrice) / 1000) * 1000;
    setFuelAmountStr(formatRupiahNumber(approxNominal));
  };

  const handleTransactionSubmit = (e) => {
    e.preventDefault();
    setTxError('');

    const rawAmount = parseRupiahNumber(txAmount);
    if (!rawAmount || rawAmount <= 0) {
      setTxError('Masukkan nominal transaksi yang valid.');
      return;
    }

    if (activeAccounts.length === 0) {
      setTxError('Kamu belum memiliki dompet aktif. Tambahkan dompet di menu Keuangan terlebih dahulu.');
      return;
    }

    const currentAcc = activeAccounts.find((a) => String(a.id) === String(txAccountId)) || activeAccounts[0];
    if (!currentAcc) {
      setTxError('Pilih dompet sumber transaksi yang valid.');
      return;
    }

    const toAccObj = txType === 'transfer'
      ? activeAccounts.find((a) => String(a.id) === String(txToAccountId)) || null
      : null;

    if (txType === 'transfer') {
      if (activeAccounts.length < 2) {
        setTxError('Minimal butuh 2 dompet aktif untuk melakukan transfer antar akun.');
        return;
      }
      if (!toAccObj) {
        setTxError('Pilih akun tujuan transfer.');
        return;
      }
      if (String(currentAcc.id) === String(toAccObj.id)) {
        setTxError('Akun sumber dan akun tujuan tidak boleh sama.');
        return;
      }
    }

    if ((txType === 'expense' || txType === 'transfer') && rawAmount > currentAcc.balance) {
      setTxError(
        `Saldo ${currentAcc.name} tidak mencukupi (tersedia Rp ${currentAcc.balance.toLocaleString('id-ID')}, butuh Rp ${rawAmount.toLocaleString('id-ID')}).`
      );
      return;
    }

    addTransaction({
      date: txDate || getLocalDateString(),
      type: txType,
      amount: rawAmount,
      accountId: currentAcc.id,
      accountName: currentAcc.name,
      toAccountId: txType === 'transfer' ? toAccObj.id : undefined,
      toAccountName: txType === 'transfer' ? toAccObj.name : undefined,
      category:
        txType === 'transfer'
          ? 'Transfer Antar Akun'
          : txType === 'income'
          ? 'Pemasukan'
          : txCategory,
      merchant:
        txMerchant.trim() ||
        (txType === 'transfer'
          ? `Transfer ke ${toAccObj.name}`
          : txType === 'expense'
          ? txCategory
          : 'Pemasukan'),
      note: txNote.trim(),
      icon: txType === 'income' ? '💰' : txType === 'transfer' ? '🔄' : '🍜'
    });

    confetti({ particleCount: 35, spread: 55, origin: { y: 0.8 } });
    setTxAmount('');
    setTxMerchant('');
    setTxNote('');
    setTxError('');
    handleClose();
  };

  const handleFuelSubmit = async (e) => {
    e.preventDefault();
    if (fuelAmountNum <= 0 || isFuelSubmitting) return;

    setIsFuelSubmitting(true);
    try {
      const payload = {
        date: fuelDate || getLocalDateString(),
        fuelType,
        amount: fuelAmountNum,
        liters: estimatedLiters,
        pricePerLiter: currentFuelPrice,
        station: fuelStation.trim() || 'SPBU Pertamina',
        odometer: fuelOdometer !== '' && !isNaN(Number(fuelOdometer)) ? Number(fuelOdometer) : null,
        accountId: selectedFuelAccountObj?.id || activeAccounts[0]?.id || null,
        accountName: selectedFuelAccountObj?.name || activeAccounts[0]?.name || 'Tunai',
        note: fuelNote.trim()
      };

      await addFuelLog(payload, fuelSyncTx);
      confetti({ particleCount: 35, spread: 55, origin: { y: 0.8 } });
      setFuelAmountStr('');
      setFuelOdometer('');
      setFuelNote('');
      handleClose();
    } finally {
      setIsFuelSubmitting(false);
    }
  };

  const handleAssignmentSubmit = (e) => {
    e.preventDefault();
    setAcademicError('');
    if (!asgTitle.trim()) return;

    const course = activeSemesterCourses.find((c) => c.id === asgCourseId) || activeSemesterCourses[0];
    if (!course) {
      setAcademicError(`Belum ada mata kuliah di Semester ${currentSemester}. Tambahkan dulu di Jadwal Kuliah.`);
      return;
    }

    addAssignment({
      courseId: course.id,
      courseName: course.name,
      semester: currentSemester,
      title: asgTitle.trim(),
      description: asgDesc.trim(),
      deadline: asgDeadline,
      priority: asgPriority
    });

    confetti({ particleCount: 30, spread: 50, origin: { y: 0.8 } });
    setAsgTitle('');
    setAsgDesc('');
    handleClose();
  };

  const handleNoteSubmit = (e) => {
    e.preventDefault();
    setAcademicError('');
    if (!noteTopic.trim()) return;

    const course = activeSemesterCourses.find((c) => c.id === noteCourseId) || activeSemesterCourses[0];
    if (!course) {
      setAcademicError(`Belum ada mata kuliah di Semester ${currentSemester}. Tambahkan dulu di Jadwal Kuliah.`);
      return;
    }

    addCourseNote({
      courseId: course.id,
      courseName: course.name,
      semester: currentSemester,
      weekNumber: Number(noteWeek),
      topic: noteTopic.trim(),
      content: noteContent.trim(),
      materialUrl: noteUrl.trim()
    });

    setNoteTopic('');
    setNoteContent('');
    setNoteUrl('');
    handleClose();
  };

  const handleAttendanceSubmit = (e) => {
    e.preventDefault();
    setAcademicError('');
    if (!attCourseId) {
      setAcademicError(`Belum ada mata kuliah di Semester ${currentSemester}.`);
      return;
    }
    updateAttendance(attCourseId, Number(attMeeting), attStatus);
    handleClose();
  };

  // Contextual Sticky Footer CTA Label & Disabled State
  const getPrimaryCta = () => {
    if (quickAddType === 'fuel') {
      return {
        label: isFuelSubmitting
          ? 'Menyimpan...'
          : fuelAmountNum > 0
          ? `Simpan BBM Rp ${fuelAmountNum.toLocaleString('id-ID')}`
          : 'Simpan Isi BBM',
        disabled: fuelAmountNum <= 0 || isFuelSubmitting,
        tone: 'fuel'
      };
    }
    if (quickAddType === 'transaction') {
      const amt = parseRupiahNumber(txAmount) || 0;
      const prefix =
        txType === 'expense'
          ? 'Simpan Pengeluaran'
          : txType === 'income'
          ? 'Simpan Pemasukan'
          : 'Simpan Transfer';
      return {
        label: amt > 0 ? `${prefix}` : prefix,
        disabled: amt <= 0,
        tone: txType
      };
    }
    if (quickAddType === 'assignment') {
      return {
        label: 'Simpan Tugas',
        disabled: activeSemesterCourses.length === 0 || !asgTitle.trim(),
        tone: 'default'
      };
    }
    if (quickAddType === 'attendance') {
      return {
        label: 'Update Presensi',
        disabled: activeSemesterCourses.length === 0 || !attCourseId,
        tone: 'default'
      };
    }
    return {
      label: 'Simpan Catatan',
      disabled: activeSemesterCourses.length === 0 || !noteTopic.trim(),
      tone: 'default'
    };
  };

  const ctaInfo = getPrimaryCta();
  const formattedFuelDateShort =
    fuelDate === getLocalDateString()
      ? 'Hari ini'
      : new Date(fuelDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });

  return (
    <div
      className="fn-dialog-overlay"
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="qa-modal-title"
    >
      <div
        className="fn-dialog-shell fn-qa-shell"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 1. Sticky Header */}
        <div className="fn-modal-header fn-qa-header">
          <div className="fn-modal-header-left">
            <div>
              <h3 id="qa-modal-title" className="fn-modal-title">
                Tambah Data Cepat
              </h3>
              <p className="fn-modal-subtitle">
                {activeDomain === 'wellness'
                  ? 'SehatKu Cepat · Catat hidrasi & mood dalam 1 klik'
                  : activeDomain === 'finance'
                  ? quickAddType === 'fuel'
                    ? 'Mode Express SPBU · Sinkron dompet, budget & tangki'
                    : 'Catat arus kas harian dengan cepat'
                  : `Semester ${currentSemester} · Kelola tugas, presensi & materi`}
              </p>
            </div>
          </div>
          <button
            type="button"
            className="fn-modal-close"
            onClick={handleClose}
            aria-label="Tutup"
            title="Tutup (Esc)"
          >
            <X size={16} />
          </button>
        </div>

        {/* 2. Pinned 2-Tier Mode Switcher (Hick's & Fitts's Law Compliant) */}
        <div className="fn-qa-nav-wrap">
          {/* Level 1: Domain Switcher (3 equal thumb-friendly tabs) */}
          <div className="fn-qa-domain-bar" role="tablist" aria-label="Kategori Input">
            <button
              type="button"
              role="tab"
              aria-selected={activeDomain === 'finance'}
              className={`fn-qa-domain-btn ${activeDomain === 'finance' ? 'active' : ''}`}
              onClick={() => handleDomainSwitch('finance')}
            >
              <Wallet size={14} />
              <span>Keuangan</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeDomain === 'academic'}
              className={`fn-qa-domain-btn ${activeDomain === 'academic' ? 'active' : ''}`}
              onClick={() => handleDomainSwitch('academic')}
            >
              <GraduationCap size={15} />
              <span>Akademik</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeDomain === 'wellness'}
              className={`fn-qa-domain-btn ${activeDomain === 'wellness' ? 'active' : ''}`}
              onClick={() => handleDomainSwitch('wellness')}
            >
              <HeartPulse size={15} />
              <span>SehatKu</span>
            </button>
          </div>

          {/* Level 2: Sub-Mode Pills */}
          {activeDomain === 'wellness' ? null : activeDomain === 'finance' ? (
            <div className="fn-qa-submode-grid cols-4">
              <button
                type="button"
                className={`fn-qa-submode-btn ${
                  quickAddType === 'transaction' && txType === 'expense' ? 'active expense' : ''
                }`}
                onClick={() => {
                  setQuickAddType('transaction');
                  setTxType('expense');
                  setTxError('');
                  if (!txCategory) {
                    setTxCategory(data.budget?.categories?.[0]?.name || 'Makanan & minuman');
                  }
                }}
              >
                <ArrowUpRight size={14} />
                <span>Keluar</span>
              </button>

              <button
                type="button"
                className={`fn-qa-submode-btn ${
                  quickAddType === 'transaction' && txType === 'income' ? 'active income' : ''
                }`}
                onClick={() => {
                  setQuickAddType('transaction');
                  setTxType('income');
                  setTxError('');
                }}
              >
                <ArrowDownLeft size={14} />
                <span>Masuk</span>
              </button>

              <button
                type="button"
                className={`fn-qa-submode-btn ${
                  quickAddType === 'transaction' && txType === 'transfer' ? 'active transfer' : ''
                }`}
                onClick={() => {
                  setQuickAddType('transaction');
                  setTxType('transfer');
                  setTxError('');
                  if (!txToAccountId || String(txToAccountId) === String(txAccountId)) {
                    const other = activeAccounts.find((a) => String(a.id) !== String(txAccountId));
                    if (other) setTxToAccountId(other.id);
                  }
                }}
              >
                <ArrowLeftRight size={13} />
                <span>Transfer</span>
              </button>

              <button
                type="button"
                className={`fn-qa-submode-btn ${quickAddType === 'fuel' ? 'active fuel' : ''}`}
                onClick={() => {
                  setQuickAddType('fuel');
                  setTxError('');
                }}
              >
                <Fuel size={14} />
                <span>BBM</span>
              </button>
            </div>
          ) : (
            <div className="fn-qa-submode-grid cols-3">
              <button
                type="button"
                className={`fn-qa-submode-btn ${quickAddType === 'assignment' ? 'active academic' : ''}`}
                onClick={() => {
                  setQuickAddType('assignment');
                  setAcademicError('');
                }}
              >
                <CheckSquare size={14} />
                <span>Tugas</span>
              </button>
              <button
                type="button"
                className={`fn-qa-submode-btn ${quickAddType === 'attendance' ? 'active academic' : ''}`}
                onClick={() => {
                  setQuickAddType('attendance');
                  setAcademicError('');
                }}
              >
                <BookOpen size={14} />
                <span>Presensi</span>
              </button>
              <button
                type="button"
                className={`fn-qa-submode-btn ${quickAddType === 'note' ? 'active academic' : ''}`}
                onClick={() => {
                  setQuickAddType('note');
                  setAcademicError('');
                }}
              >
                <FileText size={14} />
                <span>Catatan</span>
              </button>
            </div>
          )}
        </div>

        {/* 3. Scrollable Form Body */}
        <div className="fn-modal-body fn-qa-body">
          {/* 0. SEHATKU QUICK LOG PANEL */}
          {quickAddType === 'wellness' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ padding: 14, borderRadius: 14, background: '#F0FDFA', border: '1px solid #BFEAE3' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <span style={{ fontSize: 13, fontWeight: 800, color: '#0F766E', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Droplets size={15} /> Hidrasi Hari Ini
                  </span>
                  <span style={{ fontSize: 12.5, fontWeight: 800, color: '#0369A1' }}>
                    {todayWaterIntake.toLocaleString('id-ID')} / {waterIntakeTarget.toLocaleString('id-ID')} ml
                  </span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                  {[200, 350, 600].map((ml) => (
                    <button
                      key={ml}
                      type="button"
                      onClick={() => {
                        addWaterIntake(ml);
                        handleClose();
                      }}
                      style={{
                        border: '1px solid #BAE6FD',
                        background: '#FFFFFF',
                        color: '#0369A1',
                        borderRadius: 11,
                        padding: '10px 6px',
                        fontSize: 12.5,
                        fontWeight: 800,
                        cursor: 'pointer'
                      }}
                    >
                      +{ml} ml
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ padding: 14, borderRadius: 14, background: '#FFF7ED', border: '1px solid #FED7AA' }}>
                <div style={{ fontSize: 13, fontWeight: 800, color: '#C2410C', marginBottom: 10 }}>
                  Check-in Mood Instan
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 6 }}>
                  {[
                    { v: 1, e: '😢', l: 'Buruk' },
                    { v: 2, e: '😕', l: 'Lelah' },
                    { v: 3, e: '😐', l: 'Biasa' },
                    { v: 4, e: '😊', l: 'Baik' },
                    { v: 5, e: '🤩', l: 'Prima' }
                  ].map((m) => (
                    <button
                      key={m.v}
                      type="button"
                      onClick={() => {
                        setTodayMood({ mood: m.v, notes: todayMood?.notes || '', tags: todayMood?.tags || [] });
                        handleClose();
                      }}
                      style={{
                        border: Number(todayMood?.mood) === m.v ? '2px solid #EA580C' : '1px solid #FED7AA',
                        background: '#FFFFFF',
                        borderRadius: 12,
                        padding: '8px 4px',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 2,
                        cursor: 'pointer'
                      }}
                    >
                      <span style={{ fontSize: 20 }}>{m.e}</span>
                      <span style={{ fontSize: 10, fontWeight: 700, color: '#334155' }}>{m.l}</span>
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  handleClose();
                  navigateTo('extras', 'health');
                }}
                style={{
                  border: 'none',
                  borderRadius: 12,
                  padding: '11px 14px',
                  background: 'linear-gradient(135deg, #0D9488 0%, #0F766E 100%)',
                  color: '#FFFFFF',
                  fontSize: 13,
                  fontWeight: 800,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  cursor: 'pointer'
                }}
              >
                <span>Buka Aplikasi SehatKu Lengkap</span>
                <ArrowRight size={15} />
              </button>
            </div>
          )}

          {/* A. EXPRESS SPBU FORM (BBM) */}
          {quickAddType === 'fuel' && (
            <form id="qa-active-form" onSubmit={handleFuelSubmit} className="fn-qa-form">
              {/* Nominal + Quick SPBU Chips + Live Liter Calculation */}
              <div className="fn-field">
                <div className="fn-qa-field-head">
                  <label htmlFor="qa-fuel-amount" className="fn-field-label">
                    Nominal Isi Bensin
                  </label>
                  <span className="fn-qa-liter-pill">
                    <Fuel size={11} />
                    <span>
                      {fuelAmountNum > 0
                        ? `≈ ${estimatedLiters.toFixed(2)} L ${selectedFuelOpt.name}`
                        : `Rp ${currentFuelPrice.toLocaleString('id-ID')}/L`}
                    </span>
                  </span>
                </div>

                <div className="fn-input-prefix-wrap">
                  <span className="fn-input-prefix fn-qa-rp-lg">Rp</span>
                  <input
                    id="qa-fuel-amount"
                    type="text"
                    inputMode="numeric"
                    placeholder="0"
                    className="fn-input has-prefix fn-qa-amount-input"
                    value={fuelAmountStr}
                    onChange={(e) => setFuelAmountStr(formatRupiahNumber(e.target.value))}
                    required
                  />
                </div>

                {/* 1-Tap SPBU Quick Chips */}
                <div className="fn-qa-fuel-chips">
                  {FUEL_QUICK_AMOUNTS.map((val) => (
                    <button
                      key={val}
                      type="button"
                      className={`fn-bset-quick-chip ${fuelAmountNum === val ? 'active' : ''}`}
                      onClick={() => setFuelAmountStr(formatRupiahNumber(val))}
                    >
                      {val / 1000}rb
                    </button>
                  ))}
                  <button
                    type="button"
                    className="fn-qa-fulltank-chip"
                    onClick={handleFullTankEstimate}
                    title={`Estimasi penuh tangki (${fuelSettings?.tankCapacity || 4.2}L)`}
                  >
                    <Sparkles size={12} />
                    <span>Full Tank</span>
                  </button>
                </div>
              </div>

              {/* Jenis BBM (Compact 4-Pill Selector) */}
              <div className="fn-field">
                <div className="fn-qa-field-head">
                  <label className="fn-field-label">Jenis Bahan Bakar</label>
                  <span className="fn-field-optional">
                    @ Rp {currentFuelPrice.toLocaleString('id-ID')}/L
                  </span>
                </div>
                <div className="fn-qa-fuel-grid">
                  {fuelOptions.map((opt) => {
                    const isSelected = fuelType === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        className={`fn-qa-fuel-pill ${isSelected ? 'active' : ''}`}
                        style={isSelected ? { '--fuel-accent': opt.color } : undefined}
                        onClick={() => setFuelType(opt.id)}
                      >
                        <span
                          className="fn-qa-fuel-dot"
                          style={{ backgroundColor: opt.color }}
                        />
                        <div className="fn-qa-fuel-pill-text">
                          <strong>{opt.name}</strong>
                          <span>{opt.oktan}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Wallet + Optional Odometer (2 Clean Fields) */}
              <div className="fn-form-row-2">
                <div className="fn-field">
                  <label htmlFor="qa-fuel-wallet" className="fn-field-label">
                    Bayar Pakai Dompet
                  </label>
                  <select
                    id="qa-fuel-wallet"
                    className="fn-input"
                    value={fuelAccountId}
                    onChange={(e) => setFuelAccountId(e.target.value)}
                    disabled={!fuelSyncTx || activeAccounts.length === 0}
                  >
                    {activeAccounts.length === 0 ? (
                      <option value="">Belum ada dompet aktif</option>
                    ) : (
                      activeAccounts.map((acc) => (
                        <option key={acc.id} value={acc.id}>
                          {acc.name} (Rp {Number(acc.balance || 0).toLocaleString('id-ID')})
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div className="fn-field">
                  <label htmlFor="qa-fuel-odo" className="fn-field-label">
                    <span>Odometer (km)</span>
                    <span className="fn-field-optional">
                      {fuelSettings?.currentOdometer > 0
                        ? `Lalu: ${Number(fuelSettings.currentOdometer).toLocaleString('id-ID')}`
                        : 'Opsional'}
                    </span>
                  </label>
                  <div className="fn-paybill-date-wrap">
                    <Gauge size={14} className="fn-paybill-date-ico" />
                    <input
                      id="qa-fuel-odo"
                      type="number"
                      inputMode="numeric"
                      className="fn-input fn-paybill-date-input"
                      placeholder={
                        fuelSettings?.currentOdometer > 0
                          ? String(fuelSettings.currentOdometer)
                          : 'cth: 14650'
                      }
                      value={fuelOdometer}
                      onChange={(e) => setFuelOdometer(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              {/* Inline Balance Warning (Error Prevention) */}
              {isFuelBalanceLow && (
                <div className="fn-paybill-warn-box">
                  <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: '1px' }} />
                  <span>
                    Saldo <strong>{selectedFuelAccountObj.name}</strong> (Rp{' '}
                    {Number(selectedFuelAccountObj.balance || 0).toLocaleString('id-ID')}) kurang dari nominal BBM. Pilih dompet lain atau tetap lanjutkan.
                  </span>
                </div>
              )}

              {/* Progressive Disclosure: Detail Tambahan (Collapsed by default) */}
              <div className="fn-qa-details-box">
                <button
                  type="button"
                  className="fn-qa-details-toggle"
                  onClick={() => setShowFuelAdvanced((prev) => !prev)}
                  aria-expanded={showFuelAdvanced}
                >
                  <div className="fn-qa-details-summary">
                    <strong>Detail Tambahan</strong>
                    <span>
                      {formattedFuelDateShort} · {fuelStation || 'SPBU Pertamina'} ·{' '}
                      {fuelSyncTx ? 'Potong saldo aktif' : 'Tanpa potong saldo'}
                    </span>
                  </div>
                  <span className="fn-qa-details-chev">
                    {showFuelAdvanced ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                  </span>
                </button>

                {showFuelAdvanced && (
                  <div className="fn-qa-details-content">
                    <div className="fn-form-row-2">
                      <div className="fn-field">
                        <label htmlFor="qa-fuel-date" className="fn-field-label">
                          Tanggal Isi
                        </label>
                        <div className="fn-paybill-date-wrap">
                          <Calendar size={14} className="fn-paybill-date-ico" />
                          <input
                            id="qa-fuel-date"
                            type="date"
                            className="fn-input fn-paybill-date-input"
                            value={fuelDate}
                            onChange={(e) => setFuelDate(e.target.value)}
                            required
                          />
                        </div>
                      </div>

                      <div className="fn-field">
                        <label htmlFor="qa-fuel-station" className="fn-field-label">
                          Lokasi SPBU
                        </label>
                        <div className="fn-paybill-date-wrap">
                          <MapPin size={14} className="fn-paybill-date-ico" />
                          <input
                            id="qa-fuel-station"
                            type="text"
                            className="fn-input fn-paybill-date-input"
                            placeholder="SPBU Pertamina"
                            value={fuelStation}
                            onChange={(e) => setFuelStation(e.target.value)}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="fn-field">
                      <label htmlFor="qa-fuel-note" className="fn-field-label">
                        <span>Catatan</span>
                        <span className="fn-field-optional">Opsional</span>
                      </label>
                      <input
                        id="qa-fuel-note"
                        type="text"
                        className="fn-input"
                        placeholder="cth: Isi sebelum kuliah pagi / perjalanan luar kota"
                        value={fuelNote}
                        onChange={(e) => setFuelNote(e.target.value)}
                      />
                    </div>

                    <div
                      className="fn-toggle-card fn-paybill-toggle"
                      role="switch"
                      aria-checked={fuelSyncTx}
                      tabIndex={0}
                      onClick={() => {
                        if (activeAccounts.length === 0) return;
                        setFuelSyncTx((prev) => !prev);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          if (activeAccounts.length === 0) return;
                          setFuelSyncTx((prev) => !prev);
                        }
                      }}
                    >
                      <div className="fn-toggle-text">
                        <strong>Potong Saldo &amp; Catat ke Riwayat</strong>
                        <span>Otomatis masuk pengeluaran kategori Transport &amp; Bensin</span>
                      </div>
                      <div className={`fn-switch ${fuelSyncTx ? 'on' : ''}`}>
                        <div className="fn-switch-thumb" />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </form>
          )}

          {/* B. TRANSACTION FORM (Keluar / Masuk / Transfer) */}
          {quickAddType === 'transaction' && (
            <form id="qa-active-form" onSubmit={handleTransactionSubmit} className="fn-qa-form">
              <div className="fn-field">
                <label htmlFor="qa-tx-amount" className="fn-field-label">
                  Nominal Transaksi
                </label>
                <div className="fn-input-prefix-wrap">
                  <span className="fn-input-prefix fn-qa-rp-lg">Rp</span>
                  <input
                    id="qa-tx-amount"
                    type="text"
                    inputMode="numeric"
                    placeholder="0"
                    className="fn-input has-prefix fn-qa-amount-input"
                    value={txAmount}
                    onChange={(e) => setTxAmount(formatRupiahNumber(e.target.value))}
                    required
                  />
                </div>
              </div>

              {txType === 'transfer' ? (
                <div className="fn-qa-transfer-block">
                  {activeAccounts.length < 2 ? (
                    <div className="fn-qa-error-box">
                      <AlertTriangle size={14} />
                      <span>
                        <strong>Perlu minimal 2 dompet aktif:</strong> Tambahkan dompet baru di menu Keuangan untuk transfer saldo.
                      </span>
                    </div>
                  ) : (
                    <div className="fn-form-row-2">
                      <div className="fn-field">
                        <label className="fn-field-label">Dari Dompet</label>
                        <select
                          className="fn-input"
                          value={txAccountId}
                          onChange={(e) => {
                            const newFrom = e.target.value;
                            setTxAccountId(newFrom);
                            if (String(txToAccountId) === String(newFrom)) {
                              const nextTo = activeAccounts.find((a) => String(a.id) !== String(newFrom));
                              if (nextTo) setTxToAccountId(nextTo.id);
                            }
                          }}
                        >
                          {activeAccounts.map((acc) => (
                            <option key={acc.id} value={acc.id}>
                              {acc.name} (Rp {acc.balance.toLocaleString('id-ID')})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="fn-field">
                        <label className="fn-field-label">Ke Dompet</label>
                        <select
                          className="fn-input"
                          value={txToAccountId}
                          onChange={(e) => setTxToAccountId(e.target.value)}
                        >
                          {activeAccounts
                            .filter((acc) => String(acc.id) !== String(txAccountId))
                            .map((acc) => (
                              <option key={acc.id} value={acc.id}>
                                {acc.name} (Rp {acc.balance.toLocaleString('id-ID')})
                              </option>
                            ))}
                        </select>
                      </div>
                    </div>
                  )}

                  <div className="fn-qa-info-strip">
                    <Info size={13} style={{ flexShrink: 0 }} />
                    <span>Transfer memindahkan saldo antar dompet tanpa mempengaruhi budget kategori.</span>
                  </div>
                </div>
              ) : (
                <div className={txType === 'expense' ? 'fn-form-row-2' : ''}>
                  <div className="fn-field">
                    <label className="fn-field-label">Dompet / Akun</label>
                    <select
                      className="fn-input"
                      value={txAccountId}
                      onChange={(e) => setTxAccountId(e.target.value)}
                    >
                      {activeAccounts.map((acc) => (
                        <option key={acc.id} value={acc.id}>
                          {acc.name}{acc.isPrimary ? ' (Utama)' : ''} · Rp {acc.balance.toLocaleString('id-ID')}
                        </option>
                      ))}
                    </select>
                  </div>

                  {txType === 'expense' && (
                    <div className="fn-field">
                      <label className="fn-field-label">Kategori</label>
                      <select
                        className="fn-input"
                        value={txCategory}
                        onChange={(e) => setTxCategory(e.target.value)}
                      >
                        {(data.budget?.categories || []).map((cat) => (
                          <option key={cat.id} value={cat.name}>
                            {cat.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              )}

              <div className="fn-form-row-2">
                <div className="fn-field">
                  <label className="fn-field-label">
                    {txType === 'expense'
                      ? 'Nama / Merchant'
                      : txType === 'income'
                      ? 'Sumber Pemasukan'
                      : 'Keterangan Transfer'}
                  </label>
                  <input
                    type="text"
                    placeholder={
                      txType === 'expense'
                        ? 'cth: Kantin, Kopi, Alfamart'
                        : txType === 'income'
                        ? 'cth: Kiriman Ortu, Gaji'
                        : 'cth: Tarik Tunai, Top up'
                    }
                    className="fn-input"
                    value={txMerchant}
                    onChange={(e) => setTxMerchant(e.target.value)}
                  />
                </div>

                <div className="fn-field">
                  <label className="fn-field-label">Tanggal</label>
                  <div className="fn-paybill-date-wrap">
                    <Calendar size={14} className="fn-paybill-date-ico" />
                    <input
                      type="date"
                      required
                      className="fn-input fn-paybill-date-input"
                      value={txDate}
                      onChange={(e) => setTxDate(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              <div className="fn-field">
                <label className="fn-field-label">
                  <span>Catatan</span>
                  <span className="fn-field-optional">Opsional</span>
                </label>
                <input
                  type="text"
                  placeholder={
                    txType === 'transfer'
                      ? 'cth: Biaya admin 0'
                      : 'cth: Makan siang komplit + es teh'
                  }
                  className="fn-input"
                  value={txNote}
                  onChange={(e) => setTxNote(e.target.value)}
                />
              </div>

              {txError && (
                <div className="fn-qa-error-box">
                  <AlertTriangle size={14} style={{ flexShrink: 0 }} />
                  <span>{txError}</span>
                </div>
              )}
            </form>
          )}

          {/* C. ASSIGNMENT FORM */}
          {quickAddType === 'assignment' && (
            <form id="qa-active-form" onSubmit={handleAssignmentSubmit} className="fn-qa-form">
              <div className="fn-field">
                <label className="fn-field-label">
                  <span>Mata Kuliah</span>
                  <span className="fn-qa-sem-tag">Semester {currentSemester}</span>
                </label>
                <select
                  className="fn-input"
                  value={asgCourseId}
                  onChange={(e) => setAsgCourseId(e.target.value)}
                  disabled={activeSemesterCourses.length === 0}
                  required
                >
                  {activeSemesterCourses.length === 0 ? (
                    <option value="">Belum ada matkul di Semester {currentSemester}</option>
                  ) : (
                    activeSemesterCourses.map((crs) => (
                      <option key={crs.id} value={crs.id}>
                        {crs.name} ({crs.code || 'MK'})
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="fn-field">
                <label className="fn-field-label">Judul Tugas / Proyek</label>
                <input
                  type="text"
                  placeholder="cth: Laporan Praktikum Modul 3"
                  className="fn-input"
                  value={asgTitle}
                  onChange={(e) => setAsgTitle(e.target.value)}
                  required
                />
              </div>

              <div className="fn-form-row-2">
                <div className="fn-field">
                  <label className="fn-field-label">Tenggat (Deadline)</label>
                  <input
                    type="datetime-local"
                    className="fn-input"
                    value={asgDeadline}
                    onChange={(e) => setAsgDeadline(e.target.value)}
                    required
                  />
                </div>
                <div className="fn-field">
                  <label className="fn-field-label">Prioritas</label>
                  <select
                    className="fn-input"
                    value={asgPriority}
                    onChange={(e) => setAsgPriority(e.target.value)}
                  >
                    <option value="high">Tinggi (Mendesak)</option>
                    <option value="medium">Sedang</option>
                    <option value="low">Santai</option>
                  </select>
                </div>
              </div>

              <div className="fn-field">
                <label className="fn-field-label">
                  <span>Instruksi / Keterangan</span>
                  <span className="fn-field-optional">Opsional</span>
                </label>
                <textarea
                  placeholder="cth: Dikumpulkan via Google Classroom format PDF maks 5MB"
                  className="fn-input fn-qa-textarea"
                  value={asgDesc}
                  onChange={(e) => setAsgDesc(e.target.value)}
                />
              </div>

              {academicError && (
                <div className="fn-qa-error-box">
                  <AlertTriangle size={14} style={{ flexShrink: 0 }} />
                  <span>{academicError}</span>
                </div>
              )}
            </form>
          )}

          {/* D. ATTENDANCE FORM */}
          {quickAddType === 'attendance' && (
            <form id="qa-active-form" onSubmit={handleAttendanceSubmit} className="fn-qa-form">
              <div className="fn-field">
                <label className="fn-field-label">
                  <span>Pilih Mata Kuliah</span>
                  <span className="fn-qa-sem-tag">Semester {currentSemester}</span>
                </label>
                <select
                  className="fn-input"
                  value={attCourseId}
                  onChange={(e) => setAttCourseId(e.target.value)}
                  disabled={activeSemesterCourses.length === 0}
                  required
                >
                  {activeSemesterCourses.length === 0 ? (
                    <option value="">Belum ada matkul di Semester {currentSemester}</option>
                  ) : (
                    activeSemesterCourses.map((crs) => (
                      <option key={crs.id} value={crs.id}>
                        {crs.name} ({crs.code || 'MK'})
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="fn-field">
                <label className="fn-field-label">Pertemuan Ke- (1–16)</label>
                <input
                  type="number"
                  min="1"
                  max="16"
                  className="fn-input"
                  value={attMeeting}
                  onChange={(e) => setAttMeeting(e.target.value)}
                  required
                />
              </div>

              <div className="fn-field">
                <label className="fn-field-label">Status Kehadiran</label>
                <div className="fn-qa-att-grid">
                  {[
                    { key: 'present', label: 'Hadir', color: '#10B981' },
                    { key: 'permission', label: 'Izin', color: '#3B82F6' },
                    { key: 'sick', label: 'Sakit', color: '#F59E0B' },
                    { key: 'absent', label: 'Alpa', color: '#EF4444' }
                  ].map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      className={`fn-qa-att-btn ${attStatus === item.key ? 'active' : ''}`}
                      style={
                        attStatus === item.key
                          ? { background: item.color, borderColor: item.color, color: '#FFFFFF' }
                          : undefined
                      }
                      onClick={() => setAttStatus(item.key)}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              {academicError && (
                <div className="fn-qa-error-box">
                  <AlertTriangle size={14} style={{ flexShrink: 0 }} />
                  <span>{academicError}</span>
                </div>
              )}
            </form>
          )}

          {/* E. COURSE NOTE FORM */}
          {quickAddType === 'note' && (
            <form id="qa-active-form" onSubmit={handleNoteSubmit} className="fn-qa-form">
              <div className="fn-field">
                <label className="fn-field-label">
                  <span>Mata Kuliah</span>
                  <span className="fn-qa-sem-tag">Semester {currentSemester}</span>
                </label>
                <select
                  className="fn-input"
                  value={noteCourseId}
                  onChange={(e) => setNoteCourseId(e.target.value)}
                  disabled={activeSemesterCourses.length === 0}
                  required
                >
                  {activeSemesterCourses.length === 0 ? (
                    <option value="">Belum ada matkul di Semester {currentSemester}</option>
                  ) : (
                    activeSemesterCourses.map((crs) => (
                      <option key={crs.id} value={crs.id}>
                        {crs.name} ({crs.code || 'MK'})
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="fn-qa-note-row">
                <div className="fn-field">
                  <label className="fn-field-label">Minggu</label>
                  <input
                    type="number"
                    min="1"
                    max="16"
                    className="fn-input"
                    value={noteWeek}
                    onChange={(e) => setNoteWeek(e.target.value)}
                  />
                </div>
                <div className="fn-field">
                  <label className="fn-field-label">Topik Pembahasan</label>
                  <input
                    type="text"
                    placeholder="cth: Relational Normalization"
                    className="fn-input"
                    value={noteTopic}
                    onChange={(e) => setNoteTopic(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="fn-field">
                <label className="fn-field-label">Ringkasan Materi</label>
                <textarea
                  placeholder="Catat poin penting penjelasan dosen di sini..."
                  className="fn-input fn-qa-textarea tall"
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                />
              </div>

              <div className="fn-field">
                <label className="fn-field-label">
                  <span>Link File / Drive</span>
                  <span className="fn-field-optional">Opsional</span>
                </label>
                <input
                  type="url"
                  placeholder="https://drive.google.com/..."
                  className="fn-input"
                  value={noteUrl}
                  onChange={(e) => setNoteUrl(e.target.value)}
                />
              </div>

              {academicError && (
                <div className="fn-qa-error-box">
                  <AlertTriangle size={14} style={{ flexShrink: 0 }} />
                  <span>{academicError}</span>
                </div>
              )}
            </form>
          )}
        </div>

        {/* 4. Sticky Thumb-Zone Footer */}
        {quickAddType !== 'wellness' && (
          <div className="fn-modal-footer">
            <button type="button" className="fn-outline-btn" onClick={handleClose}>
              Batal
            </button>
            <button
              type="submit"
              form="qa-active-form"
              className={`fn-primary-btn fn-qa-submit-btn tone-${ctaInfo.tone}`}
              disabled={ctaInfo.disabled}
            >
              <Check size={15} />
              <span>{ctaInfo.label}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
