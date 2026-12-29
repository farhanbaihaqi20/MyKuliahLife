import React, { useState, useRef, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import {
  Eye,
  EyeOff,
  User,
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  X,
  Wallet,
  Calendar,
  Layers,
  Cloud,
  CloudOff,
  ArrowRight
} from 'lucide-react';
import { AccumulativeBalanceModal } from '../finance/AccumulativeBalanceModal';
import { sanitizeImageUrl } from '../../utils/security';

export const Header = () => {
  const {
    data,
    totalBalance,
    totalBudget,
    remainingBudget,
    cycleIncome,
    cycleExpenses,
    todayIncome,
    todayExpenses,
    todayNet,
    todayTxCount,
    isBalanceVisible,
    setIsBalanceVisible,
    syncStatus,
    navigateTo,
    financialCycle,
    setIsCycleModalOpen,
    activeSemester,
    localAvatar,
    saveLocalAvatar,
    isLocalAccount,
    isDemoMode,
    pendingSyncCount,
    retryPendingSync
  } = useApp();

  // Header Tab: 'cycle' = Arus Kas Periode (Kas Harian & Siklus), 'total' = Kotak Total Saldo Akumulatif
  const [headerTab, setHeaderTab] = useState('cycle');
  // Slide state inside cycle: 0 = Arus Kas Hari Ini (Default), 1 = Siklus Keuangan Bulanan
  const [activeSlide, setActiveSlide] = useState(0);
  const [isAccumulativeModalOpen, setIsAccumulativeModalOpen] = useState(false);

  // Touch swipe gesture handlers
  const touchStartX = useRef(null);
  const touchEndX = useRef(null);
  const minSwipeDistance = 45;

  const onTouchStart = (e) => {
    touchStartX.current = e.targetTouches[0].clientX;
    touchEndX.current = null;
  };

  const onTouchMove = (e) => {
    touchEndX.current = e.targetTouches[0].clientX;
  };

  const onTouchEnd = () => {
    if (!touchStartX.current || !touchEndX.current) return;
    const distance = touchStartX.current - touchEndX.current;
    if (distance > minSwipeDistance) {
      // Swiped left -> show Slide 1 (Siklus Bulanan)
      setActiveSlide(1);
    } else if (distance < -minSwipeDistance) {
      // Swiped right -> show Slide 0 (Kas Hari Ini)
      setActiveSlide(0);
    }
  };

  // Formatted date for today
  const formattedTodayDate = useMemo(() => {
    const today = new Date();
    return today.toLocaleDateString('id-ID', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  }, []);

  // Formatted numbers for Total Saldo (Akumulatif semua dompet)
  const formattedTotalBalance = isBalanceVisible
    ? (totalBalance < 0
        ? `-Rp ${Math.abs(totalBalance).toLocaleString('id-ID')}`
        : `Rp ${totalBalance.toLocaleString('id-ID')}`)
    : 'Rp ••••••••';

  // Formatted numbers for Slide 1 (Sisa Budget Siklus = Alokasi Budget - Pengeluaran Siklus)
  const rawCycleRemaining = (Number(totalBudget) || 0) - (Number(cycleExpenses) || 0);
  const formattedCycleRemaining = isBalanceVisible
    ? (rawCycleRemaining < 0
        ? `-Rp ${Math.abs(rawCycleRemaining).toLocaleString('id-ID')}`
        : `Rp ${remainingBudget.toLocaleString('id-ID')}`)
    : 'Rp ••••••••';

  const formattedTotalBudget = isBalanceVisible
    ? `Rp ${(Number(totalBudget) || 0).toLocaleString('id-ID')}`
    : 'Rp ••••••';

  const formattedCycleIncome = isBalanceVisible
    ? `Rp ${cycleIncome.toLocaleString('id-ID')}`
    : 'Rp ••••';

  const formattedCycleExpense = isBalanceVisible
    ? `Rp ${cycleExpenses.toLocaleString('id-ID')}`
    : 'Rp ••••';

  // Formatted numbers for Slide 0 (Kas Hari Ini - DEFAULT)
  const formattedTodayNet = isBalanceVisible
    ? (todayNet >= 0
        ? `Rp +${todayNet.toLocaleString('id-ID')}`
        : `-Rp ${Math.abs(todayNet).toLocaleString('id-ID')}`)
    : 'Rp ••••••••';

  const formattedTodayIncome = isBalanceVisible
    ? `Rp ${todayIncome.toLocaleString('id-ID')}`
    : 'Rp ••••';

  const formattedTodayExpense = isBalanceVisible
    ? `Rp ${todayExpenses.toLocaleString('id-ID')}`
    : 'Rp ••••';

  return (
    <header className="app-header-blue">
      {/* Top Bar: User Greeting, Semester Badge & Avatar */}
      <div className="header-top-row">
        <div className="user-greeting" style={{ minWidth: 0, flex: 1, overflow: 'hidden' }}>
          <img
            src="/logo.png"
            alt="MyKuliahLife Mascot"
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '9px',
              flexShrink: 0,
              objectFit: 'contain',
              boxShadow: '0 2px 8px rgba(0, 0, 0, 0.12)'
            }}
          />
          <div style={{ minWidth: 0, flex: 1, overflow: 'hidden' }}>
            <div className="greeting-text">
              Hai {data.profile?.fullName ? data.profile.fullName.split(' ')[0] : 'Mahasiswa'}!
            </div>
            <div style={{ fontSize: '11px', color: 'rgba(255,255,255,0.85)', display: 'flex', alignItems: 'center', gap: '5px', marginTop: '1px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              <GraduationCap size={12} style={{ flexShrink: 0 }} />
              <span style={{ whiteSpace: 'nowrap' }}>Smt {activeSemester}</span>
              <span>•</span>
              <span style={{ color: '#FDE68A', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{data.profile?.major || 'Mahasiswa'}</span>
            </div>
          </div>
        </div>

        <button
          className="user-avatar-btn"
          onClick={() => navigateTo('profile')}
          title="Buka Pengaturan & Akun"
          aria-label="Buka Pengaturan & Akun"
          style={{ position: 'relative', overflow: 'visible', padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
        >
          <span style={{ width: '100%', height: '100%', borderRadius: 'inherit', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {sanitizeImageUrl(localAvatar) ? (
              <img
                src={sanitizeImageUrl(localAvatar)}
                alt="Foto Profil"
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                onError={() => {
                  saveLocalAvatar('');
                }}
              />
            ) : (
              <User size={20} />
            )}
          </span>
          <span
            className={`sync-status-dot ${syncStatus.mode === 'online' ? 'online' : 'offline'}`}
            title={syncStatus.message}
          />
        </button>
      </div>

      {/* Period Filter & Pill Selector (Toggles between Flow Siklus & Total Saldo) */}
      <div className="header-pill-tabs">
        <button
          className={`pill-btn ${headerTab === 'cycle' ? 'active' : ''}`}
          onClick={() => {
            if (headerTab === 'cycle') {
              setIsCycleModalOpen(true);
            } else {
              setHeaderTab('cycle');
            }
          }}
          title="Klik untuk tampilkan Arus Kas / ubah tanggal siklus"
        >
          <span>{financialCycle.label}</span>
          <ChevronDown size={14} />
        </button>
        <button
          className={`pill-btn ${headerTab === 'total' ? 'active' : ''}`}
          onClick={() => setHeaderTab('total')}
          title="Klik untuk tampilkan Kotak Total Saldo Akumulatif di Beranda"
        >
          <Wallet size={13} style={{ marginRight: '2px' }} />
          <span>Total Saldo</span>
        </button>
      </div>

      {/* TAMPILAN KOTAK DI BERANDA: TOTAL SALDO VS ARUS KAS (DEFAULT: KAS HARI INI DULU) */}
      {headerTab === 'total' ? (
        /* 1. KOTAK TOTAL SALDO AKUMULATIF DI BERANDA */
        <div className="hero-balance-box total-saldo-card">
          <div className="hero-balance-top">
            <div className="balance-status-tag total-tag">
              <span className="status-indicator-dot total" />
              <span>TOTAL SALDO AKUMULATIF</span>
            </div>
            <button
              type="button"
              className="balance-visibility-btn"
              onClick={(e) => {
                e.stopPropagation();
                setIsBalanceVisible(!isBalanceVisible);
              }}
              title={isBalanceVisible ? "Sembunyikan Saldo" : "Tampilkan Saldo"}
              aria-label={isBalanceVisible ? "Sembunyikan Saldo" : "Tampilkan Saldo"}
            >
              {isBalanceVisible ? <Eye size={14} /> : <EyeOff size={14} />}
              <span>{isBalanceVisible ? 'Sembunyikan' : 'Tampilkan'}</span>
            </button>
          </div>

          {/* Big Total Balance */}
          <div
            className="main-balance-display"
            onClick={() => setIsAccumulativeModalOpen(true)}
            style={{ cursor: 'pointer' }}
            title="Klik untuk lihat rincian lengkap seluruh dompet"
          >
            <div className="main-balance-text">{formattedTotalBalance}</div>
            <ChevronRight size={20} style={{ color: 'rgba(255,255,255,0.72)', marginLeft: '6px', flexShrink: 0 }} />
          </div>

          <div
            className="balance-sub-label"
            onClick={() => setIsAccumulativeModalOpen(true)}
            style={{ cursor: 'pointer' }}
            title="Klik untuk rincian semua dompet"
          >
            {syncStatus.mode === 'online' && !isLocalAccount && !isDemoMode ? (
              <Cloud size={12} style={{ opacity: 0.85, flexShrink: 0 }} />
            ) : (
              <CloudOff size={12} style={{ opacity: 0.85, flexShrink: 0 }} />
            )}
            <span>{data.accounts.length} Dompet</span>
            <span>•</span>
            <span
              title={
                isDemoMode
                  ? 'Mode Demo — data simulasi tidak disimpan'
                  : isLocalAccount
                  ? 'Tersimpan di perangkat ini, belum tersinkron ke cloud'
                  : syncStatus.message
              }
            >
              {isDemoMode
                ? 'Mode Demo'
                : isLocalAccount
                ? 'Tersimpan di perangkat ini, belum tersinkron ke cloud'
                : syncStatus.mode === 'pending'
                ? `${pendingSyncCount} menunggu sync`
                : syncStatus.mode === 'online'
                ? 'Tersinkron Cloud'
                : 'Mode Offline'}
            </span>
          </div>

          {/* Account Summary Pills with Clean Modern Actions */}
          <div className="income-expense-row">
            <div
              className="summary-pill-card"
              onClick={() => setIsAccumulativeModalOpen(true)}
              style={{ cursor: 'pointer' }}
              title="Lihat rincian saldo per dompet"
            >
              <div className="summary-pill-icon neutral-glass">
                <Layers size={15} />
              </div>
              <div className="summary-pill-info">
                <span className="summary-pill-label">Rincian</span>
                <span className="summary-pill-amount summary-pill-action-val">
                  <span>{data.accounts.length} Akun</span>
                  <ChevronRight size={13} style={{ opacity: 0.78, flexShrink: 0 }} />
                </span>
              </div>
            </div>

            <div
              className="summary-pill-card"
              onClick={() => navigateTo('finance', 'accounts')}
              style={{ cursor: 'pointer' }}
              title="Buka halaman kelola dompet & akun"
            >
              <div className="summary-pill-icon accent-glass">
                <Wallet size={15} />
              </div>
              <div className="summary-pill-info">
                <span className="summary-pill-label">Kelola</span>
                <span className="summary-pill-amount summary-pill-action-val">
                  <span>Dompet</span>
                  <ArrowRight size={13} style={{ opacity: 0.85, flexShrink: 0 }} />
                </span>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* 2. SWIPEABLE HERO FINANCIAL BALANCE & CASHFLOW CAROUSEL (DEFAULT: KAS HARI INI DULU) */
        <div className="hero-carousel-section">
          <div
            className="hero-carousel-wrapper"
            onTouchStart={onTouchStart}
            onTouchMove={onTouchMove}
            onTouchEnd={onTouchEnd}
          >
            <div
              className="hero-carousel-track"
              style={{ transform: `translateX(-${activeSlide * 50}%)` }}
            >
              {/* SLIDE 0: ARUS KAS HARI INI (DEFAULT POSISI PERTAMA) */}
              <div className="hero-slide">
                <div className="hero-balance-box today-card">
                  <div className="hero-balance-top">
                    <div className="balance-status-tag today-tag">
                      <span className="pulsing-cyan-dot"></span>
                      <span>ARUS KAS HARI INI</span>
                    </div>
                    <button
                      type="button"
                      className="balance-visibility-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsBalanceVisible(!isBalanceVisible);
                      }}
                      title={isBalanceVisible ? "Sembunyikan Saldo" : "Tampilkan Saldo"}
                    >
                      {isBalanceVisible ? <Eye size={14} /> : <EyeOff size={14} />}
                      <span>{isBalanceVisible ? 'Intip' : 'Tutup'}</span>
                    </button>
                  </div>

                  {/* Big Today's Net Flow */}
                  <div
                    className="main-balance-display"
                    onClick={() => navigateTo('finance', 'history')}
                    style={{ cursor: 'pointer' }}
                    title="Lihat Riwayat Transaksi Hari Ini"
                  >
                    <div className="main-balance-text">{formattedTodayNet}</div>
                    <ChevronRight size={22} style={{ color: 'rgba(255,255,255,0.7)', marginLeft: '6px', flexShrink: 0 }} />
                  </div>

                  <div className="balance-sub-label">
                    <Calendar size={12} style={{ opacity: 0.8, flexShrink: 0 }} />
                    <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{formattedTodayDate}</span>
                    <span>•</span>
                    <span style={{ whiteSpace: 'nowrap' }}>{todayTxCount} Transaksi</span>
                  </div>

                  {/* Income & Expense Summary Pills for Today */}
                  <div className="income-expense-row">
                    <div
                      className="summary-pill-card"
                      onClick={() => navigateTo('finance', 'history')}
                      style={{ cursor: 'pointer' }}
                      title="Lihat Pemasukan Hari Ini"
                    >
                      <div className="summary-pill-icon income">
                        <ArrowDown size={15} />
                      </div>
                      <div className="summary-pill-info">
                        <span className="summary-pill-label">Pemasukan</span>
                        <span className="summary-pill-amount">{formattedTodayIncome}</span>
                      </div>
                    </div>

                    <div
                      className="summary-pill-card"
                      onClick={() => navigateTo('finance', 'history')}
                      style={{ cursor: 'pointer' }}
                      title="Lihat Pengeluaran Hari Ini"
                    >
                      <div className="summary-pill-icon expense">
                        <ArrowUp size={15} />
                      </div>
                      <div className="summary-pill-info">
                        <span className="summary-pill-label">Pengeluaran</span>
                        <span className="summary-pill-amount">{formattedTodayExpense}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* SLIDE 1: SIKLUS KEUANGAN BULANAN (POSISI KEDUA KETIKA DIGESER) */}
              <div className="hero-slide">
                <div className="hero-balance-box">
                  <div className="hero-balance-top">
                    <div className="balance-status-tag">
                      <span style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: '#6EE7B7', display: 'inline-block', flexShrink: 0 }}></span>
                      <span>SISA KEUANGAN SIKLUS</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <button
                        type="button"
                        className="balance-visibility-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          setIsBalanceVisible(!isBalanceVisible);
                        }}
                        title={isBalanceVisible ? "Sembunyikan Saldo" : "Tampilkan Saldo"}
                      >
                        {isBalanceVisible ? <Eye size={14} /> : <EyeOff size={14} />}
                        <span>{isBalanceVisible ? 'Intip' : 'Tutup'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Big Remaining Cycle Budget */}
                  <div
                    className="main-balance-display"
                    onClick={() => navigateTo('finance', 'budget')}
                    style={{ cursor: 'pointer' }}
                    title="Klik untuk lihat rincian budget siklus"
                  >
                    <div className="main-balance-text">{formattedCycleRemaining}</div>
                    <ChevronRight size={22} style={{ color: 'rgba(255,255,255,0.7)', marginLeft: '6px', flexShrink: 0 }} />
                  </div>

                  <div
                    className="balance-sub-label"
                    onClick={() => setIsCycleModalOpen(true)}
                    style={{ cursor: 'pointer' }}
                    title="Klik untuk ubah tanggal siklus"
                  >
                    <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Plafon: {formattedTotalBudget}</span>
                    <span>•</span>
                    <span style={{ whiteSpace: 'nowrap' }}>{financialCycle.daysRemaining} Hari Sisa</span>
                  </div>

                  {/* Income & Expense Summary Pills for Active Cycle */}
                  <div className="income-expense-row">
                    <div
                      className="summary-pill-card"
                      onClick={() => navigateTo('finance', 'history')}
                      style={{ cursor: 'pointer' }}
                      title="Lihat Riwayat Transaksi (Pemasukan Siklus)"
                    >
                      <div className="summary-pill-icon income">
                        <ArrowDown size={15} />
                      </div>
                      <div className="summary-pill-info">
                        <span className="summary-pill-label">Pemasukan</span>
                        <span className="summary-pill-amount">{formattedCycleIncome}</span>
                      </div>
                    </div>

                    <div
                      className="summary-pill-card"
                      onClick={() => navigateTo('finance', 'history')}
                      style={{ cursor: 'pointer' }}
                      title="Lihat Riwayat Transaksi (Pengeluaran Siklus)"
                    >
                      <div className="summary-pill-icon expense">
                        <ArrowUp size={15} />
                      </div>
                      <div className="summary-pill-info">
                        <span className="summary-pill-label">Pengeluaran</span>
                        <span className="summary-pill-amount">{formattedCycleExpense}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Carousel Slide Indicators & Hint Bar (Outside wrapper to prevent clipping) */}
          <div className="carousel-controls-bar">
            <div className="carousel-dots" role="tablist" aria-label="Pilih ringkasan saldo">
              <button
                type="button"
                role="tab"
                aria-selected={activeSlide === 0}
                aria-label="Lihat Arus Kas Hari Ini"
                className={`carousel-dot ${activeSlide === 0 ? 'active' : ''}`}
                onClick={() => setActiveSlide(0)}
                title="Lihat Arus Kas Hari Ini"
              />
              <button
                type="button"
                role="tab"
                aria-selected={activeSlide === 1}
                aria-label="Lihat Siklus Bulanan"
                className={`carousel-dot ${activeSlide === 1 ? 'active' : ''}`}
                onClick={() => setActiveSlide(1)}
                title="Lihat Siklus Bulanan"
              />
            </div>

            <button
              type="button"
              className="carousel-hint-btn"
              onClick={() => setActiveSlide(activeSlide === 0 ? 1 : 0)}
              title="Klik atau geser untuk beralih info"
            >
              {activeSlide === 0 ? (
                <>
                  <span>Siklus Bulanan</span>
                  <ChevronRight size={13} />
                </>
              ) : (
                <>
                  <ChevronLeft size={13} />
                  <span>Kas Hari Ini</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Modal / Bottom Sheet Total Saldo Akumulatif (Shared with Desktop Bento Home) */}
      <AccumulativeBalanceModal
        isOpen={isAccumulativeModalOpen}
        onClose={() => setIsAccumulativeModalOpen(false)}
      />
    </header>
  );
};

