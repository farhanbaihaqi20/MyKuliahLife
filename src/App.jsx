import React, { useState, useEffect } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Header } from './components/common/Header';
import { BottomNav } from './components/common/BottomNav';
import { QuickAddModal } from './components/common/QuickAddModal';
import { OnboardingModal } from './components/common/OnboardingModal';
import { CycleDatePickerModal } from './components/common/CycleDatePickerModal';
import { PullToRefresh } from './components/common/PullToRefresh';
import { HomeView } from './views/HomeView';
import { AcademicView } from './views/AcademicView';
import { FinanceView } from './views/FinanceView';
import { GradesView } from './views/GradesView';
import { ProfileSyncView } from './views/ProfileSyncView';
import { AuthView } from './views/AuthView';
import { ExtrasView } from './views/ExtrasView';
import { NotFoundView } from './views/NotFoundView';
import { hasAuthCallbackParams } from './utils/navigationState';
import { ResetPasswordView } from './views/ResetPasswordView';
import { LinkAccountModal } from './components/auth/LinkAccountModal';
import { GuestMigrationModal } from './components/auth/GuestMigrationModal';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { useIsDesktop } from './hooks/useIsDesktop';
import { DesktopShell } from './components/desktop/DesktopShell';
import { DesktopHomeView } from './components/desktop/DesktopHomeView';
import { SehatKuApp } from './components/health/SehatKuApp';
import './styles/app.css';
import './styles/desktop.css';
import './styles/finance-redesign.css';
import './styles/academic-redesign.css';
import './styles/extras-redesign.css';
import './styles/profile-redesign.css';
import './styles/debt-redesign.css';
import './styles/maintenance-redesign.css';
import './styles/lifestyle-redesign.css';
import './styles/grades-redesign.css';
import './styles/sehatku-standalone.css';
import './styles/onboarding-redesign.css';
import './styles/guest-account.css';

const MainScreen = () => {
  const { activeTab, setActiveTab, extrasSubtab, navigateTo, exitPromptVisible, isOnboardingOpen } = useApp();
  const isDesktop = useIsDesktop();
  const isSehatKuStandalone = activeTab === 'extras' && extrasSubtab === 'health';

  const supportsViewTransition =
    typeof document !== 'undefined' && typeof document.startViewTransition === 'function';

  const [prevStandalone, setPrevStandalone] = useState(isSehatKuStandalone);
  const [fallbackDir, setFallbackDir] = useState(null);

  if (prevStandalone !== isSehatKuStandalone) {
    setPrevStandalone(isSehatKuStandalone);
    if (!supportsViewTransition) {
      setFallbackDir(isSehatKuStandalone ? 'to-sehatku' : 'to-mkl');
    }
  }

  useEffect(() => {
    if (!fallbackDir) return undefined;
    const timer = setTimeout(() => setFallbackDir(null), 240);
    return () => clearTimeout(timer);
  }, [fallbackDir]);

  // Full-Screen Welcome Studio for New Users / Fresh Setup (zero background focus leak)
  if (isOnboardingOpen) {
    return <OnboardingModal />;
  }

  if (isSehatKuStandalone) {
    return (
      <>
        <div className={fallbackDir === 'to-sehatku' ? 'app-fallback-enter' : ''}>
          <SehatKuApp onExitToMkl={() => navigateTo('home')} />
        </div>
        {exitPromptVisible && (
          <div className="pwa-exit-toast" role="status" aria-live="polite">
            Tekan kembali sekali lagi untuk keluar
          </div>
        )}
        <OnboardingModal />
      </>
    );
  }

  const getPageTitle = () => {
    switch (activeTab) {
      case 'academic': return 'Akademik & Perkuliahan';
      case 'finance': return 'Keuangan & Dompet';
      case 'grades': return 'Rekap Nilai & IPK';
      case 'profile': return 'Profil & Pengaturan';
      case 'extras': return 'Menu Lainnya';
      default: return 'MyKuliahLife';
    }
  };

  if (isDesktop) {
    return (
      <>
        <div className={fallbackDir === 'to-mkl' ? 'app-fallback-enter' : ''}>
          <DesktopShell>
            {activeTab === 'home' && <DesktopHomeView />}
            {activeTab === 'academic' && <AcademicView />}
            {activeTab === 'finance' && <FinanceView />}
            {activeTab === 'grades' && <GradesView />}
            {activeTab === 'profile' && <ProfileSyncView />}
            {activeTab === 'extras' && <ExtrasView />}
          </DesktopShell>
        </div>

        {/* Global Modals (Centered Dialogs on Desktop) */}
        <QuickAddModal />
        <CycleDatePickerModal />
        <OnboardingModal />
      </>
    );
  }

  const showGenericHeader = activeTab !== 'home' && !(activeTab === 'extras' && extrasSubtab !== 'menu');

  return (
    <div className={`mobile-device-frame ${fallbackDir === 'to-mkl' ? 'app-fallback-enter' : ''}`}>
      <PullToRefresh>
        {/* If Home, show rich fintech Header. If other tabs, show clean subpage header */}
        {activeTab === 'home' ? (
          <Header />
        ) : showGenericHeader ? (
          <div
            className="app-subpage-header"
            style={{
              background: '#1665D8',
              color: 'white',
              padding: 'calc(env(safe-area-inset-top, 0px) + 14px) 18px 14px',
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              boxShadow: 'var(--shadow-sm)',
              width: '100%',
              boxSizing: 'border-box'
            }}
          >
            <button
              onClick={() => setActiveTab('home')}
              style={{
                background: 'rgba(255,255,255,0.18)',
                border: 'none',
                borderRadius: '50%',
                width: '34px',
                height: '34px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'white',
                cursor: 'pointer',
                flexShrink: 0
              }}
              title="Kembali ke Beranda"
            >
              <ArrowLeft size={18} />
            </button>
            <h2 style={{ fontSize: '16.5px', fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0, flex: 1 }}>{getPageTitle()}</h2>
          </div>
        ) : null}

        {/* View router */}
        {activeTab === 'home' && <HomeView />}
        {activeTab === 'academic' && <AcademicView />}
        {activeTab === 'finance' && <FinanceView />}
        {activeTab === 'grades' && <GradesView />}
        {activeTab === 'profile' && <ProfileSyncView />}
        {activeTab === 'extras' && <ExtrasView />}
      </PullToRefresh>

      {/* Native Double-Back Exit Toast */}
      {exitPromptVisible && (
        <div className="pwa-exit-toast" role="status" aria-live="polite">
          Tekan kembali sekali lagi untuk keluar
        </div>
      )}

      {/* Floating Bottom Navigation */}
      <BottomNav />

      {/* Global Quick Add Bottom Sheet Modal */}
      <QuickAddModal />

      {/* Global Cycle Date Picker Modal */}
      <CycleDatePickerModal />

      {/* First-Time / Reset Onboarding Setup Wizard */}
      <OnboardingModal />
    </div>
  );
};

const AppContent = () => {
  const { session, isGuestMode, isAuthLoading, isResetPasswordModalOpen, storageWarning, dismissStorageWarning, pendingSyncCount, retryPendingSync, syncStatus } = useApp();
  const isDesktop = useIsDesktop();
  const [routePath, setRoutePath] = useState(() => (typeof window !== 'undefined' ? window.location.pathname : '/'));

  const isAllowedPath =
    routePath === '/' ||
    routePath === '' ||
    routePath === '/index.html' ||
    hasAuthCallbackParams() ||
    (import.meta.env.DEV && typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('onboarding') === 'preview');

  useEffect(() => {
    const onPop = () => setRoutePath(window.location.pathname);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  if (isAuthLoading) {
    return (
      <div className={isDesktop ? 'desktop-splash-frame app-splash-frame' : 'mobile-device-frame app-splash-frame'}>
        <div className="app-splash-container">
          <div className="app-splash-icon-box">
            <img src="/logo.png" alt="MyKuliahLife Logo" className="app-splash-logo-img" />
          </div>

          <div className="app-splash-brand">
            <h1 className="app-splash-title">MyKuliahLife</h1>
            <p className="app-splash-tagline">Student Financial & Academic OS</p>
          </div>

          <div className="app-splash-loader-wrap">
            <div className="app-splash-bar-track">
              <div className="app-splash-bar-fill" />
            </div>
            <span className="app-splash-status">Menyiapkan ruang kerja Anda...</span>
          </div>

          <div className="app-splash-security-tag">
            <ShieldCheck size={12} strokeWidth={2.4} />
            <span>Menyiapkan Ruang Kerja Aman</span>
          </div>
        </div>
      </div>
    );
  }

  // Jika sedang memulihkan kata sandi, tampilkan halaman khusus Buat Kata Sandi Baru (bebas dari tampilan dashboard)
  if (isResetPasswordModalOpen) {
    return (
      <div className={isDesktop ? 'desktop-auth-frame' : 'mobile-device-frame'}>
        <ResetPasswordView />
      </div>
    );
  }

  // URL tidak dikenal -> tampilkan halaman 404 yang jelas (tanpa merusak auth callback / reset password)
  if (!isAllowedPath) {
    return (
      <NotFoundView
        onGoHome={() => {
          setRoutePath('/');
        }}
      />
    );
  }

  return (
    <>
      {storageWarning && (
        <div
          role="alert"
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            zIndex: 9999,
            background: '#FEF2F2',
            borderBottom: '1px solid #FECACA',
            color: '#991B1B',
            padding: '10px 14px',
            fontSize: '12.5px',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px'
          }}
        >
          <span>{storageWarning}</span>
          <button
            type="button"
            onClick={dismissStorageWarning}
            style={{
              background: '#FEE2E2',
              border: '1px solid #FCA5A5',
              color: '#991B1B',
              borderRadius: '8px',
              padding: '4px 10px',
              fontSize: '12px',
              fontWeight: 700,
              cursor: 'pointer',
              flexShrink: 0
            }}
          >
            Tutup
          </button>
        </div>
      )}
      {session && !isGuestMode && pendingSyncCount > 0 && (
        <div
          role="status"
          style={{
            position: 'fixed',
            bottom: isDesktop ? '16px' : '82px',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 9990,
            background: '#FFFBEB',
            border: '1px solid #FDE68A',
            color: '#92400E',
            padding: '8px 14px',
            borderRadius: '999px',
            fontSize: '12px',
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            boxShadow: '0 8px 24px rgba(15, 23, 42, 0.12)',
            maxWidth: 'calc(100vw - 24px)'
          }}
        >
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {syncStatus.message || `${pendingSyncCount} perubahan menunggu sync cloud`}
          </span>
          <button
            type="button"
            onClick={() => retryPendingSync()}
            style={{
              background: '#D97706',
              color: '#FFFFFF',
              border: 'none',
              borderRadius: '999px',
              padding: '4px 10px',
              fontSize: '11.5px',
              fontWeight: 700,
              cursor: 'pointer',
              flexShrink: 0
            }}
          >
            Coba Lagi
          </button>
        </div>
      )}
      {!session && !isGuestMode ? (
        <div className={isDesktop ? 'desktop-auth-frame' : 'mobile-device-frame'}>
          <AuthView />
        </div>
      ) : (
        <MainScreen />
      )}
      <LinkAccountModal />
      <GuestMigrationModal />
    </>
  );
};

export default function App() {
  return (
    <div className="app-viewport">
      <ErrorBoundary>
        <AppProvider>
          <AppContent />
        </AppProvider>
      </ErrorBoundary>
    </div>
  );
}
