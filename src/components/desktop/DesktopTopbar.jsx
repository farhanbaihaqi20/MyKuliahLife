import React, { useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import {
  Calendar,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  GraduationCap,
  Plus
} from 'lucide-react';

const FINANCE_LABELS = {
  accounts: 'Dompet & Akun',
  budget: 'Budget Siklus',
  history: 'Riwayat Transaksi',
  report: 'Laporan & Grafik',
  bills: 'Tagihan Rutin',
  targets: 'Target Nabung'
};

const ACADEMIC_LABELS = {
  schedule: 'Jadwal Kuliah',
  assignments: 'Tugas Kuliah',
  attendance: 'Presensi 16 Pertemuan',
  notes: 'Catatan Materi'
};

const EXTRAS_LABELS = {
  menu: 'Semua Utilitas',
  debt: 'Utang & Piutang',
  fuel: 'BBM & Kendaraan',
  maintenance: 'Servis & Ganti Oli',
  health: 'SehatKu',
  lifestyle: 'Statistik Gaya Hidup'
};

export const DesktopTopbar = () => {
  const {
    data,
    activeTab,
    financeSubtab,
    academicTab,
    extrasSubtab,
    navigateTo,
    financialCycle,
    setIsCycleModalOpen,
    activeSemester,
    isBalanceVisible,
    setIsBalanceVisible,
    setIsQuickAddOpen,
    setQuickAddType,
    isLocalAccount,
    isDemoMode
  } = useApp();

  const breadcrumb = useMemo(() => {
    switch (activeTab) {
      case 'home':
        return {
          section: 'Workspace',
          title: 'Beranda'
        };
      case 'finance':
        return {
          section: 'Keuangan',
          title: FINANCE_LABELS[financeSubtab] || 'Keuangan & Dompet'
        };
      case 'academic':
        return {
          section: 'Akademik',
          title: ACADEMIC_LABELS[academicTab] || 'Perkuliahan'
        };
      case 'grades':
        return {
          section: 'Akademik',
          title: 'Rekap Nilai & IPK'
        };
      case 'extras':
        return {
          section: 'Utilitas',
          title: EXTRAS_LABELS[extrasSubtab] || 'Menu Lainnya'
        };
      case 'profile':
        return {
          section: 'Pengaturan',
          title: isDemoMode || isLocalAccount ? 'Profil & Penyimpanan' : 'Profil & Sinkronisasi'
        };
      default:
        return {
          section: 'MyKuliahLife',
          title: 'Dashboard'
        };
    }
  }, [activeTab, financeSubtab, academicTab, extrasSubtab, isLocalAccount, isDemoMode]);

  const currentSem = activeSemester || data.activeSemester || data.profile?.semester || 1;

  return (
    <header className="desktop-topbar">
      <nav className="desktop-breadcrumb" aria-label="Breadcrumb">
        <span className="desktop-breadcrumb-section">{breadcrumb.section}</span>
        <ChevronRight size={13} className="desktop-breadcrumb-sep" aria-hidden="true" />
        <h1 className="desktop-topbar-title">{breadcrumb.title}</h1>
      </nav>

      <div className="desktop-topbar-actions">
        {/* Financial Cycle Picker Pill */}
        <button
          type="button"
          className="desktop-topbar-pill cycle-pill"
          onClick={() => setIsCycleModalOpen(true)}
          title="Ubah periode & tanggal siklus keuangan"
        >
          <Calendar size={13} />
          <span>{financialCycle.label}</span>
          <span className="desktop-pill-sub">{financialCycle.daysRemaining}h sisa</span>
          <ChevronDown size={12} />
        </button>

        {/* Active Semester Shortcut */}
        <button
          type="button"
          className="desktop-topbar-pill semester-pill"
          onClick={() => navigateTo('academic', 'schedule')}
          title={`Semester aktif: Semester ${currentSem}`}
        >
          <GraduationCap size={13} />
          <span>Smt {currentSem}</span>
        </button>

        {/* Global Balance Privacy Toggle */}
        <button
          type="button"
          className={`desktop-topbar-icon-btn ${!isBalanceVisible ? 'is-hidden-mode' : ''}`}
          onClick={() => setIsBalanceVisible(!isBalanceVisible)}
          title={isBalanceVisible ? 'Sembunyikan nominal saldo' : 'Tampilkan nominal saldo'}
          aria-label={isBalanceVisible ? 'Sembunyikan saldo' : 'Tampilkan saldo'}
        >
          {isBalanceVisible ? <Eye size={15} /> : <EyeOff size={15} />}
        </button>

        {/* Single Primary Action CTA */}
        <button
          type="button"
          className="desktop-topbar-add-btn"
          onClick={() => {
            setQuickAddType('transaction');
            setIsQuickAddOpen(true);
          }}
          title="Catat Transaksi, Tugas, Catatan, atau Presensi (Ctrl+K)"
        >
          <Plus size={14} strokeWidth={2.6} />
          <span>Catat</span>
          <kbd className="desktop-topbar-kbd">Ctrl K</kbd>
        </button>
      </div>
    </header>
  );
};
