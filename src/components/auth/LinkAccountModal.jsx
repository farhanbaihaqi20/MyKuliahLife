import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  X,
  Mail,
  Lock,
  User,
  Eye,
  EyeOff,
  ArrowRight,
  ArrowLeft,
  AlertCircle,
  CheckCircle2,
  CloudUpload,
  KeyRound
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { countGuestDataItems } from '../../services/db';
import {
  validateStrongPassword,
  formatAuthError,
  isValidEmail,
  sanitizeText
} from '../../utils/security';
import GoogleIcon from './GoogleIcon';

export const LinkAccountModal = () => {
  const {
    data,
    isLinkAccountModalOpen,
    setIsLinkAccountModalOpen,
    loginWithGoogle,
    register,
    verifySignupOtp,
    resendSignupOtp,
    prepareGuestMigration,
    cancelGuestMigration
  } = useApp();

  const [step, setStep] = useState('form'); // 'form' | 'otp'
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // OTP state
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const [otpLoading, setOtpLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const otpInputsRef = useRef([]);

  const summary = useMemo(() => countGuestDataItems(data), [data]);

  const summaryPills = useMemo(() => {
    const items = [];
    if (summary.accounts > 0) items.push(`${summary.accounts} dompet`);
    if (summary.transactions > 0) items.push(`${summary.transactions} transaksi`);
    if (summary.courses > 0) items.push(`${summary.courses} mata kuliah`);
    if (summary.assignments > 0) items.push(`${summary.assignments} tugas`);
    if (summary.debts > 0) items.push(`${summary.debts} utang/piutang`);
    if (summary.fuelLogs > 0) items.push(`${summary.fuelLogs} log BBM`);
    if (summary.wellnessLogs > 0) items.push(`${summary.wellnessLogs} log sehat`);
    return items.slice(0, 4);
  }, [summary]);

  useEffect(() => {
    if (!isLinkAccountModalOpen) return;
    setStep('form');
    setErrorMsg('');
    setSuccessMsg('');
    setPassword('');
    setOtpDigits(['', '', '', '', '', '']);
    setFullName(data?.profile?.fullName && data.profile.fullName !== 'Mahasiswa' ? data.profile.fullName : '');
  }, [isLinkAccountModalOpen, data?.profile?.fullName]);

  useEffect(() => {
    if (!isLinkAccountModalOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !loading && !otpLoading && !isGoogleLoading) {
        setIsLinkAccountModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isLinkAccountModalOpen, loading, otpLoading, isGoogleLoading, setIsLinkAccountModalOpen]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  if (!isLinkAccountModalOpen) return null;

  const handleClose = () => {
    if (loading || otpLoading || isGoogleLoading) return;
    setIsLinkAccountModalOpen(false);
  };

  const handleGoogleLink = async () => {
    setErrorMsg('');
    setSuccessMsg('');
    setIsGoogleLoading(true);
    prepareGuestMigration('google');
    try {
      const res = await loginWithGoogle();
      if (!res.success) {
        cancelGuestMigration();
        setErrorMsg(formatAuthError(res.error) || 'Gagal memulai autentikasi Google.');
        setIsGoogleLoading(false);
      }
    } catch (err) {
      cancelGuestMigration();
      setErrorMsg(formatAuthError(err?.message) || 'Terjadi kesalahan saat menghubungkan Google.');
      setIsGoogleLoading(false);
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const cleanEmail = email.trim().toLowerCase();
    const cleanName = sanitizeText(fullName.trim() || data?.profile?.fullName || 'Mahasiswa', 150);

    if (!cleanEmail || !password) {
      setErrorMsg('Harap isi alamat email dan kata sandi baru.');
      return;
    }
    if (!isValidEmail(cleanEmail)) {
      setErrorMsg('Format alamat email tidak valid.');
      return;
    }

    const pwCheck = validateStrongPassword(password);
    if (!pwCheck.valid) {
      setErrorMsg(pwCheck.message);
      return;
    }

    setLoading(true);
    // Set pending flag BEFORE signUp so even instant-session setups migrate automatically
    prepareGuestMigration('email');

    try {
      const res = await register(cleanEmail, password, { full_name: cleanName });
      if (!res.success) {
        cancelGuestMigration();
        const rawErr = String(res.error || '').toLowerCase();
        if (rawErr.includes('already registered') || rawErr.includes('already exists')) {
          setErrorMsg('Email ini sudah terdaftar. Gunakan email baru yang belum pernah dipakai agar data lokal tidak bentrok.');
        } else {
          setErrorMsg(formatAuthError(res.error) || 'Gagal membuat akun baru.');
        }
        return;
      }

      // Supabase email-enumeration protection returns user with empty identities[] when email already exists
      const identities = res?.data?.user?.identities;
      if (Array.isArray(identities) && identities.length === 0) {
        cancelGuestMigration();
        setErrorMsg('Email ini sudah terdaftar. Gunakan email baru yang belum pernah dipakai agar data lokal tidak bentrok.');
        return;
      }

      if (res?.data?.session) {
        // Auto-confirmed session: migration will start automatically via onAuthStateChange
        setSuccessMsg('Akun berhasil dibuat. Memindahkan data lokal ke cloud...');
        return;
      }

      setEmail(cleanEmail);
      setStep('otp');
      setResendCooldown(60);
      setSuccessMsg(`Kode verifikasi 6 digit telah dikirim ke ${cleanEmail}.`);
    } catch (err) {
      cancelGuestMigration();
      setErrorMsg(formatAuthError(err?.message) || 'Terjadi kendala saat mendaftarkan akun.');
    } finally {
      setLoading(false);
    }
  };

  const handleOtpChange = (index, value) => {
    const cleanVal = value.replace(/[^0-9]/g, '').slice(-1);
    const next = [...otpDigits];
    next[index] = cleanVal;
    setOtpDigits(next);
    if (cleanVal && index < 5) {
      otpInputsRef.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpInputsRef.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/[^0-9]/g, '').slice(0, 6);
    if (!pasted) return;
    const next = [...otpDigits];
    for (let i = 0; i < 6; i++) next[i] = pasted[i] || '';
    setOtpDigits(next);
    otpInputsRef.current[Math.min(pasted.length, 5)]?.focus();
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    const token = otpDigits.join('').trim();
    if (token.length < 6) {
      setErrorMsg('Masukkan 6 digit kode verifikasi lengkap.');
      return;
    }

    setOtpLoading(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const res = await verifySignupOtp(email, token);
      if (!res.success) {
        setErrorMsg(formatAuthError(res.error) || 'Kode verifikasi tidak valid atau kedaluwarsa.');
      } else {
        setSuccessMsg('Email terverifikasi. Memindahkan data lokal...');
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Gagal memverifikasi kode.');
    } finally {
      setOtpLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (resendCooldown > 0) return;
    setErrorMsg('');
    try {
      const res = await resendSignupOtp(email);
      if (!res.success) {
        setErrorMsg(formatAuthError(res.error) || 'Gagal mengirim ulang kode.');
      } else {
        setSuccessMsg(`Kode baru dikirim ke ${email}.`);
        setResendCooldown(60);
      }
    } catch {
      setErrorMsg('Gagal mengirim ulang kode.');
    }
  };

  return (
    <div
      className="mkl-link-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mkl-link-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="mkl-link-dialog">
        <div className="mkl-link-head">
          <div className="mkl-link-head-left">
            <div className="mkl-link-icon-box">
              {step === 'otp' ? <KeyRound size={18} /> : <CloudUpload size={18} />}
            </div>
            <div>
              <h2 id="mkl-link-title" className="mkl-link-title">
                {step === 'otp' ? 'Verifikasi Email' : 'Tautkan Akun Cloud'}
              </h2>
              <p className="mkl-link-subtitle">
                {step === 'otp'
                  ? 'Selesaikan verifikasi untuk mulai migrasi'
                  : 'Gunakan Email atau Google baru yang belum terdaftar'}
              </p>
            </div>
          </div>
          <button
            type="button"
            className="mkl-link-close"
            onClick={handleClose}
            disabled={loading || otpLoading || isGoogleLoading}
            aria-label="Tutup dialog"
          >
            <X size={18} />
          </button>
        </div>

        <div className="mkl-link-body">
          {summaryPills.length > 0 && step === 'form' && (
            <div className="mkl-link-summary">
              <span className="mkl-link-summary-label">Data lokal siap dipindahkan</span>
              <div className="mkl-link-pills">
                {summaryPills.map((item) => (
                  <span key={item} className="mkl-link-pill">
                    {item}
                  </span>
                ))}
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="mkl-link-alert is-error" role="alert">
              <AlertCircle size={15} />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="mkl-link-alert is-success" role="status">
              <CheckCircle2 size={15} />
              <span>{successMsg}</span>
            </div>
          )}

          {step === 'form' ? (
            <>
              <button
                type="button"
                className="mkl-link-google-btn"
                onClick={handleGoogleLink}
                disabled={loading || isGoogleLoading}
              >
                {isGoogleLoading ? (
                  <span className="auth-btn-spinner dark" />
                ) : (
                  <GoogleIcon size={17} />
                )}
                <span>{isGoogleLoading ? 'Mengalihkan ke Google...' : 'Daftar & Tautkan dengan Google'}</span>
              </button>

              <div className="mkl-link-divider">
                <span>atau buat dengan email baru</span>
              </div>

              <form onSubmit={handleRegisterSubmit} className="mkl-link-form">
                <div className="mkl-link-field">
                  <label htmlFor="mkl-link-name">Nama Lengkap</label>
                  <div className="mkl-link-input-wrap">
                    <User size={16} />
                    <input
                      id="mkl-link-name"
                      type="text"
                      placeholder="Nama tampilan kamu"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      disabled={loading || isGoogleLoading}
                    />
                  </div>
                </div>

                <div className="mkl-link-field">
                  <label htmlFor="mkl-link-email">Email Baru</label>
                  <div className="mkl-link-input-wrap">
                    <Mail size={16} />
                    <input
                      id="mkl-link-email"
                      type="email"
                      placeholder="nama@email.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      disabled={loading || isGoogleLoading}
                    />
                  </div>
                </div>

                <div className="mkl-link-field">
                  <label htmlFor="mkl-link-pw">Kata Sandi</label>
                  <div className="mkl-link-input-wrap">
                    <Lock size={16} />
                    <input
                      id="mkl-link-pw"
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Minimal 8 karakter (huruf & angka)"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      disabled={loading || isGoogleLoading}
                    />
                    <button
                      type="button"
                      className="mkl-link-pw-toggle"
                      onClick={() => setShowPassword((prev) => !prev)}
                      tabIndex={-1}
                      aria-label="Tampilkan kata sandi"
                    >
                      {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  className="mkl-link-primary-btn"
                  disabled={loading || isGoogleLoading}
                >
                  {loading ? (
                    <>
                      <span className="auth-btn-spinner" />
                      <span>Mendaftarkan akun...</span>
                    </>
                  ) : (
                    <>
                      <span>Buat Akun &amp; Pindahkan Data</span>
                      <ArrowRight size={16} />
                    </>
                  )}
                </button>
              </form>

              <p className="mkl-link-footnote">
                Data lokal di browser tidak akan dihapus sampai seluruh proses pemindahan ke cloud berhasil diverifikasi.
              </p>
            </>
          ) : (
            <form onSubmit={handleVerifyOtp} className="mkl-link-otp-wrap">
              <p className="mkl-link-otp-desc">
                Masukkan 6 digit kode yang dikirim ke <strong>{email}</strong>.
              </p>
              <div className="mkl-link-otp-grid" onPaste={handleOtpPaste}>
                {otpDigits.map((digit, idx) => (
                  <input
                    key={idx}
                    ref={(el) => {
                      otpInputsRef.current[idx] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handleOtpChange(idx, e.target.value)}
                    onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                    className="mkl-link-otp-cell"
                    disabled={otpLoading}
                    aria-label={`Digit kode ${idx + 1}`}
                  />
                ))}
              </div>

              <button
                type="submit"
                className="mkl-link-primary-btn"
                disabled={otpLoading}
              >
                {otpLoading ? (
                  <>
                    <span className="auth-btn-spinner" />
                    <span>Memverifikasi...</span>
                  </>
                ) : (
                  <>
                    <span>Verifikasi &amp; Migrasi</span>
                    <ArrowRight size={16} />
                  </>
                )}
              </button>

              <div className="mkl-link-otp-actions">
                <button
                  type="button"
                  className="mkl-link-text-btn"
                  onClick={() => {
                    cancelGuestMigration();
                    setStep('form');
                    setErrorMsg('');
                    setSuccessMsg('');
                  }}
                  disabled={otpLoading}
                >
                  <ArrowLeft size={14} />
                  <span>Ganti Email</span>
                </button>
                <button
                  type="button"
                  className="mkl-link-text-btn is-accent"
                  onClick={handleResendOtp}
                  disabled={resendCooldown > 0 || otpLoading}
                >
                  {resendCooldown > 0 ? `Kirim ulang (${resendCooldown}s)` : 'Kirim ulang kode'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default LinkAccountModal;
