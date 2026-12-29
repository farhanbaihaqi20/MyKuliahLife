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
  health: 'SehatKu & Wellness',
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
          title: `Beranda — Hai, ${data.profile?.fullName ? data.profile.fullName.split(' ')[0] : 'Mahasiswa'}!`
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
          section: 'Utilitas & Gaya Hidup',
          title: EXTRAS_LABELS[extrasSubtab] || 'Menu Lainnya'
        };
      case 'profile':
        return {
          section: 'Pengaturan',
          title: isDemoMode || isLocalAccount ? 'Profil & Penyimpanan Lokal' : 'Profil & Sinkronisasi Cloud'
        };
      default:
        return {
          section: 'MyKuliahLife',
          title: 'Dashboard'
        };
    }
  }, [activeTab, financeSubtab, academicTab, extrasSubtab, data.profile?.fullName, isLocalAccount, isDemoMode]);

  const formattedToday = useMemo(() => {
    return new Date().toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
  }, []);

  const currentSem = activeSemester || data.activeSemester || data.profile?.semester || 1;

  return (
    <header className="desktop-topbar">
      <div className="desktop-topbar-left">
        <div className="desktop-breadcrumb">
          <span className="desktop-breadcrumb-section">{breadcrumb.section}</span>
          <ChevronRight size={14} className="desktop-breadcrumb-sep" />
          <h1 className="desktop-topbar-title">{breadcrumb.title}</h1>
        </div>
        <span className="desktop-topbar-date">{formattedToday}</span>
      </div>

      <div className="desktop-topbar-actions">
        {/* Financial Cycle Picker Pill */}
        <button
          type="button"
          className="desktop-topbar-pill cycle-pill"
          onClick={() => setIsCycleModalOpen(true)}
          title="Ubah periode & tanggal siklus keuangan"
        >
          <Calendar size={14} />
          <span>{financialCycle.label}</span>
          <span className="desktop-pill-sub">{financialCycle.daysRemaining}h sisa</span>
          <ChevronDown size={13} />
        </button>

        {/* Active Semester Shortcut */}
        <button
          type="button"
          className="desktop-topbar-pill semester-pill"
          onClick={() => navigateTo('academic', 'schedule')}
          title={`Semester aktif: Semester ${currentSem}`}
        >
          <GraduationCap size={14} />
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
          {isBalanceVisible ? <Eye size={16} /> : <EyeOff size={16} />}
        </button>

        {/* Quick Add Button */}
        <button
          type="button"
          className="desktop-topbar-add-btn"
          onClick={() => {
            setQuickAddType('transaction');
            setIsQuickAddOpen(true);
          }}
          title="Catat Cepat (Ctrl+K)"
        >
          <Plus size={16} strokeWidth={2.5} />
          <span>Catat</span>
        </button>
      </div>
    </header>
  );
};
