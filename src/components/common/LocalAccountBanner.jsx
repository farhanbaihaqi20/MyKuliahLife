import React, { useState } from 'react';
import { HardDrive, ArrowRight, X, FlaskConical } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const LocalAccountBanner = ({ compact = false }) => {
  const { isLocalAccount, isDemoMode, setIsLinkAccountModalOpen, logout } = useApp();
  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem('mkl_local_banner_dismissed') === '1';
    } catch {
      return false;
    }
  });

  if (isDemoMode) {
    return (
      <div className={`mkl-mode-strip is-demo ${compact ? 'is-compact' : ''}`} role="status">
        <div className="mkl-mode-strip-left">
          <span className="mkl-mode-strip-icon is-demo">
            <FlaskConical size={14} />
          </span>
          <span className="mkl-mode-strip-text">
            <strong>Mode Demo</strong> · Data contoh untuk uji coba, perubahan tidak disimpan.
          </span>
        </div>
        <button type="button" className="mkl-mode-strip-cta is-demo" onClick={logout}>
          <span>Keluar Demo</span>
        </button>
      </div>
    );
  }

  if (!isLocalAccount || dismissed) return null;

  const handleDismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem('mkl_local_banner_dismissed', '1');
    } catch {
      // ignore
    }
  };

  return (
    <div className={`mkl-mode-strip ${compact ? 'is-compact' : ''}`} role="status">
      <div className="mkl-mode-strip-left">
        <span className="mkl-mode-strip-icon">
          <HardDrive size={14} />
        </span>
        <span className="mkl-mode-strip-text">
          {compact
            ? 'Tersimpan lokal. Tautkan akun agar aman lintas perangkat.'
            : 'Akun Lokal aktif · Data tersimpan di browser ini. Tautkan Email atau Google agar aman lintas perangkat.'}
        </span>
      </div>
      <div className="mkl-mode-strip-right">
        <button
          type="button"
          className="mkl-mode-strip-cta"
          onClick={() => setIsLinkAccountModalOpen(true)}
        >
          <span>Tautkan Akun</span>
          <ArrowRight size={13} />
        </button>
        <button
          type="button"
          className="mkl-mode-strip-close"
          onClick={handleDismiss}
          aria-label="Sembunyikan pengingat"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  );
};

export default LocalAccountBanner;
