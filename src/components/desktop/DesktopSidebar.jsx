import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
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
  ChevronDown,
  ChevronRight,
  PanelLeftClose,
  PanelLeftOpen,
  User
} from 'lucide-react';

export const DesktopSidebar = ({ collapsed, onToggleCollapse }) => {
  const {
    data,
    activeTab,
    financeSubtab,
    academicTab,
    extrasSubtab,
    navigateTo,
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
  const [showBottomFade, setShowBottomFade] = useState(false);
  const navScrollRef = useRef(null);

  const checkScrollFade = useCallback(() => {
    const el = navScrollRef.current;
    if (!el) return;
    setShowBottomFade(el.scrollHeight - el.scrollTop - el.clientHeight > 6);
  }, []);

  useEffect(() => {
    checkScrollFade();
    const el = navScrollRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(checkScrollFade);
    ro.observe(el);
    window.addEventListener('resize', checkScrollFade);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', checkScrollFade);
    };
  }, [checkScrollFade, collapsed, financeOpen, academicOpen]);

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
    {
      id: 'health',
      label: 'SehatKu',
      icon: HeartPulse,
      isSehatKu: true,
      badge: (activeMedications || []).length > 0 ? `${activeMedications.length}` : todayVitality?.score > 0 ? `${todayVitality.score}` : 'App'
    },
    { id: 'lifestyle', label: 'Gaya Hidup', icon: Coffee },
    { id: 'menu', label: 'Semua Utilitas', icon: LayoutGrid }
  ];

  const firstName = data.profile?.fullName ? data.profile.fullName.split(' ')[0] : 'Mahasiswa';
  const avatarSrc = sanitizeImageUrl(localAvatar);

  const statusMeta = isDemoMode
    ? { dot: 'pending', label: 'Mode Demo' }
    : isLocalAccount
    ? { dot: 'offline', label: 'Akun Lokal' }
    : syncStatus.mode === 'pending'
    ? { dot: 'pending', label: `${pendingSyncCount} Pending` }
    : syncStatus.mode === 'online'
    ? { dot: 'online', label: 'Cloud Aktif' }
    : { dot: 'offline', label: 'Offline' };

  return (
    <aside className={`desktop-sidebar ${collapsed ? 'is-collapsed' : ''}`} aria-label="Navigasi Utama Desktop">
      {/* Brand Row (56px, aligned with Topbar) */}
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
              <span className="desktop-brand-tag">Student OS</span>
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
          {collapsed ? <PanelLeftOpen size={15} /> : <PanelLeftClose size={15} />}
        </button>
      </div>

      {/* Scrollable Navigation Groups with Soft Overflow Fade */}
      <div className="desktop-sidebar-nav-wrap">
        <nav
          ref={navScrollRef}
          onScroll={checkScrollFade}
          className="desktop-sidebar-nav"
        >
          {/* UTAMA */}
          <div className="desktop-nav-group">
            {!collapsed && <div className="desktop-nav-group-label">Utama</div>}
            <button
              type="button"
              className={`desktop-nav-item ${activeTab === 'home' ? 'active' : ''}`}
              aria-current={activeTab === 'home' ? 'page' : undefined}
              onClick={() => navigateTo('home')}
              title="Beranda"
            >
              <Home size={16} className="desktop-nav-icon" />
              {!collapsed && <span className="desktop-nav-text">Beranda</span>}
            </button>
          </div>

          {/* KEUANGAN */}
          <div className="desktop-nav-group">
            {!collapsed ? (
              <button
                type="button"
                className="desktop-nav-group-toggle"
                aria-expanded={financeOpen}
                onClick={() => setFinanceOpen((prev) => !prev)}
              >
                <span>Keuangan</span>
                {financeOpen ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
              </button>
            ) : (
              <div className="desktop-nav-divider" />
            )}

            {collapsed ? (
              <button
                type="button"
                className={`desktop-nav-item ${activeTab === 'finance' ? 'active' : ''}`}
                aria-current={activeTab === 'finance' ? 'page' : undefined}
                onClick={() => navigateTo('finance', financeSubtab || 'accounts')}
                title="Keuangan & Dompet"
              >
                <Wallet size={16} className="desktop-nav-icon" />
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
                        aria-current={isActive ? 'page' : undefined}
                        onClick={() => navigateTo('finance', item.id)}
                      >
                        <Icon size={15.5} className="desktop-nav-icon" />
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
                aria-expanded={academicOpen}
                onClick={() => setAcademicOpen((prev) => !prev)}
              >
                <span>Akademik</span>
                {academicOpen ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
              </button>
            ) : (
              <div className="desktop-nav-divider" />
            )}

            {collapsed ? (
              <>
                <button
                  type="button"
                  className={`desktop-nav-item ${activeTab === 'academic' ? 'active' : ''}`}
                  aria-current={activeTab === 'academic' ? 'page' : undefined}
                  onClick={() => navigateTo('academic', academicTab || 'schedule')}
                  title="Perkuliahan"
                >
                  <GraduationCap size={16} className="desktop-nav-icon" />
                  {pendingAssignmentsCount > 0 && <span className="desktop-nav-dot-alert" />}
                </button>
                <button
                  type="button"
                  className={`desktop-nav-item ${activeTab === 'grades' ? 'active' : ''}`}
                  aria-current={activeTab === 'grades' ? 'page' : undefined}
                  onClick={() => navigateTo('grades')}
                  title="Nilai & IPK"
                >
                  <Award size={16} className="desktop-nav-icon" />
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
                        aria-current={isActive ? 'page' : undefined}
                        onClick={() => navigateTo('academic', item.id)}
                      >
                        <Icon size={15.5} className="desktop-nav-icon" />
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
                    aria-current={activeTab === 'grades' ? 'page' : undefined}
                    onClick={() => navigateTo('grades')}
                  >
                    <Award size={15.5} className="desktop-nav-icon" />
                    <span className="desktop-nav-text">Nilai &amp; IPK</span>
                  </button>
                </div>
              )
            )}
          </div>

          {/* UTILITAS */}
          <div className="desktop-nav-group">
            {!collapsed ? (
              <div className="desktop-nav-group-label">Utilitas &amp; Hidup</div>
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
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => navigateTo('extras', item.id)}
                    title={item.label}
                  >
                    <Icon size={15.5} className="desktop-nav-icon" />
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

        <div
          className={`desktop-sidebar-scroll-fade ${showBottomFade ? 'is-visible' : ''}`}
          aria-hidden="true"
        />
      </div>

      {/* Compact Footer Profile Link */}
      <div className="desktop-sidebar-footer">
        <button
          type="button"
          className={`desktop-profile-pill ${activeTab === 'profile' ? 'active' : ''}`}
          aria-current={activeTab === 'profile' ? 'page' : undefined}
          onClick={() => navigateTo('profile')}
          title="Profil, Pengaturan & Sinkronisasi"
        >
          <div className="desktop-profile-avatar">
            {avatarSrc ? (
              <img
                src={avatarSrc}
                alt={firstName}
                onError={() => saveLocalAvatar('')}
              />
            ) : (
              <User size={16} />
            )}
            <span className={`desktop-sync-dot ${statusMeta.dot}`} />
          </div>

          {!collapsed && (
            <>
              <div className="desktop-profile-meta">
                <div className="desktop-profile-name">{firstName}</div>
                <div className="desktop-profile-sub">
                  <span>{statusMeta.label}</span>
                </div>
              </div>
              <ChevronRight size={14} className="desktop-profile-chevron" />
            </>
          )}
        </button>
      </div>
    </aside>
  );
};
