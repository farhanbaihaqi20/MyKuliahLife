import React from 'react';
import { Home, Compass } from 'lucide-react';

export const NotFoundView = ({ onGoHome }) => {
  const path = typeof window !== 'undefined' ? window.location.pathname : '';

  const handleBack = () => {
    if (typeof window !== 'undefined') {
      try {
        window.history.replaceState(null, document.title, '/');
      } catch {
        // ignore
      }
    }
    if (typeof onGoHome === 'function') {
      onGoHome();
    } else if (typeof window !== 'undefined') {
      window.location.assign('/');
    }
  };

  return (
    <main
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px',
        background: '#F8FAFC',
        color: '#0F172A'
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '420px',
          background: '#FFFFFF',
          border: '1px solid #E2E8F0',
          borderRadius: '20px',
          padding: '28px 24px',
          textAlign: 'center',
          boxShadow: '0 10px 30px rgba(15, 23, 42, 0.06)'
        }}
      >
        <div
          style={{
            width: '56px',
            height: '56px',
            borderRadius: '16px',
            background: '#EFF6FF',
            color: '#1665D8',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: '16px'
          }}
        >
          <Compass size={28} />
        </div>
        <div style={{ fontSize: '12px', fontWeight: 800, color: '#1665D8', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
          Error 404
        </div>
        <h1 style={{ fontSize: '20px', fontWeight: 800, margin: '6px 0 8px' }}>
          Halaman Tidak Ditemukan
        </h1>
        <p style={{ fontSize: '13.5px', color: '#64748B', lineHeight: 1.55, margin: '0 0 18px' }}>
          Alamat <code style={{ background: '#F1F5F9', padding: '2px 6px', borderRadius: '6px', color: '#334155', wordBreak: 'break-all' }}>{path}</code> tidak tersedia di MyKuliahLife.
        </p>
        <button
          type="button"
          onClick={handleBack}
          className="fn-primary-btn"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            width: '100%',
            padding: '12px 16px',
            borderRadius: '12px',
            background: '#1665D8',
            color: '#FFFFFF',
            border: 'none',
            fontWeight: 700,
            fontSize: '14px',
            cursor: 'pointer'
          }}
        >
          <Home size={16} />
          <span>Kembali ke Beranda</span>
        </button>
      </div>
    </main>
  );
};

export default NotFoundView;
