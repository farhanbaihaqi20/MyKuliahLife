import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  HeartPulse,
  Sun,
  Sparkles,
  Stethoscope,
  TrendingUp,
  Plus,
  ArrowLeft,
  Flame,
  PanelLeftClose,
  PanelLeftOpen
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useIsDesktop } from '../../hooks/useIsDesktop';
import SehatKuTodayView from './SehatKuTodayView';
import SehatKuWellnessHub from './SehatKuWellnessHub';
import SehatKuMedicalView from './SehatKuMedicalView';
import SehatKuInsightsView from './SehatKuInsightsView';
import SehatKuQuickLogModal from './SehatKuQuickLogModal';
import MedicationFormModal from './MedicationFormModal';
import DoctorVisitFormModal from './DoctorVisitFormModal';
import MedicationDetailModal from './MedicationDetailModal';
import DoctorVisitDetailModal from './DoctorVisitDetailModal';

const TAB_STORAGE_KEY = 'sehatku_active_tab_v2';

const NAV_ITEMS = [
  { id: 'today', label: 'Hari Ini', mobileLabel: 'Hari Ini', icon: Sun },
  { id: 'wellness', label: 'Wellness & Kebiasaan', mobileLabel: 'Wellness', icon: Sparkles },
  { id: 'medical', label: 'Medis & Obat', mobileLabel: 'Medis', icon: Stethoscope },
  { id: 'insights', label: 'Tren & Insight', mobileLabel: 'Tren', icon: TrendingUp }
];

const TAB_TITLES = {
  today: 'Ringkasan Hari Ini',
  wellness: 'Wellness & Kebiasaan',
  medical: 'Perawatan Medis & Obat',
  insights: 'Tren & Insight Kesehatan'
};

export const SehatKuApp = ({ onExitToMkl }) => {
  const {
    navigateTo,
    todayDoseSchedule = [],
    todayVitality,
    wellnessStreak
  } = useApp();
  const isDesktop = useIsDesktop();

  const [activeTab, setActiveTab] = useState(() => {
    try {
      const saved = window.sessionStorage?.getItem(TAB_STORAGE_KEY);
      if (saved && ['today', 'wellness', 'medical', 'insights'].includes(saved)) return saved;
    } catch {
      // ignore
    }
    return 'today';
  });
  const [wellnessModule, setWellnessModule] = useState('water');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  // Modals
  const [isQuickLogOpen, setIsQuickLogOpen] = useState(false);
  const [isMedFormOpen, setIsMedFormOpen] = useState(false);
  const [editingMed, setEditingMed] = useState(null);
  const [isVisitFormOpen, setIsVisitFormOpen] = useState(false);
  const [editingVisit, setEditingVisit] = useState(null);
  const [detailMed, setDetailMed] = useState(null);
  const [detailVisit, setDetailVisit] = useState(null);

  // Global Undo Toast state
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);
  const canvasRef = useRef(null);

  const showToast = useCallback((payload) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast(payload);
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, 4800);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    try {
      window.sessionStorage?.setItem(TAB_STORAGE_KEY, activeTab);
    } catch {
      // ignore
    }
    if (isDesktop && canvasRef.current) {
      canvasRef.current.scrollTop = 0;
    } else if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [activeTab, wellnessModule, isDesktop]);

  // Keyboard shortcuts inside SehatKu Standalone: Ctrl+K -> SehatKu Quick Log, Esc -> close modals
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsQuickLogOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setIsQuickLogOpen(false);
        setIsMedFormOpen(false);
        setIsVisitFormOpen(false);
        setDetailMed(null);
        setDetailVisit(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleExit = () => {
    if (onExitToMkl) {
      onExitToMkl();
    } else {
      navigateTo('home');
    }
  };

  const handleOpenWellnessModule = (modId) => {
    setWellnessModule(modId);
    setActiveTab('wellness');
  };

  const pendingDosesCount = todayDoseSchedule.filter((d) => d.status === 'pending').length;

  const formattedToday = new Date().toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  const renderActiveView = () => {
    switch (activeTab) {
      case 'wellness':
        return (
          <SehatKuWellnessHub
            activeModule={wellnessModule}
            onSelectModule={setWellnessModule}
            onShowToast={showToast}
          />
        );
      case 'medical':
        return (
          <SehatKuMedicalView
            onOpenMedForm={() => {
              setEditingMed(null);
              setIsMedFormOpen(true);
            }}
            onOpenVisitForm={() => {
              setEditingVisit(null);
              setIsVisitFormOpen(true);
            }}
            onSelectMedDetail={(m) => setDetailMed(m)}
            onSelectVisitDetail={(v) => setDetailVisit(v)}
            onShowToast={showToast}
          />
        );
      case 'insights':
        return <SehatKuInsightsView onShowToast={showToast} />;
      case 'today':
      default:
        return (
          <SehatKuTodayView
            onNavigateTab={setActiveTab}
            onOpenWellnessModule={handleOpenWellnessModule}
            onOpenQuickLog={() => setIsQuickLogOpen(true)}
            onShowToast={showToast}
          />
        );
    }
  };

  return (
    <div className="sk-app">
      {isDesktop ? (
        /* DESKTOP STANDALONE APP SHELL */
        <div className={`sk-shell-desktop ${sidebarCollapsed ? 'is-collapsed' : ''}`}>
          <aside className="sk-sidebar" aria-label="Navigasi SehatKu">
            <div className="sk-sidebar-brand-row">
              <button
                type="button"
                className="sk-brand-mark-wrap"
                onClick={() => setActiveTab('today')}
                title="SehatKu Beranda"
              >
                <div className="sk-brand-emblem">
                  <HeartPulse size={20} strokeWidth={2.4} />
                </div>
                {!sidebarCollapsed && (
                  <div className="sk-brand-text">
                    <span className="sk-brand-name">SehatKu</span>
                    <span className="sk-brand-sub">by MyKuliahLife</span>
                  </div>
                )}
              </button>

              <button
                type="button"
                className="sk-collapse-btn"
                onClick={() => setSidebarCollapsed((c) => !c)}
                title={sidebarCollapsed ? 'Perluas Sidebar' : 'Ciutkan Sidebar'}
                aria-label={sidebarCollapsed ? 'Perluas Sidebar' : 'Ciutkan Sidebar'}
              >
                {sidebarCollapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
              </button>
            </div>

            <button
              type="button"
              className="sk-sidebar-cta"
              onClick={() => setIsQuickLogOpen(true)}
              title="Catat Cepat SehatKu (Ctrl+K)"
            >
              <Plus size={17} strokeWidth={2.8} />
              {!sidebarCollapsed && (
                <>
                  <span>Catat Cepat</span>
                  <kbd>Ctrl K</kbd>
                </>
              )}
            </button>

            <nav className="sk-sidebar-nav">
              {!sidebarCollapsed && <div className="sk-nav-section-label">Ruang SehatKu</div>}
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                const badge = item.id === 'medical' && pendingDosesCount > 0 ? pendingDosesCount : null;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`sk-nav-item ${isActive ? 'active' : ''}`}
                    onClick={() => setActiveTab(item.id)}
                    title={item.label}
                  >
                    <Icon size={18} />
                    {!sidebarCollapsed && (
                      <>
                        <span>{item.label}</span>
                        {badge !== null && <span className="sk-nav-badge is-alert">{badge}</span>}
                      </>
                    )}
                  </button>
                );
              })}

              {!sidebarCollapsed && (
                <div className="sk-sidebar-vital-pill">
                  <div className="sk-sidebar-vital-score sk-num">{todayVitality?.score ?? 0}</div>
                  <div className="sk-sidebar-vital-meta">
                    <span className="sk-sidebar-vital-title">Vitalitas: {todayVitality?.statusLabel}</span>
                    <span className="sk-sidebar-vital-sub" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      {wellnessStreak?.current > 0 ? (
                        <>
                          <Flame size={11} style={{ color: '#D97706', flexShrink: 0 }} aria-hidden="true" />
                          <span>Streak {wellnessStreak.current} hari</span>
                        </>
                      ) : (
                        'Mulai check-in hari ini'
                      )}
                    </span>
                  </div>
                </div>
              )}
            </nav>

            <div className="sk-sidebar-footer">
              <button
                type="button"
                className="sk-exit-mkl-btn"
                onClick={handleExit}
                title="Kembali ke MyKuliahLife"
              >
                <ArrowLeft size={16} />
                {!sidebarCollapsed && <span>Kembali ke MyKuliahLife</span>}
              </button>
            </div>
          </aside>

          <div className="sk-main-col">
            <header className="sk-topbar">
              <div className="sk-topbar-left">
                <h1 className="sk-topbar-title">{TAB_TITLES[activeTab]}</h1>
                <span className="sk-topbar-date">{formattedToday}</span>
              </div>

              <div className="sk-topbar-right">
                {wellnessStreak?.current > 0 && (
                  <span className="sk-streak-pill">
                    <Flame size={13} />
                    <span>{wellnessStreak.current} hari beruntun</span>
                  </span>
                )}
                <button type="button" className="sk-topbar-mkl-pill" onClick={handleExit}>
                  <ArrowLeft size={14} />
                  <span>MyKuliahLife</span>
                </button>
              </div>
            </header>

            <div ref={canvasRef} className="sk-scroll-canvas">
              <main className="sk-workspace-inner">{renderActiveView()}</main>
            </div>
          </div>
        </div>
      ) : (
        /* MOBILE STANDALONE APP SHELL */
        <div className="sk-shell-mobile">
          <header className="sk-mobile-header">
            <div className="sk-mobile-header-left">
              <button type="button" className="sk-mobile-exit-pill" onClick={handleExit} aria-label="Kembali ke MyKuliahLife">
                <ArrowLeft size={14} />
                <span>MKL</span>
              </button>
              <div className="sk-mobile-brand-inline">
                <div className="sk-mobile-brand-dot">
                  <HeartPulse size={15} strokeWidth={2.5} />
                </div>
                <span className="sk-mobile-brand-title">SehatKu</span>
              </div>
            </div>

            {wellnessStreak?.current > 0 ? (
              <span className="sk-streak-pill" style={{ padding: '4px 10px', fontSize: 11.5 }}>
                <Flame size={12} />
                <span>{wellnessStreak.current}h</span>
              </span>
            ) : (
              <span style={{ fontSize: 11.5, fontWeight: 800, color: 'var(--sk-brand-deep)' }}>
                Skor {todayVitality?.score ?? 0}
              </span>
            )}
          </header>

          <main ref={canvasRef} className="sk-mobile-content">
            {renderActiveView()}
          </main>

          {/* Dedicated SehatKu Mobile Bottom Navigation */}
          <div className="sk-mobile-bottom-nav-wrap">
            <nav className="sk-mobile-bottom-nav" aria-label="Navigasi SehatKu Mobile">
              <button
                type="button"
                className={`sk-mb-item ${activeTab === 'today' ? 'active' : ''}`}
                onClick={() => setActiveTab('today')}
              >
                <Sun size={19} />
                <span>Hari Ini</span>
              </button>

              <button
                type="button"
                className={`sk-mb-item ${activeTab === 'wellness' ? 'active' : ''}`}
                onClick={() => setActiveTab('wellness')}
              >
                <Sparkles size={19} />
                <span>Wellness</span>
              </button>

              <button
                type="button"
                className="sk-mb-fab"
                onClick={() => setIsQuickLogOpen(true)}
                aria-label="Catat Cepat SehatKu"
                title="Catat Cepat"
              >
                <Plus size={24} strokeWidth={2.8} />
              </button>

              <button
                type="button"
                className={`sk-mb-item ${activeTab === 'medical' ? 'active' : ''}`}
                onClick={() => setActiveTab('medical')}
              >
                <Stethoscope size={19} />
                <span>Medis</span>
              </button>

              <button
                type="button"
                className={`sk-mb-item ${activeTab === 'insights' ? 'active' : ''}`}
                onClick={() => setActiveTab('insights')}
              >
                <TrendingUp size={19} />
                <span>Tren</span>
              </button>
            </nav>
          </div>
        </div>
      )}

      {/* Global Undo Snackbar Toast */}
      {toast && (
        <div className="sk-toast-bar" role="status" aria-live="polite">
          <span>{toast.message}</span>
          {toast.onUndo && (
            <button
              type="button"
              className="sk-toast-undo-btn"
              onClick={() => {
                toast.onUndo();
                setToast(null);
              }}
            >
              {toast.undoLabel || 'Urungkan'}
            </button>
          )}
        </div>
      )}

      {/* Modals */}
      <SehatKuQuickLogModal
        isOpen={isQuickLogOpen}
        onClose={() => setIsQuickLogOpen(false)}
        onOpenMedForm={() => {
          setEditingMed(null);
          setIsMedFormOpen(true);
        }}
        onOpenVisitForm={() => {
          setEditingVisit(null);
          setIsVisitFormOpen(true);
        }}
        onNavigateWellness={handleOpenWellnessModule}
        onNavigateMedical={() => setActiveTab('medical')}
        onShowToast={showToast}
      />

      <MedicationFormModal
        isOpen={isMedFormOpen}
        onClose={() => {
          setIsMedFormOpen(false);
          setEditingMed(null);
        }}
        initialData={editingMed}
      />

      <DoctorVisitFormModal
        isOpen={isVisitFormOpen}
        onClose={() => {
          setIsVisitFormOpen(false);
          setEditingVisit(null);
        }}
        initialData={editingVisit}
      />

      <MedicationDetailModal
        med={detailMed}
        onClose={() => setDetailMed(null)}
        onEdit={(m) => {
          setDetailMed(null);
          setEditingMed(m);
          setIsMedFormOpen(true);
        }}
      />

      <DoctorVisitDetailModal
        visit={detailVisit}
        onClose={() => setDetailVisit(null)}
        onEdit={(v) => {
          setDetailVisit(null);
          setEditingVisit(v);
          setIsVisitFormOpen(true);
        }}
      />
    </div>
  );
};

export default SehatKuApp;
