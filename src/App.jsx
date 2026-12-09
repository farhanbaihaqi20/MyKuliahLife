import React, { useState, useEffect, useRef } from 'react';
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
import { ResetPasswordView } from './views/ResetPasswordView';
import { ArrowLeft, ShieldCheck, HeartPulse } from 'lucide-react';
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
import './styles/grades-redesign.css';
import './styles/sehatku-standalone.css';

const AppSwitchVeil = ({ switchFx }) => {
  if (!switchFx) return null;
  const isToSehatKu = switchFx.dir === 'to-sehatku';
  return (
    <div
      key={switchFx.key}
      className={`app-switch-veil ${isToSehatKu ? 'is-to-sehatku' : 'is-to-mkl'}`}
      aria-hidden="true"
    >
      <div className="app-switch-ring" />
      <div className="app-switch-pill">
        {isToSehatKu ? (
          <>
            <span className="app-switch-icon is-sehatku">
              <HeartPulse size={18} strokeWidth={2.5} />
            </span>
            <span className="app-switch-label">SehatKu</span>
          </>
        ) : (
          <>
            <img src="/logo.png" alt="" className="app-switch-logo" />
            <span className="app-switch-label">MyKuliahLife</span>
          </>
        )}
      </div>
    </div>
  );
};

const MainScreen = () => {
  const { activeTab, setActiveTab, extrasSubtab, navigateTo, exitPromptVisible } = useApp();
  const isDesktop = useIsDesktop();
  const isSehatKuStandalone = activeTab === 'extras' && extrasSubtab === 'health';

  const prevStandaloneRef = useRef(isSehatKuStandalone);
  const [switchFx, setSwitchFx] = useState(null);

  useEffect(() => {
    if (prevStandaloneRef.current === isSehatKuStandalone) return undefined;
    prevStandaloneRef.current = isSehatKuStandalone;

    setSwitchFx({
      dir: isSehatKuStandalone ? 'to-sehatku' : 'to-mkl',
      key: Date.now()
    });

    const timer = setTimeout(() => {
      setSwitchFx(null);
    }, 390);
    return () => clearTimeout(timer);
  }, [isSehatKuStandalone]);

  if (isSehatKuStandalone) {
    return (
      <>
        <div className={switchFx?.dir === 'to-sehatku' ? 'app-stage-enter-sehatku' : ''}>
          <SehatKuApp onExitToMkl={() => navigateTo('home')} />
        </div>
        <AppSwitchVeil switchFx={switchFx} />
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
        <div className={switchFx?.dir === 'to-mkl' ? 'app-stage-enter-mkl' : ''}>
          <DesktopShell>
            {activeTab === 'home' && <DesktopHomeView />}
            {activeTab === 'academic' && <AcademicView />}
            {activeTab === 'finance' && <FinanceView />}
            {activeTab === 'grades' && <GradesView />}
            {activeTab === 'profile' && <ProfileSyncView />}
            {activeTab === 'extras' && <ExtrasView />}
          </DesktopShell>
        </div>

        <AppSwitchVeil switchFx={switchFx} />

        {/* Global Modals (Centered Dialogs on Desktop) */}
        <QuickAddModal />
        <CycleDatePickerModal />
        <OnboardingModal />
      </>
    );
  }

  const showGenericHeader = activeTab !== 'home' && !(activeTab === 'extras' && extrasSubtab !== 'menu');

  return (
    <>
      <div className={`mobile-device-frame ${switchFx?.dir === 'to-mkl' ? 'app-stage-enter-mkl' : ''}`}>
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
      <AppSwitchVeil switchFx={switchFx} />
    </>
  );
};

const AppContent = () => {
  const { session, isGuestMode, isAuthLoading, isResetPasswordModalOpen } = useApp();
  const isDesktop = useIsDesktop();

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
            <span>Sesi Terenkripsi & Terproteksi Cloud</span>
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

  return (
    <>
      {!session && !isGuestMode ? (
        <div className={isDesktop ? 'desktop-auth-frame' : 'mobile-device-frame'}>
          <AuthView />
        </div>
      ) : (
        <MainScreen />
      )}
    </>
  );
};

export default function App() {
  return (
    <div className="app-viewport">
      <AppProvider>
        <AppContent />
      </AppProvider>
    </div>
  );
}
