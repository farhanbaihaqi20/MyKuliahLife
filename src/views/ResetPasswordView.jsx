import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  KeyRound,
  ArrowLeft,
  ShieldCheck,
  RefreshCw,
  Check
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { DesktopAuthShowcase } from '../components/auth/DesktopAuthShowcase';
import { useIsDesktop } from '../hooks/useIsDesktop';
import { validateStrongPassword, formatAuthError } from '../utils/security';

export const ResetPasswordView = () => {
  const { updatePassword, setIsResetPasswordModalOpen, logout } = useApp();
  const isDesktop = useIsDesktop();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Live Password Requirements
  const hasMinLength = newPassword.length >= 8;
  const hasLetterAndNumber = /[a-zA-Z]/.test(newPassword) && /[0-9]/.test(newPassword);
  const isConfirmMatch = confirmPassword.length > 0 && newPassword === confirmPassword;
  const isConfirmMismatch = confirmPassword.length > 0 && newPassword !== confirmPassword;

  // Password Strength Calculation
  const getPasswordStrength = (pass) => {
    if (!pass) return { score: 0, label: '', color: '#CBD5E1' };
    if (pass.length < 8) return { score: 1, label: 'Terlalu Pendek', color: '#EF4444' };

    let score = 1;
    if (pass.length >= 10) score++;
    if (/[0-9]/.test(pass) && /[a-zA-Z]/.test(pass)) score++;
    if (/[^a-zA-Z0-9]/.test(pass)) score++;

    if (score <= 2) return { score: 2, label: 'Cukup Kuat', color: '#F59E0B' };
    return { score: 3, label: 'Kuat & Aman', color: '#10B981' };
  };

  const strength = getPasswordStrength(newPassword);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const pwdCheck = validateStrongPassword(newPassword);
    if (!pwdCheck.valid) {
      setErrorMsg(pwdCheck.message);
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMsg('Konfirmasi kata sandi tidak cocok.');
      return;
    }

    setLoading(true);
    try {
      const res = await updatePassword(newPassword);
      if (!res.success) {
        setErrorMsg(formatAuthError(res.error || 'Gagal memperbarui kata sandi. Silakan coba lagi.'));
      } else {
        setSuccessMsg('Kata sandi Anda berhasil diperbarui! Mengalihkan ke dashboard...');
        confetti({ particleCount: 55, spread: 75, origin: { y: 0.55 } });
        setTimeout(() => {
          setIsResetPasswordModalOpen(false);
        }, 1500);
      }
    } catch (err) {
      setErrorMsg(formatAuthError(err.message || 'Terjadi kesalahan saat memperbarui kata sandi.'));
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = async () => {
    try {
      await logout();
    } catch {
      // ignore
    }
    setIsResetPasswordModalOpen(false);
  };

  if (isDesktop) {
    return (
      <div className="dauth-shell">
        <main className="dauth-form-pane">
          <div className="dauth-brand-row">
            <img src="/logo.png" alt="MyKuliahLife" className="dauth-brand-logo" />
            <span className="dauth-brand-wordmark">MyKuliahLife</span>
            <span className="dauth-brand-tag">Keamanan</span>
          </div>

          <div className="dauth-form-center">
            <div className="reset-valid-chip" style={{ marginBottom: 12 }}>
              <CheckCircle2 size={12} strokeWidth={2.5} />
              <span>Tautan pemulihan valid</span>
            </div>
            <h1 className="dauth-heading">Buat kata sandi baru</h1>
            <p className="dauth-subheading">
              Pilih kata sandi baru yang kuat untuk mengamankan akun Anda.
            </p>

            {errorMsg && (
              <div className="dauth-alert is-error" role="alert">
                <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>{formatAuthError(errorMsg)}</span>
              </div>
            )}

            {successMsg && (
              <div className="dauth-alert is-success" role="status">
                <CheckCircle2 size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>{successMsg}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="dauth-form" noValidate>
              <div className="dauth-field">
                <label className="dauth-label" htmlFor="d-reset-new-password">
                  Kata sandi baru
                </label>
                <div className="dauth-input-wrap">
                  <Lock size={15} className="dauth-input-icon" />
                  <input
                    id="d-reset-new-password"
                    type={showNewPassword ? 'text' : 'password'}
                    className="dauth-input"
                    placeholder="Minimal 8 karakter (huruf & angka)"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                    disabled={loading || !!successMsg}
                    autoComplete="new-password"
                    autoFocus
                  />
                  <button
                    type="button"
                    className="dauth-pwd-toggle"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    aria-label="Tampilkan atau sembunyikan kata sandi baru"
                  >
                    {showNewPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>

                {newPassword && (
                  <div className="reset-strength-wrap" style={{ marginTop: 6 }}>
                    <div className="reset-strength-bars">
                      <div
                        className="reset-strength-segment"
                        style={{ backgroundColor: strength.score >= 1 ? strength.color : '#E2E8F0' }}
                      />
                      <div
                        className="reset-strength-segment"
                        style={{ backgroundColor: strength.score >= 2 ? strength.color : '#E2E8F0' }}
                      />
                      <div
                        className="reset-strength-segment"
                        style={{ backgroundColor: strength.score >= 3 ? strength.color : '#E2E8F0' }}
                      />
                    </div>
                    <div className="reset-strength-meta">
                      <span style={{ color: strength.color, fontWeight: 600 }}>{strength.label}</span>
                      <span className="reset-strength-hint">Min. 8 karakter</span>
                    </div>
                  </div>
                )}

                <div className="reset-req-list" aria-live="polite" style={{ marginTop: 6 }}>
                  <span className={`reset-req-pill ${hasMinLength ? 'met' : ''}`}>
                    <Check size={11} strokeWidth={3} />
                    <span>Min. 8 karakter</span>
                  </span>
                  <span className={`reset-req-pill ${hasLetterAndNumber ? 'met' : ''}`}>
                    <Check size={11} strokeWidth={3} />
                    <span>Huruf &amp; angka</span>
                  </span>
                  <span className={`reset-req-pill ${isConfirmMatch ? 'met' : ''}`}>
                    <Check size={11} strokeWidth={3} />
                    <span>Konfirmasi cocok</span>
                  </span>
                </div>
              </div>

              <div className="dauth-field">
                <label className="dauth-label" htmlFor="d-reset-confirm-password">
                  Konfirmasi kata sandi baru
                </label>
                <div className="dauth-input-wrap">
                  <Lock size={15} className="dauth-input-icon" />
                  <input
                    id="d-reset-confirm-password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    className={`dauth-input ${
                      isConfirmMismatch ? 'input-mismatch' : isConfirmMatch ? 'input-match' : ''
                    }`}
                    placeholder="Ketik ulang kata sandi baru"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    disabled={loading || !!successMsg}
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    className="dauth-pwd-toggle"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    aria-label="Tampilkan atau sembunyikan konfirmasi kata sandi"
                  >
                    {showConfirmPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
                {isConfirmMismatch && (
                  <span className="reset-match-note error">Konfirmasi kata sandi belum cocok.</span>
                )}
                {isConfirmMatch && (
                  <span className="reset-match-note success">Kata sandi cocok dan siap disimpan.</span>
                )}
              </div>

              <button
                type="submit"
                className="dauth-submit-btn"
                disabled={loading || !!successMsg}
                style={{ marginTop: 4 }}
              >
                {loading ? (
                  <span className="auth-btn-spinner-wrap">
                    <span className="auth-btn-spinner" />
                    <span>Menyimpan kata sandi...</span>
                  </span>
                ) : (
                  <>
                    <span>Simpan &amp; Masuk</span>
                    <ArrowRight size={15} />
                  </>
                )}
              </button>
            </form>

            <div style={{ marginTop: 14, textAlign: 'center' }}>
              <button
                type="button"
                className="dauth-inline-link"
                onClick={handleCancel}
                disabled={loading || !!successMsg}
                style={{ color: '#64748B', display: 'inline-flex', alignItems: 'center', gap: 5 }}
              >
                <ArrowLeft size={13} />
                <span>Batal &amp; kembali ke halaman masuk</span>
              </button>
            </div>
          </div>

          <footer className="dauth-rail-footer">
            <span>&copy; 2026 MyKuliahLife</span>
            <div className="dauth-rail-links">
              <a href="/terms.html" target="_blank" rel="noopener noreferrer">Ketentuan</a>
              <a href="/privacy.html" target="_blank" rel="noopener noreferrer">Privasi</a>
            </div>
          </footer>
        </main>

        <DesktopAuthShowcase variant="reset" />
      </div>
    );
  }

  return (
    <div className="auth-modern-wrapper reset-password-wrapper">
      {/* Dynamic Ambient Background Elements (Mobile) */}
      <div className="auth-ambient-glow auth-glow-1" />
      <div className="auth-ambient-glow auth-glow-2" />
      <div className="auth-ambient-glow auth-glow-3" />

      {/* Desktop-Only Left Showcase Panel (Hidden on Mobile < 1024px) */}
      <aside className="auth-desktop-showcase reset-desktop-showcase" aria-hidden="true">
        <div className="auth-showcase-inner">
          <div className="auth-showcase-brand">
            <img src="/logo.png" alt="MyKuliahLife" className="auth-showcase-logo" />
            <div>
              <div className="auth-showcase-title">MyKuliahLife</div>
              <div className="auth-showcase-badge">Keamanan Akun &amp; Pemulihan Akses</div>
            </div>
          </div>

          <div className="reset-showcase-status-pill">
            <span className="reset-status-dot" />
            <span>Tautan Pemulihan Terverifikasi</span>
          </div>

          <h2 className="auth-showcase-headline">
            Amankan kembali akses akun MyKuliahLife-mu.
          </h2>
          <p className="auth-showcase-copy">
            Buat kata sandi baru yang kuat untuk langsung melanjutkan pengelolaan keuangan, jadwal kuliah, presensi, dan catatanmu tanpa kehilangan data apa pun.
          </p>

          <div className="auth-showcase-pillars">
            <div className="auth-pillar-card">
              <div className="reset-pillar-icon">
                <Lock size={19} strokeWidth={2.2} />
              </div>
              <div>
                <strong>Enkripsi Cloud 256-Bit</strong>
                <span>Kata sandi baru dienkripsi secara aman dan tidak pernah disimpan dalam bentuk teks biasa.</span>
              </div>
            </div>
            <div className="auth-pillar-card">
              <div className="reset-pillar-icon">
                <ShieldCheck size={19} strokeWidth={2.2} />
              </div>
              <div>
                <strong>Sesi Pemulihan Sekali Pakai</strong>
                <span>Tautan reset otomatis tidak berlaku lagi segera setelah kata sandi baru disimpan.</span>
              </div>
            </div>
            <div className="auth-pillar-card">
              <div className="reset-pillar-icon">
                <RefreshCw size={19} strokeWidth={2.2} />
              </div>
              <div>
                <strong>Data Utuh &amp; Tersinkron</strong>
                <span>Seluruh dompet, budget, IPK, dan utilitas SehatKu tetap aman di HP dan Desktop.</span>
              </div>
            </div>
          </div>

          <div className="auth-showcase-footer">
            <ShieldCheck size={15} />
            <span>Sesi pemulihan terproteksi &amp; tersinkron aman ke Cloud</span>
          </div>
        </div>
      </aside>

      <div className="auth-modern-container reset-password-container">
        {/* Brand Header */}
        <header className="auth-modern-header">
          <div className="auth-modern-brand-badge">
            <img src="/logo.png" alt="MyKuliahLife Logo" className="brand-logo-img" />
            <div className="brand-dot-pulse" />
          </div>
          <h1 className="auth-modern-title">MyKuliahLife</h1>
          <p className="auth-modern-subtitle">
            Keamanan Akun &amp; Pemulihan Akses
          </p>
        </header>

        {/* Dedicated Reset Password Card */}
        <div className="auth-modern-card reset-password-card">
          <div className="reset-card-hero">
            <div className="reset-card-icon-badge">
              <KeyRound size={26} strokeWidth={2.2} />
            </div>
            <div className="reset-valid-chip">
              <CheckCircle2 size={13} strokeWidth={2.5} />
              <span>Tautan Pemulihan Valid</span>
            </div>
            <h2 className="reset-card-title">Buat Kata Sandi Baru</h2>
            <p className="reset-card-desc">
              Masukkan kata sandi baru yang kuat untuk melindungi akun mahasiswa Anda.
            </p>
          </div>

          {/* Alert Messages */}
          {errorMsg && (
            <div className="auth-modern-alert error" style={{ marginBottom: '16px' }}>
              <AlertCircle size={18} className="alert-icon" />
              <div className="alert-body">
                <span className="alert-text">{formatAuthError(errorMsg)}</span>
              </div>
            </div>
          )}

          {successMsg && (
            <div className="auth-modern-alert success" style={{ marginBottom: '16px' }}>
              <CheckCircle2 size={18} className="alert-icon" />
              <div className="alert-body">
                <span className="alert-text">{successMsg}</span>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="auth-modern-form" noValidate>
            <div className="auth-field-group">
              <label className="auth-field-label" htmlFor="reset-new-password">
                Kata Sandi Baru
              </label>
              <div className="auth-input-wrapper">
                <Lock size={17} className="auth-input-icon" />
                <input
                  id="reset-new-password"
                  type={showNewPassword ? 'text' : 'password'}
                  className="auth-modern-input reset-password-input"
                  placeholder="Minimal 8 karakter (huruf & angka)"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  disabled={loading || !!successMsg}
                  autoComplete="new-password"
                  autoFocus
                />
                <button
                  type="button"
                  className="auth-password-toggle"
                  onClick={() => setShowNewPassword(!showNewPassword)}
                  tabIndex="-1"
                  aria-label="Tampilkan atau sembunyikan kata sandi baru"
                >
                  {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>

              {/* Password Strength Meter */}
              {newPassword && (
                <div className="reset-strength-wrap">
                  <div className="reset-strength-bars">
                    <div
                      className="reset-strength-segment"
                      style={{ backgroundColor: strength.score >= 1 ? strength.color : '#E2E8F0' }}
                    />
                    <div
                      className="reset-strength-segment"
                      style={{ backgroundColor: strength.score >= 2 ? strength.color : '#E2E8F0' }}
                    />
                    <div
                      className="reset-strength-segment"
                      style={{ backgroundColor: strength.score >= 3 ? strength.color : '#E2E8F0' }}
                    />
                  </div>
                  <div className="reset-strength-meta">
                    <span style={{ color: strength.color, fontWeight: 700 }}>{strength.label}</span>
                    <span className="reset-strength-hint">Min. 8 karakter</span>
                  </div>
                </div>
              )}

              {/* Live Requirements Checklist */}
              <div className="reset-req-list" aria-live="polite">
                <span className={`reset-req-pill ${hasMinLength ? 'met' : ''}`}>
                  <Check size={12} strokeWidth={3} />
                  <span>Min. 8 karakter</span>
                </span>
                <span className={`reset-req-pill ${hasLetterAndNumber ? 'met' : ''}`}>
                  <Check size={12} strokeWidth={3} />
                  <span>Huruf &amp; angka</span>
                </span>
                <span className={`reset-req-pill ${isConfirmMatch ? 'met' : ''}`}>
                  <Check size={12} strokeWidth={3} />
                  <span>Konfirmasi cocok</span>
                </span>
              </div>
            </div>

            <div className="auth-field-group">
              <label className="auth-field-label" htmlFor="reset-confirm-password">
                Konfirmasi Kata Sandi Baru
              </label>
              <div className="auth-input-wrapper">
                <Lock size={17} className="auth-input-icon" />
                <input
                  id="reset-confirm-password"
                  type={showConfirmPassword ? 'text' : 'password'}
                  className={`auth-modern-input reset-password-input ${
                    isConfirmMismatch ? 'input-mismatch' : isConfirmMatch ? 'input-match' : ''
                  }`}
                  placeholder="Ketik ulang kata sandi baru"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  disabled={loading || !!successMsg}
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  className="auth-password-toggle"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  tabIndex="-1"
                  aria-label="Tampilkan atau sembunyikan konfirmasi kata sandi"
                >
                  {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {isConfirmMismatch && (
                <span className="reset-match-note error">Konfirmasi kata sandi belum cocok.</span>
              )}
              {isConfirmMatch && (
                <span className="reset-match-note success">Kata sandi cocok dan siap disimpan.</span>
              )}
            </div>

            <button
              type="submit"
              className="auth-primary-submit-btn"
              disabled={loading || !!successMsg}
              style={{ marginTop: '6px' }}
            >
              {loading ? (
                <span className="auth-btn-spinner-wrap">
                  <span className="auth-btn-spinner" />
                  <span>Menyimpan Kata Sandi...</span>
                </span>
              ) : (
                <>
                  <span>Simpan &amp; Masuk ke Dashboard</span>
                  <ArrowRight size={17} />
                </>
              )}
            </button>
          </form>

          {/* Cancel & Back to Login Button */}
          <div className="reset-card-footer-action">
            <button
              type="button"
              onClick={handleCancel}
              disabled={loading || !!successMsg}
              className="reset-cancel-btn"
            >
              <ArrowLeft size={14} />
              <span>Batal &amp; Kembali ke Halaman Masuk</span>
            </button>
          </div>
        </div>

        {/* Security & Cloud Trust Footer */}
        <div className="auth-modern-footer">
          <div className="auth-trust-badge">
            <ShieldCheck size={13} className="trust-icon" />
            <span>Keamanan data terproteksi dengan enkripsi cloud 256-bit</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ResetPasswordView;
