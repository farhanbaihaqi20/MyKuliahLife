import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { sanitizeImageUrl } from '../../utils/security';
import {
  Home,
  Wallet,
  PieChart,
  History,
  BarChart3,
  Receipt,
  Target,
  GraduationCap,
  Calendar,
  CheckSquare,
  ClipboardCheck,
  FileText,
  Award,
  HandCoins,
  Fuel,
  Wrench,
  HeartPulse,
  Coffee,
  LayoutGrid,
  Plus,
  ChevronDown,
  ChevronRight,
  PanelLeftClose,
  PanelLeftOpen,
  User,
  Cloud,
  CloudOff
} from 'lucide-react';

export const DesktopSidebar = ({ collapsed, onToggleCollapse }) => {
  const {
    data,
    activeTab,
    financeSubtab,
    academicTab,
    extrasSubtab,
    navigateTo,
    setIsQuickAddOpen,
    setQuickAddType,
    activeSemester,
    activeDebtsCount,
    maintenanceAlertCount,
    activeMedications,
    todayVitality,
    localAvatar,
    saveLocalAvatar,
    syncStatus,
    isLocalAccount,
    isDemoMode,
    pendingSyncCount
  } = useApp();

  const [financeOpen, setFinanceOpen] = useState(true);
  const [academicOpen, setAcademicOpen] = useState(true);

  const unpaidBillsCount = useMemo(
    () => (data.bills || []).filter((b) => !b.isPaid).length,
    [data.bills]
  );

  const currentSemNum = activeSemester || data.activeSemester || data.profile?.semester || 1;
  const pendingAssignmentsCount = useMemo(
    () =>
      (data.assignments || []).filter(
        (a) => (!a.semester || a.semester === currentSemNum) && a.status !== 'completed'
      ).length,
    [data.assignments, currentSemNum]
  );

  const financeItems = [
    { id: 'accounts', label: 'Dompet & Akun', icon: Wallet, badge: (data.accounts || []).length || null },
    { id: 'budget', label: 'Budget Siklus', icon: PieChart },
    { id: 'history', label: 'Riwayat Transaksi', icon: History },
    { id: 'report', label: 'Laporan & Grafik', icon: BarChart3 },
    { id: 'bills', label: 'Tagihan Rutin', icon: Receipt, badge: unpaidBillsCount > 0 ? unpaidBillsCount : null, badgeAlert: unpaidBillsCount > 0 },
    { id: 'targets', label: 'Target Nabung', icon: Target, badge: (data.savingsTargets || []).length || null }
  ];

  const academicItems = [
    { id: 'schedule', label: 'Jadwal Kuliah', icon: Calendar },
    { id: 'assignments', label: 'Tugas Kuliah', icon: CheckSquare, badge: pendingAssignmentsCount > 0 ? pendingAssignmentsCount : null, badgeAlert: pendingAssignmentsCount > 0 },
    { id: 'attendance', label: 'Presensi 16x', icon: ClipboardCheck },
    { id: 'notes', label: 'Catatan Materi', icon: FileText }
  ];

  const extrasItems = [
    { id: 'debt', label: 'Utang & Piutang', icon: HandCoins, badge: activeDebtsCount > 0 ? activeDebtsCount : null },
    { id: 'fuel', label: 'BBM & Kendaraan', icon: Fuel },
    {
      id: 'maintenance',
      label: 'Servis & Oli',
      icon: Wrench,
      badge: maintenanceAlertCount > 0 ? maintenanceAlertCount : null,
      badgeAlert: maintenanceAlertCount > 0
    },
    { id: 'health', label: 'SehatKu App', icon: HeartPulse, isSehatKu: true, badge: (activeMedications || []).length > 0 ? `${activeMedications.length} obat` : (todayVitality?.score > 0 ? `${todayVitality.score}` : 'App') },
    { id: 'lifestyle', label: 'Gaya Hidup', icon: Coffee },
    { id: 'menu', label: 'Semua Utilitas', icon: LayoutGrid }
  ];

  const firstName = data.profile?.fullName ? data.profile.fullName.split(' ')[0] : 'Mahasiswa';
  const avatarSrc = sanitizeImageUrl(localAvatar);

  const handleOpenQuickAdd = () => {
    setQuickAddType('transaction');
    setIsQuickAddOpen(true);
  };

  return (
    <aside className={`desktop-sidebar ${collapsed ? 'is-collapsed' : ''}`} aria-label="Navigasi Utama Desktop">
      {/* Brand Row */}
      <div className="desktop-sidebar-brand">
        <button
          type="button"
          className="desktop-brand-identity"
          onClick={() => navigateTo('home')}
          title="Kembali ke Beranda"
        >
          <img src="/logo.png" alt="MyKuliahLife" className="desktop-brand-logo" />
          {!collapsed && (
            <div className="desktop-brand-text">
              <span className="desktop-brand-name">MyKuliahLife</span>
              <span className="desktop-brand-tag">Personal OS</span>
            </div>
          )}
        </button>

        <button
          type="button"
          className="desktop-sidebar-collapse-btn"
          onClick={onToggleCollapse}
          title={collapsed ? 'Perluas Sidebar' : 'Ciutkan Sidebar'}
          aria-label={collapsed ? 'Perluas Sidebar' : 'Ciutkan Sidebar'}
        >
          {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
        </button>
      </div>

      {/* Primary Quick Add CTA */}
      <div className="desktop-sidebar-cta-wrap">
        <button
          type="button"
          className="desktop-quick-add-cta"
          onClick={handleOpenQuickAdd}
          title="Catat Transaksi, Tugas, Catatan, atau Presensi (Ctrl+K)"
        >
          <span className="desktop-quick-add-icon">
            <Plus size={18} strokeWidth={2.7} />
          </span>
          {!collapsed && (
            <>
              <span className="desktop-quick-add-label">Catat Cepat</span>
              <kbd className="desktop-kbd-hint">Ctrl K</kbd>
            </>
          )}
        </button>
      </div>

      {/* Scrollable Navigation Groups */}
      <nav className="desktop-sidebar-nav">
        {/* UTAMA */}
        <div className="desktop-nav-group">
          {!collapsed && <div className="desktop-nav-group-label">Utama</div>}
          <button
            type="button"
            className={`desktop-nav-item ${activeTab === 'home' ? 'active' : ''}`}
            onClick={() => navigateTo('home')}
            title="Beranda (Overview)"
          >
            <Home size={18} className="desktop-nav-icon" />
            {!collapsed && <span className="desktop-nav-text">Beranda</span>}
          </button>
        </div>

        {/* KEUANGAN */}
        <div className="desktop-nav-group">
          {!collapsed ? (
            <button
              type="button"
              className="desktop-nav-group-toggle"
              onClick={() => setFinanceOpen((prev) => !prev)}
            >
              <span>Keuangan</span>
              {financeOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
            </button>
          ) : (
            <div className="desktop-nav-divider" />
          )}

          {collapsed ? (
            <button
              type="button"
              className={`desktop-nav-item ${activeTab === 'finance' ? 'active' : ''}`}
              onClick={() => navigateTo('finance', financeSubtab || 'accounts')}
              title="Keuangan & Dompet"
            >
              <Wallet size={18} className="desktop-nav-icon" />
              {unpaidBillsCount > 0 && <span className="desktop-nav-dot-alert" />}
            </button>
          ) : (
            financeOpen && (
              <div className="desktop-nav-sublist">
                {financeItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === 'finance' && financeSubtab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`desktop-nav-item ${isActive ? 'active' : ''}`}
                      onClick={() => navigateTo('finance', item.id)}
                    >
                      <Icon size={17} className="desktop-nav-icon" />
                      <span className="desktop-nav-text">{item.label}</span>
                      {item.badge !== null && item.badge !== undefined && (
                        <span className={`desktop-nav-badge ${item.badgeAlert ? 'alert' : ''}`}>
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )
          )}
        </div>

        {/* AKADEMIK */}
        <div className="desktop-nav-group">
          {!collapsed ? (
            <button
              type="button"
              className="desktop-nav-group-toggle"
              onClick={() => setAcademicOpen((prev) => !prev)}
            >
              <span>Akademik</span>
              {academicOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
            </button>
          ) : (
            <div className="desktop-nav-divider" />
          )}

          {collapsed ? (
            <>
              <button
                type="button"
                className={`desktop-nav-item ${activeTab === 'academic' ? 'active' : ''}`}
                onClick={() => navigateTo('academic', academicTab || 'schedule')}
                title="Perkuliahan"
              >
                <GraduationCap size={18} className="desktop-nav-icon" />
                {pendingAssignmentsCount > 0 && <span className="desktop-nav-dot-alert" />}
              </button>
              <button
                type="button"
                className={`desktop-nav-item ${activeTab === 'grades' ? 'active' : ''}`}
                onClick={() => navigateTo('grades')}
                title="Nilai & IPK"
              >
                <Award size={18} className="desktop-nav-icon" />
              </button>
            </>
          ) : (
            academicOpen && (
              <div className="desktop-nav-sublist">
                {academicItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === 'academic' && academicTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`desktop-nav-item ${isActive ? 'active' : ''}`}
                      onClick={() => navigateTo('academic', item.id)}
                    >
                      <Icon size={17} className="desktop-nav-icon" />
                      <span className="desktop-nav-text">{item.label}</span>
                      {item.badge !== null && item.badge !== undefined && (
                        <span className={`desktop-nav-badge ${item.badgeAlert ? 'alert' : ''}`}>
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
                <button
                  type="button"
                  className={`desktop-nav-item ${activeTab === 'grades' ? 'active' : ''}`}
                  onClick={() => navigateTo('grades')}
                >
                  <Award size={17} className="desktop-nav-icon" />
                  <span className="desktop-nav-text">Nilai & IPK</span>
                </button>
              </div>
            )
          )}
        </div>

        {/* UTILITAS & GAYA HIDUP */}
        <div className="desktop-nav-group">
          {!collapsed ? (
            <div className="desktop-nav-group-label">Utilitas & Gaya Hidup</div>
          ) : (
            <div className="desktop-nav-divider" />
          )}

          <div className="desktop-nav-sublist">
            {extrasItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === 'extras' && extrasSubtab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`desktop-nav-item ${isActive ? 'active' : ''} ${item.isSehatKu ? 'is-sehatku-launcher' : ''}`}
                  onClick={() => navigateTo('extras', item.id)}
                  title={item.label}
                >
                  <Icon size={17} className="desktop-nav-icon" />
                  {collapsed && item.badgeAlert && <span className="desktop-nav-dot-alert" />}
                  {!collapsed && (
                    <>
                      <span className="desktop-nav-text">{item.label}</span>
                      {item.badge !== null && item.badge !== undefined && (
                        <span className={`desktop-nav-badge ${item.badgeAlert ? 'alert' : ''}`}>
                          {item.badge}
                        </span>
                      )}
                    </>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </nav>

      {/* Footer Profile & Cloud Sync Card */}
      <div className="desktop-sidebar-footer">
        <button
          type="button"
          className={`desktop-profile-pill ${activeTab === 'profile' ? 'active' : ''}`}
          onClick={() => navigateTo('profile')}
          title={
            isDemoMode
              ? 'Buka Profil & Pengaturan (Mode Demo)'
              : isLocalAccount
              ? 'Buka Profil & Pengaturan (Tersimpan di perangkat ini, belum tersinkron ke cloud)'
              : 'Buka Profil, Pengaturan & Sinkronisasi Cloud'
          }
        >
          <div className="desktop-profile-avatar">
            {avatarSrc ? (
              <img
                src={avatarSrc}
                alt={firstName}
                onError={() => saveLocalAvatar('')}
              />
            ) : (
              <User size={18} />
            )}
            <span
              className={`desktop-sync-dot ${syncStatus.mode === 'online' && !isLocalAccount && !isDemoMode ? 'online' : 'offline'}`}
            />
          </div>

          {!collapsed && (
            <div className="desktop-profile-meta">
              <div className="desktop-profile-name">{firstName}</div>
              <div className="desktop-profile-sub">
                {isDemoMode ? (
                  <>
                    <CloudOff size={11} />
                    <span>Smt {currentSemNum} · Mode Demo</span>
                  </>
                ) : isLocalAccount ? (
                  <>
                    <CloudOff size={11} />
                    <span title="Tersimpan di perangkat ini, belum tersinkron ke cloud">Smt {currentSemNum} · Lokal (belum sync)</span>
                  </>
                ) : syncStatus.mode === 'pending' ? (
                  <>
                    <CloudOff size={11} />
                    <span>Smt {currentSemNum} · {pendingSyncCount} Pending</span>
                  </>
                ) : syncStatus.mode === 'online' ? (
                  <>
                    <Cloud size={11} />
                    <span>Smt {currentSemNum} · Cloud Aktif</span>
                  </>
                ) : (
                  <>
                    <CloudOff size={11} />
                    <span>Smt {currentSemNum} · Offline</span>
                  </>
                )}
              </div>
            </div>
          )}
        </button>
      </div>
    </aside>
  );
};
